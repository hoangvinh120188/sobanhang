import { db, type CheckIn, type Membership, type Order, type OrderItem, type PaymentMethod } from '../db/schema';
import { addDebtEntry } from './debt';
import { getLockAt } from './handover';
import { dayPlanEndDay, isDayPlan, planEndDay, renewalStart } from './membership';
import { canDo } from './orderState';
import { assertShiftOpenForGym } from './shiftGuard';
import { moveStock } from './stock';
import { dayKey, stamp, uid } from './util';

export function normalizeNote(note?: string): string {
  return (note ?? '').trim();
}

export function sameModifiers(a: OrderItem['modifiers'], b: OrderItem['modifiers']): boolean {
  return a.length === b.length && a.every((m, i) => m.name === b[i].name && m.price === b[i].price);
}

/** Hai dòng giống nhau khi cùng món, cùng tên/giá, cùng size/topping và cùng ghi chú (trim, không phân biệt hoa thường). */
export function sameLine(
  a: Pick<OrderItem, 'productId' | 'modifiers' | 'note' | 'level' | 'trainerId'> & Partial<Pick<OrderItem, 'name' | 'price'>>,
  b: Pick<OrderItem, 'productId' | 'modifiers' | 'note' | 'level' | 'trainerId'> & Partial<Pick<OrderItem, 'name' | 'price'>>,
): boolean {
  return (
    a.productId === b.productId &&
    (a.name === undefined || b.name === undefined || a.name === b.name) &&
    (a.price === undefined || b.price === undefined || a.price === b.price) &&
    (a.level ?? '') === (b.level ?? '') &&
    (a.trainerId ?? '') === (b.trainerId ?? '') &&
    sameModifiers(a.modifiers, b.modifiers) &&
    normalizeNote(a.note).toLowerCase() === normalizeNote(b.note).toLowerCase()
  );
}

/** Thêm món vào danh sách: cộng dồn vào dòng khớp `sameLine`, ngược lại tạo dòng mới. */
export function addOrderLine(
  items: OrderItem[],
  candidate: Omit<OrderItem, 'id'>,
  createId: () => string = uid,
): OrderItem[] {
  const cleanNote = normalizeNote(candidate.note) || undefined;
  const normalized: Omit<OrderItem, 'id'> = { ...candidate, note: cleanNote };
  const idx = items.findIndex((i) => sameLine(i, normalized));
  if (idx >= 0) {
    return items.map((i, k) => (k === idx ? { ...i, qty: i.qty + normalized.qty } : i));
  }
  return [...items, { ...normalized, id: createId() }];
}

/** Tách 1 ly từ dòng có số lượng >= 2 sang dòng mới với ghi chú mới; giữ đúng `sentQty` và gộp nếu trùng dòng chưa báo bếp. */
export function splitLineWithNote(
  items: OrderItem[],
  itemId: string,
  note: string,
  createId: () => string = uid,
): OrderItem[] {
  const idx = items.findIndex((i) => i.id === itemId);
  if (idx < 0) return items;
  const target = items[idx];
  const cleanNote = normalizeNote(note) || undefined;
  if (normalizeNote(target.note).toLowerCase() === (cleanNote ?? '').toLowerCase()) {
    return items;
  }
  if (target.qty < 2) {
    return items.map((i, k) => (k === idx ? { ...i, note: cleanNote } : i));
  }

  const sent = target.sentQty ?? 0;
  const oldSent = Math.min(sent, target.qty - 1);
  const newSent = Math.max(0, sent - (target.qty - 1));
  const updatedTarget: OrderItem = { ...target, qty: target.qty - 1, sentQty: oldSent };
  const newLine: OrderItem = {
    ...target,
    id: createId(),
    qty: 1,
    note: cleanNote,
    sentQty: newSent,
  };

  const mergeIdx = items.findIndex(
    (i, k) => k !== idx && sameLine(i, newLine) && (i.sentQty ?? 0) === 0,
  );
  if (mergeIdx >= 0) {
    return items.map((i, k) => {
      if (k === idx) return updatedTarget;
      if (k === mergeIdx) {
        const mergedSent = (i.sentQty ?? 0) + newSent;
        return {
          ...i,
          qty: i.qty + 1,
          ...(mergedSent > 0 || i.sentQty !== undefined ? { sentQty: mergedSent } : {}),
        };
      }
      return i;
    });
  }

  return items.flatMap((i, k) => (k === idx ? [updatedTarget, newLine] : [i]));
}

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

/** Thanh toán: chốt đơn, trừ kho, ghi nợ nếu bán chịu, tạo gói hội viên nếu có — tất cả trong một transaction. */
export async function payOrder(
  draft: OrderDraft,
  pay: { method: PaymentMethod; cashReceived?: number },
  opts?: { serving?: boolean; startDay?: string },
): Promise<Order> {
  if (pay.method === 'debt' && !draft.customerId) throw new Error('Bán ghi nợ cần chọn khách hàng');
  return db.transaction(
    'rw',
    [db.orders, db.products, db.stockMovements, db.customers, db.debtEntries, db.memberships, db.checkIns, db.settings, db.shifts],
    async () => {
      if (pay.method === 'cash' || pay.method === 'transfer') {
        await assertShiftOpenForGym();
      }
      const at = Date.now();
      const built = await buildOrder(draft, at);
      const itemProducts = await Promise.all(built.items.map((it) => db.products.get(it.productId)));
      const needsMember = itemProducts.some((p) => !!p?.plan && !isDayPlan(p.plan));
      if (needsMember && !built.customerId) {
        throw new Error('Gói tập cần chọn hội viên');
      }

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

      const createdMemberships: Membership[] = [];
      const createdCheckIns: CheckIn[] = [];
      const customStart =
        opts?.startDay && /^\d{4}-\d{2}-\d{2}$/.test(opts.startDay) ? opts.startDay : undefined;
      if (order.customerId) {
        const today = dayKey(at);
        const pool = await db.memberships.where('customerId').equals(order.customerId).toArray();
        for (let idx = 0; idx < order.items.length; idx++) {
          const it = order.items[idx];
          const plan = itemProducts[idx]?.plan;
          if (!plan) continue;
          const dayPlan = isDayPlan(plan);
          const hasSessions = !dayPlan && plan.sessions !== undefined;
          const isPt = !dayPlan && !!plan.pt;
          const trainerId = isPt ? it.trainerId?.trim() || undefined : undefined;
          const startDay = customStart ?? renewalStart(pool, plan, today);
          const endDay = dayPlan
            ? dayPlanEndDay(startDay, plan.days! * it.qty)
            : planEndDay(startDay, plan.months * it.qty);
          const membership: Membership = {
            ...stamp(at),
            customerId: order.customerId,
            productId: it.productId,
            orderId: order.id,
            name: it.name,
            startDay,
            endDay,
            ...(dayPlan ? { days: plan.days! * it.qty } : {}),
            ...(hasSessions ? { sessionsTotal: plan.sessions! * it.qty } : {}),
            ...(isPt ? { pt: true } : {}),
            ...(trainerId ? { trainerId } : {}),
            sessionsUsed: 0,
            pausedDays: 0,
          };
          createdMemberships.push(membership);
          pool.push(membership);

          if (dayPlan) {
            createdCheckIns.push({
              ...stamp(at),
              customerId: order.customerId,
              membershipId: membership.id,
              usedSession: false,
              dayKey: startDay,
              at,
            });
          }
        }
      }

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
      if (order.customerId) {
        const pickedLevel = order.items.map((it) => it.level?.trim()).find(Boolean);
        if (pickedLevel) {
          const customer = await db.customers.get(order.customerId);
          if (customer && !customer.deletedAt && !customer.level) {
            await db.customers.update(customer.id, { level: pickedLevel, updatedAt: at });
          }
        }
      }
      if (createdMemberships.length > 0) {
        await db.memberships.bulkAdd(createdMemberships);
      }
      if (createdCheckIns.length > 0) {
        await db.checkIns.bulkAdd(createdCheckIns);
      }
      return order;
    },
  );
}

/** Huỷ đơn. Đơn đã thanh toán thì hoàn lại kho, trừ lại nợ, huỷ gói hội viên và xoá mềm lượt điểm danh gắn gói đó (nếu có). */
export async function cancelOrder(orderId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.orders, db.products, db.stockMovements, db.customers, db.debtEntries, db.memberships, db.checkIns, db.handovers],
    async () => {
      const order = await db.orders.get(orderId);
      if (!order || !canDo(order, 'cancel')) return;
      if (order.status === 'paid' && order.paidAt !== undefined) {
        const lockAt = await getLockAt();
        if (order.paidAt <= lockAt) {
          throw new Error('Đơn thuộc kỳ đã chốt sổ, không hủy được');
        }
      }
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
        const memberships = await db.memberships.where('orderId').equals(order.id).toArray();
        for (const m of memberships) {
          if (!m.cancelledAt) {
            await db.memberships.update(m.id, { cancelledAt: at, updatedAt: at });
          }
          // Chỉ vé ngày có lượt vào tạo kèm đơn; gói tháng/buổi giữ lịch sử tới tập.
          if (m.days === undefined) continue;
          const checkIns = await db.checkIns.where('membershipId').equals(m.id).toArray();
          for (const ci of checkIns) {
            if (!ci.deletedAt) {
              await db.checkIns.update(ci.id, { deletedAt: at, updatedAt: at });
            }
          }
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
