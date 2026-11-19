import { describe, expect, it } from 'vitest';
import type { BodyMetric } from '../db';
import {
  calculateBmi,
  classifyAsianBmi,
  fitImageDimensions,
  formatDecimalVi,
  getBmiInfo,
  getBodyTrend,
  getLatestWeightKg,
  getMonthWeightProgress,
} from './body';

function makeMetric(
  id: string,
  dayKey: string,
  patch: Partial<BodyMetric> = {},
): BodyMetric {
  const [y, m, d] = dayKey.split('-').map(Number);
  const at = new Date(y, m - 1, d, 8, 0).getTime();
  return {
    id,
    createdAt: at,
    updatedAt: at,
    dayKey,
    at,
    ...patch,
  };
}

describe('BMI & phân loại chuẩn châu Á', () => {
  it('tính BMI làm tròn 1 chữ số thập phân và xử lý đầu vào không hợp lệ', () => {
    expect(calculateBmi(170, 65)).toBe(22.5);
    expect(calculateBmi(165, 50)).toBe(18.4);
    expect(calculateBmi(0, 65)).toBeNull();
    expect(calculateBmi(170, 0)).toBeNull();
    expect(calculateBmi(undefined, 65)).toBeNull();
    expect(calculateBmi(170, undefined)).toBeNull();
    expect(calculateBmi(-170, 65)).toBeNull();
  });

  it('phân loại đúng các ngưỡng chuẩn châu Á', () => {
    expect(classifyAsianBmi(18.4)).toEqual({ category: 'underweight', label: 'Gầy' });
    expect(classifyAsianBmi(18.5)).toEqual({ category: 'normal', label: 'Bình thường' });
    expect(classifyAsianBmi(22.9)).toEqual({ category: 'normal', label: 'Bình thường' });
    expect(classifyAsianBmi(23)).toEqual({ category: 'overweight', label: 'Thừa cân' });
    expect(classifyAsianBmi(24.9)).toEqual({ category: 'overweight', label: 'Thừa cân' });
    expect(classifyAsianBmi(25)).toEqual({ category: 'obese', label: 'Béo phì' });
  });

  it('getBmiInfo trả về null khi thiếu dữ liệu hoặc đủ thông tin khi hợp lệ', () => {
    expect(getBmiInfo(undefined, 65)).toBeNull();
    expect(getBmiInfo(170, 68)).toEqual({
      bmi: 23.5,
      category: 'overweight',
      label: 'Thừa cân',
    });
  });
});

describe('xu hướng chỉ số cơ thể & cân nặng trong tháng', () => {
  const rows: BodyMetric[] = [
    makeMetric('m1', '2026-10-28', { weightKg: 72, waistCm: 86 }),
    makeMetric('m2', '2026-11-02', { weightKg: 71.2, bodyFatPct: 22.4, waistCm: 85 }),
    makeMetric('m3', '2026-11-10', { weightKg: 70.5, bodyFatPct: 21.8 }),
    makeMetric('m4', '2026-11-15', { waistCm: 83.5 }),
    makeMetric('m5', '2026-11-18', { weightKg: 69.8, bodyFatPct: 21.1, waistCm: 83 }),
    makeMetric('m-del', '2026-11-19', { weightKg: 50, deletedAt: 9999 }),
  ];

  it('lấy cân nặng mới nhất và bỏ qua bản ghi đã xóa hoặc không có cân nặng', () => {
    expect(getLatestWeightKg(rows)).toBe(69.8);
    expect(getLatestWeightKg([])).toBeNull();
  });

  it('tính cân nặng đầu tháng -> hiện tại và độ lệch', () => {
    const prog = getMonthWeightProgress(rows, '2026-11');
    expect(prog).toEqual({
      monthKey: '2026-11',
      startWeightKg: 71.2,
      startDayKey: '2026-11-02',
      currentWeightKg: 69.8,
      currentDayKey: '2026-11-18',
      deltaKg: -1.4,
      count: 3,
    });
    expect(getMonthWeightProgress(rows, '2026-09')).toBeNull();
  });

  it('lọc đúng chuỗi biểu đồ theo từng chỉ số', () => {
    const weights = getBodyTrend(rows, 'weightKg');
    expect(weights.map((p) => p.dayKey)).toEqual([
      '2026-10-28',
      '2026-11-02',
      '2026-11-10',
      '2026-11-18',
    ]);
    const waists = getBodyTrend(rows, 'waistCm');
    expect(waists.map((p) => p.value)).toEqual([86, 85, 83.5, 83]);
  });

  it('co kích thước ảnh về cạnh dài <= 1080px', () => {
    expect(fitImageDimensions(4000, 3000, 1080)).toEqual({ width: 1080, height: 810 });
    expect(fitImageDimensions(1500, 3000, 1080)).toEqual({ width: 540, height: 1080 });
    expect(fitImageDimensions(800, 600, 1080)).toEqual({ width: 800, height: 600 });
    expect(formatDecimalVi(47.5)).toBe('47,5');
  });
});
