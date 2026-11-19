import { beforeEach, describe, expect, it } from 'vitest';
import {
  db,
  defaultSettings,
  expenseCategoriesOf,
  type CashEntry,
  type Category,
  type CheckIn,
  type DebtEntry,
  type Order,
  type OrderItem,
  type Product,
} from '../db/schema';
import { monthRange, monthReport, summarizeGymActivity, summarizeMonth } from './report';
import { dayKey, stamp } from './util';

function makeCategory(name: string, sortOrder = 0): Category {
  return { ...stamp(1_000), name, sortOrder };
}

function makeProduct(over: Partial<Product> = {}): Product {
  return {
    ...stamp(1_000),
    name: 'Món thử',
    price: 50_000,
    cost: 20_000,
    unit: 'cái',
    trackStock: false,
    stock: 0,
    lowStock: 0,
    sortOrder: 0,
    modifierGroupIds: [],
    ...over,
  };
}

function makeOrder(over: Partial<Order> & { paidAt?: number } = {}): Order {
  const at = over.paidAt ?? new Date(2026, 10, 15, 10, 0, 0, 0).getTime();
  return {
    ...stamp(at),
    code: '1511-001',
    dayKey: dayKey(at),
    status: 'paid',
    items: [],
    subtotal: 0,
    discount: 0,
    total: 0,
    paymentMethod: 'cash',
    paidAt: at,
    ...over,
  };
}

const line = (p: Product, qty: number): OrderItem => ({
  id: stamp().id,
  productId: p.id,
  name: p.name,
  price: p.price,
  cost: p.cost,
  qty,
  modifiers: [],
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('monthReport', () => {
  it('tính đúng doanh thu theo nhóm, chuyển khoản, thu nợ, chi theo loại (trong/ngoài két, cũ), thu khác, lãi thực và chặn biên tháng', async () => {
    const catPlan = makeCategory('Gói tập', 0);
    const catDrink = makeCategory('Đồ uống', 1);
    await db.categories.bulkAdd([catPlan, catDrink]);

    const pPlan = makeProduct({ name: 'Gói 1 tháng', categoryId: catPlan.id, price: 300_000, cost: 0 });
    const pDrink = makeProduct({ name: 'Nước điện giải', categoryId: catDrink.id, price: 20_000, cost: 8_000 });
    await db.products.bulkAdd([pPlan, pDrink]);

    const { from, to } = monthRange('2026-11');
    const prevMonthEnd = from - 1; // 2026-10-31 23:59:59.999
    const nextMonthStart = to + 1; // 2026-12-01 00:00:00.000
    const midMonth = new Date(2026, 10, 10, 14, 0, 0, 0).getTime();

    // Đơn hợp lệ trong tháng 11/2026:
    // 1) Tiền mặt đầu tháng (mốc biên `from`): 1 Gói tập (300k, vốn 0) + 2 Đồ uống (40k, vốn 16k) = 340k
    const oCash = makeOrder({
      code: '0111-001',
      paidAt: from,
      items: [line(pPlan, 1), line(pDrink, 2)],
      subtotal: 340_000,
      total: 340_000,
      paymentMethod: 'cash',
    });
    // 2) Chuyển khoản cuối tháng (mốc biên `to`): 1 Gói tập (300k, vốn 0) + 3 Đồ uống (60k, vốn 24k) = 360k
    const oTransfer = makeOrder({
      code: '3011-001',
      paidAt: to,
      items: [line(pPlan, 1), line(pDrink, 3)],
      subtotal: 360_000,
      total: 360_000,
      paymentMethod: 'transfer',
    });
    // 3) Đơn bị huỷ trong tháng -> không tính
    const oCancelled = makeOrder({
      code: '1011-002',
      paidAt: midMonth,
      status: 'cancelled',
      cancelledAt: midMonth + 1_000,
      items: [line(pPlan, 2)],
      subtotal: 600_000,
      total: 600_000,
      paymentMethod: 'cash',
    });
    // 4) Đơn cuối tháng trước (from - 1) và đầu tháng sau (to + 1) -> không lọt vào
    const oPrev = makeOrder({
      code: '3110-999',
      paidAt: prevMonthEnd,
      items: [line(pPlan, 1)],
      subtotal: 300_000,
      total: 300_000,
      paymentMethod: 'cash',
    });
    const oNext = makeOrder({
      code: '0112-001',
      paidAt: nextMonthStart,
      items: [line(pDrink, 5)],
      subtotal: 100_000,
      total: 100_000,
      paymentMethod: 'transfer',
    });
    await db.orders.bulkAdd([oCash, oTransfer, oCancelled, oPrev, oNext]);

    // Thu nợ trong tháng: +150.000; hoàn nợ do huỷ đơn (có orderId) -> bỏ qua; thu nợ ngoài tháng -> bỏ qua
    const debts: DebtEntry[] = [
      { ...stamp(midMonth), customerId: 'c1', amount: -150_000, note: 'Thu nợ', at: midMonth },
      { ...stamp(midMonth), customerId: 'c1', amount: -300_000, orderId: oCancelled.id, note: 'Huỷ đơn', at: midMonth },
      { ...stamp(prevMonthEnd), customerId: 'c1', amount: -90_000, note: 'Tháng trước', at: prevMonthEnd },
      { ...stamp(nextMonthStart), customerId: 'c1', amount: -90_000, note: 'Tháng sau', at: nextMonthStart },
    ];
    await db.debtEntries.bulkAdd(debts);

    // Thu chi khác:
    // - Chi điện 500.000 (ngoài két)
    // - Chi nước 120.000 (từ két)
    // - Chi cũ không có loại và không có paidFrom: 80.000 (vào "Khác", từ két)
    // - Thu khác: 50.000
    // - Khoản ngoài tháng / đã xoá mềm -> bỏ qua
    const cash: CashEntry[] = [
      {
        ...stamp(midMonth),
        type: 'out',
        amount: 500_000,
        note: 'Tiền điện T11',
        category: 'Tiền điện',
        paidFrom: 'outside',
        at: midMonth,
      },
      {
        ...stamp(midMonth + 100),
        type: 'out',
        amount: 120_000,
        note: 'Tiền nước',
        category: 'Tiền nước',
        paidFrom: 'drawer',
        at: midMonth + 100,
      },
      {
        ...stamp(midMonth + 200),
        type: 'out',
        amount: 80_000,
        note: 'Chi lặt vặt',
        at: midMonth + 200,
      },
      {
        ...stamp(midMonth + 300),
        type: 'in',
        amount: 50_000,
        note: 'Bán ve chai',
        at: midMonth + 300,
      },
      {
        ...stamp(midMonth + 400),
        type: 'out',
        amount: 999_000,
        note: 'Đã xoá',
        category: 'Sửa chữa',
        at: midMonth + 400,
        deletedAt: midMonth + 500,
      },
      {
        ...stamp(prevMonthEnd),
        type: 'out',
        amount: 200_000,
        note: 'Tháng trước',
        category: 'Tiền điện',
        at: prevMonthEnd,
      },
      {
        ...stamp(nextMonthStart),
        type: 'in',
        amount: 200_000,
        note: 'Tháng sau',
        at: nextMonthStart,
      },
    ];
    await db.cashEntries.bulkAdd(cash);

    const r = await monthReport('2026-11');

    // Tổng doanh thu = 340.000 + 360.000 = 700.000 (Gói tập 600k, Đồ uống 100k)
    // Giá vốn = 0 + 5 * 8.000 = 40.000 -> Lãi gộp = 660.000
    // Chi phí = 500.000 + 120.000 + 80.000 = 700.000 (ngoài két 500k, từ két 200k)
    // Thu khác = 50.000
    // Lãi thực = 660.000 - 700.000 + 50.000 = 10.000
    expect(r.month).toBe('2026-11');
    expect(r.orderCount).toBe(2);
    expect(r.revenue).toBe(700_000);
    expect(r.cost).toBe(40_000);
    expect(r.grossProfit).toBe(660_000);
    expect(r.byMethod).toEqual({ cash: 340_000, transfer: 360_000, debt: 0 });
    expect(r.debtCollected).toBe(150_000);
    expect(r.byCategory).toEqual([
      { categoryId: catPlan.id, name: 'Gói tập', revenue: 600_000, cost: 0, qty: 2 },
      { categoryId: catDrink.id, name: 'Đồ uống', revenue: 100_000, cost: 40_000, qty: 5 },
    ]);
    expect(r.expensesByCategory).toEqual([
      { category: 'Tiền điện', amount: 500_000, drawer: 0, outside: 500_000 },
      { category: 'Tiền nước', amount: 120_000, drawer: 120_000, outside: 0 },
      { category: 'Khác', amount: 80_000, drawer: 80_000, outside: 0 },
    ]);
    expect(r.totalExpenses).toBe(700_000);
    expect(r.drawerExpenses).toBe(200_000);
    expect(r.outsideExpenses).toBe(500_000);
    expect(r.cashIn).toBe(50_000);
    expect(r.netProfit).toBe(10_000);
  });

  it('phân bổ giảm giá đều về tổng doanh thu theo nhóm và gom món không có nhóm vào Khác', () => {
    const cat = makeCategory('Cà phê');
    const p1 = makeProduct({ name: 'Cà phê sữa', categoryId: cat.id, price: 60_000, cost: 20_000 });
    const p2 = makeProduct({ name: 'Món lẻ', categoryId: undefined, price: 40_000, cost: 10_000 });
    const at = new Date(2026, 10, 5, 9, 0, 0, 0).getTime();
    const order = makeOrder({
      paidAt: at,
      items: [line(p1, 1), line(p2, 1)],
      subtotal: 100_000,
      discount: 10_000,
      total: 90_000,
    });

    const r = summarizeMonth('2026-11', {
      orders: [order],
      products: [p1, p2],
      categories: [cat],
      debtEntries: [],
      cashEntries: [],
    });

    expect(r.revenue).toBe(90_000);
    expect(r.byCategory.reduce((s, c) => s + c.revenue, 0)).toBe(90_000);
    expect(r.byCategory).toEqual([
      { categoryId: cat.id, name: 'Cà phê', revenue: 54_000, cost: 20_000, qty: 1 },
      { name: 'Khác', revenue: 36_000, cost: 10_000, qty: 1 },
    ]);
  });

  it('expenseCategoriesOf trả đúng mặc định theo loại hình và ưu tiên danh sách tự đặt', () => {
    const base = defaultSettings();
    expect(expenseCategoriesOf({ businessType: 'cart', expenseCategories: undefined })).toEqual([
      'Tiền điện',
      'Tiền nước',
      'Mặt bằng',
      'Lương nhân viên',
      'Mua đồ dùng',
      'Internet',
      'Sửa chữa',
      'Khác',
    ]);
    expect(expenseCategoriesOf({ businessType: 'gym', expenseCategories: undefined })).toContain('Sửa máy tập');
    expect(expenseCategoriesOf({ ...base, expenseCategories: ['Tiền điện', 'Khác'] })).toEqual(['Tiền điện', 'Khác']);
    expect(() => monthRange('2026-13')).toThrow();
  });
});

describe('summarizeGymActivity', () => {
  it('đếm đúng lượt tập và vé ngày bán được, bỏ qua bản ghi đã xóa mềm / đơn huỷ / ngoài khoảng', () => {
    const dayPass = makeProduct({ name: 'Vé tập 1 ngày', price: 30_000, cost: 0, plan: { months: 0, days: 1 } });
    const monthPlan = makeProduct({ name: 'Gói 1 tháng', price: 300_000, cost: 0, plan: { months: 1 } });

    const from = new Date(2026, 10, 19, 0, 0, 0, 0).getTime();
    const to = new Date(2026, 10, 19, 23, 59, 59, 999).getTime();
    const mid = new Date(2026, 10, 19, 10, 0, 0, 0).getTime();

    const checkIns: CheckIn[] = [
      { ...stamp(mid), customerId: 'c1', usedSession: false, dayKey: '2026-11-19', at: mid },
      { ...stamp(mid + 10), customerId: 'c2', usedSession: true, dayKey: '2026-11-19', at: mid + 10 },
      { ...stamp(mid + 20), customerId: 'c3', usedSession: false, dayKey: '2026-11-19', at: mid + 20, deletedAt: mid + 30 },
      { ...stamp(from - 1), customerId: 'c4', usedSession: false, dayKey: '2026-11-18', at: from - 1 },
    ];

    const orders: Order[] = [
      makeOrder({
        paidAt: mid,
        items: [line(dayPass, 2), line(monthPlan, 1)],
        subtotal: 360_000,
        total: 360_000,
      }),
      makeOrder({
        paidAt: mid + 50,
        status: 'cancelled',
        items: [line(dayPass, 1)],
        subtotal: 30_000,
        total: 30_000,
      }),
      makeOrder({
        paidAt: from - 1,
        items: [line(dayPass, 3)],
        subtotal: 90_000,
        total: 90_000,
      }),
    ];

    const r = summarizeGymActivity({ checkIns, orders, products: [dayPass, monthPlan], from, to });
    expect(r).toEqual({ checkInCount: 2, dayPassQty: 2, dayPassRevenue: 60_000 });
  });
});
