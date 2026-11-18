import type { Order } from '../db/schema';
import { orderNumber } from './serving';
import { uid } from './util';

export interface KitchenLine {
  name: string;
  qty: number;
  modifiers: string[];
  note?: string;
}

export interface KitchenTicket {
  id: string;
  orderId: string;
  code: string;
  label: string;
  lines: KitchenLine[];
  createdAt: number;
  status: 'new' | 'doing' | 'done' | 'cancelled';
  doingById?: string;
  doingBy?: string;
  doneAt?: number;
  doneBy?: string;
}

export type KitchenTicketInput = Omit<
  KitchenTicket,
  'status' | 'doingById' | 'doingBy' | 'doneAt' | 'doneBy'
>;

export type KitchenActor = {
  role: 'main' | 'kitchen';
  deviceId: string;
  name: string;
};

export type KitchenClientMsg =
  | { t: 'add'; ticket: KitchenTicketInput }
  | { t: 'cancelOrder'; orderId: string }
  | { t: 'served'; orderId: string }
  | { t: 'claim'; id: string }
  | { t: 'unclaim'; id: string }
  | { t: 'done'; id: string }
  | { t: 'undo'; id: string };

export type KitchenMainMsg = Extract<KitchenClientMsg, { t: 'add' | 'cancelOrder' | 'served' }>;

export type KitchenServerMsg =
  | { t: 'state'; tickets: KitchenTicket[]; now: number }
  | { t: 'ticket'; ticket: KitchenTicket }
  | { t: 'error'; code: string; msg: string };

export interface KitchenOutboxItem {
  msg: KitchenMainMsg;
  at: number;
}

export const OUTBOX_TTL_MS = 12 * 3600 * 1000;
export const MAX_OUTBOX = 200;

/** Nhãn hiển thị trên phiếu làm món: Số gọi / tên bàn / Mang đi. */
export function ticketLabel(order: Pick<Order, 'code' | 'serving' | 'tableName'>): string {
  if (order.serving) return `Số ${orderNumber(order)}`;
  const table = order.tableName?.trim();
  return table || 'Mang đi';
}

/** Tạo tin nhắn gửi phiếu mới; bỏ dòng qty === 0 và trả null nếu không còn dòng nào. */
export function buildTicket(
  order: Pick<Order, 'id' | 'code' | 'serving' | 'tableName'>,
  lines: readonly KitchenLine[],
  now = Date.now(),
  id = uid(),
): { t: 'add'; ticket: KitchenTicketInput } | null {
  const cleanLines: KitchenLine[] = lines
    .filter((l) => l.qty !== 0)
    .map((l) => ({
      name: l.name,
      qty: l.qty,
      modifiers: [...l.modifiers],
      ...(l.note !== undefined ? { note: l.note } : {}),
    }));
  if (cleanLines.length === 0) return null;
  return {
    t: 'add',
    ticket: {
      id,
      orderId: order.id,
      code: order.code,
      label: ticketLabel(order),
      lines: cleanLines,
      createdAt: now,
    },
  };
}

/** Bỏ tin cũ quá 12 giờ và giới hạn tối đa 200 tin mới nhất trong hàng chờ. */
export function pruneOutbox(list: readonly KitchenOutboxItem[], now: number): KitchenOutboxItem[] {
  const kept = list.filter((item) => now - item.at <= OUTBOX_TTL_MS);
  return kept.length > MAX_OUTBOX ? kept.slice(-MAX_OUTBOX) : kept;
}

/** Thêm tin mới vào cuối hàng chờ và dọn tin cũ/quá giới hạn. */
export function pushOutbox(
  list: readonly KitchenOutboxItem[],
  msg: KitchenMainMsg,
  now: number,
): KitchenOutboxItem[] {
  return pruneOutbox([...list, { msg, at: now }], now);
}

/** Trả các orderId mà mọi phiếu (trừ cancelled) đều đã done và có ít nhất một phiếu vừa đổi sang done. */
export function ordersToServe(tickets: readonly KitchenTicket[], changed: readonly KitchenTicket[]): string[] {
  const candidateIds = new Set<string>();
  for (const t of changed) {
    if (t.status === 'done') candidateIds.add(t.orderId);
  }
  const out: string[] = [];
  for (const orderId of candidateIds) {
    const active = tickets.filter((t) => t.orderId === orderId && t.status !== 'cancelled');
    if (active.length > 0 && active.every((t) => t.status === 'done')) {
      out.push(orderId);
    }
  }
  return out;
}
