import { describe, expect, it } from 'vitest';
import type { KitchenTicket } from '../../domain/kitchenFeed';
import { canUndoTicket, formatMinutesAgo, mergeKitchenTicket, splitTickets, UNDO_WINDOW_MS } from './kitchenView';

function makeTicket(overrides: Partial<KitchenTicket> = {}): KitchenTicket {
  return {
    id: 't1',
    orderId: 'o1',
    code: '1811-001',
    label: 'Số 1',
    lines: [{ name: 'Cà phê sữa', qty: 1, modifiers: [] }],
    createdAt: 1_000_000,
    status: 'new',
    ...overrides,
  };
}

describe('splitTickets', () => {
  it('sắp xếp Cần làm cũ trước mới sau, đếm new + doing, giữ cancelled chưa ẩn', () => {
    const tickets: KitchenTicket[] = [
      makeTicket({ id: 't-doing', status: 'doing', createdAt: 3000, doingById: 'd1', doingBy: 'Tuấn' }),
      makeTicket({ id: 't-new', status: 'new', createdAt: 1000 }),
      makeTicket({ id: 't-cancel-show', status: 'cancelled', createdAt: 2000 }),
      makeTicket({ id: 't-cancel-hide', status: 'cancelled', createdAt: 1500 }),
      makeTicket({ id: 't-done', status: 'done', createdAt: 500, doneAt: 4000 }),
    ];

    const res = splitTickets(tickets, new Set(['t-cancel-hide']));
    expect(res.todoCount).toBe(2);
    expect(res.todo.map((t) => t.id)).toEqual(['t-new', 't-cancel-show', 't-doing']);
    expect(res.done.map((t) => t.id)).toEqual(['t-done']);
  });

  it('giới hạn Đã xong tối đa 20 phiếu mới nhất trước', () => {
    const tickets: KitchenTicket[] = Array.from({ length: 25 }, (_, i) =>
      makeTicket({
        id: `d-${i}`,
        status: 'done',
        createdAt: i * 100,
        doneAt: (i + 1) * 1000,
      }),
    );

    const res = splitTickets(tickets, new Set());
    expect(res.done).toHaveLength(20);
    expect(res.done[0].id).toBe('d-24');
    expect(res.done[19].id).toBe('d-5');
  });
});

describe('canUndoTicket', () => {
  it('chỉ cho làm lại khi done và chưa quá 10 phút', () => {
    const doneAt = 10_000_000;
    const t = makeTicket({ status: 'done', doneAt });
    expect(canUndoTicket(t, doneAt + UNDO_WINDOW_MS)).toBe(true);
    expect(canUndoTicket(t, doneAt + UNDO_WINDOW_MS + 1)).toBe(false);
    expect(canUndoTicket(makeTicket({ status: 'doing', doneAt }), doneAt + 1000)).toBe(false);
  });
});

describe('formatMinutesAgo', () => {
  it('hiển thị đúng mốc vừa xong, phút và giờ', () => {
    const base = 1_000_000;
    expect(formatMinutesAgo(base, base + 30_000)).toBe('Vừa gửi');
    expect(formatMinutesAgo(base, base + 5 * 60_000)).toBe('5 phút trước');
    expect(formatMinutesAgo(base, base + 60 * 60_000)).toBe('1 giờ trước');
    expect(formatMinutesAgo(base, base + 75 * 60_000)).toBe('1 giờ 15 phút trước');
  });
});

describe('mergeKitchenTicket', () => {
  it('cập nhật phiếu trùng id hoặc thêm mới và cắt theo giới hạn', () => {
    const a = makeTicket({ id: 'a', status: 'new' });
    const b = makeTicket({ id: 'b', status: 'new' });
    const updatedA = makeTicket({ id: 'a', status: 'doing', doingBy: 'An', doingById: 'd2' });

    expect(mergeKitchenTicket([a, b], updatedA)).toEqual([updatedA, b]);
    expect(mergeKitchenTicket([a, b], makeTicket({ id: 'c' }), 2).map((t) => t.id)).toEqual(['b', 'c']);
  });
});
