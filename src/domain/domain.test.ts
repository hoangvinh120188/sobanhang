import { beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, parseBackup, restoreBackup } from '../backup/backup';
import { db, defaultSettings, MODULE_PRESETS, type OrderItem, type Product } from '../db/schema';
import { seedSampleData } from '../db/seed';
import { collectDebt } from './debt';
import { cashSuggestions, fmt, parseMoney } from './money';
import { calcTotals, cancelOrder, payOrder, saveOpenOrder } from './order';
import { summarize } from './report';
import { openShift } from './shift';
import { adjustStock, createPurchase } from './stock';
import { stamp, stripDiacritics } from './util';
import { buildVietQR, crc16, sanitizeMemo } from './vietqr';

async function addProduct(over: Partial<Product> = {}): Promise<Product> {
  const p: Product = {
    ...stamp(),
    name: 'Bánh mì thịt',
    price: 25_000,
    cost: 12_000,
    unit: 'ổ',
    trackStock: true,
    stock: 10,
    lowStock: 0,
    sortOrder: 0,
    modifierGroupIds: [],
    ...over,
  };
  await db.products.add(p);
  return p;
}

async function addCustomer(name = 'Chị Lan') {
  const c = { ...stamp(), name, phone: '', note: '', debt: 0 };
  await db.customers.add(c);
  return c;
}

const item = (p: Product, qty: number, modifiers: OrderItem['modifiers'] = []): OrderItem => ({
  id: stamp().id,
  productId: p.id,
  name: p.name,
  price: p.price,
  cost: p.cost,
  qty,
  modifiers,
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('money', () => {
  it('định dạng và đọc số tiền', () => {
    expect(fmt(25000)).toBe('25.000');
    expect(parseMoney('25.000đ')).toBe(25000);
    expect(parseMoney('')).toBe(0);
  });
  it('gợi ý tiền khách đưa', () => {
    expect(cashSuggestions(35_000)).toEqual([35_000, 40_000, 50_000, 100_000, 200_000]);
  });
});

describe('calcTotals', () => {
  it('cộng tùy chọn và giới hạn giảm giá', async () => {
    const p = await addProduct();
    const items = [item(p, 2, [{ name: 'Thêm trứng', price: 5_000 }])];
    expect(calcTotals(items, 10_000)).toEqual({ subtotal: 60_000, discount: 10_000, total: 50_000 });
    expect(calcTotals(items, 999_999).total).toBe(0);
    expect(calcTotals(items, -5).discount).toBe(0);
  });
});

describe('đơn hàng', () => {
  it('thanh toán trừ kho, đánh mã theo ngày', async () => {
    const p = await addProduct();
    const o1 = await payOrder({ items: [item(p, 3)], discount: 0 }, { method: 'cash', cashReceived: 100_000 });
    const o2 = await payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'transfer' });
    expect(o1.status).toBe('paid');
    expect(o1.total).toBe(75_000);
    expect(o1.code.endsWith('-001')).toBe(true);
    expect(o2.code.endsWith('-002')).toBe(true);
    expect((await db.products.get(p.id))!.stock).toBe(6);
    expect(await db.stockMovements.count()).toBe(2);
  });

  it('không trừ kho với món không theo dõi tồn', async () => {
    const p = await addProduct({ trackStock: false, stock: 0 });
    await payOrder({ items: [item(p, 2)], discount: 0 }, { method: 'cash' });
    expect((await db.products.get(p.id))!.stock).toBe(0);
    expect(await db.stockMovements.count()).toBe(0);
  });

  it('đơn chờ chưa trừ kho, sửa được rồi mới thanh toán', async () => {
    const p = await addProduct();
    const open = await saveOpenOrder({ items: [item(p, 1)], discount: 0, tableName: 'Bàn 1' });
    expect(open.status).toBe('open');
    expect((await db.products.get(p.id))!.stock).toBe(10);

    const paid = await payOrder({ id: open.id, items: [item(p, 4)], discount: 0 }, { method: 'cash' });
    expect(paid.id).toBe(open.id);
    expect(paid.code).toBe(open.code);
    expect(await db.orders.count()).toBe(1);
    expect((await db.products.get(p.id))!.stock).toBe(6);
    await expect(saveOpenOrder({ id: open.id, items: [item(p, 1)], discount: 0 })).rejects.toThrow();
  });

  it('bán ghi nợ, huỷ đơn thì hoàn kho và hoàn nợ', async () => {
    const p = await addProduct();
    const c = await addCustomer();
    await expect(payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'debt' })).rejects.toThrow();
    expect(await db.orders.count()).toBe(0);

    const o = await payOrder(
      { items: [item(p, 2)], discount: 0, customerId: c.id, customerName: c.name },
      { method: 'debt' },
    );
    expect((await db.customers.get(c.id))!.debt).toBe(50_000);

    await collectDebt(c.id, 20_000);
    expect((await db.customers.get(c.id))!.debt).toBe(30_000);

    await cancelOrder(o.id);
    expect((await db.orders.get(o.id))!.status).toBe('cancelled');
    expect((await db.products.get(p.id))!.stock).toBe(10);
    expect((await db.customers.get(c.id))!.debt).toBe(-20_000);

    const entries = await db.debtEntries.where('customerId').equals(c.id).toArray();
    expect(entries.reduce((s, e) => s + e.amount, 0)).toBe(-20_000);

    await cancelOrder(o.id); // huỷ lần hai không làm gì
    expect((await db.products.get(p.id))!.stock).toBe(10);
  });
});

describe('kho', () => {
  it('nhập hàng cộng tồn và tính giá vốn bình quân', async () => {
    const p = await addProduct({ stock: 10, cost: 10_000 });
    await createPurchase({
      supplierName: 'Lò bánh',
      items: [{ productId: p.id, name: p.name, qty: 30, cost: 14_000 }],
    });
    const after = (await db.products.get(p.id))!;
    expect(after.stock).toBe(40);
    expect(after.cost).toBe(13_000);
  });

  it('kiểm kê ghi phần chênh lệch', async () => {
    const p = await addProduct({ stock: 10 });
    await adjustStock(p.id, 7);
    expect((await db.products.get(p.id))!.stock).toBe(7);
    const moves = await db.stockMovements.toArray();
    expect(moves).toHaveLength(1);
    expect(moves[0].qty).toBe(-3);
    expect(moves[0].type).toBe('adjust');
  });
});

describe('báo cáo', () => {
  it('chỉ tính đơn đã thanh toán', async () => {
    const p = await addProduct();
    await payOrder({ items: [item(p, 2)], discount: 5_000 }, { method: 'cash' });
    await payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'transfer' });
    const cancelled = await payOrder({ items: [item(p, 1)], discount: 0 }, { method: 'cash' });
    await cancelOrder(cancelled.id);
    await saveOpenOrder({ items: [item(p, 5)], discount: 0 });

    const s = summarize(await db.orders.toArray());
    expect(s.orderCount).toBe(2);
    expect(s.revenue).toBe(70_000);
    expect(s.cost).toBe(36_000);
    expect(s.profit).toBe(34_000);
    expect(s.byMethod).toEqual({ cash: 45_000, transfer: 25_000, debt: 0 });
    expect(s.top[0]).toEqual({ name: p.name, qty: 3, revenue: 75_000 });
    expect(s.byDay).toHaveLength(1);
  });
});

describe('VietQR', () => {
  it('CRC16 đúng giá trị kiểm tra chuẩn', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
  it('bỏ dấu nội dung chuyển khoản', () => {
    expect(stripDiacritics('Đơn hàng số một')).toBe('Don hang so mot');
    expect(sanitizeMemo('Đơn 1111-003 (cà phê)')).toBe('Don 1111 003 ca phe');
  });
  it('sinh chuỗi đúng cấu trúc EMVCo', () => {
    const s = buildVietQR({ bin: '970436', accountNo: '0123456789', amount: 45_000, memo: 'Don 1111-003' });
    expect(s.startsWith('000201010212')).toBe(true);
    expect(s).toContain('38540010A000000727012400069704360110012345678902' + '08QRIBFTTA');
    expect(s).toContain('5303704540545000' + '5802VN');
    expect(s).toContain('62160812Don 1111 003');
    expect(s.slice(-8, -4)).toBe('6304');
    expect(crc16(s.slice(0, -4))).toBe(s.slice(-4));

    const fixed = buildVietQR({ bin: '970436', accountNo: '0123456789' });
    expect(fixed.startsWith('000201010211')).toBe(true);
    expect(fixed).not.toContain('5405');
  });
});

describe('sao lưu', () => {
  it('xuất rồi khôi phục cho lại đúng dữ liệu', async () => {
    await db.settings.put({ ...defaultSettings(), shopName: 'Tiệm thử', onboarded: true });
    const p = await addProduct();
    const c = await addCustomer();
    await payOrder({ items: [item(p, 2)], discount: 0, customerId: c.id }, { method: 'debt' });

    const before = await exportBackup();
    const file = parseBackup(JSON.stringify(before));

    await db.delete();
    await db.open();
    expect(await db.orders.count()).toBe(0);

    await restoreBackup(file);
    const after = await exportBackup();
    expect(after.data).toEqual(before.data);
  });

  it('từ chối file lạ', () => {
    expect(() => parseBackup('không phải json')).toThrow();
    expect(() => parseBackup('{"app":"khac","data":{}}')).toThrow();
    expect(() => parseBackup('{"app":"quanly-shop","schemaVersion":99,"data":{}}')).toThrow();
  });

  it('khôi phục file sao lưu schemaVersion 2 không có memberships thành công', async () => {
    await db.memberships.add({
      ...stamp(),
      customerId: 'old-c',
      productId: 'old-p',
      orderId: 'old-o',
      name: 'Gói cũ',
      startDay: '2026-11-01',
      endDay: '2026-11-30',
      sessionsUsed: 0,
      pausedDays: 0,
    });
    const v2Json = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 2,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [{ ...defaultSettings(), shopName: 'Tiệm v2', onboarded: true }],
        categories: [],
        products: [],
        modifierGroups: [],
        diningTables: [],
        orders: [],
        customers: [{ ...stamp(), name: 'Chị Hoa', phone: '0900000002', note: '', debt: 0 }],
        debtEntries: [],
        purchases: [],
        stockMovements: [],
        cashEntries: [],
        shifts: [],
      },
    });
    const parsed = parseBackup(v2Json);
    await restoreBackup(parsed);
    expect((await db.settings.get('main'))?.shopName).toBe('Tiệm v2');
    expect(await db.customers.count()).toBe(1);
    expect(await db.memberships.count()).toBe(0);
  });

  it('xuất rồi khôi phục giữ nguyên memberships và dữ liệu gym', async () => {
    await db.settings.put({
      ...defaultSettings(),
      shopName: 'Gym Sức Khoẻ',
      onboarded: true,
      businessType: 'gym',
      modules: { ...MODULE_PRESETS.gym },
      memberLevels: ['Thường', 'Sinh viên', 'VIP'],
    });
    const plan = await addProduct({
      name: 'Gói 3 tháng',
      price: 800_000,
      cost: 0,
      unit: 'gói',
      trackStock: false,
      stock: 0,
      plan: { months: 3, levelPrices: { 'Sinh viên': 680_000, VIP: 1_040_000 } },
    });
    const member = {
      ...stamp(),
      name: 'Anh Tuấn',
      phone: '0900000003',
      note: '',
      debt: 0,
      level: 'Sinh viên',
      birthday: '2000-05-10',
    };
    await db.customers.add(member);
    await openShift(0);
    await payOrder(
      {
        items: [item(plan, 1)],
        discount: 0,
        customerId: member.id,
        customerName: member.name,
      },
      { method: 'cash' },
    );

    const before = await exportBackup();
    expect(before.schemaVersion).toBe(6);
    expect(before.data.memberships).toHaveLength(1);

    await db.delete();
    await db.open();
    await restoreBackup(parseBackup(JSON.stringify(before)));

    const after = await exportBackup();
    expect(after.data).toEqual(before.data);
  });

  it('khôi phục file sao lưu schemaVersion 3 không có checkIns thành công', async () => {
    await db.checkIns.add({
      ...stamp(),
      customerId: 'old-c',
      usedSession: false,
      dayKey: '2026-11-19',
      at: 1_700_000_000_000,
    });
    const v3Json = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 3,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [{ ...defaultSettings(), shopName: 'Gym v3', onboarded: true, businessType: 'gym' }],
        categories: [],
        products: [],
        modifierGroups: [],
        diningTables: [],
        orders: [],
        customers: [{ ...stamp(), name: 'Anh Bình', phone: '0900000004', note: '', debt: 0 }],
        debtEntries: [],
        purchases: [],
        stockMovements: [],
        cashEntries: [],
        shifts: [],
        memberships: [],
      },
    });
    await restoreBackup(parseBackup(v3Json));
    expect((await db.settings.get('main'))?.shopName).toBe('Gym v3');
    expect(await db.customers.count()).toBe(1);
    expect(await db.checkIns.count()).toBe(0);
  });

  it('khôi phục file sao lưu schemaVersion 4 không có trainers thành công', async () => {
    await db.trainers.add({
      ...stamp(),
      name: 'Thầy Cũ',
      phone: '0900000001',
      sessionFee: 100_000,
      active: true,
    });
    const v4Json = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 4,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [{ ...defaultSettings(), shopName: 'Gym v4', onboarded: true, businessType: 'gym' }],
        categories: [],
        products: [],
        modifierGroups: [],
        diningTables: [],
        orders: [],
        customers: [{ ...stamp(), name: 'Anh Dũng', phone: '0900000005', note: '', debt: 0 }],
        debtEntries: [],
        purchases: [],
        stockMovements: [],
        cashEntries: [],
        shifts: [],
        memberships: [],
        checkIns: [],
      },
    });
    await restoreBackup(parseBackup(v4Json));
    expect((await db.settings.get('main'))?.shopName).toBe('Gym v4');
    expect(await db.customers.count()).toBe(1);
    expect(await db.trainers.count()).toBe(0);
  });
});

describe('dữ liệu mẫu gym', () => {
  it('tạo đúng nhóm Gói tập, Đồ uống và giá theo 3 cấp độ', async () => {
    await seedSampleData('gym');
    const cats = await db.categories.orderBy('sortOrder').toArray();
    expect(cats.map((c) => c.name)).toEqual(['Gói tập', 'Đồ uống', 'Dụng cụ']);

    const products = await db.products.toArray();
    const plans = products.filter((p) => !!p.plan);
    const drinks = products.filter((p) => !p.plan);
    expect(plans).toHaveLength(7);
    expect(drinks).toHaveLength(7);
    expect(plans.every((p) => p.trackStock === false)).toBe(true);
    expect(drinks.every((p) => p.trackStock === true)).toBe(true);

    const oneMonth = plans.find((p) => p.name === 'Gói 1 tháng')!;
    expect(oneMonth.price).toBe(300_000);
    expect(oneMonth.plan).toEqual({
      months: 1,
      levelPrices: { Thường: 300_000, 'Sinh viên': 255_000, VIP: 390_000 },
    });

    const sessPlan = plans.find((p) => p.name === 'Gói 12 buổi trong 2 tháng')!;
    expect(sessPlan.plan).toEqual({
      months: 2,
      sessions: 12,
      levelPrices: { Thường: 250_000, 'Sinh viên': 213_000, VIP: 325_000 },
    });

    const ptPlan = plans.find((p) => p.name === 'Gói PT 12 buổi')!;
    expect(ptPlan.price).toBe(2_400_000);
    expect(ptPlan.plan).toEqual({
      months: 2,
      sessions: 12,
      pt: true,
      levelPrices: { Thường: 2_400_000, 'Sinh viên': 2_040_000, VIP: 3_120_000 },
    });

    const trainers = (await db.trainers.toArray()).sort((a, b) => a.sessionFee - b.sessionFee);
    expect(trainers).toHaveLength(2);
    expect(trainers[0]).toMatchObject({ name: 'Thầy Hùng', sessionFee: 100_000, active: true });
    expect(trainers[1]).toMatchObject({ name: 'Cô Mai', sessionFee: 120_000, active: true });

    const dayPass = plans.find((p) => p.name === 'Vé tập 1 ngày')!;
    expect(dayPass.price).toBe(30_000);
    expect(dayPass.plan).toEqual({
      months: 0,
      days: 1,
      levelPrices: { Thường: 30_000, 'Sinh viên': 25_000, VIP: 40_000 },
    });
  });
});
