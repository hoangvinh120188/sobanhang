import { db, type Order, type OrderItem } from '../db/schema';
import { buildOrder, calcTotals, nextCode, type OrderDraft } from './order';
import { canDo } from './orderState';
import { stamp, uid } from './util';

async function getOpen(id: string): Promise<Order> {
  const o = await db.orders.get(id);
  if (!o) throw new Error('Không tìm thấy đơn');
  if (!canDo(o, 'edit')) throw new Error('Đơn này đã đóng');
  return o;
}

/** Chuyển đơn sang bàn khác. Bàn đích đang có đơn mở → throw. */
export async function moveOrderToTable(orderId: string, table: { id: string; name: string }): Promise<Order> {
  return db.transaction('rw', db.orders, async () => {
    const order = await getOpen(orderId);
    const busy = await db.orders
      .where('tableId')
      .equals(table.id)
      .filter((o) => o.status === 'open' && o.id !== orderId)
      .count();
    if (busy > 0) throw new Error('Bàn này đang có khách, hãy dùng Gộp bàn');
    const next: Order = { ...order, tableId: table.id, tableName: table.name, updatedAt: Date.now() };
    await db.orders.put(next);
    return next;
  });
}

/** Gộp các đơn nguồn vào đơn đích. Trả đơn đích sau khi gộp. */
export async function mergeOrders(targetId: string, sourceIds: string[]): Promise<Order> {
  if (sourceIds.length === 0) throw new Error('Chưa chọn đơn để gộp');
  if (sourceIds.includes(targetId)) throw new Error('Không gộp đơn vào chính nó');
  if (new Set(sourceIds).size !== sourceIds.length) throw new Error('Có đơn bị chọn trùng');
  return db.transaction('rw', db.orders, async () => {
    const target = await getOpen(targetId);
    const sources: Order[] = [];
    for (const id of sourceIds) sources.push(await getOpen(id));
    const at = Date.now();
    const items = [...target.items, ...sources.flatMap((s) => s.items)];
    const discount = [target, ...sources].reduce((s, o) => s + o.discount, 0);
    const notes = [target.note, ...sources.map((s) => s.note)].filter((n): n is string => !!n);
    const merged: Order = {
      ...target,
      items,
      ...calcTotals(items, discount),
      note: notes.length ? notes.join(' · ') : undefined,
      updatedAt: at,
    };
    await db.orders.put(merged);
    for (const s of sources) {
      await db.orders.put({ ...s, status: 'cancelled', cancelledAt: at, mergedInto: targetId, updatedAt: at });
    }
    return merged;
  });
}

/** Tách một phần món ra đơn mở mới cùng bàn. */
export async function splitOrder(
  orderId: string,
  picks: { itemId: string; qty: number }[],
): Promise<{ rest: Order; part: Order }> {
  return db.transaction('rw', db.orders, async () => {
    const order = await getOpen(orderId);
    const pickMap = new Map<string, number>();
    for (const p of picks) {
      const it = order.items.find((i) => i.id === p.itemId);
      if (!it) throw new Error('Không thấy món cần tách');
      if (!Number.isInteger(p.qty) || p.qty < 1 || p.qty > it.qty) throw new Error('Số lượng tách không đúng');
      if (pickMap.has(p.itemId)) throw new Error('Món bị chọn trùng');
      pickMap.set(p.itemId, p.qty);
    }
    if (pickMap.size === 0) throw new Error('Chưa chọn món để tách');
    const restItems: OrderItem[] = [];
    const partItems: OrderItem[] = [];
    for (const it of order.items) {
      const pick = pickMap.get(it.id);
      if (!pick) {
        restItems.push(it);
        continue;
      }
      const sent = it.sentQty ?? 0;
      partItems.push({ ...it, id: pick === it.qty ? it.id : uid(), qty: pick, sentQty: Math.min(sent, pick) });
      if (pick < it.qty) restItems.push({ ...it, qty: it.qty - pick, sentQty: Math.max(0, sent - pick) });
    }
    if (restItems.length === 0) throw new Error('Phải chừa lại ít nhất một món');
    const at = Date.now();
    const rest: Order = { ...order, items: restItems, ...calcTotals(restItems, order.discount), updatedAt: at };
    const part: Order = {
      ...stamp(at),
      ...(await nextCode(at)),
      status: 'open',
      items: partItems,
      ...calcTotals(partItems, 0),
      tableId: order.tableId,
      tableName: order.tableName,
      customerId: order.customerId,
      customerName: order.customerName,
    };
    await db.orders.put(rest);
    await db.orders.put(part);
    return { rest, part };
  });
}

/** Dòng phiếu bếp: qty > 0 là gọi thêm, qty < 0 là bớt/hủy. */
export interface KitchenLine {
  name: string;
  qty: number;
  modifiers: string[];
  note?: string;
}

export function kitchenLines(prev: OrderItem[], next: OrderItem[]): KitchenLine[] {
  const prevById = new Map(prev.map((i) => [i.id, i]));
  const line = (it: OrderItem, qty: number): KitchenLine => ({
    name: it.name,
    qty,
    modifiers: it.modifiers.map((m) => m.name),
    note: it.note,
  });
  const out: KitchenLine[] = [];
  const nextIds = new Set<string>();
  for (const it of next) {
    nextIds.add(it.id);
    const sent = prevById.get(it.id)?.sentQty ?? 0;
    const diff = it.qty - sent;
    if (diff !== 0) out.push(line(it, diff));
  }
  for (const it of prev) {
    const sent = it.sentQty ?? 0;
    if (!nextIds.has(it.id) && sent > 0) out.push(line(it, -sent));
  }
  return out;
}

/** Lưu đơn (như saveOpenOrder) và đánh dấu đã báo bếp. */
export async function sendToKitchen(draft: OrderDraft): Promise<{ order: Order; lines: KitchenLine[] }> {
  return db.transaction('rw', db.orders, async () => {
    const prev = draft.id ? ((await db.orders.get(draft.id))?.items ?? []) : [];
    const lines = kitchenLines(prev, draft.items);
    const items = draft.items.map((i) => ({ ...i, sentQty: i.qty }));
    const order = await buildOrder({ ...draft, items }, Date.now());
    await db.orders.put(order);
    return { order, lines };
  });
}
