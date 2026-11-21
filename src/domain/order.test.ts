import { beforeEach, describe, expect, it } from 'vitest';
import { db, type Customer, type OrderItem, type Product } from '../db/schema';
import { addDays, planEndDay } from './membership';
import { addOrderLine, calcTotals, cancelOrder, payOrder, sameLine, saveOpenOrder, splitLineWithNote } from './order';
import { dayKey, stamp } from './util';

const mkItem = (over: Partial<OrderItem> = {}): OrderItem => ({
  id: 'line-1',
  productId: 'p-1',
  name: 'Cà phê sữa',
  price: 25_000,
  cost: 10_000,
  qty: 1,
  modifiers: [{ name: 'Vừa', price: 5_000 }],
  ...over,
});

describe('sameLine', () => {
  it('khớp khi cùng món, cùng modifier, ghi chú chỉ khác khoảng trắng và hoa thường', () => {
    const a = mkItem({ note: 'Ít đá' });
    const b = mkItem({ id: 'line-2', note: '  ít đá  ' });
    expect(sameLine(a, b)).toBe(true);
  });

  it('coi ghi chú rỗng, toàn khoảng trắng và undefined là giống nhau', () => {
    expect(sameLine(mkItem({ note: undefined }), mkItem({ note: '' }))).toBe(true);
    expect(sameLine(mkItem({ note: '' }), mkItem({ note: '   ' }))).toBe(true);
  });

  it('khác món, khác modifier hoặc khác ghi chú thì trả về false', () => {
    expect(sameLine(mkItem({ note: 'Ít đá' }), mkItem({ note: 'Không đá' }))).toBe(false);
    expect(sameLine(mkItem({ productId: 'p-1' }), mkItem({ productId: 'p-2' }))).toBe(false);
    expect(
      sameLine(
        mkItem({ modifiers: [{ name: 'Vừa', price: 5_000 }] }),
        mkItem({ modifiers: [{ name: 'Lớn', price: 10_000 }] }),
      ),
    ).toBe(false);
  });
});

describe('addOrderLine', () => {
  it('cùng món cùng size khác ghi chú tạo 2 dòng riêng; thêm lại ghi chú cũ thì cộng dồn', () => {
    let seq = 0;
    const nextId = () => `id-${++seq}`;
    const base = {
      productId: 'p-1',
      name: 'Cà phê sữa',
      price: 25_000,
      cost: 10_000,
      qty: 1,
      modifiers: [{ name: 'Vừa', price: 5_000 }],
    };

    let items = addOrderLine([], { ...base, note: 'Ít đá' }, nextId);
    items = addOrderLine(items, { ...base, note: 'Không đá' }, nextId);
    expect(items).toHaveLength(2);
    expect(items.map((i) => [i.qty, i.note])).toEqual([
      [1, 'Ít đá'],
      [1, 'Không đá'],
    ]);

    items = addOrderLine(items, { ...base, note: '  ít đá ' }, nextId);
    expect(items).toHaveLength(2);
    expect(items[0].qty).toBe(2);
    expect(items[0].note).toBe('Ít đá');
    expect(items[1].qty).toBe(1);
  });

  it('chuẩn hóa ghi chú toàn khoảng trắng thành undefined và gộp vào dòng không ghi chú', () => {
    let items = addOrderLine([], mkItem({ note: '   ' }), () => 'id-1');
    expect(items[0].note).toBeUndefined();

    items = addOrderLine(items, mkItem({ note: undefined, qty: 2 }), () => 'id-2');
    expect(items).toHaveLength(1);
    expect(items[0].qty).toBe(3);
  });
});

describe('splitLineWithNote', () => {
  it('tách 1 ly từ dòng 2 ly giữ tổng tiền và tạo id mới', () => {
    const start = [mkItem({ id: 'line-1', qty: 2, note: 'Ít đá' })];
    const next = splitLineWithNote(start, 'line-1', 'Không đá', () => 'line-2');

    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({ id: 'line-1', qty: 1, note: 'Ít đá', sentQty: 0 });
    expect(next[1]).toMatchObject({ id: 'line-2', qty: 1, note: 'Không đá', sentQty: 0 });
    expect(calcTotals(next, 0)).toEqual(calcTotals(start, 0));
  });

  it('giữ đúng sentQty khi tách dòng đã báo bếp một phần hoặc toàn bộ', () => {
    const fullSent = [mkItem({ id: 'a', qty: 2, sentQty: 2, note: 'Ít đá' })];
    const r1 = splitLineWithNote(fullSent, 'a', 'Không đá', () => 'b');
    expect(r1[0].qty).toBe(1);
    expect(r1[0].sentQty).toBe(1);
    expect(r1[1].qty).toBe(1);
    expect(r1[1].sentQty).toBe(1);

    const partial3Sent2 = [mkItem({ id: 'a', qty: 3, sentQty: 2, note: 'Ít đá' })];
    const r2 = splitLineWithNote(partial3Sent2, 'a', 'Không đá', () => 'b');
    expect(r2[0].qty).toBe(2);
    expect(r2[0].sentQty).toBe(2);
    expect(r2[1].qty).toBe(1);
    expect(r2[1].sentQty).toBe(0);

    const partial3Sent1 = [mkItem({ id: 'a', qty: 3, sentQty: 1, note: 'Ít đá' })];
    const r3 = splitLineWithNote(partial3Sent1, 'a', 'Không đá', () => 'b');
    expect(r3[0].qty).toBe(2);
    expect(r3[0].sentQty).toBe(1);
    expect(r3[1].qty).toBe(1);
    expect(r3[1].sentQty).toBe(0);
  });

  it('sau khi tách, trùng dòng khác chưa báo bếp thì gộp; đã báo bếp thì để riêng', () => {
    const withUnsent = [
      mkItem({ id: 'a', qty: 2, note: 'Ít đá' }),
      mkItem({ id: 'b', qty: 1, note: 'Không đá' }),
    ];
    const merged = splitLineWithNote(withUnsent, 'a', '  không đá ', () => 'new-id');
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ id: 'a', qty: 1, note: 'Ít đá' });
    expect(merged[1]).toMatchObject({ id: 'b', qty: 2, note: 'Không đá' });

    const withSent = [
      mkItem({ id: 'a', qty: 2, note: 'Ít đá' }),
      mkItem({ id: 'b', qty: 1, sentQty: 1, note: 'Không đá' }),
    ];
    const separate = splitLineWithNote(withSent, 'a', 'Không đá', () => 'new-id');
    expect(separate).toHaveLength(3);
    expect(separate.map((i) => [i.id, i.qty, i.note, i.sentQty ?? 0])).toEqual([
      ['a', 1, 'Ít đá', 0],
      ['new-id', 1, 'Không đá', 0],
      ['b', 1, 'Không đá', 1],
    ]);
  });

  it('không tách khi ghi chú không đổi hoặc không tìm thấy id', () => {
    const start = [mkItem({ id: 'a', qty: 2, note: 'Ít đá' })];
    expect(splitLineWithNote(start, 'a', ' ít đá ')).toBe(start);
    expect(splitLineWithNote(start, 'khong-co', 'Không đá')).toBe(start);
  });
});

describe('đơn hàng gói tập', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  async function addProduct(over: Partial<Product> = {}): Promise<Product> {
    const p: Product = {
      ...stamp(),
      name: 'Gói 1 tháng',
      price: 300_000,
      cost: 0,
      unit: 'gói',
      trackStock: false,
      stock: 0,
      lowStock: 0,
      sortOrder: 0,
      modifierGroupIds: [],
      plan: { months: 1 },
      ...over,
    };
    await db.products.add(p);
    return p;
  }

  async function addCustomer(name = 'Anh Minh'): Promise<Customer> {
    const c: Customer = { ...stamp(), name, phone: '0900000001', note: '', debt: 0, level: 'Sinh viên' };
    await db.customers.add(c);
    return c;
  }

  const lineOf = (p: Product, qty = 1, over: Partial<OrderItem> = {}): OrderItem => ({
    id: stamp().id,
    productId: p.id,
    name: p.name,
    price: p.price,
    cost: p.cost,
    qty,
    modifiers: [],
    ...over,
  });

  it('thanh toán đơn có gói + hội viên tạo membership đúng số tháng × qty và nối tiếp gói cũ', async () => {
    const c = await addCustomer();
    const p1 = await addProduct({ name: 'Gói 1 tháng', price: 300_000, plan: { months: 1 } });
    const p3 = await addProduct({ name: 'Gói 3 tháng', price: 800_000, plan: { months: 3 } });
    const ps = await addProduct({
      name: 'Gói 12 buổi',
      price: 250_000,
      plan: { months: 2, sessions: 12 },
    });

    const o1 = await payOrder(
      {
        items: [lineOf(p1, 2, { name: 'Gói 1 tháng · Sinh viên', price: 255_000 })],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
    );
    const today = dayKey(o1.paidAt!);
    const m1List = await db.memberships.where('orderId').equals(o1.id).toArray();
    expect(m1List).toHaveLength(1);
    expect(m1List[0]).toMatchObject({
      customerId: c.id,
      productId: p1.id,
      orderId: o1.id,
      name: 'Gói 1 tháng · Sinh viên',
      startDay: today,
      endDay: planEndDay(today, 2),
      sessionsUsed: 0,
      pausedDays: 0,
    });
    expect(m1List[0].sessionsTotal).toBeUndefined();

    // Mua nối tiếp 1 gói 3 tháng: bắt đầu từ ngày sau endDay của gói cũ
    const o2 = await payOrder(
      {
        items: [lineOf(p3, 1, { name: 'Gói 3 tháng · Sinh viên', price: 680_000 })],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'transfer' },
    );
    const m2List = await db.memberships.where('orderId').equals(o2.id).toArray();
    expect(m2List).toHaveLength(1);
    const expectedStart2 = addDays(m1List[0].endDay, 1);
    expect(m2List[0].startDay).toBe(expectedStart2);
    expect(m2List[0].endDay).toBe(planEndDay(expectedStart2, 3));

    // Gói theo buổi luôn bắt đầu từ hôm nay và nhân sessions * qty
    const o3 = await payOrder(
      {
        items: [lineOf(ps, 2, { name: 'Gói 12 buổi · Sinh viên', price: 213_000 })],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
    );
    const m3List = await db.memberships.where('orderId').equals(o3.id).toArray();
    expect(m3List).toHaveLength(1);
    expect(m3List[0]).toMatchObject({
      startDay: dayKey(o3.paidAt!),
      endDay: planEndDay(dayKey(o3.paidAt!), 4),
      sessionsTotal: 24,
      sessionsUsed: 0,
    });
  });

  it('hai dòng gói tháng trong cùng một đơn nối tiếp nhau', async () => {
    const c = await addCustomer();
    const p1 = await addProduct({ name: 'Gói 1 tháng', plan: { months: 1 } });
    const p3 = await addProduct({ name: 'Gói 3 tháng', price: 800_000, plan: { months: 3 } });

    const o = await payOrder(
      {
        items: [lineOf(p1, 1), lineOf(p3, 1)],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
    );
    const today = dayKey(o.paidAt!);
    const created = (await db.memberships.where('orderId').equals(o.id).toArray()).sort((a, b) =>
      a.startDay.localeCompare(b.startDay),
    );
    expect(created).toHaveLength(2);
    expect(created[0].startDay).toBe(today);
    expect(created[0].endDay).toBe(planEndDay(today, 1));
    expect(created[1].startDay).toBe(addDays(created[0].endDay, 1));
    expect(created[1].endDay).toBe(planEndDay(created[1].startDay, 3));
  });

  it('đơn có gói không có khách báo lỗi và không ghi đơn, kho, nợ, membership', async () => {
    const drink = await addProduct({
      name: 'Nước suối',
      price: 10_000,
      cost: 5_000,
      unit: 'chai',
      trackStock: true,
      stock: 10,
      plan: undefined,
    });
    const plan = await addProduct({ name: 'Gói 1 tháng', plan: { months: 1 } });

    await expect(
      payOrder({ items: [lineOf(drink, 2), lineOf(plan, 1)], discount: 0 }, { method: 'cash' }),
    ).rejects.toThrow('Gói tập cần chọn hội viên');

    expect(await db.orders.count()).toBe(0);
    expect(await db.stockMovements.count()).toBe(0);
    expect((await db.products.get(drink.id))!.stock).toBe(10);
    expect(await db.debtEntries.count()).toBe(0);
    expect(await db.memberships.count()).toBe(0);
  });

  it('huỷ đơn đã thanh toán đặt cancelledAt cho membership, hoàn kho và hoàn nợ', async () => {
    const c = await addCustomer();
    const drink = await addProduct({
      name: 'Nước suối',
      price: 10_000,
      cost: 5_000,
      unit: 'chai',
      trackStock: true,
      stock: 10,
      plan: undefined,
    });
    const plan = await addProduct({ name: 'Gói 1 tháng', price: 300_000, plan: { months: 1 } });

    const o = await payOrder(
      {
        items: [lineOf(drink, 1), lineOf(plan, 1)],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'debt' },
    );
    expect((await db.products.get(drink.id))!.stock).toBe(9);
    expect((await db.customers.get(c.id))!.debt).toBe(310_000);
    expect(await db.memberships.count()).toBe(1);

    await cancelOrder(o.id);
    const ms = await db.memberships.where('orderId').equals(o.id).toArray();
    expect(ms).toHaveLength(1);
    expect(typeof ms[0].cancelledAt).toBe('number');
    expect((await db.orders.get(o.id))!.status).toBe('cancelled');
    expect((await db.products.get(drink.id))!.stock).toBe(10);
    expect((await db.customers.get(c.id))!.debt).toBe(0);
  });

  it('huỷ đơn gói tháng giữ nguyên lịch sử tới tập bằng gói đó', async () => {
    const c = await addCustomer();
    const plan = await addProduct({ name: 'Gói 1 tháng', price: 300_000, plan: { months: 1 } });
    const o = await payOrder(
      { items: [lineOf(plan, 1)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'cash', cashReceived: 300_000 },
    );
    const m = (await db.memberships.where('orderId').equals(o.id).first())!;
    await db.checkIns.add({ ...stamp(1), customerId: c.id, membershipId: m.id, usedSession: false, dayKey: '2026-11-19', at: 1 });
    await cancelOrder(o.id);
    const cis = await db.checkIns.toArray();
    expect(cis).toHaveLength(1);
    expect(cis[0].deletedAt).toBeUndefined();
  });

  it('lưu đơn chờ không tạo membership; chỉ tạo khi thanh toán', async () => {
    const c = await addCustomer();
    const plan = await addProduct({ name: 'Gói 1 tháng', plan: { months: 1 } });

    const open = await saveOpenOrder({
      items: [lineOf(plan, 1)],
      discount: 0,
      customerId: c.id,
      customerName: c.name,
    });
    expect(open.status).toBe('open');
    expect(await db.memberships.count()).toBe(0);

    await payOrder(
      { id: open.id, items: open.items, discount: 0, customerId: c.id, customerName: c.name },
      { method: 'cash' },
    );
    expect(await db.memberships.count()).toBe(1);
  });

  it('vé ngày không chọn hội viên tạo đơn bình thường, không tạo membership/checkIn', async () => {
    const dayTicket = await addProduct({
      name: 'Vé tập 1 ngày',
      price: 30_000,
      unit: 'vé',
      plan: { months: 0, days: 1 },
    });

    const o = await payOrder({ items: [lineOf(dayTicket, 1)], discount: 0 }, { method: 'cash' });
    expect(o.status).toBe('paid');
    expect(o.total).toBe(30_000);
    expect(await db.memberships.count()).toBe(0);
    expect(await db.checkIns.count()).toBe(0);
  });

  it('vé ngày có hội viên tạo membership + checkIn cùng transaction; huỷ đơn thì huỷ gói và xoá mềm checkIn', async () => {
    const c = await addCustomer();
    const dayTicket = await addProduct({
      name: 'Vé tập 1 ngày',
      price: 30_000,
      unit: 'vé',
      plan: { months: 0, days: 1 },
    });

    const o = await payOrder(
      {
        items: [lineOf(dayTicket, 1, { name: 'Vé tập 1 ngày · Sinh viên', price: 25_000, level: 'Sinh viên' })],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
    );
    const today = dayKey(o.paidAt!);
    const ms = await db.memberships.where('orderId').equals(o.id).toArray();
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({
      customerId: c.id,
      startDay: today,
      endDay: today,
      days: 1,
      sessionsUsed: 0,
    });

    const cis = await db.checkIns.where('membershipId').equals(ms[0].id).toArray();
    expect(cis).toHaveLength(1);
    expect(cis[0]).toMatchObject({
      customerId: c.id,
      membershipId: ms[0].id,
      usedSession: false,
      dayKey: today,
    });

    await cancelOrder(o.id);
    const msAfter = await db.memberships.get(ms[0].id);
    const ciAfter = await db.checkIns.get(cis[0].id);
    expect(typeof msAfter?.cancelledAt).toBe('number');
    expect(typeof ciAfter?.deletedAt).toBe('number');
  });

  it('ghi cấp cho hội viên chưa có cấp khi mua gói có cấp, không ghi đè khi đã có cấp', async () => {
    const plan = await addProduct({
      name: 'Gói 1 tháng',
      price: 300_000,
      plan: { months: 1, levelPrices: { Thường: 300_000, 'Sinh viên': 255_000, VIP: 390_000 } },
    });

    const noLevel: Customer = { ...stamp(), name: 'Chị Hoa', phone: '0900000002', note: '', debt: 0 };
    const hasLevel: Customer = {
      ...stamp(),
      name: 'Anh Hùng',
      phone: '0900000003',
      note: '',
      debt: 0,
      level: 'Thường',
    };
    await db.customers.bulkAdd([noLevel, hasLevel]);

    await payOrder(
      {
        items: [lineOf(plan, 1, { name: 'Gói 1 tháng · VIP', price: 390_000, level: 'VIP' })],
        discount: 0,
        customerId: noLevel.id,
        customerName: noLevel.name,
      },
      { method: 'cash' },
    );
    expect((await db.customers.get(noLevel.id))!.level).toBe('VIP');

    await payOrder(
      {
        items: [lineOf(plan, 1, { name: 'Gói 1 tháng · Sinh viên', price: 255_000, level: 'Sinh viên' })],
        discount: 0,
        customerId: hasLevel.id,
        customerName: hasLevel.name,
      },
      { method: 'cash' },
    );
    expect((await db.customers.get(hasLevel.id))!.level).toBe('Thường');
  });

  it('bán gói PT tạo membership có pt: true và đúng trainerId; huỷ đơn đặt cancelledAt', async () => {
    const c = await addCustomer('Chị Vy');
    const ptPlan = await addProduct({
      name: 'Gói PT 12 buổi',
      price: 2_400_000,
      plan: { months: 2, sessions: 12, pt: true },
    });

    const o = await payOrder(
      {
        items: [lineOf(ptPlan, 1, { trainerId: 'pt-hung' })],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'transfer' },
    );

    const ms = await db.memberships.where('orderId').equals(o.id).toArray();
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({
      customerId: c.id,
      productId: ptPlan.id,
      orderId: o.id,
      sessionsTotal: 12,
      sessionsUsed: 0,
      pt: true,
      trainerId: 'pt-hung',
    });

    // Bán gói PT không chọn PT vẫn hợp lệ (trainerId undefined)
    const oNoPt = await payOrder(
      {
        items: [lineOf(ptPlan, 1)],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
    );
    const msNoPt = await db.memberships.where('orderId').equals(oNoPt.id).toArray();
    expect(msNoPt[0].pt).toBe(true);
    expect(msNoPt[0].trainerId).toBeUndefined();

    // Hai dòng cùng gói PT nhưng khác trainerId không bị gộp thành 1 dòng
    expect(sameLine(mkItem({ trainerId: 'pt-1' }), mkItem({ trainerId: 'pt-2' }))).toBe(false);

    await cancelOrder(o.id);
    expect(typeof (await db.memberships.get(ms[0].id))?.cancelledAt).toBe('number');
  });

  it('cho phép truyền ngày bắt đầu riêng (opts.startDay) khi bán gói cho hội viên mới', async () => {
    const c = await addCustomer('Anh Khang');
    const p = await addProduct({
      name: 'Gói 3 tháng',
      price: 800_000,
      plan: { months: 3 },
    });

    const o = await payOrder(
      {
        items: [lineOf(p, 1)],
        discount: 0,
        customerId: c.id,
        customerName: c.name,
      },
      { method: 'cash' },
      { startDay: '2026-12-01' },
    );

    const ms = await db.memberships.where('orderId').equals(o.id).toArray();
    expect(ms).toHaveLength(1);
    expect(ms[0].startDay).toBe('2026-12-01');
    expect(ms[0].endDay).toBe(planEndDay('2026-12-01', 3));
  });
});
