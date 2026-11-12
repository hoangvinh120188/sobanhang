import type { Order, PaymentMethod } from '../db/schema';
import { lineTotal } from './order';

export interface Summary {
  revenue: number;
  cost: number;
  profit: number;
  discount: number;
  orderCount: number;
  byMethod: Record<PaymentMethod, number>;
  top: { name: string; qty: number; revenue: number }[];
  byDay: { dayKey: string; revenue: number; orderCount: number }[];
}

/** Tổng hợp doanh thu từ danh sách đơn; chỉ tính đơn đã thanh toán. */
export function summarize(orders: Order[]): Summary {
  const s: Summary = {
    revenue: 0,
    cost: 0,
    profit: 0,
    discount: 0,
    orderCount: 0,
    byMethod: { cash: 0, transfer: 0, debt: 0 },
    top: [],
    byDay: [],
  };
  const products = new Map<string, { name: string; qty: number; revenue: number }>();
  const days = new Map<string, { dayKey: string; revenue: number; orderCount: number }>();

  for (const o of orders) {
    if (o.status !== 'paid') continue;
    s.orderCount++;
    s.revenue += o.total;
    s.discount += o.discount;
    if (o.paymentMethod) s.byMethod[o.paymentMethod] += o.total;

    const day = days.get(o.dayKey) ?? { dayKey: o.dayKey, revenue: 0, orderCount: 0 };
    day.revenue += o.total;
    day.orderCount++;
    days.set(o.dayKey, day);

    for (const it of o.items) {
      s.cost += it.cost * it.qty;
      const p = products.get(it.productId) ?? { name: it.name, qty: 0, revenue: 0 };
      p.qty += it.qty;
      p.revenue += lineTotal(it);
      products.set(it.productId, p);
    }
  }
  s.profit = s.revenue - s.cost;
  s.top = [...products.values()].sort((a, b) => b.revenue - a.revenue);
  s.byDay = [...days.values()].sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  return s;
}
