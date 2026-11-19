import { describe, expect, it } from 'vitest';
import type { BodyMetric, Workout } from '../db';
import { formatMonthLabelVi, summarizeMonthProgress } from './monthProgress';

function makeWorkout(
  id: string,
  dayKey: string,
  startedAt: number,
  exercises: Workout['exercises'],
): Workout {
  return {
    id,
    createdAt: startedAt,
    updatedAt: startedAt,
    startedAt,
    endedAt: startedAt + 45 * 60_000,
    dayKey,
    note: '',
    exercises,
  };
}

describe('tóm tắt tiến độ tháng', () => {
  it('tính số buổi, tổng tạ, cân nặng đầu -> cuối tháng và kỷ lục trong tháng', () => {
    const tOct = new Date(2026, 9, 25, 18, 0).getTime();
    const tNov1 = new Date(2026, 10, 3, 18, 0).getTime();
    const tNov2 = new Date(2026, 10, 17, 18, 0).getTime();

    const workouts: Workout[] = [
      makeWorkout('w-oct', '2026-10-25', tOct, [
        {
          id: 'e0',
          exerciseId: 'bench',
          exerciseName: 'Đẩy ngực',
          kind: 'weight',
          sets: [{ id: 's0', kg: 60, reps: 8, done: true }],
        },
      ]),
      makeWorkout('w-nov-1', '2026-11-03', tNov1, [
        {
          id: 'e1',
          exerciseId: 'bench',
          exerciseName: 'Đẩy ngực',
          kind: 'weight',
          sets: [{ id: 's1', kg: 65, reps: 8, done: true }], // 520 kg, vượt PR 60kg -> 65kg
        },
      ]),
      makeWorkout('w-nov-2', '2026-11-17', tNov2, [
        {
          id: 'e2',
          exerciseId: 'bench',
          exerciseName: 'Đẩy ngực',
          kind: 'weight',
          sets: [{ id: 's2', kg: 70, reps: 8, done: true }], // 560 kg, vượt tiếp -> 70kg
        },
      ]),
    ];

    const metrics: BodyMetric[] = [
      { id: 'm1', createdAt: tNov1, updatedAt: tNov1, dayKey: '2026-11-01', at: tNov1, weightKg: 70 },
      { id: 'm2', createdAt: tNov2, updatedAt: tNov2, dayKey: '2026-11-18', at: tNov2, weightKg: 68.5 },
    ];

    const summary = summarizeMonthProgress({
      monthKey: '2026-11',
      workouts,
      bodyMetrics: metrics,
      resolveExercise: () => ({ name: 'Đẩy ngực', kind: 'weight' }),
    });

    expect(summary.monthLabel).toBe('11/2026');
    expect(summary.workoutCount).toBe(2);
    expect(summary.totalSets).toBe(2);
    expect(summary.totalVolumeKg).toBe(1080);
    expect(summary.totalMinutes).toBe(90);
    expect(summary.weightProgress?.startWeightKg).toBe(70);
    expect(summary.weightProgress?.currentWeightKg).toBe(68.5);
    expect(summary.weightProgress?.deltaKg).toBe(-1.5);
    expect(summary.records.find((r) => r.kind === 'maxWeight')?.value).toBe(70);
    expect(formatMonthLabelVi('2026-01')).toBe('1/2026');
  });
});
