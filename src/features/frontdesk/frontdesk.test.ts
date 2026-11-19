import { describe, expect, it } from 'vitest';
import type { Customer, Membership, Product } from '../../db/schema';
import { memberSummary } from '../../domain/membership';
import { stamp } from '../../domain/util';
import { buildPlanOrderItem, canShowCheckIn, dueMembersList, filterMembers, pickDefaultLevel } from './frontdesk';

const TODAY = '2026-11-19';

const mkCustomer = (over: Partial<Customer> = {}): Customer => ({
  ...stamp(1_000),
  name: 'Nguyễn Văn An',
  phone: '0900000001',
  note: '',
  debt: 0,
  ...over,
});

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

const mkProduct = (over: Partial<Product> = {}): Product => ({
  ...stamp(1_000),
  name: 'Vé tập 1 ngày',
  price: 30_000,
  cost: 0,
  unit: 'vé',
  trackStock: false,
  stock: 0,
  lowStock: 0,
  sortOrder: 0,
  modifierGroupIds: [],
  plan: { months: 0, days: 1, levelPrices: { Thường: 30_000, 'Sinh viên': 25_000, VIP: 40_000 } },
  ...over,
});

describe('filterMembers', () => {
  it('tìm không dấu theo tên, theo SĐT và theo mã QR SBH-HV:<id>', () => {
    const c1 = mkCustomer({ id: 'hv-1', name: 'Trần Thị Bình', phone: '0900 000 001' });
    const c2 = mkCustomer({ id: 'hv-2', name: 'Lê Minh Cường', phone: '0900000002' });
    const c3 = mkCustomer({ id: 'hv-3', name: 'Đã xóa', phone: '0900000003', deletedAt: 2_000 });

    expect(filterMembers([c1, c2, c3], 'binh').map((c) => c.id)).toEqual(['hv-1']);
    expect(filterMembers([c1, c2, c3], '0900000001').map((c) => c.id)).toEqual(['hv-1']);
    expect(filterMembers([c1, c2, c3], 'SBH-HV:hv-2').map((c) => c.id)).toEqual(['hv-2']);
  });
});

describe('dueMembersList', () => {
  it('lọc đúng hội viên sắp hết (bỏ qua vé ngày, bảo lưu, hết hạn) và sắp xếp gấp nhất lên đầu', () => {
    const cSoon = mkCustomer({ id: 'c-soon', name: 'Anh A' });
    const cLater = mkCustomer({ id: 'c-later', name: 'Chị B' });
    const cDay = mkCustomer({ id: 'c-day', name: 'Khách Vé Ngày' });
    const cExpired = mkCustomer({ id: 'c-exp', name: 'Anh Hết Hạn' });

    const memberships: Membership[] = [
      mkMembership({ customerId: 'c-later', startDay: '2026-10-25', endDay: '2026-11-24' }),
      mkMembership({ customerId: 'c-soon', startDay: '2026-10-21', endDay: '2026-11-20' }),
      mkMembership({ customerId: 'c-day', startDay: TODAY, endDay: TODAY, days: 1 }),
      mkMembership({ customerId: 'c-exp', startDay: '2026-10-01', endDay: '2026-10-31' }),
    ];

    const list = dueMembersList([cLater, cSoon, cDay, cExpired], memberships, TODAY);
    expect(list.map((x) => x.customer.id)).toEqual(['c-soon', 'c-later']);
    expect(list[0].daysRemaining).toBe(2);
    expect(list[0].nextPayDay).toBe('2026-11-21');
    expect(list[1].nextPayDay).toBe('2026-11-25');
  });
});

describe('canShowCheckIn', () => {
  it('tắt điểm danh thì ẩn với hội viên chỉ có gói tháng/ngày/chưa có gói, vẫn hiện với gói buổi', () => {
    const monthly = [mkMembership({ startDay: '2026-11-01', endDay: '2026-11-30' })];
    const dayPass = [mkMembership({ startDay: TODAY, endDay: TODAY, days: 1 })];
    const sessionActive = [mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', sessionsTotal: 12 })];
    const sessionWithMonthly = [...monthly, ...sessionActive];

    expect(canShowCheckIn([], memberSummary([], TODAY), TODAY, false)).toBe(false);
    expect(canShowCheckIn(monthly, memberSummary(monthly, TODAY), TODAY, false)).toBe(false);
    expect(canShowCheckIn(dayPass, memberSummary(dayPass, TODAY), TODAY, false)).toBe(false);
    expect(canShowCheckIn(sessionActive, memberSummary(sessionActive, TODAY), TODAY, false)).toBe(true);
    expect(canShowCheckIn(sessionWithMonthly, memberSummary(sessionWithMonthly, TODAY), TODAY, false)).toBe(true);
    expect(canShowCheckIn(monthly, memberSummary(monthly, TODAY), TODAY, true)).toBe(true);

    const ptOnly = [mkMembership({ startDay: '2026-11-01', endDay: '2026-12-31', sessionsTotal: 12, pt: true })];
    expect(canShowCheckIn(ptOnly, memberSummary(ptOnly, TODAY), TODAY, false)).toBe(false);
  });
});

describe('buildPlanOrderItem & pickDefaultLevel', () => {
  it('lấy đúng cấp mặc định và tính giá gói theo cấp', () => {
    const levels = ['Thường', 'Sinh viên', 'VIP'];
    expect(pickDefaultLevel({ level: 'Sinh viên' }, levels)).toBe('Sinh viên');
    expect(pickDefaultLevel({ level: undefined }, levels)).toBe('Thường');
    expect(pickDefaultLevel({ level: 'Khác' }, levels)).toBe('Thường');
    expect(pickDefaultLevel({ level: 'VIP' }, [])).toBeUndefined();

    const dayPass = mkProduct();
    expect(buildPlanOrderItem(dayPass, 'Sinh viên', 'pt-1')).toMatchObject({
      productId: dayPass.id,
      name: 'Vé tập 1 ngày · Sinh viên',
      price: 25_000,
      qty: 1,
      level: 'Sinh viên',
    });
    expect(buildPlanOrderItem(dayPass, 'Sinh viên', 'pt-1').trainerId).toBeUndefined();
    expect(buildPlanOrderItem(dayPass)).toMatchObject({
      name: 'Vé tập 1 ngày',
      price: 30_000,
      qty: 1,
    });
    expect(buildPlanOrderItem(dayPass).level).toBeUndefined();

    const ptPlan = mkProduct({
      name: 'Gói PT 12 buổi',
      price: 2_400_000,
      plan: { months: 2, sessions: 12, pt: true },
    });
    expect(buildPlanOrderItem(ptPlan, 'Thường', 'pt-hung')).toMatchObject({
      productId: ptPlan.id,
      name: 'Gói PT 12 buổi · Thường',
      price: 2_400_000,
      qty: 1,
      level: 'Thường',
      trainerId: 'pt-hung',
    });
  });
});
