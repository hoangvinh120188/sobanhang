import { db, type Order } from '../db/schema';
import { canDo } from './orderState';

/** Số gọi của đơn = phần số sau dấu gạch trong mã (0811-012 → 12). */
export function orderNumber(order: Pick<Order, 'code'>): number {
  const tail = order.code.split('-').pop()?.trim() ?? '';
  if (!/^\d+$/.test(tail)) return 0;
  return Number(tail);
}

/** Đánh dấu đã giao / hoàn tác. Chỉ với đơn status 'paid' có serving. */
export async function markServed(orderId: string, done = true): Promise<Order> {
  return db.transaction('rw', db.orders, async () => {
    const order = await db.orders.get(orderId);
    // Cho cả hai chiều như trước: bấm "Đã giao" hai lần liền không báo lỗi
    if (!order || !(canDo(order, 'serve') || canDo(order, 'unserve'))) {
      throw new Error('Đơn này không ở danh sách đang làm');
    }
    const now = Date.now();
    const next: Order = { ...order, serving: done ? 'done' : 'waiting', updatedAt: now };
    if (done) next.servedAt = now;
    else delete next.servedAt;
    await db.orders.put(next);
    return next;
  });
}
