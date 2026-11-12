/* Quy tắc thuê bao sao lưu đám mây: thuần logic, có test. */

export type Plan = 'month' | 'year';

export const PLAN_MONTHS: Record<Plan, number> = { month: 1, year: 12 };

const DAY = 24 * 3600 * 1000;

export function trialEnd(createdAt: number, trialDays: number): number {
  return createdAt + trialDays * DAY;
}

/** Thời điểm hết quyền sao lưu: lấy mốc xa hơn giữa dùng thử và đã trả tiền. */
export function activeUntil(u: { trialEndsAt: number; paidUntil: number }): number {
  return Math.max(u.trialEndsAt, u.paidUntil);
}

export function isActive(u: { trialEndsAt: number; paidUntil: number }, now: number): boolean {
  return now < activeUntil(u);
}

/** Cộng tháng theo lịch; ngày 31 cộng 1 tháng thì về ngày cuối tháng sau. */
export function addMonths(ts: number, months: number): number {
  const d = new Date(ts);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.getTime();
}

/**
 * Gia hạn: cộng nối tiếp vào thời hạn còn lại (kể cả ngày dùng thử chưa dùng hết),
 * nên trả tiền sớm không bị thiệt. Đã hết hạn thì tính từ hôm nay.
 */
export function extend(u: { trialEndsAt: number; paidUntil: number }, now: number, plan: Plan): number {
  return addMonths(Math.max(now, activeUntil(u)), PLAN_MONTHS[plan]);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bỏ I, O, 0, 1 cho dễ đọc

export function newPayCode(random: Uint8Array = crypto.getRandomValues(new Uint8Array(5))): string {
  return 'SBH' + [...random].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
