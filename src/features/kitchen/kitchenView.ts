import type { KitchenTicket } from '../../domain/kitchenFeed';

export const UNDO_WINDOW_MS = 10 * 60 * 1000;
export const MAX_DONE_DISPLAY = 20;
export const MAX_LOCAL_TICKETS = 300;

export interface SplitTicketsResult {
  todo: KitchenTicket[];
  todoCount: number;
  done: KitchenTicket[];
}

/** Tách phiếu thành danh sách Cần làm (cũ trước mới sau) và Đã xong (20 phiếu gần nhất). */
export function splitTickets(
  tickets: readonly KitchenTicket[],
  dismissedIds: ReadonlySet<string>,
): SplitTicketsResult {
  const todo: KitchenTicket[] = [];
  const done: KitchenTicket[] = [];
  let todoCount = 0;

  for (const t of tickets) {
    if (t.status === 'new' || t.status === 'doing') {
      todoCount += 1;
      todo.push(t);
    } else if (t.status === 'cancelled') {
      if (!dismissedIds.has(t.id)) todo.push(t);
    } else if (t.status === 'done') {
      done.push(t);
    }
  }

  todo.sort((a, b) => a.createdAt - b.createdAt);
  done.sort((a, b) => (b.doneAt ?? b.createdAt) - (a.doneAt ?? a.createdAt));

  return {
    todo,
    todoCount,
    done: done.slice(0, MAX_DONE_DISPLAY),
  };
}

/** Chỉ cho phép bấm "Làm lại" trong vòng 10 phút kể từ lúc xong. */
export function canUndoTicket(ticket: KitchenTicket, now: number): boolean {
  return ticket.status === 'done' && typeof ticket.doneAt === 'number' && now - ticket.doneAt <= UNDO_WINDOW_MS;
}

/** Định dạng thời gian chờ theo phút kể từ lúc lên phiếu. */
export function formatMinutesAgo(from: number, now: number): string {
  const mins = Math.floor(Math.max(0, now - from) / 60_000);
  if (mins < 1) return 'Vừa gửi'; // không dùng "Vừa xong": người làm dễ hiểu là món đã làm xong
  if (mins < 60) return `${mins} phút trước`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} giờ trước` : `${h} giờ ${m} phút trước`;
}

/** Cập nhật hoặc thêm một phiếu mới nhận từ máy chủ, giữ tối đa MAX_LOCAL_TICKETS. */
export function mergeKitchenTicket(
  list: readonly KitchenTicket[],
  ticket: KitchenTicket,
  maxTickets = MAX_LOCAL_TICKETS,
): KitchenTicket[] {
  const exists = list.some((t) => t.id === ticket.id);
  if (exists) {
    return list.map((t) => (t.id === ticket.id ? ticket : t));
  }
  const next = [...list, ticket];
  return next.length > maxTickets ? next.slice(-maxTickets) : next;
}
