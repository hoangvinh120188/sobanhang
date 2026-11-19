import { db, type CheckIn, type Membership } from '../db/schema';
import { membershipStatus } from './membership';
import { dayKey, stamp } from './util';

export const MEMBER_QR_PREFIX = 'SBH-HV:';

export function memberQrPayload(customerId: string): string {
  return `${MEMBER_QR_PREFIX}${customerId}`;
}

export function parseMemberQr(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(MEMBER_QR_PREFIX)) return null;
  const id = trimmed.slice(MEMBER_QR_PREFIX.length).trim();
  return id || null;
}

export type CheckInErrorCode = 'no-plan' | 'already-today' | 'no-pt-plan';

export class CheckInError extends Error {
  code: CheckInErrorCode;

  constructor(code: CheckInErrorCode, message: string) {
    super(message);
    this.name = 'CheckInError';
    this.code = code;
  }
}

export interface CheckInOptions {
  today?: string;
  at?: number;
  force?: boolean;
}

/** Chọn gói ưu tiên khi điểm danh: gói buổi (không phải PT) còn hạn còn buổi trước, rồi mới tới gói tháng/ngày còn hạn. */
export function pickCheckInMembership(memberships: readonly Membership[], today: string): Membership | undefined {
  const usable = memberships.filter((m) => {
    if (m.pt) return false;
    const st = membershipStatus(m, today);
    return st === 'active' || st === 'expiring';
  });
  if (usable.length === 0) return undefined;

  const byEarliestEnd = (a: Membership, b: Membership) =>
    a.endDay.localeCompare(b.endDay) || a.startDay.localeCompare(b.startDay) || a.createdAt - b.createdAt;

  const sessionPlan = usable.filter((m) => m.sessionsTotal !== undefined).sort(byEarliestEnd)[0];
  if (sessionPlan) return sessionPlan;

  // Gói tháng trước vé ngày: vé ngày đã có lượt vào tạo kèm lúc bán.
  const monthly = usable.filter((m) => m.sessionsTotal === undefined && m.days === undefined).sort(byEarliestEnd)[0];
  if (monthly) return monthly;
  return usable.filter((m) => m.sessionsTotal === undefined).sort(byEarliestEnd)[0];
}

/**
 * Điểm danh hội viên vào phòng tập:
 * - Ưu tiên gói buổi (trừ 1 buổi); không có thì dùng gói tháng/ngày (không trừ).
 * - Không có gói dùng được → ném CheckInError('no-plan'), trừ khi force = true.
 * - Điểm danh lần 2 trong ngày bằng gói buổi → ném CheckInError('already-today'), trừ khi force = true.
 */
export async function checkIn(
  customerId: string,
  todayOrOpts?: string | CheckInOptions,
  maybeOpts?: CheckInOptions,
): Promise<CheckIn> {
  const opts: CheckInOptions =
    typeof todayOrOpts === 'string' ? { ...maybeOpts, today: todayOrOpts } : (todayOrOpts ?? {});
  const at = opts.at ?? Date.now();
  const today = opts.today ?? dayKey(at);
  const force = !!opts.force;

  return db.transaction('rw', [db.customers, db.memberships, db.checkIns], async () => {
    const customer = await db.customers.get(customerId);
    if (!customer || customer.deletedAt) throw new Error('Không tìm thấy hội viên');

    const memberships = await db.memberships.where('customerId').equals(customerId).toArray();
    const chosen = pickCheckInMembership(memberships, today);

    if (!chosen) {
      if (!force) {
        throw new CheckInError('no-plan', 'Hội viên chưa có gói tập còn hạn');
      }
      const ci: CheckIn = {
        ...stamp(at),
        customerId,
        usedSession: false,
        dayKey: today,
        at,
      };
      await db.checkIns.add(ci);
      return ci;
    }

    const isSession = chosen.sessionsTotal !== undefined;
    if (isSession && !force) {
      const todayRows = await db.checkIns.where('dayKey').equals(today).toArray();
      if (todayRows.some((ci) => !ci.deletedAt && ci.customerId === customerId && !ci.trainerId)) {
        throw new CheckInError('already-today', 'Hội viên đã điểm danh hôm nay');
      }
    }

    if (isSession) {
      await db.memberships.update(chosen.id, { sessionsUsed: chosen.sessionsUsed + 1, updatedAt: at });
    }

    const ci: CheckIn = {
      ...stamp(at),
      customerId,
      membershipId: chosen.id,
      usedSession: isSession,
      dayKey: today,
      at,
    };
    await db.checkIns.add(ci);
    return ci;
  });
}

/** Huỷ lượt điểm danh trong ngày: xóa mềm lượt đó và hoàn 1 buổi nếu đã trừ. */
export async function undoCheckIn(id: string, today = dayKey(Date.now())): Promise<void> {
  await db.transaction('rw', [db.checkIns, db.memberships], async () => {
    const ci = await db.checkIns.get(id);
    if (!ci || ci.deletedAt) throw new Error('Không tìm thấy lượt điểm danh');
    if (ci.dayKey !== today) throw new Error('Chỉ huỷ được lượt điểm danh trong hôm nay');

    const at = Date.now();
    if (ci.usedSession && ci.membershipId) {
      const m = await db.memberships.get(ci.membershipId);
      if (m && !m.deletedAt && m.sessionsUsed > 0) {
        await db.memberships.update(m.id, { sessionsUsed: Math.max(0, m.sessionsUsed - 1), updatedAt: at });
      }
    }
    await db.checkIns.update(ci.id, { deletedAt: at, updatedAt: at });
  });
}
