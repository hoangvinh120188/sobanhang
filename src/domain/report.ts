import {
  db,
  type CashEntry,
  type Category,
  type CheckIn,
  type DebtEntry,
  type Order,
  type PaymentMethod,
  type Product,
} from '../db/schema';
import { isDayPlan } from './membership';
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
    if (o.deletedAt || o.status !== 'paid') continue;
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

export interface CategoryRevenue {
  categoryId?: string;
  name: string;
  revenue: number;
  cost: number;
  qty: number;
}

export interface ExpenseByCategory {
  category: string;
  amount: number;
  drawer: number;
  outside: number;
}

export interface MonthReportInput {
  orders: Order[];
  products: Pick<Product, 'id' | 'categoryId'>[];
  categories: Pick<Category, 'id' | 'name'>[];
  debtEntries: DebtEntry[];
  cashEntries: CashEntry[];
}

export interface MonthReport {
  month: string;
  from: number;
  to: number;
  revenue: number;
  cost: number;
  grossProfit: number;
  totalExpenses: number;
  drawerExpenses: number;
  outsideExpenses: number;
  cashIn: number;
  netProfit: number;
  discount: number;
  orderCount: number;
  byMethod: Record<PaymentMethod, number>;
  debtCollected: number;
  byCategory: CategoryRevenue[];
  expensesByCategory: ExpenseByCategory[];
  top: { name: string; qty: number; revenue: number }[];
  byDay: { dayKey: string; revenue: number; orderCount: number }[];
}

/** Khóa tháng dạng YYYY-MM theo giờ máy. */
export function monthKeyOf(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Mốc đầu và cuối (ms) theo giờ máy của một tháng YYYY-MM. */
export function monthRange(month: string): { from: number; to: number; label: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new Error(`Tháng không hợp lệ: ${month}`);
  const year = Number(m[1]);
  const mon = Number(m[2]);
  if (mon < 1 || mon > 12) throw new Error(`Tháng không hợp lệ: ${month}`);
  const from = new Date(year, mon - 1, 1, 0, 0, 0, 0).getTime();
  const to = new Date(year, mon, 1, 0, 0, 0, 0).getTime() - 1;
  return { from, to, label: `${String(mon).padStart(2, '0')}/${year}` };
}

/** Phân bổ tiền đơn (sau giảm giá) về từng dòng món để tổng doanh thu theo nhóm khớp tổng doanh thu. */
function allocateOrderItemRevenues(
  order: Pick<Order, 'items' | 'subtotal' | 'discount' | 'total'>,
): number[] {
  if (order.items.length === 0) return [];
  const lineTotals = order.items.map((it) => lineTotal(it));
  if (order.discount <= 0 || order.subtotal <= 0) return lineTotals;
  let remTotal = order.total;
  let remSub = order.subtotal;
  return lineTotals.map((lt, idx) => {
    if (idx === lineTotals.length - 1 || remSub <= 0) return remTotal;
    const allocated = Math.round((lt * remTotal) / remSub);
    remTotal -= allocated;
    remSub -= lt;
    return allocated;
  });
}

/** Tổng hợp báo cáo tháng (hàm thuần không đọc DB). */
export function summarizeMonth(month: string, input: MonthReportInput): MonthReport {
  const { from, to } = monthRange(month);

  const monthOrders = input.orders.filter(
    (o) => !o.deletedAt && o.status === 'paid' && o.paidAt !== undefined && o.paidAt >= from && o.paidAt <= to,
  );
  const base = summarize(monthOrders);

  const productCategory = new Map<string, string | undefined>();
  for (const p of input.products) productCategory.set(p.id, p.categoryId);

  const categoryName = new Map<string, string>();
  for (const c of input.categories) categoryName.set(c.id, c.name);

  const catMap = new Map<string, CategoryRevenue>();
  for (const o of monthOrders) {
    const itemRevs = allocateOrderItemRevenues(o);
    for (let i = 0; i < o.items.length; i++) {
      const it = o.items[i];
      const catId = productCategory.get(it.productId);
      const rawName = catId ? categoryName.get(catId)?.trim() : undefined;
      const name = rawName || 'Khác';
      const existing = catMap.get(name) ?? {
        ...(rawName && catId ? { categoryId: catId } : {}),
        name,
        revenue: 0,
        cost: 0,
        qty: 0,
      };
      existing.revenue += itemRevs[i];
      existing.cost += it.cost * it.qty;
      existing.qty += it.qty;
      catMap.set(name, existing);
    }
  }
  const byCategory = [...catMap.values()].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name, 'vi'));

  let debtCollected = 0;
  for (const e of input.debtEntries) {
    if (e.deletedAt || e.at < from || e.at > to) continue;
    // Chỉ tính dòng trả nợ thực tế; dòng gắn orderId là hoàn nợ khi huỷ đơn.
    if (e.amount < 0 && !e.orderId) debtCollected += -e.amount;
  }

  let cashIn = 0;
  let drawerExpenses = 0;
  let outsideExpenses = 0;
  const expMap = new Map<string, ExpenseByCategory>();
  for (const c of input.cashEntries) {
    if (c.deletedAt || c.at < from || c.at > to) continue;
    if (c.type === 'in') {
      cashIn += c.amount;
    } else if (c.type === 'out') {
      const category = c.category?.trim() || 'Khác';
      const row = expMap.get(category) ?? { category, amount: 0, drawer: 0, outside: 0 };
      row.amount += c.amount;
      if (c.paidFrom === 'outside') {
        row.outside += c.amount;
        outsideExpenses += c.amount;
      } else {
        row.drawer += c.amount;
        drawerExpenses += c.amount;
      }
      expMap.set(category, row);
    }
  }

  const expensesByCategory = [...expMap.values()].sort(
    (a, b) => b.amount - a.amount || a.category.localeCompare(b.category, 'vi'),
  );
  const totalExpenses = drawerExpenses + outsideExpenses;
  const grossProfit = base.profit;
  const netProfit = grossProfit - totalExpenses + cashIn;

  return {
    month,
    from,
    to,
    revenue: base.revenue,
    cost: base.cost,
    grossProfit,
    totalExpenses,
    drawerExpenses,
    outsideExpenses,
    cashIn,
    netProfit,
    discount: base.discount,
    orderCount: base.orderCount,
    byMethod: base.byMethod,
    debtCollected,
    byCategory,
    expensesByCategory,
    top: base.top,
    byDay: base.byDay,
  };
}

/** Đọc dữ liệu từ DB và tổng hợp báo cáo cho một tháng (YYYY-MM). */
export async function monthReport(month: string): Promise<MonthReport> {
  const { from, to } = monthRange(month);
  const [orders, products, categories, debtEntries, cashEntries] = await Promise.all([
    db.orders.where('paidAt').between(from, to, true, true).toArray(),
    db.products.toArray(),
    db.categories.toArray(),
    db.debtEntries.where('at').between(from, to, true, true).toArray(),
    db.cashEntries.where('at').between(from, to, true, true).toArray(),
  ]);
  return summarizeMonth(month, { orders, products, categories, debtEntries, cashEntries });
}

export interface GymActivityReport {
  checkInCount: number;
  dayPassQty: number;
  dayPassRevenue: number;
}

/** Tổng hợp lượt tập và vé ngày bán được trong khoảng [from, to] (hàm thuần không đọc DB). */
export function summarizeGymActivity(input: {
  checkIns: Pick<CheckIn, 'deletedAt' | 'at'>[];
  orders: Pick<Order, 'deletedAt' | 'status' | 'paidAt' | 'items' | 'subtotal' | 'discount' | 'total'>[];
  products: Pick<Product, 'id' | 'plan'>[];
  from: number;
  to: number;
}): GymActivityReport {
  let checkInCount = 0;
  for (const ci of input.checkIns) {
    if (ci.deletedAt) continue;
    if (ci.at >= input.from && ci.at <= input.to) checkInCount++;
  }

  const dayPassIds = new Set(input.products.filter((p) => p.plan && isDayPlan(p.plan)).map((p) => p.id));

  let dayPassQty = 0;
  let dayPassRevenue = 0;
  for (const o of input.orders) {
    if (o.deletedAt || o.status !== 'paid') continue;
    if (o.paidAt === undefined || o.paidAt < input.from || o.paidAt > input.to) continue;
    const itemRevs = allocateOrderItemRevenues(o);
    for (let i = 0; i < o.items.length; i++) {
      const it = o.items[i];
      if (!dayPassIds.has(it.productId)) continue;
      dayPassQty += it.qty;
      dayPassRevenue += itemRevs[i];
    }
  }

  return { checkInCount, dayPassQty, dayPassRevenue };
}
