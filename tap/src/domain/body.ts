import { dayKey } from '../../../src/domain/util';
import type { BodyMetric } from '../db';

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export interface BmiInfo {
  bmi: number;
  category: BmiCategory;
  label: string;
}

/** Định dạng số thập phân kiểu Việt Nam (ví dụ 47.5 -> "47,5"). */
export function formatDecimalVi(value: number, maxFractionDigits = 1): string {
  const factor = 10 ** maxFractionDigits;
  const rounded = Math.round(value * factor) / factor;
  return rounded.toLocaleString('vi-VN', { maximumFractionDigits: maxFractionDigits });
}

/** Tính BMI làm tròn 1 chữ số thập phân từ chiều cao (cm) và cân nặng (kg). */
export function calculateBmi(heightCm: number | undefined, weightKg: number | undefined): number | null {
  if (
    heightCm === undefined ||
    weightKg === undefined ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    return null;
  }
  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return Math.round(raw * 10) / 10;
}

/** Phân loại BMI theo chuẩn châu Á: < 18,5 gầy; 18,5–22,9 bình thường; 23–24,9 thừa cân; ≥ 25 béo phì. */
export function classifyAsianBmi(bmi: number): { category: BmiCategory; label: string } {
  if (bmi < 18.5) return { category: 'underweight', label: 'Gầy' };
  if (bmi < 23) return { category: 'normal', label: 'Bình thường' };
  if (bmi < 25) return { category: 'overweight', label: 'Thừa cân' };
  return { category: 'obese', label: 'Béo phì' };
}

export function getBmiInfo(heightCm: number | undefined, weightKg: number | undefined): BmiInfo | null {
  const bmi = calculateBmi(heightCm, weightKg);
  if (bmi === null) return null;
  const { category, label } = classifyAsianBmi(bmi);
  return { bmi, category, label };
}

export function sortBodyMetricsDesc(metrics: BodyMetric[]): BodyMetric[] {
  return metrics
    .filter((m) => !m.deletedAt)
    .slice()
    .sort((a, b) => {
      if (a.dayKey !== b.dayKey) return b.dayKey.localeCompare(a.dayKey);
      return b.at - a.at;
    });
}

export function sortBodyMetricsAsc(metrics: BodyMetric[]): BodyMetric[] {
  return metrics
    .filter((m) => !m.deletedAt)
    .slice()
    .sort((a, b) => {
      if (a.dayKey !== b.dayKey) return a.dayKey.localeCompare(b.dayKey);
      return a.at - b.at;
    });
}

export function getLatestBodyMetric(metrics: BodyMetric[]): BodyMetric | null {
  return sortBodyMetricsDesc(metrics)[0] ?? null;
}

export function getLatestWeightKg(metrics: BodyMetric[]): number | null {
  for (const m of sortBodyMetricsDesc(metrics)) {
    if (m.weightKg !== undefined && Number.isFinite(m.weightKg) && m.weightKg > 0) {
      return m.weightKg;
    }
  }
  return null;
}

export interface MonthWeightProgress {
  monthKey: string;
  startWeightKg: number;
  startDayKey: string;
  currentWeightKg: number;
  currentDayKey: string;
  deltaKg: number;
  count: number;
}

/** Cân nặng đầu tháng -> hiện tại (hoặc cuối tháng) trong tháng YYYY-MM. */
export function getMonthWeightProgress(
  metrics: BodyMetric[],
  monthKey = dayKey(Date.now()).slice(0, 7),
): MonthWeightProgress | null {
  const rows = sortBodyMetricsAsc(metrics).filter(
    (m) =>
      m.dayKey.startsWith(monthKey) &&
      m.weightKg !== undefined &&
      Number.isFinite(m.weightKg) &&
      m.weightKg > 0,
  );
  if (rows.length === 0) return null;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const startWeightKg = first.weightKg!;
  const currentWeightKg = last.weightKg!;
  const deltaKg = Math.round((currentWeightKg - startWeightKg) * 10) / 10;
  return {
    monthKey,
    startWeightKg,
    startDayKey: first.dayKey,
    currentWeightKg,
    currentDayKey: last.dayKey,
    deltaKg,
    count: rows.length,
  };
}

export type BodyTrendField = 'weightKg' | 'bodyFatPct' | 'waistCm';

export interface BodyTrendPoint {
  id: string;
  dayKey: string;
  at: number;
  value: number;
}

export function getBodyTrend(metrics: BodyMetric[], field: BodyTrendField): BodyTrendPoint[] {
  const rows = sortBodyMetricsAsc(metrics);
  const points: BodyTrendPoint[] = [];
  for (const m of rows) {
    const val = m[field];
    if (val !== undefined && Number.isFinite(val) && val > 0) {
      points.push({ id: m.id, dayKey: m.dayKey, at: m.at, value: val });
    }
  }
  return points;
}

/** Tính kích thước mới để cạnh dài không vượt quá maxSide (mặc định 1080px), giữ nguyên tỷ lệ. */
export function fitImageDimensions(
  width: number,
  height: number,
  maxSide = 1080,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatDayKeyVi(key: string): string {
  const parts = key.split('-');
  if (parts.length !== 3) return key;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
