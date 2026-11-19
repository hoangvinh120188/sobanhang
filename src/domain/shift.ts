import { db, type CashEntry, type DebtEntry, type Order, type Shift, type ShiftSummary } from '../db/schema';
import { stamp } from './util';

export interface SummarizeShiftInput {
  openingCash: number;
  orders: Order[];
  debtEntries: DebtEntry[];
  cashEntries: CashEntry[];
}

export interface ShiftRange {
  from: number;
  to: number;
}

/** Tổng hợp tiền két trong khoảng [from, to], hàm thuần không đọc DB. */
export function summarize(input: SummarizeShiftInput, range: ShiftRange): ShiftSummary {
  let cashSales = 0;
  let transferSales = 0;
  let orderCount = 0;

  let cashRefunds = 0;
  for (const o of input.orders) {
    if (o.deletedAt) continue;
    // Đơn tiền mặt bán trước ca, huỷ trong ca: tiền trả lại khách lấy từ két ca này
    if (
      o.status === 'cancelled' &&
      o.paymentMethod === 'cash' &&
      o.paidAt !== undefined &&
      o.paidAt < range.from &&
      o.cancelledAt !== undefined &&
      o.cancelledAt >= range.from &&
      o.cancelledAt <= range.to
    ) {
      cashRefunds += o.total;
      continue;
    }
    if (o.status !== 'paid') continue;
    if (o.paidAt === undefined || o.paidAt < range.from || o.paidAt > range.to) continue;
    orderCount++;
    if (o.paymentMethod === 'cash') cashSales += o.total;
    else if (o.paymentMethod === 'transfer') transferSales += o.total;
  }

  let debtCollected = 0;
  for (const e of input.debtEntries) {
    if (e.deletedAt || e.at < range.from || e.at > range.to) continue;
    // Chỉ tính dòng thu nợ (amount < 0, không gắn orderId; dòng có orderId là hoàn nợ khi huỷ đơn).
    if (e.amount < 0 && !e.orderId) debtCollected += -e.amount;
  }

  let cashIn = 0;
  let cashOut = 0;
  for (const c of input.cashEntries) {
    if (c.deletedAt || c.at < range.from || c.at > range.to) continue;
    if (c.type === 'in') cashIn += c.amount;
    else if (c.type === 'out' && c.paidFrom !== 'outside') cashOut += c.amount;
  }

  const expectedCash = Math.round(input.openingCash) + cashSales + debtCollected + cashIn - cashOut - cashRefunds;
  return { cashSales, transferSales, debtCollected, cashIn, cashOut, cashRefunds, expectedCash, orderCount };
}

export interface CategoryAmount {
  category: string;
  amount: number;
}

export interface ShiftCashOutDetails {
  byCategory: CategoryAmount[];
  outsideTotal: number;
}

/** Tổng hợp chi từ két theo loại và tổng chi trả ngoài trong khoảng [from, to]. */
export function summarizeShiftCashOut(cashEntries: CashEntry[], range: ShiftRange): ShiftCashOutDetails {
  const map = new Map<string, number>();
  let outsideTotal = 0;
  for (const c of cashEntries) {
    if (c.deletedAt || c.type !== 'out' || c.at < range.from || c.at > range.to) continue;
    if (c.paidFrom === 'outside') {
      outsideTotal += c.amount;
      continue;
    }
    const cat = c.category?.trim() || 'Khác';
    map.set(cat, (map.get(cat) ?? 0) + c.amount);
  }
  const byCategory = [...map.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category, 'vi'));
  return { byCategory, outsideTotal };
}

/** Đọc các khoản chi trong khoảng thời gian của ca để phân loại chi từ két. */
export async function shiftCashOutDetails(shift: Shift, now = Date.now()): Promise<ShiftCashOutDetails> {
  const from = shift.openedAt;
  const to = Math.max(from, shift.closedAt ?? now);
  const entries = await db.cashEntries.where('at').between(from, to, true, true).toArray();
  return summarizeShiftCashOut(entries, { from, to });
}

/** Lấy ca đang mở (chưa chốt và chưa xoá mềm). */
export async function getOpenShift(): Promise<Shift | undefined> {
  const rows = await db.shifts.orderBy('openedAt').reverse().toArray();
  return rows.find((s) => s.closedAt == null && !s.deletedAt);
}

/** Mở ca mới với số tiền lẻ có sẵn trong két (VND nguyên >= 0). */
export async function openShift(openingCash: number, staffName?: string): Promise<Shift> {
  if (!Number.isInteger(openingCash) || openingCash < 0) {
    throw new Error('Tiền đầu ca phải là số nguyên không âm');
  }
  const cleanStaff = staffName?.trim();
  return db.transaction('rw', db.shifts, async () => {
    const existing = await getOpenShift();
    if (existing) throw new Error('Đang có ca chưa chốt');
    const at = Date.now();
    const shift: Shift = {
      ...stamp(at),
      openedAt: at,
      openingCash,
      ...(cleanStaff ? { staffName: cleanStaff } : {}),
    };
    await db.shifts.add(shift);
    return shift;
  });
}

/** Tính số liệu của một ca bằng cách đọc các bảng theo index thời gian. */
export async function shiftSummary(shift: Shift, now = Date.now()): Promise<ShiftSummary> {
  const from = shift.openedAt;
  const to = Math.max(from, shift.closedAt ?? now);
  // Đọc từ lúc mở ca trở đi (không chặn trên) để useLiveQuery theo dõi cả đơn bán sau thời điểm này;
  // summarize lọc lại đúng khoảng [from, to].
  const [paidOrders, cancelledOrders, debtEntries, cashEntries] = await Promise.all([
    db.orders.where('paidAt').aboveOrEqual(from).toArray(),
    db.orders
      .where('status')
      .equals('cancelled')
      .filter((o) => (o.cancelledAt ?? 0) >= from)
      .toArray(),
    db.debtEntries.where('at').aboveOrEqual(from).toArray(),
    db.cashEntries.where('at').aboveOrEqual(from).toArray(),
  ]);
  const seen = new Set(paidOrders.map((o) => o.id));
  const orders = [...paidOrders, ...cancelledOrders.filter((o) => !seen.has(o.id))];
  return summarize({ openingCash: shift.openingCash, orders, debtEntries, cashEntries }, { from, to });
}

/** Chốt ca đang mở: tính summary tại thời điểm chốt và lưu tiền đếm thực tế. */
export async function closeShift(id: string, countedCash: number, note?: string): Promise<Shift> {
  if (!Number.isInteger(countedCash) || countedCash < 0) {
    throw new Error('Tiền đếm được phải là số nguyên không âm');
  }
  return db.transaction('rw', [db.shifts, db.orders, db.debtEntries, db.cashEntries], async () => {
    const shift = await db.shifts.get(id);
    if (!shift || shift.deletedAt) throw new Error('Không tìm thấy ca');
    if (shift.closedAt != null) throw new Error('Ca này đã chốt');
    const at = Math.max(shift.openedAt, Date.now());
    const summary = await shiftSummary(shift, at);
    const trimmedNote = note?.trim();
    const closed: Shift = {
      ...shift,
      closedAt: at,
      countedCash,
      summary,
      updatedAt: at,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };
    await db.shifts.put(closed);
    return closed;
  });
}

/** Danh sách các ca đã chốt gần nhất. */
export async function listClosedShifts(limit = 30): Promise<Shift[]> {
  return db.shifts
    .orderBy('closedAt')
    .reverse()
    .filter((s) => s.closedAt != null && !s.deletedAt)
    .limit(limit)
    .toArray();
}
