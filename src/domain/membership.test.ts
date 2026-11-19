import { beforeEach, describe, expect, it } from 'vitest';
import { addMemberLevel, removeMemberLevel, renameMemberLevel } from '../db/hooks';
import { db, defaultSettings, type Membership } from '../db/schema';
import {
  addMonths,
  calcPlanEndDay,
  dayPlanEndDay,
  daysLeft,
  gymMemberSummary,
  memberSummary,
  membershipStatus,
  nextPaymentDay,
  pauseMembership,
  planEndDay,
  planPrice,
  renewalStart,
  resumeMembership,
} from './membership';
import { stamp } from './util';

const mkMembership = (over: Partial<Membership> = {}): Membership => ({
  ...stamp(1_000),
  customerId: 'c-1',
  productId: 'p-1',
  orderId: 'o-1',
  name: 'Gói 1 tháng',
  startDay: '2026-11-01',
  endDay: '2026-11-30',
  sessionsUsed: 0,
  pausedDays: 0,
  ...over,
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('addMonths & planEndDay', () => {
  it('xử lý đúng cuối tháng năm thường, năm nhuận và qua năm mới', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-31');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
  });

  it('planEndDay lùi 1 ngày sau khi cộng tháng', () => {
    expect(planEndDay('2026-11-19', 1)).toBe('2026-12-18');
    expect(planEndDay('2026-01-01', 1)).toBe('2026-01-31');
    expect(planEndDay('2026-01-31', 1)).toBe('2026-02-27');
    expect(planEndDay('2024-01-31', 1)).toBe('2024-02-28');
  });

  it('gói ngày tính đúng endDay theo số ngày × qty (1 ngày → hết trong ngày, 1 ngày qty 3 → 3 ngày)', () => {
    expect(dayPlanEndDay('2026-11-19', 1)).toBe('2026-11-19');
    expect(calcPlanEndDay('2026-11-19', { months: 0, days: 1 }, 1)).toBe('2026-11-19');
    expect(calcPlanEndDay('2026-11-19', { months: 0, days: 1 }, 3)).toBe('2026-11-21');
    expect(calcPlanEndDay('2026-11-29', { months: 0, days: 2 }, 2)).toBe('2026-12-02');
  });
});

describe('renewalStart', () => {
  const today = '2026-11-19';

  it('chưa có gói thì bắt đầu từ hôm nay', () => {
    expect(renewalStart([], false, today)).toBe(today);
  });

  it('còn gói tháng thì nối tiếp từ ngày sau endDay lớn nhất', () => {
    const list = [
      mkMembership({ id: 'm1', startDay: '2026-11-01', endDay: '2026-11-30' }),
      mkMembership({ id: 'm2', startDay: '2026-12-01', endDay: '2026-12-31' }),
    ];
    expect(renewalStart(list, false, today)).toBe('2027-01-01');
    // Hết hạn đúng hôm nay vẫn nối tiếp sang ngày mai
    expect(renewalStart([mkMembership({ endDay: today })], false, today)).toBe('2026-11-20');
  });

  it('gói đã hết hạn hoặc đã huỷ bị bỏ qua', () => {
    const expired = mkMembership({ startDay: '2026-10-01', endDay: '2026-10-31' });
    const cancelled = mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', cancelledAt: 2_000 });
    expect(renewalStart([expired, cancelled], false, today)).toBe(today);
  });

  it('gói theo buổi luôn bắt đầu từ hôm nay và không làm gói tháng nối theo nó', () => {
    const monthly = mkMembership({ startDay: '2026-11-01', endDay: '2026-12-18' });
    const sessionPlan = mkMembership({
      id: 'ms',
      startDay: '2026-11-01',
      endDay: '2027-01-15',
      sessionsTotal: 12,
      sessionsUsed: 2,
    });
    expect(renewalStart([monthly], true, today)).toBe(today);
    expect(renewalStart([sessionPlan], false, today)).toBe(today);
  });

  it('gói ngày luôn bắt đầu hôm nay và không làm gói tháng nối theo', () => {
    const monthly = mkMembership({ startDay: '2026-11-01', endDay: '2026-12-18' });
    const dayPass = mkMembership({
      id: 'md',
      startDay: today,
      endDay: '2026-11-21',
      days: 3,
    });
    expect(renewalStart([monthly], { days: 1 }, today)).toBe(today);
    expect(renewalStart([dayPass], false, today)).toBe(today);
  });
});

describe('membershipStatus & daysLeft', () => {
  const today = '2026-11-19';

  it('trả về đủ 6 trạng thái theo đúng thứ tự ưu tiên', () => {
    expect(membershipStatus(mkMembership({ cancelledAt: 100, pausedFrom: '2026-11-15' }), today)).toBe('cancelled');
    expect(membershipStatus(mkMembership({ pausedFrom: '2026-11-15', startDay: '2026-12-01' }), today)).toBe('paused');
    expect(membershipStatus(mkMembership({ startDay: '2026-11-20', endDay: '2026-12-19' }), today)).toBe('upcoming');
    expect(membershipStatus(mkMembership({ startDay: '2026-10-01', endDay: '2026-11-18' }), today)).toBe('expired');
    expect(
      membershipStatus(
        mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', sessionsTotal: 12, sessionsUsed: 12 }),
        today,
      ),
    ).toBe('expired');

    // Sắp hết: còn <= 7 ngày (kể cả hôm nay) hoặc <= 2 buổi
    expect(membershipStatus(mkMembership({ startDay: '2026-11-01', endDay: '2026-11-25' }), today)).toBe('expiring');
    expect(membershipStatus(mkMembership({ startDay: '2026-11-01', endDay: '2026-11-19' }), today)).toBe('expiring');
    expect(
      membershipStatus(
        mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', sessionsTotal: 12, sessionsUsed: 10 }),
        today,
      ),
    ).toBe('expiring');

    // Còn hạn: > 7 ngày và > 2 buổi
    expect(membershipStatus(mkMembership({ startDay: '2026-11-01', endDay: '2026-11-26' }), today)).toBe('active');
    expect(
      membershipStatus(
        mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', sessionsTotal: 12, sessionsUsed: 9 }),
        today,
      ),
    ).toBe('active');
  });

  it('daysLeft tính cả hôm nay, hết hạn = 0, bảo lưu tính từ pausedFrom', () => {
    expect(daysLeft(mkMembership({ endDay: '2026-11-19' }), today)).toBe(1);
    expect(daysLeft(mkMembership({ endDay: '2026-11-25' }), today)).toBe(7);
    expect(daysLeft(mkMembership({ endDay: '2026-11-26' }), today)).toBe(8);
    expect(daysLeft(mkMembership({ endDay: '2026-11-18' }), today)).toBe(0);
    expect(daysLeft(mkMembership({ endDay: '2026-12-31', sessionsTotal: 10, sessionsUsed: 10 }), today)).toBe(0);
    expect(daysLeft(mkMembership({ endDay: '2026-12-31', cancelledAt: 123 }), today)).toBe(0);
    expect(daysLeft(mkMembership({ endDay: '2026-11-30', pausedFrom: '2026-11-10' }), today)).toBe(21);
  });
});

describe('memberSummary', () => {
  const today = '2026-11-19';

  it('ưu tiên active > expiring > paused > upcoming > expired > none và bỏ qua gói đã huỷ', () => {
    expect(memberSummary([], today)).toEqual({ status: 'none' });
    expect(memberSummary([mkMembership({ cancelledAt: 999 })], today)).toEqual({ status: 'none' });

    const expired = mkMembership({ id: 'exp', startDay: '2026-10-01', endDay: '2026-10-31' });
    const upcoming = mkMembership({ id: 'up', startDay: '2026-12-01', endDay: '2026-12-31' });
    const expiring = mkMembership({ id: 'ing', startDay: '2026-11-01', endDay: '2026-11-22' });
    const active = mkMembership({ id: 'act', startDay: '2026-11-01', endDay: '2026-12-10' });

    expect(memberSummary([expired], today).status).toBe('expired');
    expect(memberSummary([expired, upcoming], today).current?.id).toBe('up');
    expect(memberSummary([expired, upcoming, expiring], today).current?.id).toBe('ing');
    expect(memberSummary([expired, upcoming, expiring, active], today).current?.id).toBe('act');
  });

  it('có gói đang bảo lưu thì cả hội viên là bảo lưu', () => {
    const paused = mkMembership({ id: 'pau', startDay: '2026-11-01', endDay: '2026-11-30', pausedFrom: '2026-11-10' });
    const next = mkMembership({ id: 'next', startDay: '2026-12-01', endDay: '2026-12-31' });
    const s = memberSummary([next, paused], today);
    expect(s.status).toBe('paused');
    expect(s.current?.id).toBe('pau');
  });

  it('đã gia hạn nối tiếp thì tính hạn tới cuối chuỗi, không báo sắp hết', () => {
    const cur = mkMembership({ id: 'cur', startDay: '2026-10-23', endDay: '2026-11-22' });
    const next = mkMembership({ id: 'next', startDay: '2026-11-23', endDay: '2027-02-22' });
    const s = memberSummary([cur, next], today);
    expect(s).toMatchObject({ status: 'active', endDay: '2027-02-22' });
    expect(s.current?.id).toBe('cur');
    // Gói sau không liền (cách 1 ngày trở lên) thì không nối
    const gap = mkMembership({ id: 'gap', startDay: '2026-11-25', endDay: '2027-02-24' });
    expect(memberSummary([cur, gap], today)).toMatchObject({ status: 'expiring' });
    expect(memberSummary([cur, gap], today).endDay).toBeUndefined();
    // Chuỗi ngắn vẫn sắp hết
    const short = mkMembership({ id: 'short', startDay: '2026-11-23', endDay: '2026-11-24' });
    expect(memberSummary([cur, short], today)).toMatchObject({ status: 'expiring', endDay: '2026-11-24' });
  });

  it('nextPaymentDay trả về ngày sau hạn cuối chuỗi gói tháng', () => {
    const nov = mkMembership({ id: 'nov', startDay: '2026-11-10', endDay: '2026-12-09' });
    expect(nextPaymentDay(memberSummary([nov], '2026-11-19'))).toBe('2026-12-10');

    const dec = mkMembership({ id: 'dec', startDay: '2026-12-10', endDay: '2027-01-09' });
    expect(nextPaymentDay(memberSummary([nov, dec], '2026-11-19'))).toBe('2027-01-10');

    const sess = mkMembership({
      id: 'sess',
      startDay: '2026-11-10',
      endDay: '2027-01-09',
      sessionsTotal: 12,
    });
    expect(nextPaymentDay(memberSummary([sess], '2026-11-19'))).toBeUndefined();

    const dayPass = mkMembership({ id: 'day', startDay: '2026-11-19', endDay: '2026-11-19', days: 1 });
    const daySummary = memberSummary([dayPass], '2026-11-19');
    expect(daySummary.status).toBe('active');
    expect(nextPaymentDay(daySummary)).toBeUndefined();

    expect(nextPaymentDay(memberSummary([nov], '2026-12-15'))).toBeUndefined();
    expect(nextPaymentDay(memberSummary([], '2026-11-19'))).toBeUndefined();
  });

  it('gymMemberSummary ưu tiên gói thường còn hiệu lực/sắp hết, chỉ fallback sang gói PT khi không còn gói thường hiệu lực', () => {
    const expiringMonthly = mkMembership({ id: 'm-exp', startDay: '2026-10-25', endDay: '2026-11-22' });
    const oldExpiredMonthly = mkMembership({ id: 'm-old', startDay: '2026-09-01', endDay: '2026-09-30' });
    const activePt = mkMembership({
      id: 'm-pt',
      startDay: '2026-11-01',
      endDay: '2027-01-31',
      sessionsTotal: 12,
      pt: true,
    });

    expect(gymMemberSummary([expiringMonthly, activePt], today)).toMatchObject({
      status: 'expiring',
      current: { id: 'm-exp' },
    });
    expect(gymMemberSummary([oldExpiredMonthly, activePt], today)).toMatchObject({
      status: 'active',
      current: { id: 'm-pt' },
    });
    expect(gymMemberSummary([activePt], today)).toMatchObject({
      status: 'active',
      current: { id: 'm-pt' },
    });
  });
});

describe('bảo lưu và tiếp tục tập', () => {
  it('bảo lưu rồi tiếp tục sau 5 ngày thì cộng 5 ngày vào endDay và pausedDays', async () => {
    const m = mkMembership({ id: 'm-1', startDay: '2026-11-01', endDay: '2026-11-30' });
    await db.memberships.add(m);

    const paused = await pauseMembership('m-1', '2026-11-10');
    expect(paused.pausedFrom).toBe('2026-11-10');
    expect(paused.updatedAt).toBeGreaterThanOrEqual(m.updatedAt);

    const resumed = await resumeMembership('m-1', '2026-11-15');
    expect(resumed.pausedFrom).toBeUndefined();
    expect(resumed.endDay).toBe('2026-12-05');
    expect(resumed.pausedDays).toBe(5);
    expect((await db.memberships.get('m-1'))?.pausedFrom).toBeUndefined();
    expect((await db.memberships.get('m-1'))?.endDay).toBe('2026-12-05');
  });

  it('tiếp tục tập thì gói tháng nối tiếp phía sau dời theo, gói buổi và gói người khác không đổi', async () => {
    await db.memberships.bulkAdd([
      mkMembership({ id: 'cur', startDay: '2026-11-01', endDay: '2026-11-30' }),
      mkMembership({ id: 'next', startDay: '2026-12-01', endDay: '2027-02-28' }),
      mkMembership({ id: 'old', startDay: '2026-10-01', endDay: '2026-10-31' }),
      mkMembership({ id: 'sess', startDay: '2026-12-05', endDay: '2027-01-31', sessionsTotal: 12 }),
      mkMembership({ id: 'cxl', startDay: '2026-12-01', endDay: '2026-12-31', cancelledAt: 5 }),
      mkMembership({ id: 'other', customerId: 'c-2', startDay: '2026-12-01', endDay: '2026-12-31' }),
    ]);
    await pauseMembership('cur', '2026-11-10');
    await resumeMembership('cur', '2026-11-20');
    expect((await db.memberships.get('cur'))?.endDay).toBe('2026-12-10');
    expect(await db.memberships.get('next')).toMatchObject({ startDay: '2026-12-11', endDay: '2027-03-10' });
    expect(await db.memberships.get('old')).toMatchObject({ startDay: '2026-10-01', endDay: '2026-10-31' });
    expect(await db.memberships.get('sess')).toMatchObject({ startDay: '2026-12-05' });
    expect(await db.memberships.get('cxl')).toMatchObject({ startDay: '2026-12-01' });
    expect(await db.memberships.get('other')).toMatchObject({ startDay: '2026-12-01' });
  });

  it('bảo lưu và tiếp tục cùng ngày thì không cộng ngày nào', async () => {
    const m = mkMembership({ id: 'm-2', startDay: '2026-11-01', endDay: '2026-11-30' });
    await db.memberships.add(m);

    await pauseMembership('m-2', '2026-11-10');
    const resumed = await resumeMembership('m-2', '2026-11-10');
    expect(resumed.endDay).toBe('2026-11-30');
    expect(resumed.pausedDays).toBe(0);
    expect(resumed.pausedFrom).toBeUndefined();
  });

  it('từ chối bảo lưu gói đã hết hạn hoặc đang bảo lưu sẵn', async () => {
    await db.memberships.add(mkMembership({ id: 'm-exp', startDay: '2026-10-01', endDay: '2026-10-31' }));
    await expect(pauseMembership('m-exp', '2026-11-10')).rejects.toThrow();

    await db.memberships.add(mkMembership({ id: 'm-ok', startDay: '2026-11-01', endDay: '2026-11-30' }));
    await pauseMembership('m-ok', '2026-11-10');
    await expect(pauseMembership('m-ok', '2026-11-11')).rejects.toThrow();
  });
});

describe('planPrice', () => {
  it('lấy giá theo cấp độ nếu có, không có thì lấy giá chung', () => {
    const p = {
      price: 300_000,
      plan: { months: 1, levelPrices: { 'Sinh viên': 255_000, VIP: 390_000 } },
    };
    expect(planPrice(p, 'Sinh viên')).toBe(255_000);
    expect(planPrice(p, 'VIP')).toBe(390_000);
    expect(planPrice(p, 'Thường')).toBe(300_000);
    expect(planPrice(p)).toBe(300_000);
  });
});

describe('cấp độ học viên', () => {
  it('thêm, đổi tên và xoá cấp độ cập nhật đồng bộ sang gói tập và hội viên', async () => {
    await db.settings.put({
      ...defaultSettings(),
      onboarded: true,
      businessType: 'gym',
      memberLevels: ['Thường', 'Sinh viên'],
    });
    const prodId = 'prod-1';
    await db.products.add({
      ...stamp(),
      id: prodId,
      name: 'Gói 1 tháng',
      price: 300_000,
      cost: 0,
      unit: 'gói',
      trackStock: false,
      stock: 0,
      lowStock: 0,
      sortOrder: 0,
      modifierGroupIds: [],
      plan: { months: 1, levelPrices: { Thường: 300_000, 'Sinh viên': 255_000 } },
    });
    const custId = 'cust-1';
    await db.customers.add({
      ...stamp(),
      id: custId,
      name: 'Bạn An',
      phone: '0900000001',
      note: '',
      debt: 0,
      level: 'Sinh viên',
    });

    await addMemberLevel('VIP');
    expect((await db.settings.get('main'))?.memberLevels).toEqual(['Thường', 'Sinh viên', 'VIP']);

    await renameMemberLevel('Sinh viên', 'Học sinh');
    expect((await db.settings.get('main'))?.memberLevels).toEqual(['Thường', 'Học sinh', 'VIP']);
    expect((await db.products.get(prodId))?.plan?.levelPrices).toEqual({ Thường: 300_000, 'Học sinh': 255_000 });
    expect((await db.customers.get(custId))?.level).toBe('Học sinh');

    await removeMemberLevel('Học sinh');
    expect((await db.settings.get('main'))?.memberLevels).toEqual(['Thường', 'VIP']);
    expect((await db.products.get(prodId))?.plan?.levelPrices).toEqual({ Thường: 300_000 });
    expect((await db.customers.get(custId))?.level).toBeUndefined();
  });
});
