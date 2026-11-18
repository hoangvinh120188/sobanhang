import { beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, parseBackup, restoreBackup } from '../backup/backup';
import { db, type OrderItem } from '../db/schema';
import { payOrder, saveOpenOrder, splitLineWithNote } from './order';
import { kitchenLines, mergeOrders, moveOrderToTable, sendToKitchen, splitOrder } from './table';
import { stamp } from './util';

const mk = (name: string, qty: number, extra: Partial<OrderItem> = {}): OrderItem => ({
  id: stamp().id,
  productId: 'p-' + name,
  name,
  price: 10_000,
  cost: 4_000,
  qty,
  modifiers: [],
  ...extra,
});

const open = (
  items: OrderItem[],
  extra: { tableId?: string; tableName?: string; discount?: number; note?: string } = {},
) => saveOpenOrder({ items, discount: 0, ...extra });

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('chuyển bàn', () => {
  it('chuyển sang bàn trống', async () => {
    const o = await open([mk('A', 1)], { tableId: 't1', tableName: 'Bàn 1' });
    const r = await moveOrderToTable(o.id, { id: 't2', name: 'Bàn 2' });
    expect(r.tableId).toBe('t2');
    expect((await db.orders.get(o.id))!.tableName).toBe('Bàn 2');
  });
  it('bàn đích có khách thì lỗi', async () => {
    const o = await open([mk('A', 1)], { tableId: 't1', tableName: 'Bàn 1' });
    await open([mk('B', 1)], { tableId: 't2', tableName: 'Bàn 2' });
    await expect(moveOrderToTable(o.id, { id: 't2', name: 'Bàn 2' })).rejects.toThrow(
      'Bàn này đang có khách, hãy dùng Gộp bàn',
    );
  });
  it('đơn đã đóng thì lỗi', async () => {
    const o = await payOrder({ items: [mk('A', 1)], discount: 0 }, { method: 'cash', cashReceived: 10_000 });
    await expect(moveOrderToTable(o.id, { id: 't2', name: 'Bàn 2' })).rejects.toThrow('Đơn này đã đóng');
  });
});

describe('gộp bàn', () => {
  it('nối món, cộng giảm giá, nguồn thành cancelled', async () => {
    const a = await open([mk('A', 2)], { tableId: 't1', tableName: 'Bàn 1', discount: 1000, note: 'x' });
    const b = await open([mk('A', 1), mk('B', 1, { sentQty: 1 })], {
      tableId: 't2',
      tableName: 'Bàn 2',
      discount: 500,
      note: 'y',
    });
    const r = await mergeOrders(a.id, [b.id]);
    expect(r.items).toHaveLength(3);
    expect(r.items[2].sentQty).toBe(1);
    expect(r.discount).toBe(1500);
    expect(r.subtotal).toBe(40_000);
    expect(r.total).toBe(38_500);
    expect(r.note).toBe('x · y');
    expect(r.tableId).toBe('t1');
    const src = (await db.orders.get(b.id))!;
    expect(src.status).toBe('cancelled');
    expect(src.mergedInto).toBe(a.id);
    expect(src.cancelledAt).toBeTypeOf('number');
    expect(src.items).toHaveLength(2);
  });
  it('lỗi khi rỗng, chứa đích, trùng id', async () => {
    const a = await open([mk('A', 1)]);
    const b = await open([mk('B', 1)]);
    await expect(mergeOrders(a.id, [])).rejects.toThrow();
    await expect(mergeOrders(a.id, [a.id])).rejects.toThrow();
    await expect(mergeOrders(a.id, [b.id, b.id])).rejects.toThrow();
  });
});

describe('tách đơn', () => {
  it('tách một phần dòng, chia sentQty, mã mới', async () => {
    const line = mk('A', 4, { sentQty: 3 });
    const o = await open([line, mk('B', 1)], { tableId: 't1', tableName: 'Bàn 1' });
    const { rest, part } = await splitOrder(o.id, [{ itemId: line.id, qty: 2 }]);
    expect(rest.items[0].qty).toBe(2);
    expect(rest.items[0].sentQty).toBe(1);
    expect(part.items[0].qty).toBe(2);
    expect(part.items[0].sentQty).toBe(2);
    expect(part.items[0].id).not.toBe(line.id);
    expect(part.tableId).toBe('t1');
    expect(part.status).toBe('open');
    expect(part.code).not.toBe(o.code);
    expect(rest.total).toBe(30_000);
    expect(part.total).toBe(20_000);
  });
  it('tách cả dòng', async () => {
    const a = mk('A', 2);
    const b = mk('B', 1);
    const o = await open([a, b]);
    const { rest, part } = await splitOrder(o.id, [{ itemId: b.id, qty: 1 }]);
    expect(rest.items.map((i) => i.id)).toEqual([a.id]);
    expect(part.items.map((i) => i.id)).toEqual([b.id]);
  });
  it('chặn tách hết và qty sai', async () => {
    const a = mk('A', 2);
    const b = mk('B', 1);
    const o = await open([a, b]);
    await expect(
      splitOrder(o.id, [
        { itemId: a.id, qty: 2 },
        { itemId: b.id, qty: 1 },
      ]),
    ).rejects.toThrow('Phải chừa lại ít nhất một món');
    await expect(splitOrder(o.id, [{ itemId: a.id, qty: 3 }])).rejects.toThrow();
    await expect(splitOrder(o.id, [{ itemId: a.id, qty: 0 }])).rejects.toThrow();
    await expect(splitOrder(o.id, [{ itemId: a.id, qty: 1.5 }])).rejects.toThrow();
    await expect(splitOrder(o.id, [{ itemId: 'lạ', qty: 1 }])).rejects.toThrow();
    expect((await db.orders.get(o.id))!.items).toHaveLength(2);
    expect(await db.orders.count()).toBe(1);
  });
});

describe('phiếu bếp', () => {
  it('món mới, gọi thêm, bớt, xóa dòng đã báo', () => {
    const a = mk('A', 2, { sentQty: 2 });
    const b = mk('B', 3, { sentQty: 3, modifiers: [{ name: 'Ít đá', price: 0 }], note: 'gấp' });
    const c = mk('C', 1, { sentQty: 1 });
    const d = mk('D', 1);
    const next = [{ ...a, qty: 3, sentQty: 99 }, { ...b, qty: 1 }, d];
    expect(kitchenLines([a, b, c], next)).toEqual([
      { name: 'A', qty: 1, modifiers: [], note: undefined },
      { name: 'B', qty: -2, modifiers: ['Ít đá'], note: 'gấp' },
      { name: 'D', qty: 1, modifiers: [], note: undefined },
      { name: 'C', qty: -1, modifiers: [], note: undefined },
    ]);
  });
  it('dòng chưa báo bị xóa thì không in', () => {
    expect(kitchenLines([mk('A', 2)], [])).toEqual([]);
  });
  it('sendToKitchen lần đầu rồi lần hai chỉ in phần thêm', async () => {
    const r1 = await sendToKitchen({ items: [mk('A', 2)], discount: 0, tableId: 't1', tableName: 'Bàn 1' });
    expect(r1.lines).toEqual([{ name: 'A', qty: 2, modifiers: [], note: undefined }]);
    expect(r1.order.items[0].sentQty).toBe(2);
    const r2 = await sendToKitchen({
      id: r1.order.id,
      items: [{ ...r1.order.items[0], qty: 3 }, mk('B', 1)],
      discount: 0,
    });
    expect(r2.lines.map((l) => [l.name, l.qty])).toEqual([
      ['A', 1],
      ['B', 1],
    ]);
    const r3 = await sendToKitchen({ id: r1.order.id, items: r2.order.items, discount: 0 });
    expect(r3.lines).toEqual([]);
    expect((await db.orders.get(r1.order.id))!.items.every((i) => i.sentQty === i.qty)).toBe(true);
  });
  it('dòng 3 ly (2 đã báo, 1 chưa báo) → tách 1 ly chưa báo đổi ghi chú → chỉ in 1 ly mới tách', async () => {
    const r1 = await sendToKitchen({ items: [mk('A', 2, { note: 'Ít đá' })], discount: 0 });
    const withAdded = [{ ...r1.order.items[0], qty: 3 }];
    const splitItems = splitLineWithNote(withAdded, withAdded[0].id, 'Không đá');
    const r2 = await sendToKitchen({ id: r1.order.id, items: splitItems, discount: 0 });
    expect(r2.lines).toEqual([{ name: 'A', qty: 1, modifiers: [], note: 'Không đá' }]);
  });
  // Chủ dự án duyệt 18/11/2026: ly đã báo bếp mà đổi ghi chú thì phiếu bếp báo đổi (bớt ly cũ, thêm ly mới)
  // để quầy pha biết làm lại; ly không đổi thì không in lại.
  it('dòng 2 ly đã báo bếp → tách 1 ly đổi ghi chú → phiếu bếp chỉ báo đổi đúng 1 ly', async () => {
    const r1 = await sendToKitchen({ items: [mk('A', 2, { note: 'Ít đá' })], discount: 0 });
    const splitItems = splitLineWithNote(r1.order.items, r1.order.items[0].id, 'Không đá');
    const r2 = await sendToKitchen({ id: r1.order.id, items: splitItems, discount: 0 });
    expect(r2.lines).toEqual([
      { name: 'A', qty: -1, modifiers: [], note: 'Ít đá' },
      { name: 'A', qty: 1, modifiers: [], note: 'Không đá' },
    ]);
    const r3 = await sendToKitchen({ id: r2.order.id, items: r2.order.items, discount: 0 });
    expect(r3.lines).toEqual([]);
  });
});

describe('sao lưu cũ', () => {
  it('file không có trường mới vẫn khôi phục được', async () => {
    const o = await open([mk('A', 1)]);
    const file = parseBackup(JSON.stringify(await exportBackup()));
    expect((file.data.orders[0] as { mergedInto?: string }).mergedInto).toBeUndefined();
    await db.delete();
    await db.open();
    await restoreBackup(file);
    const back = (await db.orders.get(o.id))!;
    expect(back.items[0].sentQty).toBeUndefined();
    expect(back.status).toBe('open');
  });
});
