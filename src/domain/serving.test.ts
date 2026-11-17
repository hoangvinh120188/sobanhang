import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseBackup, restoreBackup } from '../backup/backup';
import { listWaitingOrders } from '../db/hooks';
import { BUSINESS_LABELS, db, defaultSettings, MODULE_PRESETS, type OrderItem } from '../db/schema';
import { cancelOrder, payOrder, saveOpenOrder } from './order';
import { markServed, orderNumber } from './serving';
import { kitchenLines } from './table';
import { stamp } from './util';

const item = (name: string, qty: number, price = 20_000): OrderItem => ({
  id: stamp().id,
  productId: 'p-' + name,
  name,
  price,
  cost: 8_000,
  qty,
  modifiers: [],
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('cấu hình gọi số', () => {
  it('chỉnh preset quán cafe sang gọi số mặc định', () => {
    expect(MODULE_PRESETS.cafe).toEqual({
      tables: false,
      callNumber: true,
      modifiers: true,
      stock: false,
      barcode: false,
      debt: false,
    });
    expect(MODULE_PRESETS.cart.callNumber).toBe(false);
    expect(MODULE_PRESETS.retail.callNumber).toBe(false);
    expect(BUSINESS_LABELS.cafe).toBe('Quán cafe, quán ăn');
  });
});

describe('orderNumber', () => {
  it('tách phần số sau dấu gạch trong mã đơn', () => {
    expect(orderNumber({ code: '1711-001' })).toBe(1);
    expect(orderNumber({ code: '1711-012' })).toBe(12);
    expect(orderNumber({ code: '0811-120' })).toBe(120);
    expect(orderNumber({ code: 'khac' })).toBe(0);
  });
});

describe('payOrder với serving', () => {
  it('có serving: gán waiting và đánh dấu đã báo bếp toàn bộ món', async () => {
    const o = await payOrder(
      { items: [item('Cà phê sữa', 2), item('Bánh mì', 1)], discount: 0 },
      { method: 'cash', cashReceived: 100_000 },
      { serving: true },
    );
    expect(o.status).toBe('paid');
    expect(o.serving).toBe('waiting');
    expect(o.items.every((i) => i.sentQty === i.qty)).toBe(true);
    expect(kitchenLines([], o.items).map((l) => [l.name, l.qty])).toEqual([
      ['Cà phê sữa', 2],
      ['Bánh mì', 1],
    ]);
  });

  it('không serving: không gắn trường serving vào đơn', async () => {
    const o = await payOrder({ items: [item('Trà đá', 1)], discount: 0 }, { method: 'transfer' });
    expect(o.serving).toBeUndefined();
    expect('serving' in o).toBe(false);
    expect(o.items[0].sentQty).toBeUndefined();
  });
});

describe('markServed', () => {
  it('đánh dấu đã giao và hoàn tác lại trạng thái đang làm', async () => {
    let clock = 1_700_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => clock);

    const o = await payOrder({ items: [item('Bạc xỉu', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    clock += 5_000;
    const done = await markServed(o.id);
    expect(done.serving).toBe('done');
    expect(done.servedAt).toBe(clock);
    expect(done.updatedAt).toBe(clock);

    const storedDone = (await db.orders.get(o.id))!;
    expect(storedDone.serving).toBe('done');
    expect(storedDone.servedAt).toBe(clock);

    clock += 3_000;
    const undone = await markServed(o.id, false);
    expect(undone.serving).toBe('waiting');
    expect(undone.servedAt).toBeUndefined();
    expect(undone.updatedAt).toBe(clock);

    const storedUndone = (await db.orders.get(o.id))!;
    expect(storedUndone.serving).toBe('waiting');
    expect(storedUndone.servedAt).toBeUndefined();
  });

  it('báo lỗi với đơn chưa thanh toán, không có serving, đã huỷ hoặc không tồn tại', async () => {
    const open = await saveOpenOrder({ items: [item('Cà phê đen', 1)], discount: 0 });
    await expect(markServed(open.id)).rejects.toThrow('Đơn này không ở danh sách đang làm');

    const regular = await payOrder({ items: [item('Nước suối', 1)], discount: 0 }, { method: 'cash' });
    await expect(markServed(regular.id)).rejects.toThrow('Đơn này không ở danh sách đang làm');

    const serving = await payOrder({ items: [item('Trà đào', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    await cancelOrder(serving.id);
    await expect(markServed(serving.id)).rejects.toThrow('Đơn này không ở danh sách đang làm');

    await expect(markServed('khong-ton-tai')).rejects.toThrow('Đơn này không ở danh sách đang làm');
  });
});

describe('listWaitingOrders', () => {
  it('lọc đơn đang làm trong 24h, sắp theo paidAt tăng dần, loại đơn đã giao và đã huỷ', async () => {
    let clock = 1_700_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => clock);

    const old = await payOrder({ items: [item('Cũ quá 24h', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    clock += 2 * 3600 * 1000;
    const first = await payOrder({ items: [item('Số đầu', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    clock += 60_000;
    const cancelled = await payOrder({ items: [item('Bị huỷ', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    clock += 60_000;
    const done = await payOrder({ items: [item('Đã giao', 1)], discount: 0 }, { method: 'cash' }, { serving: true });
    clock += 60_000;
    const second = await payOrder({ items: [item('Số hai', 2)], discount: 0 }, { method: 'transfer' }, { serving: true });
    await payOrder({ items: [item('Không gọi số', 1)], discount: 0 }, { method: 'cash' });
    await saveOpenOrder({ items: [item('Đơn mở', 1)], discount: 0 });

    await markServed(done.id);
    await cancelOrder(cancelled.id);

    const queryAt = old.paidAt! + 24 * 3600 * 1000 + 1;
    const waiting = await listWaitingOrders(queryAt);
    expect(waiting.map((o) => o.id)).toEqual([first.id, second.id]);
  });
});

describe('tương thích sao lưu cũ', () => {
  it('khôi phục được file sao lưu cũ không có callNumber, serving, servedAt', async () => {
    const legacySettings = {
      ...defaultSettings(),
      onboarded: true,
      shopName: 'Quán Cũ',
      businessType: 'cafe' as const,
      modules: {
        tables: true,
        modifiers: true,
        stock: false,
        barcode: false,
        debt: false,
      },
    };
    const legacyOrder = {
      id: 'ord-legacy-1',
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      code: '1711-001',
      dayKey: '2023-11-14',
      status: 'paid' as const,
      items: [item('Cà phê đen', 1)],
      subtotal: 20_000,
      discount: 0,
      total: 20_000,
      paymentMethod: 'cash' as const,
      paidAt: 1_700_000_000_000,
    };
    const raw = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 1,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [legacySettings],
        orders: [legacyOrder],
      },
    });

    const parsed = parseBackup(raw);
    await restoreBackup(parsed);

    const s = (await db.settings.get('main'))!;
    expect(s.modules.callNumber).toBeUndefined();
    expect(s.modules.tables).toBe(true);

    const o = (await db.orders.get('ord-legacy-1'))!;
    expect(o.serving).toBeUndefined();
    expect(o.servedAt).toBeUndefined();
    expect(await listWaitingOrders(1_700_000_010_000)).toEqual([]);
  });
});
