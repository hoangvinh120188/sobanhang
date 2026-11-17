import { describe, expect, it } from 'vitest';
import type { Order } from '../db/schema';
import { canDo, ORDER_ACTIONS, orderPhase, type OrderAction, type OrderPhase } from './orderState';

type PhaseSample = Pick<Order, 'status' | 'serving' | 'mergedInto'>;

const SAMPLES: Record<OrderPhase, PhaseSample> = {
  open: { status: 'open' },
  waiting: { status: 'paid', serving: 'waiting' },
  served: { status: 'paid', serving: 'done' },
  paid: { status: 'paid' },
  cancelled: { status: 'cancelled' },
  merged: { status: 'cancelled', mergedInto: 'ord-target' },
};

const ALL_PHASES: readonly OrderPhase[] = ['open', 'waiting', 'served', 'paid', 'cancelled', 'merged'];
const ALL_ACTIONS: readonly OrderAction[] = ['edit', 'pay', 'kitchen', 'move', 'merge', 'split', 'serve', 'unserve', 'cancel'];

describe('orderState', () => {
  it('orderPhase nhận diện đúng cả 6 trạng thái', () => {
    expect(orderPhase(SAMPLES.open)).toBe('open');
    expect(orderPhase(SAMPLES.waiting)).toBe('waiting');
    expect(orderPhase(SAMPLES.served)).toBe('served');
    expect(orderPhase(SAMPLES.paid)).toBe('paid');
    expect(orderPhase(SAMPLES.cancelled)).toBe('cancelled');
    expect(orderPhase(SAMPLES.merged)).toBe('merged');
  });

  it('bảng ORDER_ACTIONS khớp luật chuyển trạng thái', () => {
    expect(Object.keys(ORDER_ACTIONS).sort()).toEqual([...ALL_PHASES].sort());
    expect(ORDER_ACTIONS.open).toEqual(['edit', 'pay', 'kitchen', 'move', 'merge', 'split', 'cancel']);
    expect(ORDER_ACTIONS.waiting).toEqual(['serve', 'cancel']);
    expect(ORDER_ACTIONS.served).toEqual(['unserve', 'cancel']);
    expect(ORDER_ACTIONS.paid).toEqual(['cancel']);
    expect(ORDER_ACTIONS.cancelled).toEqual([]);
    expect(ORDER_ACTIONS.merged).toEqual([]);
  });

  it('canDo khớp bảng ORDER_ACTIONS cho mọi cặp trạng thái × hành động', () => {
    for (const phase of ALL_PHASES) {
      const allowed = ORDER_ACTIONS[phase];
      for (const action of ALL_ACTIONS) {
        expect(canDo(SAMPLES[phase], action)).toBe(allowed.includes(action));
      }
    }
  });
});
