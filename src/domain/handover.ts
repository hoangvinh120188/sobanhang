import {
  db,
  type CashEntry,
  type Handover,
  type HandoverSummary,
  type Shift,
} from '../db/schema';
import { summarizeShiftCashOut, type CategoryAmount, type ShiftCashOutDetails, type ShiftRange } from './shift';
import { stamp } from './util';

export interface SummarizeHandoverResult {
  summary: HandoverSummary;
  cashOnHand: number;
}

export type HandoverPreview =
  | {
      ok: false;
      code: 'open-shift' | 'no-shifts';
      reason: string;
    }
  | {
      ok: true;
      fromAt: number;
      toAt: number;
      hasPrevHandover: boolean;
      shifts: Shift[];
      shiftIds: string[];
      cashOnHand: number;
      summary: HandoverSummary;
      cashOutByCategory: CategoryAmount[];
      lastKeptCash?: number;
    };

function sortHandoversDesc(rows: Handover[]): Handover[] {
  return rows.sort((a, b) => b.closedAt - a.closedAt || b.createdAt - a.createdAt);
}

function sortShiftsAsc(rows: Shift[]): Shift[] {
  return rows.sort(
    (a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0) || a.openedAt - b.openedAt || a.createdAt - b.createdAt,
  );
}

/** Lần chốt sổ chưa xóa mềm mới nhất. */
export async function getLatestHandover(): Promise<Handover | undefined> {
  const rows = sortHandoversDesc(await db.handovers.orderBy('closedAt').reverse().toArray());
  return rows.find((h) => !h.deletedAt);
}

/** Mốc khóa sổ: closedAt của lần chốt sổ chưa xóa mềm mới nhất; chưa có thì 0. */
export async function getLockAt(): Promise<number> {
  const latest = await getLatestHandover();
  return latest?.closedAt ?? 0;
}

/**
 * Tổng hợp các ca đã chốt và khoản chi trả ngoài trong khoảng (from, to] (hàm thuần không đọc DB).
 * Trả về summary và cashOnHand (= countedCash của ca có closedAt lớn nhất).
 */
export function summarizeHandover(
  shifts: Shift[],
  cashEntries: CashEntry[],
  range: ShiftRange,
): SummarizeHandoverResult {
  let cashSales = 0;
  let transferSales = 0;
  let debtCollected = 0;
  let cashIn = 0;
  let cashOut = 0;
  let cashRefunds = 0;
  let shiftDiff = 0;
  let orderCount = 0;
  let shiftCount = 0;

  let latestShift: Shift | undefined;
  for (const s of shifts) {
    if (s.deletedAt || s.closedAt == null) continue;
    shiftCount++;
    const sum = s.summary;
    cashSales += sum?.cashSales ?? 0;
    transferSales += sum?.transferSales ?? 0;
    debtCollected += sum?.debtCollected ?? 0;
    cashIn += sum?.cashIn ?? 0;
    cashOut += sum?.cashOut ?? 0;
    cashRefunds += sum?.cashRefunds ?? 0;
    orderCount += sum?.orderCount ?? 0;

    const expected = sum?.expectedCash ?? s.openingCash;
    const counted = s.countedCash ?? 0;
    shiftDiff += counted - expected;

    if (
      !latestShift ||
      s.closedAt > latestShift.closedAt! ||
      (s.closedAt === latestShift.closedAt &&
        (s.openedAt > latestShift.openedAt || (s.openedAt === latestShift.openedAt && s.createdAt > latestShift.createdAt)))
    ) {
      latestShift = s;
    }
  }

  let outsidePaid = 0;
  for (const c of cashEntries) {
    if (c.deletedAt || c.type !== 'out' || c.paidFrom !== 'outside') continue;
    if (c.at > range.from && c.at <= range.to) {
      outsidePaid += c.amount;
    }
  }

  return {
    summary: {
      shiftCount,
      cashSales,
      transferSales,
      debtCollected,
      cashIn,
      cashOut,
      cashRefunds,
      outsidePaid,
      shiftDiff,
      orderCount,
    },
    cashOnHand: latestShift?.countedCash ?? 0,
  };
}

/** Chi tiết các khoản chi từ két theo loại cho một lần chốt sổ. */
export async function handoverCashOutDetails(
  handover: Pick<Handover, 'id' | 'fromAt' | 'closedAt'>,
): Promise<ShiftCashOutDetails> {
  if (handover.closedAt < handover.fromAt) return { byCategory: [], outsideTotal: 0 };
  const prev = await db.handovers
    .where('closedAt')
    .equals(handover.fromAt)
    .filter((h) => !h.deletedAt && h.id !== handover.id)
    .first();
  const excludeFromBoundary = !!prev;
  const entries = await db.cashEntries
    .where('at')
    .between(handover.fromAt, handover.closedAt, !excludeFromBoundary, true)
    .toArray();
  const rangeFrom = excludeFromBoundary ? handover.fromAt + 1 : handover.fromAt;
  return summarizeShiftCashOut(entries, { from: rangeFrom, to: handover.closedAt });
}

/** Xem trước số liệu chốt sổ tại thời điểm `now`, hoặc lý do chưa chốt được. */
export async function previewHandover(now = Date.now()): Promise<HandoverPreview> {
  const [shifts, latest] = await Promise.all([db.shifts.toArray(), getLatestHandover()]);

  const hasOpen = shifts.some((s) => !s.deletedAt && s.closedAt == null);
  if (hasOpen) {
    return {
      ok: false,
      code: 'open-shift',
      reason: 'Đang có ca chưa chốt. Hãy chốt ca trước rồi chốt sổ.',
    };
  }

  const lockAt = latest?.closedAt ?? 0;
  const gathered = sortShiftsAsc(
    shifts.filter((s) => !s.deletedAt && s.closedAt != null && s.closedAt > lockAt && s.closedAt <= now),
  );
  if (gathered.length === 0) {
    return {
      ok: false,
      code: 'no-shifts',
      reason: 'Chưa có ca nào chốt từ lần chốt sổ trước.',
    };
  }

  const minOpenedAt = gathered.reduce((m, s) => Math.min(m, s.openedAt), gathered[0].openedAt);
  const fromAt = latest ? latest.closedAt : minOpenedAt;
  // Lần đầu tiên giữ nguyên biên openedAt của ca sớm nhất để khoản ghi cùng mili-giây không bị sót.
  const rangeFrom = latest ? latest.closedAt : minOpenedAt - 1;

  const cashEntries = await db.cashEntries.where('at').between(rangeFrom, now, false, true).toArray();
  const { summary, cashOnHand } = summarizeHandover(gathered, cashEntries, { from: rangeFrom, to: now });
  const cashOutDetails = summarizeShiftCashOut(cashEntries, { from: rangeFrom + 1, to: now });

  return {
    ok: true,
    fromAt,
    toAt: now,
    hasPrevHandover: !!latest,
    shifts: gathered,
    shiftIds: gathered.map((s) => s.id),
    cashOnHand,
    summary,
    cashOutByCategory: cashOutDetails.byCategory,
    lastKeptCash: latest?.keptCash,
  };
}

/** Thực hiện chốt sổ giao tiền cho chủ trong một transaction. */
export async function closeHandover(input: {
  handedCash: number;
  staffName?: string;
  note?: string;
  at?: number;
}): Promise<Handover> {
  if (!Number.isInteger(input.handedCash)) {
    throw new Error('Tiền giao chủ phải là số nguyên');
  }
  if (input.handedCash < 0) {
    throw new Error('Tiền giao chủ không được âm');
  }

  return db.transaction('rw', [db.shifts, db.cashEntries, db.handovers], async () => {
    const at = input.at ?? Date.now();
    const preview = await previewHandover(at);
    if (!preview.ok) {
      throw new Error(preview.reason);
    }
    if (input.handedCash > preview.cashOnHand) {
      throw new Error('Tiền giao chủ không được lớn hơn tiền mặt trong két');
    }

    const cleanStaff = input.staffName?.trim();
    const cleanNote = input.note?.trim();
    const handover: Handover = {
      ...stamp(at),
      fromAt: preview.fromAt,
      closedAt: at,
      ...(cleanStaff ? { staffName: cleanStaff } : {}),
      cashOnHand: preview.cashOnHand,
      handedCash: input.handedCash,
      keptCash: preview.cashOnHand - input.handedCash,
      summary: preview.summary,
      shiftIds: preview.shiftIds,
      ...(cleanNote ? { note: cleanNote } : {}),
    };
    await db.handovers.add(handover);
    return handover;
  });
}

/** Chỉ hủy được lần chốt sổ mới nhất chưa xóa; xóa mềm để mở khóa lại kỳ đó. */
export async function cancelLastHandover(id: string): Promise<void> {
  await db.transaction('rw', db.handovers, async () => {
    const target = await db.handovers.get(id);
    if (!target || target.deletedAt) {
      throw new Error('Không tìm thấy lần chốt sổ');
    }
    const latest = await getLatestHandover();
    if (!latest || latest.id !== target.id) {
      throw new Error('Chỉ hủy được lần chốt sổ gần nhất');
    }
    const at = Date.now();
    await db.handovers.update(target.id, { deletedAt: at, updatedAt: at });
  });
}

/** Danh sách các lần chốt sổ, mới nhất trước, gồm cả bản đã hủy. */
export async function listHandovers(limit = 30): Promise<Handover[]> {
  const rows = sortHandoversDesc(await db.handovers.orderBy('closedAt').reverse().toArray());
  return rows.slice(0, limit);
}

/** Xóa mềm khoản thu chi; chặn nếu khoản thuộc kỳ đã chốt sổ. */
export async function deleteCashEntry(id: string): Promise<void> {
  await db.transaction('rw', [db.cashEntries, db.handovers], async () => {
    const entry = await db.cashEntries.get(id);
    if (!entry) throw new Error('Không tìm thấy khoản thu chi');
    const lockAt = await getLockAt();
    if (entry.at <= lockAt) {
      throw new Error('Khoản này thuộc kỳ đã chốt sổ, không sửa được');
    }
    if (entry.deletedAt) return;
    const now = Date.now();
    await db.cashEntries.update(id, { deletedAt: now, updatedAt: now });
  });
}

/** Hoàn tác xóa mềm khoản thu chi; chặn nếu khoản thuộc kỳ đã chốt sổ. */
export async function restoreCashEntry(id: string): Promise<void> {
  await db.transaction('rw', [db.cashEntries, db.handovers], async () => {
    const entry = await db.cashEntries.get(id);
    if (!entry) throw new Error('Không tìm thấy khoản thu chi');
    const lockAt = await getLockAt();
    if (entry.at <= lockAt) {
      throw new Error('Khoản này thuộc kỳ đã chốt sổ, không sửa được');
    }
    if (!entry.deletedAt) return;
    await db.cashEntries.update(id, { deletedAt: undefined, updatedAt: Date.now() });
  });
}
