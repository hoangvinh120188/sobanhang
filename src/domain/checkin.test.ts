import { beforeEach, describe, expect, it } from 'vitest';
import { db, type Customer, type Membership } from '../db/schema';
import { checkIn, CheckInError, memberQrPayload, parseMemberQr, undoCheckIn } from './checkin';
import { stamp } from './util';

const TODAY = '2026-11-19';

async function addMember(name = 'Anh Nam'): Promise<Customer> {
  const c: Customer = { ...stamp(1_000), name, phone: '0900000001', note: '', debt: 0 };
  await db.customers.add(c);
  return c;
}

function mkMembership(over: Partial<Membership> = {}): Membership {
  return {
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
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('QR thẻ hội viên', () => {
  it('tạo và đọc đúng mã SBH-HV:<id>', () => {
    const payload = memberQrPayload('hv-123');
    expect(payload).toBe('SBH-HV:hv-123');
    expect(parseMemberQr(payload)).toBe('hv-123');
    expect(parseMemberQr('  SBH-HV:hv-123  ')).toBe('hv-123');
    expect(parseMemberQr('SBH-HV:')).toBeNull();
    expect(parseMemberQr('000201010212')).toBeNull();
  });
});

describe('checkIn', () => {
  it('gói buổi trừ 1 buổi và ghi usedSession = true', async () => {
    const c = await addMember();
    const ms = mkMembership({
      customerId: c.id,
      name: 'Gói 12 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 12,
      sessionsUsed: 2,
    });
    await db.memberships.add(ms);

    const ci = await checkIn(c.id, TODAY);
    expect(ci.customerId).toBe(c.id);
    expect(ci.membershipId).toBe(ms.id);
    expect(ci.usedSession).toBe(true);
    expect(ci.dayKey).toBe(TODAY);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(3);
  });

  it('ưu tiên gói buổi trước gói tháng khi có cả hai', async () => {
    const c = await addMember();
    const monthly = mkMembership({
      id: 'm-month',
      customerId: c.id,
      name: 'Gói 1 tháng',
      startDay: '2026-11-01',
      endDay: '2026-11-30',
    });
    const session = mkMembership({
      id: 'm-sess',
      customerId: c.id,
      name: 'Gói 12 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 12,
      sessionsUsed: 0,
    });
    await db.memberships.bulkAdd([monthly, session]);

    const ci = await checkIn(c.id, TODAY);
    expect(ci.membershipId).toBe('m-sess');
    expect(ci.usedSession).toBe(true);
    expect((await db.memberships.get('m-sess'))!.sessionsUsed).toBe(1);
    expect((await db.memberships.get('m-month'))!.sessionsUsed).toBe(0);
  });

  it('gói tháng không trừ buổi và ghi usedSession = false', async () => {
    const c = await addMember();
    const monthly = mkMembership({ customerId: c.id, startDay: '2026-11-01', endDay: '2026-11-30' });
    await db.memberships.add(monthly);

    const ci = await checkIn(c.id, TODAY);
    expect(ci.membershipId).toBe(monthly.id);
    expect(ci.usedSession).toBe(false);
    expect((await db.memberships.get(monthly.id))!.sessionsUsed).toBe(0);

    // Gói tháng điểm danh lần 2 trong ngày vẫn cho qua (không trừ gì)
    const ci2 = await checkIn(c.id, TODAY);
    expect(ci2.usedSession).toBe(false);
    expect(await db.checkIns.count()).toBe(2);
  });

  it('hết hạn, bảo lưu hoặc chưa có gói ném lỗi no-plan; force = true tạo lượt không có gói', async () => {
    const cNone = await addMember('Chưa có gói');
    await expect(checkIn(cNone.id, TODAY)).rejects.toMatchObject({ name: 'CheckInError', code: 'no-plan' });

    const cExp = await addMember('Hết hạn');
    await db.memberships.add(mkMembership({ customerId: cExp.id, startDay: '2026-10-01', endDay: '2026-10-31' }));
    await expect(checkIn(cExp.id, TODAY)).rejects.toBeInstanceOf(CheckInError);
    await expect(checkIn(cExp.id, TODAY)).rejects.toMatchObject({ code: 'no-plan' });

    const cPaused = await addMember('Bảo lưu');
    await db.memberships.add(
      mkMembership({ customerId: cPaused.id, startDay: '2026-11-01', endDay: '2026-11-30', pausedFrom: '2026-11-15' }),
    );
    await expect(checkIn(cPaused.id, TODAY)).rejects.toMatchObject({ code: 'no-plan' });

    const forced = await checkIn(cExp.id, TODAY, { force: true });
    expect(forced.customerId).toBe(cExp.id);
    expect(forced.membershipId).toBeUndefined();
    expect(forced.usedSession).toBe(false);
    expect(forced.dayKey).toBe(TODAY);
  });

  it('điểm danh lần 2 trong ngày bằng gói buổi ném lỗi already-today; force = true vẫn trừ thêm buổi', async () => {
    const c = await addMember();
    const sess = mkMembership({
      customerId: c.id,
      name: 'Gói 10 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 10,
      sessionsUsed: 0,
    });
    await db.memberships.add(sess);

    await checkIn(c.id, TODAY);
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(1);

    await expect(checkIn(c.id, TODAY)).rejects.toMatchObject({ name: 'CheckInError', code: 'already-today' });
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(1);

    const ci2 = await checkIn(c.id, TODAY, { force: true });
    expect(ci2.usedSession).toBe(true);
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(2);
  });
});

describe('undoCheckIn', () => {
  it('hoàn buổi và xóa mềm lượt điểm danh trong ngày; từ chối lượt ngày khác', async () => {
    const c = await addMember();
    const sess = mkMembership({
      customerId: c.id,
      name: 'Gói 10 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 10,
      sessionsUsed: 0,
    });
    await db.memberships.add(sess);

    const ci = await checkIn(c.id, TODAY);
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(1);

    // Không cho huỷ khi đã qua ngày khác
    await expect(undoCheckIn(ci.id, '2026-11-20')).rejects.toThrow();
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(1);
    expect((await db.checkIns.get(ci.id))!.deletedAt).toBeUndefined();

    // Huỷ trong cùng ngày: xóa mềm và hoàn 1 buổi
    await undoCheckIn(ci.id, TODAY);
    expect(typeof (await db.checkIns.get(ci.id))!.deletedAt).toBe('number');
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(0);

    // Sau khi huỷ, điểm danh lại hôm nay không báo already-today
    const ciAgain = await checkIn(c.id, TODAY);
    expect(ciAgain.usedSession).toBe(true);
    expect((await db.memberships.get(sess.id))!.sessionsUsed).toBe(1);
  });
});

describe('gói tháng ưu tiên hơn vé ngày', () => {
  it('có cả vé ngày hôm nay và gói tháng thì điểm danh dùng gói tháng', async () => {
    const c = await addMember();
    await db.memberships.bulkAdd([
      mkMembership({ id: 've', customerId: c.id, startDay: TODAY, endDay: TODAY, days: 1, name: 'Vé ngày' }),
      mkMembership({ id: 'thang', customerId: c.id, startDay: TODAY, endDay: '2026-12-18' }),
    ]);
    const ci = await checkIn(c.id, TODAY);
    expect(ci.membershipId).toBe('thang');
  });

  it('vé ngày không bảo lưu được', async () => {
    const { applyPause } = await import('./membership');
    expect(() => applyPause(mkMembership({ startDay: TODAY, endDay: TODAY, days: 1 }), TODAY, 1)).toThrow();
  });
});

describe('checkIn bỏ qua gói PT', () => {
  it('hội viên chỉ có gói PT → checkIn ném lỗi no-plan và không trừ buổi PT', async () => {
    const c = await addMember('Anh PT');
    const pt = mkMembership({
      id: 'm-pt',
      customerId: c.id,
      name: 'Gói PT 12 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 12,
      sessionsUsed: 0,
      pt: true,
      trainerId: 'pt-1',
    });
    await db.memberships.add(pt);

    await expect(checkIn(c.id, TODAY)).rejects.toMatchObject({ name: 'CheckInError', code: 'no-plan' });
    expect((await db.memberships.get(pt.id))!.sessionsUsed).toBe(0);

    const forced = await checkIn(c.id, TODAY, { force: true });
    expect(forced.membershipId).toBeUndefined();
    expect(forced.usedSession).toBe(false);
    expect((await db.memberships.get(pt.id))!.sessionsUsed).toBe(0);
  });

  it('có cả gói tháng và gói PT → checkIn dùng gói tháng, không trừ buổi gói PT', async () => {
    const c = await addMember('Anh Hai Gói');
    const monthly = mkMembership({ id: 'm-thang', customerId: c.id, startDay: '2026-11-01', endDay: '2026-11-30' });
    const pt = mkMembership({
      id: 'm-pt',
      customerId: c.id,
      name: 'Gói PT 12 buổi',
      startDay: '2026-11-01',
      endDay: '2026-12-31',
      sessionsTotal: 12,
      sessionsUsed: 0,
      pt: true,
      trainerId: 'pt-1',
    });
    await db.memberships.bulkAdd([monthly, pt]);

    const ci = await checkIn(c.id, TODAY);
    expect(ci.membershipId).toBe('m-thang');
    expect(ci.usedSession).toBe(false);
    expect((await db.memberships.get('m-pt'))!.sessionsUsed).toBe(0);
  });
});
