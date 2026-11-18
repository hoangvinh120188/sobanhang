import { describe, expect, it } from 'vitest';
import {
  buildTicket,
  MAX_OUTBOX,
  ordersToServe,
  OUTBOX_TTL_MS,
  pruneOutbox,
  pushOutbox,
  ticketLabel,
  type KitchenOutboxItem,
  type KitchenTicket,
} from './kitchenFeed';

const mkTicket = (over: Partial<KitchenTicket> = {}): KitchenTicket => ({
  id: 't-1',
  orderId: 'ord-1',
  code: '1811-001',
  label: 'Số 1',
  lines: [{ name: 'Cà phê sữa', qty: 1, modifiers: [] }],
  createdAt: 1_700_000_000_000,
  status: 'new',
  ...over,
});

describe('ticketLabel', () => {
  it('trả về Số N khi có serving, tên bàn khi có bàn, còn lại Mang đi', () => {
    expect(ticketLabel({ code: '1811-012', serving: 'waiting' })).toBe('Số 12');
    expect(ticketLabel({ code: '1811-012', serving: 'done', tableName: 'Bàn 3' })).toBe('Số 12');
    expect(ticketLabel({ code: '1811-005', tableName: 'Bàn 3' })).toBe('Bàn 3');
    expect(ticketLabel({ code: '1811-005', tableName: '  ' })).toBe('Mang đi');
    expect(ticketLabel({ code: '1811-005' })).toBe('Mang đi');
  });
});

describe('buildTicket', () => {
  const order = { id: 'ord-1', code: '1811-007', serving: 'waiting' as const };
  const now = 1_700_000_000_000;

  it('trả null khi dòng rỗng hoặc toàn bộ có qty === 0', () => {
    expect(buildTicket(order, [], now, 'k-1')).toBeNull();
    expect(
      buildTicket(
        order,
        [
          { name: 'Trà đào', qty: 0, modifiers: [] },
          { name: 'Bánh mì', qty: 0, modifiers: ['Ít ớt'] },
        ],
        now,
        'k-1',
      ),
    ).toBeNull();
  });

  it('lọc dòng qty === 0, giữ dòng âm (huỷ bớt) và đóng gói đúng tin add', () => {
    const msg = buildTicket(
      { id: 'ord-2', code: '1811-008', tableName: 'Bàn 2' },
      [
        { name: 'Bỏ qua', qty: 0, modifiers: [] },
        { name: 'Bánh mì thịt', qty: 2, modifiers: ['Không ớt'], note: 'Nướng giòn' },
        { name: 'Cà phê đá', qty: -1, modifiers: [] },
      ],
      now,
      'k-2',
    );
    expect(msg).toEqual({
      t: 'add',
      ticket: {
        id: 'k-2',
        orderId: 'ord-2',
        code: '1811-008',
        label: 'Bàn 2',
        createdAt: now,
        lines: [
          { name: 'Bánh mì thịt', qty: 2, modifiers: ['Không ớt'], note: 'Nướng giòn' },
          { name: 'Cà phê đá', qty: -1, modifiers: [] },
        ],
      },
    });
  });
});

describe('hàng chờ outbox', () => {
  const now = 1_700_000_000_000;

  it('pruneOutbox bỏ tin cũ quá 12 giờ nhưng giữ tin đúng mốc 12 giờ', () => {
    const list: KitchenOutboxItem[] = [
      { msg: { t: 'cancelOrder', orderId: 'old' }, at: now - OUTBOX_TTL_MS - 1 },
      { msg: { t: 'cancelOrder', orderId: 'edge' }, at: now - OUTBOX_TTL_MS },
      { msg: { t: 'served', orderId: 'fresh' }, at: now - 1000 },
    ];
    const kept = pruneOutbox(list, now);
    expect(kept.map((x) => x.msg)).toEqual([
      { t: 'cancelOrder', orderId: 'edge' },
      { t: 'served', orderId: 'fresh' },
    ]);
  });

  it('pushOutbox không sửa mảng gốc, dọn tin cũ và giữ tối đa 200 tin mới nhất', () => {
    let list: KitchenOutboxItem[] = [{ msg: { t: 'cancelOrder', orderId: 'expired' }, at: now - OUTBOX_TTL_MS - 10 }];
    const snapshot = [...list];
    for (let i = 0; i < MAX_OUTBOX + 5; i++) {
      list = pushOutbox(list, { t: 'served', orderId: `o-${i}` }, now + i);
    }
    expect(snapshot).toHaveLength(1);
    expect(list).toHaveLength(MAX_OUTBOX);
    expect(list[0].msg).toEqual({ t: 'served', orderId: 'o-5' });
    expect(list[MAX_OUTBOX - 1].msg).toEqual({ t: 'served', orderId: `o-${MAX_OUTBOX + 4}` });
  });
});

describe('ordersToServe', () => {
  it('chỉ trả orderId khi mọi phiếu trừ cancelled đều done và có ít nhất 1 phiếu mới sang done', () => {
    const t1Done = mkTicket({ id: 't1', orderId: 'o1', status: 'done' });
    const t2New = mkTicket({ id: 't2', orderId: 'o1', status: 'new' });
    // Còn phiếu new → chưa xong
    expect(ordersToServe([t1Done, t2New], [t1Done])).toEqual([]);

    const t2Cancelled = mkTicket({ id: 't2', orderId: 'o1', status: 'cancelled' });
    // Phiếu còn lại bị huỷ, phiếu t1 vừa done → đủ điều kiện
    expect(ordersToServe([t1Done, t2Cancelled], [t1Done])).toEqual(['o1']);

    // Nhiều phiếu cùng done trong 1 lần không bị trùng orderId; đơn khác done sẵn nhưng không nằm trong changed thì bỏ qua
    const t3Done = mkTicket({ id: 't3', orderId: 'o1', status: 'done' });
    const o2Done = mkTicket({ id: 't4', orderId: 'o2', status: 'done' });
    expect(ordersToServe([t1Done, t3Done, o2Done], [t1Done, t3Done])).toEqual(['o1']);

    // changed không có phiếu nào status === 'done' → rỗng
    const doing = mkTicket({ id: 't5', orderId: 'o3', status: 'doing' });
    expect(ordersToServe([doing, o2Done], [doing])).toEqual([]);
    expect(ordersToServe([t1Done, t2Cancelled], [t2Cancelled])).toEqual([]);
  });
});
