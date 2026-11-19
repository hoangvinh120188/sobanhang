import { db, type Membership, type Product, type ProductPlan } from '../db/schema';
import { dayKey } from './util';

export type MembershipStatus = 'cancelled' | 'paused' | 'upcoming' | 'expired' | 'expiring' | 'active';
export type MemberSummaryStatus = Exclude<MembershipStatus, 'cancelled'> | 'none';

export interface MemberSummary {
  status: MemberSummaryStatus;
  current?: Membership;
  /** Ngày hết hạn thật khi đã gia hạn nối tiếp (cuối chuỗi gói tháng liền nhau). Không có = current.endDay */
  endDay?: string;
}

const DAY_MS = 86_400_000;
const EXPIRING_DAYS = 7;
const EXPIRING_SESSIONS = 2;

const pad = (n: number) => String(n).padStart(2, '0');

function parseDay(day: string): [number, number, number] {
  const [y, m, d] = day.split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    throw new Error(`Ngày không hợp lệ: ${day}`);
  }
  return [y, m, d];
}

function formatDay(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Cộng/trừ số ngày theo lịch (không phụ thuộc múi giờ/giờ hè). */
export function addDays(day: string, delta: number): string {
  const [y, m, d] = parseDay(day);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return formatDay(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Số ngày từ fromDay đến toDay (toDay - fromDay). */
export function diffDays(fromDay: string, toDay: string): number {
  const [y1, m1, d1] = parseDay(fromDay);
  const [y2, m2, d2] = parseDay(toDay);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/** Cộng tháng lịch; nếu ngày vượt số ngày của tháng đích thì lấy ngày cuối tháng. */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = parseDay(day);
  const totalMonths = m - 1 + n;
  const targetYear = y + Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  return formatDay(targetYear, targetMonth, Math.min(d, maxDay));
}

export function isDayPlan(plan: Pick<ProductPlan, 'days'>): boolean {
  return plan.days !== undefined && plan.days > 0;
}

/** Ngày hết hạn của gói tháng = addMonths(startDay, months) lùi 1 ngày. */
export function planEndDay(startDay: string, months: number): string {
  return addDays(addMonths(startDay, months), -1);
}

/** Ngày hết hạn của gói theo ngày = startDay + days - 1. */
export function dayPlanEndDay(startDay: string, days: number): string {
  return addDays(startDay, Math.max(1, days) - 1);
}

/** Ngày hết hạn của một ProductPlan theo số lượng qty. */
export function calcPlanEndDay(startDay: string, plan: Pick<ProductPlan, 'months' | 'days'>, qty = 1): string {
  if (isDayPlan(plan)) return dayPlanEndDay(startDay, plan.days! * qty);
  return planEndDay(startDay, plan.months * qty);
}

/**
 * Ngày bắt đầu khi bán gói mới cho hội viên:
 * - Gói theo buổi và gói theo ngày luôn bắt đầu từ today.
 * - Gói theo tháng nối tiếp ngày sau endDay lớn nhất trong các gói theo tháng chưa huỷ còn endDay >= today;
 *   nếu không có thì bắt đầu từ today.
 */
export function renewalStart(
  memberships: readonly Membership[],
  newPlan: boolean | Pick<ProductPlan, 'sessions' | 'days'>,
  today: string,
): string {
  const startsToday =
    typeof newPlan === 'boolean' ? newPlan : newPlan.sessions !== undefined || isDayPlan(newPlan);
  if (startsToday) return today;
  let maxEndDay: string | null = null;
  for (const m of memberships) {
    if (m.deletedAt || m.cancelledAt) continue;
    if (m.sessionsTotal !== undefined || m.days !== undefined) continue;
    if (m.endDay < today) continue;
    if (maxEndDay === null || m.endDay > maxEndDay) maxEndDay = m.endDay;
  }
  return maxEndDay !== null ? addDays(maxEndDay, 1) : today;
}

export function sessionsLeft(m: Pick<Membership, 'sessionsTotal' | 'sessionsUsed'>): number | undefined {
  if (m.sessionsTotal === undefined) return undefined;
  return Math.max(0, m.sessionsTotal - m.sessionsUsed);
}

/** Số ngày còn lại tính cả hôm nay (hết hạn = 0). Đang bảo lưu: tính từ pausedFrom. */
export function daysLeft(
  m: Pick<Membership, 'startDay' | 'endDay' | 'sessionsTotal' | 'sessionsUsed' | 'pausedFrom' | 'cancelledAt'> & {
    deletedAt?: number;
  },
  today: string,
): number {
  if (m.cancelledAt || m.deletedAt) return 0;
  if (m.sessionsTotal !== undefined && m.sessionsUsed >= m.sessionsTotal) return 0;
  const ref = m.pausedFrom ?? (m.startDay > today ? m.startDay : today);
  return Math.max(0, diffDays(ref, m.endDay) + 1);
}

export function membershipStatus(
  m: Pick<Membership, 'startDay' | 'endDay' | 'days' | 'sessionsTotal' | 'sessionsUsed' | 'pausedFrom' | 'cancelledAt'> & {
    deletedAt?: number;
  },
  today: string,
): MembershipStatus {
  if (m.cancelledAt || m.deletedAt) return 'cancelled';
  if (m.pausedFrom) return 'paused';
  if (m.startDay > today) return 'upcoming';
  if (m.endDay < today || (m.sessionsTotal !== undefined && m.sessionsUsed >= m.sessionsTotal)) return 'expired';
  if (m.days !== undefined && m.days <= EXPIRING_DAYS) return 'active';
  const leftDays = daysLeft(m, today);
  const leftSessions = sessionsLeft(m);
  if (leftDays <= EXPIRING_DAYS || (leftSessions !== undefined && leftSessions <= EXPIRING_SESSIONS)) {
    return 'expiring';
  }
  return 'active';
}

const SUMMARY_RANK: Record<Exclude<MemberSummaryStatus, 'none'>, number> = {
  active: 0,
  expiring: 1,
  paused: 2,
  upcoming: 3,
  expired: 4,
};

/** Trạng thái "tốt nhất" của hội viên (ưu tiên active > expiring > paused > upcoming > expired > none), kèm gói đang dùng. */
export function memberSummary(memberships: readonly Membership[], today: string): MemberSummary {
  let best: Membership | undefined;
  let bestStatus: MemberSummaryStatus = 'none';

  // Đang bảo lưu thì cả hội viên là bảo lưu (gói nối tiếp chỉ bắt đầu sau khi tập lại).
  const paused = memberships.find((m) => !m.deletedAt && !m.cancelledAt && m.pausedFrom);
  if (paused) return { status: 'paused', current: paused };

  for (const m of memberships) {
    if (m.deletedAt || m.cancelledAt) continue;
    const st = membershipStatus(m, today) as Exclude<MemberSummaryStatus, 'none'>;
    if (!best || bestStatus === 'none') {
      best = m;
      bestStatus = st;
      continue;
    }
    const rankDiff = SUMMARY_RANK[st] - SUMMARY_RANK[bestStatus];
    if (rankDiff < 0) {
      best = m;
      bestStatus = st;
    } else if (rankDiff === 0) {
      const preferNonPt = !m.pt && !!best.pt;
      const keepNonPt = !!m.pt && !best.pt;
      const better = preferNonPt
        ? true
        : keepNonPt
          ? false
          : st === 'upcoming'
            ? m.startDay < best.startDay || (m.startDay === best.startDay && m.createdAt > best.createdAt)
            : m.endDay > best.endDay || (m.endDay === best.endDay && m.createdAt > best.createdAt);
      if (better) best = m;
    }
  }

  if (!best) return { status: 'none' };

  // Gói tháng đang dùng mà đã gia hạn trước (gói sau nối liền): tính hạn tới cuối chuỗi, không báo "sắp hết".
  if (
    (bestStatus === 'active' || bestStatus === 'expiring' || bestStatus === 'upcoming') &&
    best.sessionsTotal === undefined &&
    best.days === undefined
  ) {
    const later = memberships
      .filter(
        (m) =>
          !m.deletedAt &&
          !m.cancelledAt &&
          m.sessionsTotal === undefined &&
          m.days === undefined &&
          m.startDay > best!.startDay,
      )
      .sort((a, b) => (a.startDay < b.startDay ? -1 : a.startDay > b.startDay ? 1 : 0));
    let chainEnd = best.endDay;
    for (const m of later) {
      if (m.startDay > addDays(chainEnd, 1)) break;
      if (m.endDay > chainEnd) chainEnd = m.endDay;
    }
    if (chainEnd !== best.endDay) {
      if (bestStatus === 'upcoming') {
        return { status: 'upcoming', current: best, endDay: chainEnd };
      }
      const left = diffDays(today, chainEnd) + 1;
      return { status: left <= EXPIRING_DAYS ? 'expiring' : 'active', current: best, endDay: chainEnd };
    }
  }
  return { status: bestStatus, current: best };
}

/**
 * Tóm tắt hội viên cho phòng gym có cả gói tập thường và gói PT:
 * ưu tiên trạng thái gói tập chính (không phải PT) nếu còn hiệu lực/sắp hết/bảo lưu/chưa bắt đầu;
 * chỉ xét sang gói PT khi không còn gói thường hiệu lực nào (tránh gói thường hết hạn cũ che mất gói PT đang dùng,
 * đồng thời không để gói PT che mất cảnh báo sắp hết hạn gói tháng).
 */
export function gymMemberSummary(memberships: readonly Membership[], today: string): MemberSummary {
  const nonPt = memberships.filter((m) => !m.pt);
  if (nonPt.length > 0) {
    const main = memberSummary(nonPt, today);
    if (main.status !== 'expired' && main.status !== 'none') return main;
  }
  return memberSummary(memberships, today);
}

/** Ngày đóng tiền tiếp theo cho gói tháng đang dùng (ngày sau hạn cuối chuỗi gói tháng liền nhau). */
export function nextPaymentDay(summary: MemberSummary): string | undefined {
  if (!summary.current) return undefined;
  if (summary.status === 'none' || summary.status === 'paused' || summary.status === 'expired') return undefined;
  if (summary.current.sessionsTotal !== undefined || summary.current.days !== undefined) return undefined;
  return addDays(summary.endDay ?? summary.current.endDay, 1);
}

/** Tính bản ghi mới khi bảo lưu (chỉ cho phép khi đang active hoặc expiring). */
export function applyPause(m: Membership, today: string, at: number): Membership {
  if (m.days !== undefined) throw new Error('Vé ngày không bảo lưu được');
  const st = membershipStatus(m, today);
  if (st !== 'active' && st !== 'expiring') {
    throw new Error('Chỉ bảo lưu được gói đang hoạt động');
  }
  return { ...m, pausedFrom: today, updatedAt: at };
}

/** Tính bản ghi mới khi tiếp tục tập sau bảo lưu. */
export function applyResume(m: Membership, today: string, at: number): Membership {
  if (!m.pausedFrom) {
    throw new Error('Gói này không ở trạng thái bảo lưu');
  }
  const gap = Math.max(0, diffDays(m.pausedFrom, today));
  const { pausedFrom: _, ...rest } = m;
  return {
    ...rest,
    endDay: gap > 0 ? addDays(m.endDay, gap) : m.endDay,
    pausedDays: m.pausedDays + gap,
    updatedAt: at,
  };
}

/** Bảo lưu gói tập trong DB (transaction). */
export async function pauseMembership(id: string, today = dayKey(Date.now())): Promise<Membership> {
  return db.transaction('rw', db.memberships, async () => {
    const m = await db.memberships.get(id);
    if (!m || m.deletedAt) throw new Error('Không tìm thấy gói tập');
    const next = applyPause(m, today, Date.now());
    await db.memberships.put(next);
    return next;
  });
}

/**
 * Tiếp tục tập từ trạng thái bảo lưu trong DB (transaction).
 * Các gói tháng nối tiếp phía sau (bắt đầu sau ngày hết hạn cũ) cũng dời theo đúng số ngày nghỉ.
 */
export async function resumeMembership(id: string, today = dayKey(Date.now())): Promise<Membership> {
  return db.transaction('rw', db.memberships, async () => {
    const m = await db.memberships.get(id);
    if (!m || m.deletedAt) throw new Error('Không tìm thấy gói tập');
    const at = Date.now();
    const next = applyResume(m, today, at);
    const gap = diffDays(m.endDay, next.endDay);
    await db.memberships.put(next);
    if (gap > 0) {
      const others = await db.memberships.where('customerId').equals(m.customerId).toArray();
      for (const o of others) {
        if (o.id === m.id || o.deletedAt || o.cancelledAt || o.sessionsTotal !== undefined || o.days !== undefined) continue;
        if (o.startDay <= m.endDay) continue;
        await db.memberships.update(o.id, {
          startDay: addDays(o.startDay, gap),
          endDay: addDays(o.endDay, gap),
          updatedAt: at,
        });
      }
    }
    return next;
  });
}

/** Giá gói theo cấp độ; không đặt riêng thì dùng giá chung. */
export function planPrice(product: Pick<Product, 'price' | 'plan'>, level?: string): number {
  if (level && product.plan?.levelPrices && Object.hasOwn(product.plan.levelPrices, level)) {
    return product.plan.levelPrices[level];
  }
  return product.price;
}

/** YYYY-MM-DD -> DD/MM/YYYY */
export function fmtDay(day: string): string {
  const [y, m, d] = day.split('-');
  return d && m && y ? `${d}/${m}/${y}` : day;
}

/** YYYY-MM-DD -> DD/MM */
export function fmtShortDay(day: string): string {
  const [, m, d] = day.split('-');
  return d && m ? `${d}/${m}` : day;
}
