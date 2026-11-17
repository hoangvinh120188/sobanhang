// Đây là nơi duy nhất ghi luật chuyển trạng thái của đơn.
import type { Order } from '../db/schema';

export type OrderPhase = 'open' | 'waiting' | 'served' | 'paid' | 'cancelled' | 'merged';
export type OrderAction = 'edit' | 'pay' | 'kitchen' | 'move' | 'merge' | 'split' | 'serve' | 'unserve' | 'cancel';

type OrderStateInput = Pick<Order, 'status' | 'serving' | 'mergedInto'>;

export function orderPhase(o: OrderStateInput): OrderPhase {
  if (o.status === 'cancelled') return o.mergedInto ? 'merged' : 'cancelled';
  if (o.status === 'paid') {
    if (o.serving === 'waiting') return 'waiting';
    if (o.serving === 'done') return 'served';
    return 'paid';
  }
  return 'open';
}

export const ORDER_ACTIONS: Record<OrderPhase, readonly OrderAction[]> = {
  open: ['edit', 'pay', 'kitchen', 'move', 'merge', 'split', 'cancel'],
  waiting: ['serve', 'cancel'],
  served: ['unserve', 'cancel'],
  paid: ['cancel'],
  cancelled: [],
  merged: [],
};

export function canDo(o: OrderStateInput, action: OrderAction): boolean {
  return ORDER_ACTIONS[orderPhase(o)].includes(action);
}
