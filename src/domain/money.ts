const nf = new Intl.NumberFormat('vi-VN');

/** 25000 -> "25.000" */
export function fmt(n: number): string {
  return nf.format(Math.round(n));
}

/** 25000 -> "25.000đ" */
export function vnd(n: number): string {
  return `${fmt(n)}đ`;
}

/** Lấy số nguyên từ chuỗi người dùng gõ ("25.000đ" -> 25000). */
export function parseMoney(s: string): number {
  const digits = s.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

/** Gợi ý số tiền khách đưa: đúng số tiền và các mệnh giá tròn lớn hơn. */
export function cashSuggestions(total: number): number[] {
  const out = new Set<number>([total]);
  for (const step of [10_000, 20_000, 50_000, 100_000, 200_000, 500_000]) {
    const up = Math.ceil(total / step) * step;
    if (up > total) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 5);
}
