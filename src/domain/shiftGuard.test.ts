import { beforeEach, describe, expect, it } from 'vitest';
import {
  db,
  defaultSettings,
  MODULE_PRESETS,
  type BusinessType,
  type Customer,
  type OrderItem,
  type Product,
} from '../db/schema';
import { checkIn } from './checkin';
import { collectDebt } from './debt';
import { closeHandover } from './handover';
import { cancelOrder, payOrder, saveOpenOrder } from './order';
import { closeShift, openShift } from './shift';
import { addCashEntry, assertShiftOpenForGym, NEED_OPEN_SHIFT_ERROR } from './shiftGuard';
import { payTrainerFee, recordPtSession, saveTrainer } from './trainer';
import { stamp } from './util';

async function putSettings(businessType: BusinessType): Promise<void> {
  await db.settings.put({
    ...defaultSettings(),
    onboarded: true,
    shopName: businessType === 'gym' ? 'Gym Test' : 'Cafe Test',
    businessType,
    modules: { ...MODULE_PRESETS[businessType] },
  });
}

async function addProduct(over: Partial<Product> = {}): Promise<Product> {
  const p: Product = {
    ...stamp(),
    name: 'Nước suối',
    price: 20_000,
    cost: 10_000,
    unit: 'chai',
    trackStock: true,
    stock: 10,
    lowStock: 2,
    sortOrder: 0,
    modifierGroupIds: [],
    ...over,
  };
  await db.products.add(p);
  return p;
}

async function addCustomer(debt = 50_000): Promise<Customer> {
  const c: Customer = {
    ...stamp(),
    name: 'Anh Minh',
    phone: '0900000001',
    note: '',
    debt,
  };
  await db.customers.add(c);
  return c;
}

const lineOf = (p: Product, qty = 1): OrderItem => ({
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

describe('shiftGuard — gym chưa mở ca', () => {
  beforeEach(async () => {
    await putSettings('gym');
  });

  it('assertShiftOpenForGym báo lỗi khi chưa có ca, đã chốt hết ca hoặc ca bị xóa mềm', async () => {
    await expect(assertShiftOpenForGym()).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);

    const s = await openShift(100_000);
    await expect(assertShiftOpenForGym()).resolves.toBeUndefined();

    // Xóa mềm ca đang mở -> vẫn coi như chưa có ca mở
    await db.shifts.update(s.id, { deletedAt: Date.now() });
    await expect(assertShiftOpenForGym()).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);

    const s2 = await openShift(100_000);
    await closeShift(s2.id, 100_000);
    await expect(assertShiftOpenForGym()).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);
  });

  it('chặn payOrder tiền mặt và chuyển khoản, giữ nguyên DB; cho phép ghi nợ', async () => {
    const p = await addProduct();
    const c = await addCustomer(0);

    await expect(
      payOrder(
        { items: [lineOf(p, 2)], discount: 0, customerId: c.id, customerName: c.name },
        { method: 'cash', cashReceived: 40_000 },
      ),
    ).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);

    await expect(
      payOrder(
        { items: [lineOf(p, 1)], discount: 0, customerId: c.id, customerName: c.name },
        { method: 'transfer' },
      ),
    ).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);

    expect(await db.orders.count()).toBe(0);
    expect(await db.stockMovements.count()).toBe(0);
    expect((await db.products.get(p.id))?.stock).toBe(10);

    const debtOrder = await payOrder(
      { items: [lineOf(p, 1)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'debt' },
    );
    expect(debtOrder.status).toBe('paid');
    expect(debtOrder.paymentMethod).toBe('debt');
    expect((await db.products.get(p.id))?.stock).toBe(9);
    expect((await db.customers.get(c.id))?.debt).toBe(20_000);
  });

  it('chặn collectDebt và giữ nguyên công nợ', async () => {
    const c = await addCustomer(100_000);

    await expect(collectDebt(c.id, 40_000)).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);
    expect((await db.customers.get(c.id))?.debt).toBe(100_000);
    expect(await db.debtEntries.count()).toBe(0);
  });

  it('chặn payTrainerFee từ két nhưng cho phép chủ trả ngoài', async () => {
    const trainer = await saveTrainer({
      name: 'Thầy Hùng',
      phone: '0900000002',
      sessionFee: 100_000,
      active: true,
    });

    await expect(
      payTrainerFee({
        trainerId: trainer.id,
        month: '2026-11',
        amount: 200_000,
        paidFrom: 'drawer',
      }),
    ).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);
    expect(await db.cashEntries.count()).toBe(0);

    const outside = await payTrainerFee({
      trainerId: trainer.id,
      month: '2026-11',
      amount: 200_000,
      paidFrom: 'outside',
    });
    expect(outside.paidFrom).toBe('outside');
    expect(await db.cashEntries.count()).toBe(1);
  });

  it('chặn addCashEntry loại in và out từ két (kể cả không truyền paidFrom), cho phép out chủ trả ngoài', async () => {
    await expect(addCashEntry({ type: 'in', amount: 50_000, note: 'Thu thêm' })).rejects.toThrow(
      NEED_OPEN_SHIFT_ERROR,
    );
    await expect(
      addCashEntry({ type: 'out', amount: 30_000, category: 'Mua đồ dùng', paidFrom: 'drawer' }),
    ).rejects.toThrow(NEED_OPEN_SHIFT_ERROR);
    await expect(addCashEntry({ type: 'out', amount: 30_000, category: 'Khác' })).rejects.toThrow(
      NEED_OPEN_SHIFT_ERROR,
    );
    expect(await db.cashEntries.count()).toBe(0);

    const outside = await addCashEntry({
      type: 'out',
      amount: 500_000,
      category: 'Tiền điện',
      paidFrom: 'outside',
      note: 'Đóng tiền điện',
    });
    expect(outside.paidFrom).toBe('outside');
    expect(outside.category).toBe('Tiền điện');
    expect(await db.cashEntries.count()).toBe(1);
  });

  it('không chặn lưu đơn chờ, hủy đơn, điểm danh, ghi buổi PT, chốt ca, chốt sổ', async () => {
    const p = await addProduct();
    const c = await addCustomer(0);
    const trainer = await saveTrainer({ name: 'Thầy Hùng', phone: '0900000002', sessionFee: 100_000, active: true });

    await db.memberships.bulkAdd([
      {
        ...stamp(1_000),
        customerId: c.id,
        productId: 'p-m',
        orderId: 'o-m',
        name: 'Gói 1 tháng',
        startDay: '2026-11-01',
        endDay: '2026-11-30',
        sessionsUsed: 0,
        pausedDays: 0,
      },
      {
        ...stamp(1_000),
        customerId: c.id,
        productId: 'p-pt',
        orderId: 'o-pt',
        name: 'Gói PT 12 buổi',
        startDay: '2026-11-01',
        endDay: '2026-12-31',
        sessionsTotal: 12,
        sessionsUsed: 0,
        pt: true,
        trainerId: trainer.id,
        pausedDays: 0,
      },
    ]);

    const open = await saveOpenOrder({ items: [lineOf(p, 1)], discount: 0 });
    expect(open.status).toBe('open');
    await cancelOrder(open.id);
    expect((await db.orders.get(open.id))?.status).toBe('cancelled');

    const debtOrder = await payOrder(
      { items: [lineOf(p, 1)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'debt' },
    );
    await cancelOrder(debtOrder.id);
    expect((await db.orders.get(debtOrder.id))?.status).toBe('cancelled');

    const ci = await checkIn(c.id, '2026-11-21');
    expect(ci.customerId).toBe(c.id);

    const ptCi = await recordPtSession(c.id, trainer.id, '2026-11-21');
    expect(ptCi.trainerId).toBe(trainer.id);

    const s = await openShift(100_000);
    await closeShift(s.id, 100_000);
    const h = await closeHandover({ handedCash: 50_000 });
    expect(h.keptCash).toBe(50_000);
  });
});

describe('shiftGuard — gym đã mở ca', () => {
  beforeEach(async () => {
    await putSettings('gym');
    await openShift(200_000, 'Lan');
  });

  it('cho phép tất cả thao tác thu/chi tiền mặt, chuyển khoản, ghi nợ, thu nợ, trả công PT, thu chi khác', async () => {
    const p = await addProduct();
    const c = await addCustomer(100_000);
    const trainer = await saveTrainer({ name: 'Thầy Hùng', phone: '0900000002', sessionFee: 100_000, active: true });

    const oCash = await payOrder(
      { items: [lineOf(p, 1)], discount: 0 },
      { method: 'cash', cashReceived: 20_000 },
    );
    const oTransfer = await payOrder({ items: [lineOf(p, 1)], discount: 0 }, { method: 'transfer' });
    const oDebt = await payOrder(
      { items: [lineOf(p, 1)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'debt' },
    );
    expect(oCash.status).toBe('paid');
    expect(oTransfer.status).toBe('paid');
    expect(oDebt.status).toBe('paid');

    await collectDebt(c.id, 50_000);
    expect((await db.customers.get(c.id))?.debt).toBe(70_000);

    const ptDrawer = await payTrainerFee({
      trainerId: trainer.id,
      month: '2026-11',
      amount: 100_000,
      paidFrom: 'drawer',
    });
    const ptOutside = await payTrainerFee({
      trainerId: trainer.id,
      month: '2026-11',
      amount: 50_000,
      paidFrom: 'outside',
    });
    expect(ptDrawer.paidFrom).toBe('drawer');
    expect(ptOutside.paidFrom).toBe('outside');

    const cashIn = await addCashEntry({ type: 'in', amount: 30_000, note: 'Thu thêm' });
    const cashOutDrawer = await addCashEntry({
      type: 'out',
      amount: 15_000,
      category: 'Mua đồ dùng',
      paidFrom: 'drawer',
    });
    const cashOutOutside = await addCashEntry({
      type: 'out',
      amount: 200_000,
      category: 'Tiền điện',
      paidFrom: 'outside',
    });

    expect(cashIn.type).toBe('in');
    expect(cashOutDrawer.paidFrom).toBe('drawer');
    expect(cashOutOutside.paidFrom).toBe('outside');
    expect(await db.cashEntries.count()).toBe(5);
  });
});

describe('shiftGuard — loại hình khác gym', () => {
  it('cafe chưa mở ca vẫn payOrder tiền mặt, collectDebt, payTrainerFee và addCashEntry bình thường', async () => {
    await putSettings('cafe');
    const p = await addProduct({ trackStock: false });
    const c = await addCustomer(50_000);
    const trainer = await saveTrainer({ name: 'Thầy Hùng', phone: '0900000002', sessionFee: 100_000, active: true });

    const order = await payOrder(
      { items: [lineOf(p, 1)], discount: 0 },
      { method: 'cash', cashReceived: 20_000 },
    );
    expect(order.status).toBe('paid');

    await collectDebt(c.id, 20_000);
    expect((await db.customers.get(c.id))?.debt).toBe(30_000);

    const pt = await payTrainerFee({
      trainerId: trainer.id,
      month: '2026-11',
      amount: 100_000,
      paidFrom: 'drawer',
    });
    expect(pt.amount).toBe(100_000);

    const cashIn = await addCashEntry({ type: 'in', amount: 40_000, note: 'Thu khác' });
    const cashOut = await addCashEntry({ type: 'out', amount: 15_000, category: 'Khác', paidFrom: 'drawer' });
    expect(cashIn.amount).toBe(40_000);
    expect(cashOut.amount).toBe(15_000);
  });
});
