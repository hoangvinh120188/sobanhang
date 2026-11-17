import { db, type Order, type OrderItem, type PaymentMethod } from '../db/schema';
import { addDebtEntry } from './debt';
import { canDo } from './orderState';
import { moveStock } from './stock';
import { dayKey, stamp } from './util';

export function unitPrice(item: Pick<OrderItem, 'price' | 'modifiers'>): number {
  return item.price + item.modifiers.reduce((s, m) => s + m.price, 0);
}

export function lineTotal(item: Pick<OrderItem, 'price' | 'modifiers' | 'qty'>): number {
  return unitPrice(item) * item.qty;
}

export function calcTotals(items: OrderItem[], discount: number) {
  const subtotal = items.reduce((s, i) => s + lineTotal(i), 0);
  const d = Math.min(Math.max(0, Math.round(discount) || 0), subtotal);
  return { subtotal, discount: d, total: subtotal - d };
}

export interface OrderDraft {
  /** Có id nghĩa là đang sửa một đơn đang mở */
  id?: string;
  items: OrderItem[];
  discount: number;
  tableId?: string;
  tableName?: string;
  customerId?: string;
  customerName?: string;
  note?: string;
}

/** Mã đơn dạng ddMM-001, đánh số lại mỗi ngày. Gọi trong transaction có orders. */
export async function nextCode(at: number): Promise<{ code: string; dayKey: string }> {
  const key = dayKey(at);
  const seq = (await db.orders.where('dayKey').equals(key).count()) + 1;
  const [, mm, dd] = key.split('-');
  return { code: `${dd}${mm}-${String(seq).padStart(3, '0')}`, dayKey: key };
}

export async function buildOrder(draft: OrderDraft, at: number): Promise<Order> {
  if (draft.items.length === 0) throw new Error('Đơn chưa có món nào');
  const totals = calcTotals(draft.items, draft.discount);
  const fields = {
    items: draft.items,
    ...totals,
    tableId: draft.tableId,
    tableName: draft.tableName,
    customerId: draft.customerId,
    customerName: draft.customerName,
    note: draft.note,
    updatedAt: at,
  };
  if (draft.id) {
    const existing = await db.orders.get(draft.id);
    if (!existing) throw new Error('Không tìm thấy đơn');
    if (!canDo(existing, 'edit')) throw new Error('Đơn này đã đóng, không sửa được');
    return { ...existing, ...fields };
  }
  return { ...stamp(at), ...(await nextCode(at)), status: 'open', ...fields };
}

/** Lưu đơn chờ (chưa thanh toán, chưa trừ kho). */
export async function saveOpenOrder(draft: OrderDraft): Promise<Order> {
  return db.transaction('rw', db.orders, async () => {
    const order = await buildOrder(draft, Date.now());
    await db.orders.put(order);
    return order;
  });
}

/** Thanh toán: chốt đơn, trừ kho, ghi nợ nếu bán chịu — tất cả trong một transaction. */
export async function payOrder(
  draft: OrderDraft,
  pay: { method: PaymentMethod; cashReceived?: number },
  opts?: { serving?: boolean },
): Promise<Order> {
  if (pay.method === 'debt' && !draft.customerId) throw new Error('Bán ghi nợ cần chọn khách hàng');
  return db.transaction(
    'rw',
    [db.orders, db.products, db.stockMovements, db.customers, db.debtEntries],
    async () => {
      const at = Date.now();
      const built = await buildOrder(draft, at);
      const items = opts?.serving ? built.items.map((i) => ({ ...i, sentQty: i.qty })) : built.items;
      const order: Order = {
        ...built,
        items,
        status: 'paid',
        paymentMethod: pay.method,
        cashReceived: pay.method === 'cash' ? pay.cashReceived : undefined,
        paidAt: at,
        ...(opts?.serving ? { serving: 'waiting' as const } : {}),
      };
      await db.orders.put(order);
      for (const it of order.items) {
        await moveStock(it.productId, -it.qty, 'sale', { refId: order.id, at });
      }
      if (pay.method === 'debt' && order.total > 0) {
        await addDebtEntry(order.customerId!, order.total, {
          orderId: order.id,
          note: `Đơn ${order.code}`,
          at,
        });
      }
      return order;
    },
  );
}

/** Huỷ đơn. Đơn đã thanh toán thì hoàn lại kho và trừ lại nợ. */
export async function cancelOrder(orderId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.orders, db.products, db.stockMovements, db.customers, db.debtEntries],
    async () => {
      const order = await db.orders.get(orderId);
      if (!order || !canDo(order, 'cancel')) return;
      const at = Date.now();
      if (order.status === 'paid') {
        const moves = await db.stockMovements.where('refId').equals(order.id).toArray();
        for (const m of moves.filter((m) => m.type === 'sale')) {
          await moveStock(m.productId, -m.qty, 'cancel', {
            refId: order.id,
            note: `Huỷ đơn ${order.code}`,
            at,
          });
        }
        if (order.paymentMethod === 'debt' && order.customerId && order.total > 0) {
          await addDebtEntry(order.customerId, -order.total, {
            orderId: order.id,
            note: `Huỷ đơn ${order.code}`,
            at,
          });
        }
      }
      await db.orders.update(orderId, { status: 'cancelled', cancelledAt: at, updatedAt: at });
    },
  );
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
  debt: 'Ghi nợ',
};
