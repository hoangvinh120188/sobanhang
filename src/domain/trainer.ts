import {
  db,
  type CashEntry,
  type CheckIn,
  type Customer,
  type Membership,
  type Trainer,
} from '../db/schema';
import { CheckInError, type CheckInOptions } from './checkin';
import { membershipStatus } from './membership';
import { monthRange } from './report';
import { assertShiftOpenForGym } from './shiftGuard';
import { dayKey, stamp } from './util';

export interface TrainerSessionItem {
  checkInId: string;
  at: number;
  dayKey: string;
  customerId: string;
  customerName: string;
  membershipId?: string;
  fee: number;
}

export interface TrainerPayoutItem {
  cashEntryId: string;
  at: number;
  amount: number;
  paidFrom: 'drawer' | 'outside';
  note: string;
}

export interface TrainerMonthItem {
  trainer: Trainer;
  sessionCount: number;
  totalFee: number;
  paidFee: number;
  remainingFee: number;
  sessions: TrainerSessionItem[];
  payouts: TrainerPayoutItem[];
}

export interface TrainerMonthReport {
  month: string;
  from: number;
  to: number;
  trainers: TrainerMonthItem[];
  totalSessions: number;
  totalFee: number;
  totalPaid: number;
  totalRemaining: number;
}

function dayNoonMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
}

/** Chọn gói PT còn hạn còn buổi, ưu tiên hết hạn sớm nhất. */
export function pickPtMembership(memberships: readonly Membership[], today: string): Membership | undefined {
  const usable = memberships.filter((m) => {
    if (!m.pt || m.sessionsTotal === undefined) return false;
    const st = membershipStatus(m, today);
    return st === 'active' || st === 'expiring';
  });
  if (usable.length === 0) return undefined;
  return usable.sort(
    (a, b) => a.endDay.localeCompare(b.endDay) || a.startDay.localeCompare(b.startDay) || a.createdAt - b.createdAt,
  )[0];
}

/**
 * Ghi một buổi tập PT:
 * - Dùng gói PT còn hạn còn buổi (ưu tiên hết hạn sớm nhất), trừ 1 buổi.
 * - Ghi CheckIn với trainerId + trainerFee chụp từ trainer.sessionFee lúc ghi.
 * - Không có gói PT dùng được → CheckInError('no-pt-plan').
 * - Đã ghi buổi PT cho hội viên này hôm nay → CheckInError('already-today'), trừ khi force = true.
 */
export async function recordPtSession(
  customerId: string,
  trainerId: string,
  todayOrOpts?: string | CheckInOptions,
  maybeOpts?: CheckInOptions,
): Promise<CheckIn> {
  const opts: CheckInOptions =
    typeof todayOrOpts === 'string' ? { ...maybeOpts, today: todayOrOpts } : (todayOrOpts ?? {});
  const now = Date.now();
  const at = opts.at ?? (opts.today && opts.today !== dayKey(now) ? dayNoonMs(opts.today) : now);
  const today = opts.today ?? dayKey(at);
  const force = !!opts.force;

  return db.transaction('rw', [db.customers, db.trainers, db.memberships, db.checkIns], async () => {
    const [customer, trainer] = await Promise.all([db.customers.get(customerId), db.trainers.get(trainerId)]);
    if (!customer || customer.deletedAt) throw new Error('Không tìm thấy hội viên');
    if (!trainer || trainer.deletedAt) throw new Error('Không tìm thấy huấn luyện viên');
    if (!trainer.active) throw new Error('Huấn luyện viên này đã nghỉ làm');

    const memberships = await db.memberships.where('customerId').equals(customerId).toArray();
    const chosen = pickPtMembership(memberships, today);
    if (!chosen) {
      throw new CheckInError('no-pt-plan', 'Hội viên chưa có gói PT còn buổi');
    }

    if (!force) {
      const todayRows = await db.checkIns.where('dayKey').equals(today).toArray();
      if (todayRows.some((ci) => !ci.deletedAt && ci.customerId === customerId && !!ci.trainerId)) {
        throw new CheckInError('already-today', 'Hội viên đã ghi buổi PT hôm nay');
      }
    }

    await db.memberships.update(chosen.id, {
      sessionsUsed: chosen.sessionsUsed + 1,
      updatedAt: at,
    });

    const ci: CheckIn = {
      ...stamp(at),
      customerId,
      membershipId: chosen.id,
      usedSession: true,
      dayKey: today,
      at,
      trainerId: trainer.id,
      trainerFee: trainer.sessionFee,
    };
    await db.checkIns.add(ci);
    return ci;
  });
}

/** Thêm hoặc cập nhật thông tin huấn luyện viên. */
export async function saveTrainer(input: {
  id?: string;
  name: string;
  phone: string;
  sessionFee: number;
  active: boolean;
}): Promise<Trainer> {
  const name = input.name.trim();
  if (!name) throw new Error('Chưa nhập tên huấn luyện viên');
  if (!Number.isFinite(input.sessionFee) || input.sessionFee < 0) {
    throw new Error('Tiền công mỗi buổi không hợp lệ');
  }
  const sessionFee = Math.round(input.sessionFee);
  const phone = input.phone.trim();
  const at = Date.now();

  return db.transaction('rw', db.trainers, async () => {
    if (input.id) {
      const existing = await db.trainers.get(input.id);
      if (!existing || existing.deletedAt) throw new Error('Không tìm thấy huấn luyện viên');
      const next: Trainer = {
        ...existing,
        name,
        phone,
        sessionFee,
        active: input.active,
        updatedAt: at,
      };
      await db.trainers.put(next);
      return next;
    }
    const created: Trainer = {
      ...stamp(at),
      name,
      phone,
      sessionFee,
      active: input.active,
    };
    await db.trainers.add(created);
    return created;
  });
}

/** Đổi PT phụ trách cho một gói PT đã bán. */
export async function setMembershipTrainer(membershipId: string, trainerId?: string): Promise<void> {
  const cleanTrainerId = trainerId?.trim() || undefined;
  await db.transaction('rw', [db.memberships, db.trainers], async () => {
    const m = await db.memberships.get(membershipId);
    if (!m || m.deletedAt) throw new Error('Không tìm thấy gói tập');
    if (cleanTrainerId) {
      const t = await db.trainers.get(cleanTrainerId);
      if (!t || t.deletedAt) throw new Error('Không tìm thấy huấn luyện viên');
    }
    await db.memberships.update(membershipId, {
      trainerId: cleanTrainerId,
      updatedAt: Date.now(),
    });
  });
}

/** Trả tiền công PT cho tháng YYYY-MM: tạo khoản chi loại "Lương nhân viên" gắn trainerId và payMonth. */
export async function payTrainerFee(input: {
  trainerId: string;
  month: string;
  amount: number;
  paidFrom: 'drawer' | 'outside';
  note?: string;
  at?: number;
}): Promise<CashEntry> {
  const { label } = monthRange(input.month);
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Số tiền phải lớn hơn 0');
  }
  const at = input.at ?? Date.now();

  return db.transaction('rw', [db.trainers, db.cashEntries, db.settings, db.shifts], async () => {
    if (input.paidFrom === 'drawer') {
      await assertShiftOpenForGym();
    }
    const trainer = await db.trainers.get(input.trainerId);
    if (!trainer || trainer.deletedAt) throw new Error('Không tìm thấy huấn luyện viên');

    const cleanNote = input.note?.trim() || `Tiền công PT ${trainer.name} tháng ${label}`;
    const entry: CashEntry = {
      ...stamp(at),
      type: 'out',
      amount,
      note: cleanNote,
      at,
      category: 'Lương nhân viên',
      paidFrom: input.paidFrom,
      trainerId: trainer.id,
      payMonth: input.month,
    };
    await db.cashEntries.add(entry);
    return entry;
  });
}

export interface SummarizeTrainerMonthInput {
  trainers: Trainer[];
  checkIns: CheckIn[];
  cashEntries: CashEntry[];
  customers: Pick<Customer, 'id' | 'name'>[];
}

/** Tổng hợp buổi dạy và tiền công từng PT trong tháng YYYY-MM (hàm thuần không đọc DB). */
export function summarizeTrainerMonth(month: string, input: SummarizeTrainerMonthInput): TrainerMonthReport {
  const { from, to } = monthRange(month);
  const customerNameById = new Map(input.customers.map((c) => [c.id, c.name]));

  const sessionsByTrainer = new Map<string, TrainerSessionItem[]>();
  for (const ci of input.checkIns) {
    if (ci.deletedAt || !ci.trainerId) continue;
    if (ci.at < from || ci.at > to) continue;
    const item: TrainerSessionItem = {
      checkInId: ci.id,
      at: ci.at,
      dayKey: ci.dayKey,
      customerId: ci.customerId,
      customerName: customerNameById.get(ci.customerId) ?? 'Hội viên',
      membershipId: ci.membershipId,
      fee: ci.trainerFee ?? 0,
    };
    const arr = sessionsByTrainer.get(ci.trainerId);
    if (arr) arr.push(item);
    else sessionsByTrainer.set(ci.trainerId, [item]);
  }

  const payoutsByTrainer = new Map<string, TrainerPayoutItem[]>();
  for (const c of input.cashEntries) {
    if (c.deletedAt || c.type !== 'out' || !c.trainerId) continue;
    const matchesMonth = c.payMonth ? c.payMonth === month : c.at >= from && c.at <= to;
    if (!matchesMonth) continue;
    const item: TrainerPayoutItem = {
      cashEntryId: c.id,
      at: c.at,
      amount: c.amount,
      paidFrom: c.paidFrom ?? 'drawer',
      note: c.note,
    };
    const arr = payoutsByTrainer.get(c.trainerId);
    if (arr) arr.push(item);
    else payoutsByTrainer.set(c.trainerId, [item]);
  }

  const trainers: TrainerMonthItem[] = [];
  for (const t of input.trainers) {
    const sessions = (sessionsByTrainer.get(t.id) ?? []).sort((a, b) => b.at - a.at);
    const payouts = (payoutsByTrainer.get(t.id) ?? []).sort((a, b) => b.at - a.at);
    if (t.deletedAt && sessions.length === 0 && payouts.length === 0) continue;
    if (!t.active && sessions.length === 0 && payouts.length === 0) continue;

    const totalFee = sessions.reduce((s, x) => s + x.fee, 0);
    const paidFee = payouts.reduce((s, x) => s + x.amount, 0);
    trainers.push({
      trainer: t,
      sessionCount: sessions.length,
      totalFee,
      paidFee,
      remainingFee: totalFee - paidFee,
      sessions,
      payouts,
    });
  }

  trainers.sort(
    (a, b) =>
      b.sessionCount - a.sessionCount ||
      b.totalFee - a.totalFee ||
      a.trainer.name.localeCompare(b.trainer.name, 'vi'),
  );

  const totalSessions = trainers.reduce((s, x) => s + x.sessionCount, 0);
  const totalFee = trainers.reduce((s, x) => s + x.totalFee, 0);
  const totalPaid = trainers.reduce((s, x) => s + x.paidFee, 0);

  return {
    month,
    from,
    to,
    trainers,
    totalSessions,
    totalFee,
    totalPaid,
    totalRemaining: totalFee - totalPaid,
  };
}

/** Đọc DB và tổng hợp báo cáo tiền công PT cho tháng YYYY-MM. */
export async function trainerMonthReport(month: string): Promise<TrainerMonthReport> {
  const { from, to } = monthRange(month);
  const [trainers, checkIns, cashEntries, customers] = await Promise.all([
    db.trainers.toArray(),
    db.checkIns.where('at').between(from, to, true, true).toArray(),
    db.cashEntries.toArray(),
    db.customers.toArray(),
  ]);
  return summarizeTrainerMonth(month, { trainers, checkIns, cashEntries, customers });
}
