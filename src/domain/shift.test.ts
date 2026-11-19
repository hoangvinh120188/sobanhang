import { beforeEach, describe, expect, it } from 'vitest';
import { parseBackup, restoreBackup } from '../backup/backup';
import {
  db,
  defaultSettings,
  type CashEntry,
  type DebtEntry,
  type Order,
  type OrderItem,
  type Product,
} from '../db/schema';
import { collectDebt } from './debt';
import { cancelOrder, payOrder, saveOpenOrder } from './order';
import {
  closeShift,
  getOpenShift,
  listClosedShifts,
  openShift,
  shiftCashOutDetails,
  shiftSummary,
  summarize,
  summarizeShiftCashOut,
} from './shift';
import { stamp } from './util';

function makeOrder(over: Partial<Order> = {}): Order {
  const base = stamp(1_000);
  return {
    ...base,
    code: '1711-001',
    dayKey: '2026-11-17',
    status: 'paid',
    items: [],
    subtotal: 25_000,
    discount: 0,
    total: 25_000,
    paymentMethod: 'cash',
    paidAt: 1_500,
    ...over,
  };
}

function makeDebt(over: Partial<DebtEntry> = {}): DebtEntry {
  return {
    ...stamp(1_000),
    customerId: 'c1',
    amount: -10_000,
    note: 'Thu nợ',
    at: 1_500,
    ...over,
  };
}

function makeCash(over: Partial<CashEntry> = {}): CashEntry {
  return {
    ...stamp(1_000),
    type: 'in',
    amount: 5_000,
    note: '',
    at: 1_500,
    ...over,
  };
}

async function addProduct(over: Partial<Product> = {}): Promise<Product> {
  const p: Product = {
    ...stamp(),
    name: 'Bánh mì thịt',
    price: 25_000,
    cost: 12_000,
    unit: 'ổ',
    trackStock: false,
    stock: 0,
    lowStock: 0,
    sortOrder: 0,
    modifierGroupIds: [],
    ...over,
  };
  await db.products.add(p);
  return p;
}

const item = (p: Product, qty: number): OrderItem => ({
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

describe('summarize ca bán', () => {
  it('tính đúng các loại đơn, thu nợ, thu chi và bỏ qua bản ghi ngoài khoảng / huỷ / xoá mềm', () => {
    const range = { from: 1_000, to: 2_000 };
    const orders: Order[] = [
      makeOrder({ total: 25_000, paymentMethod: 'cash', paidAt: 1_000 }), // đúng biên đầu
      makeOrder({ total: 15_000, paymentMethod: 'cash', paidAt: 2_000 }), // đúng biên cuối
      makeOrder({ total: 50_000, paymentMethod: 'transfer', paidAt: 1_200 }),
      makeOrder({ total: 80_000, paymentMethod: 'debt', paidAt: 1_300 }),
      makeOrder({ status: 'cancelled', total: 30_000, paymentMethod: 'cash', paidAt: 1_400 }),
      makeOrder({ status: 'open', total: 40_000, paymentMethod: undefined, paidAt: undefined }),
      makeOrder({ total: 99_000, paymentMethod: 'cash', paidAt: 999 }), // trước khoảng
      makeOrder({ total: 99_000, paymentMethod: 'cash', paidAt: 2_001 }), // sau khoảng
      makeOrder({ total: 70_000, paymentMethod: 'cash', paidAt: 1_500, deletedAt: 1_600 }), // xoá mềm
    ];

    const debtEntries: DebtEntry[] = [
      makeDebt({ amount: -30_000, at: 1_100 }), // thu nợ qua collectDebt
      makeDebt({ amount: -80_000, orderId: 'o-cancel', at: 1_200 }), // hoàn nợ khi huỷ đơn -> bỏ qua
      makeDebt({ amount: 80_000, orderId: 'o-debt', at: 1_300 }), // ghi nợ mới -> bỏ qua
      makeDebt({ amount: -20_000, at: 500 }), // ngoài khoảng
      makeDebt({ amount: -20_000, at: 1_500, deletedAt: 1_600 }), // xoá mềm
    ];

    const cashEntries: CashEntry[] = [
      makeCash({ type: 'in', amount: 20_000, at: 1_200 }),
      makeCash({ type: 'out', amount: 10_000, at: 1_800 }),
      makeCash({ type: 'in', amount: 50_000, at: 2_500 }), // ngoài khoảng
      makeCash({ type: 'out', amount: 50_000, at: 1_500, deletedAt: 1_600 }), // xoá mềm
    ];

    const s = summarize({ openingCash: 200_000, orders, debtEntries, cashEntries }, range);
    expect(s).toEqual({
      cashSales: 40_000,
      transferSales: 50_000,
      debtCollected: 30_000,
      cashIn: 20_000,
      cashOut: 10_000,
      cashRefunds: 0,
      expectedCash: 280_000,
      orderCount: 4,
    });
  });

  it('tính đúng ví dụ mở ca 200k, bán 25k tiền mặt, chi 10k -> 215k', () => {
    const s = summarize(
      {
        openingCash: 200_000,
        orders: [makeOrder({ total: 25_000, paymentMethod: 'cash', paidAt: 1_500 })],
        debtEntries: [],
        cashEntries: [makeCash({ type: 'out', amount: 10_000, at: 1_600 })],
      },
      { from: 1_000, to: 2_000 },
    );
    expect(s.expectedCash).toBe(215_000);
    expect(210_000 - s.expectedCash).toBe(-5_000);
  });
});

describe('huỷ đơn tiền mặt của ca trước', () => {
  it('trừ tiền trả lại khách khỏi két ca đang mở, đơn huỷ cùng ca thì không trừ thêm', () => {
    const range = { from: 1_000, to: 2_000 };
    const s = summarize(
      {
        openingCash: 100_000,
        orders: [
          // bán ca trước, huỷ trong ca này -> trả lại 30k
          makeOrder({ total: 30_000, status: 'cancelled', paidAt: 500, cancelledAt: 1_500 }),
          // bán và huỷ cùng ca -> không tính bán, không tính trả lại
          makeOrder({ total: 40_000, status: 'cancelled', paidAt: 1_200, cancelledAt: 1_300 }),
          // chuyển khoản ca trước, huỷ ca này -> không đụng két
          makeOrder({ total: 50_000, status: 'cancelled', paymentMethod: 'transfer', paidAt: 500, cancelledAt: 1_500 }),
          // gộp đơn (chưa thanh toán) -> bỏ qua
          makeOrder({ total: 60_000, status: 'cancelled', paymentMethod: undefined, paidAt: undefined, cancelledAt: 1_500, mergedInto: 'x' }),
          // huỷ sau khi chốt -> không thuộc ca này
          makeOrder({ total: 70_000, status: 'cancelled', paidAt: 500, cancelledAt: 2_500 }),
        ],
        debtEntries: [],
        cashEntries: [],
      },
      range,
    );
    expect(s.cashRefunds).toBe(30_000);
    expect(s.cashSales).toBe(0);
    expect(s.expectedCash).toBe(70_000);
  });

  it('đọc từ DB: huỷ đơn tiền mặt ca trước làm giảm tiền phải có', async () => {
    await db.settings.put(defaultSettings());
    const product: Product = {
      ...stamp(1),
      name: 'Bánh mì',
      price: 20_000,
      cost: 0,
      stock: 0,
      lowStock: 0,
      categoryId: '',
      modifierGroupIds: [],
    } as unknown as Product;
    await db.products.put(product);
    const item: OrderItem = { id: 'i1', productId: product.id, name: 'Bánh mì', price: 20_000, cost: 0, qty: 1, modifiers: [] };
    const sold = await payOrder({ items: [item], discount: 0 }, { method: 'cash', cashReceived: 20_000 });
    await new Promise((r) => setTimeout(r, 5));
    const shift = await openShift(100_000);
    await new Promise((r) => setTimeout(r, 5));
    await cancelOrder(sold.id);
    const s = await shiftSummary(shift);
    expect(s.cashRefunds).toBe(20_000);
    expect(s.expectedCash).toBe(80_000);
  });
});

describe('mở và chốt ca với DB', () => {
  it('mở ca được với tiền >= 0, mở lần hai khi chưa chốt sẽ báo lỗi', async () => {
    expect(await getOpenShift()).toBeUndefined();

    await expect(openShift(-1_000)).rejects.toThrow();
    await expect(openShift(12.5)).rejects.toThrow();

    const s = await openShift(200_000);
    expect(s.openingCash).toBe(200_000);
    expect(s.closedAt).toBeUndefined();
    expect((await getOpenShift())?.id).toBe(s.id);

    await expect(openShift(0)).rejects.toThrow('Đang có ca chưa chốt');
  });

  it('chốt ca lưu đúng summary, ghi chú và không cho chốt lại lần hai', async () => {
    const p = await addProduct({ price: 25_000 });
    const c = { ...stamp(), name: 'Anh Bình', phone: '0900000001', note: '', debt: 50_000 };
    await db.customers.add(c);
    // Tạo đơn trước lúc mở ca để chắc chắn không bị tính vào ca
    const oldAt = Date.now() - 60_000;
    await db.orders.add(makeOrder({ id: 'old-order', paidAt: oldAt, createdAt: oldAt, updatedAt: oldAt, total: 99_000 }));

    const shift = await openShift(200_000);
    await payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'cash' }); // +25k
    await payOrder({ items: [item(p, 2)], discount: 0 }, { method: 'transfer' }); // 50k chuyển khoản
    const toCancel = await payOrder(
      { items: [item(p, 1)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'debt' },
    );
    await cancelOrder(toCancel.id); // huỷ đơn nợ tạo debtEntry có orderId -> không tính thu nợ
    await saveOpenOrder({ items: [item(p, 3)], discount: 0 }); // đơn chờ -> bỏ qua
    await collectDebt(c.id, 15_000); // thu nợ mặt +15k
    const now = Date.now();
    await db.cashEntries.add({ ...stamp(now), type: 'out', amount: 10_000, note: 'Mua đá', at: now }); // -10k

    const live = await shiftSummary(shift);
    expect(live).toEqual({
      cashSales: 25_000,
      transferSales: 50_000,
      debtCollected: 15_000,
      cashIn: 0,
      cashOut: 10_000,
      cashRefunds: 0,
      expectedCash: 230_000,
      orderCount: 2,
    });

    await expect(closeShift(shift.id, -5)).rejects.toThrow();
    const closed = await closeShift(shift.id, 225_000, '  Thiếu 5.000đ  ');
    expect(closed.closedAt).toBeTypeOf('number');
    expect(closed.countedCash).toBe(225_000);
    expect(closed.note).toBe('Thiếu 5.000đ');
    expect(closed.summary).toEqual(live);
    expect(await getOpenShift()).toBeUndefined();

    const stored = await db.shifts.get(shift.id);
    expect(stored?.summary).toEqual(live);
    expect(stored?.countedCash).toBe(225_000);

    await expect(closeShift(shift.id, 225_000)).rejects.toThrow('Ca này đã chốt');

    // Chốt xong thì mở được ca mới
    const next = await openShift(0);
    expect(next.openingCash).toBe(0);
    const closedList = await listClosedShifts();
    expect(closedList.map((x) => x.id)).toEqual([shift.id]);
  });

  it('khôi phục được file sao lưu bản 1 không có bảng shifts', async () => {
    const shift = await openShift(200_000);
    await closeShift(shift.id, 200_000);
    expect(await db.shifts.count()).toBe(1);

    const legacyBackup = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 1,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [{ ...defaultSettings(), shopName: 'Tiệm cũ', onboarded: true }],
        categories: [],
        products: [],
        modifierGroups: [],
        diningTables: [],
        orders: [],
        customers: [],
        debtEntries: [],
        purchases: [],
        stockMovements: [],
        cashEntries: [],
      },
    });

    const parsed = parseBackup(legacyBackup);
    await restoreBackup(parsed);

    expect(await db.shifts.count()).toBe(0);
    expect((await db.settings.get('main'))?.shopName).toBe('Tiệm cũ');
  });
});

describe('chi ngoài két, chi theo loại và tên người trực', () => {
  it('chi outside không trừ vào tiền phải có; chi không có paidFrom vẫn trừ như cũ', () => {
    const range = { from: 1_000, to: 2_000 };
    const s = summarize(
      {
        openingCash: 200_000,
        orders: [makeOrder({ total: 100_000, paymentMethod: 'cash', paidAt: 1_500 })],
        debtEntries: [],
        cashEntries: [
          makeCash({ type: 'out', amount: 500_000, category: 'Tiền điện', paidFrom: 'outside', at: 1_200 }),
          makeCash({ type: 'out', amount: 20_000, category: 'Tiền nước', paidFrom: 'drawer', at: 1_300 }),
          makeCash({ type: 'out', amount: 15_000, note: 'Chi cũ không có paidFrom', at: 1_400 }),
        ],
      },
      range,
    );
    expect(s.cashOut).toBe(35_000);
    expect(s.expectedCash).toBe(265_000);
  });

  it('summarizeShiftCashOut gom chi từ két theo loại, bỏ qua outside và bản ghi cũ vào Khác', () => {
    const range = { from: 1_000, to: 2_000 };
    const details = summarizeShiftCashOut(
      [
        makeCash({ type: 'out', amount: 500_000, category: 'Tiền điện', paidFrom: 'outside', at: 1_100 }),
        makeCash({ type: 'out', amount: 30_000, category: 'Tiền nước', paidFrom: 'drawer', at: 1_200 }),
        makeCash({ type: 'out', amount: 20_000, category: 'Tiền nước', at: 1_300 }),
        makeCash({ type: 'out', amount: 15_000, at: 1_400 }),
        makeCash({ type: 'in', amount: 40_000, at: 1_450 }),
        makeCash({ type: 'out', amount: 99_000, category: 'Sửa chữa', at: 1_500, deletedAt: 1_600 }),
      ],
      range,
    );
    expect(details.outsideTotal).toBe(500_000);
    expect(details.byCategory).toEqual([
      { category: 'Tiền nước', amount: 50_000 },
      { category: 'Khác', amount: 15_000 },
    ]);
  });

  it('mở ca lưu tên người trực và chốt ca với DB không trừ chi outside', async () => {
    const p = await addProduct({ price: 100_000 });
    const shift = await openShift(200_000, '  Lan  ');
    expect(shift.staffName).toBe('Lan');

    await payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'cash' });
    const now = Date.now();
    await db.cashEntries.add({
      ...stamp(now),
      type: 'out',
      amount: 500_000,
      note: 'Đóng tiền điện',
      category: 'Tiền điện',
      paidFrom: 'outside',
      at: now,
    });
    await db.cashEntries.add({
      ...stamp(now),
      type: 'out',
      amount: 30_000,
      note: 'Mua nước',
      category: 'Tiền nước',
      paidFrom: 'drawer',
      at: now,
    });

    const closed = await closeShift(shift.id, 270_000);
    expect(closed.staffName).toBe('Lan');
    expect(closed.summary?.cashOut).toBe(30_000);
    expect(closed.summary?.expectedCash).toBe(270_000);

    const details = await shiftCashOutDetails(closed);
    expect(details).toEqual({
      byCategory: [{ category: 'Tiền nước', amount: 30_000 }],
      outsideTotal: 500_000,
    });
  });
});
