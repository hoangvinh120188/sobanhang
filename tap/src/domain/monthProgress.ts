import { dayKey } from '../../../src/domain/util';
import type { ExerciseKind } from '../data/exercises';
import type { BodyMetric, Workout } from '../db';
import { getMonthWeightProgress, type MonthWeightProgress } from './body';
import {
  detectNewRecords,
  emptyExerciseRecords,
  mergeSetIntoRecords,
  workoutDoneSetCount,
  workoutVolume,
  type ExerciseRecords,
  type RecordKind,
} from './progress';

export interface MonthRecordItem {
  exerciseId: string;
  exerciseName: string;
  kind: RecordKind;
  label: string;
  value: number;
  unit: string;
}

export interface MonthHighlightItem {
  exerciseId: string;
  exerciseName: string;
  summary: string;
}

export interface MonthProgressSummary {
  monthKey: string;
  monthLabel: string;
  workoutCount: number;
  totalSets: number;
  totalVolumeKg: number;
  totalMinutes: number;
  weightProgress: MonthWeightProgress | null;
  records: MonthRecordItem[];
  highlights: MonthHighlightItem[];
}

export function formatMonthLabelVi(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  if (!y || !m) return monthKey;
  return `${Number.parseInt(m, 10)}/${y}`;
}

export function recentMonthKeys(now = Date.now(), count = 6): string[] {
  const d = new Date(now);
  const res: string[] = [];
  for (let i = 0; i < count; i++) {
    const cur = new Date(d.getFullYear(), d.getMonth() - i, 1);
    res.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`);
  }
  return res;
}

function unitForRecordKind(kind: RecordKind): string {
  if (kind === 'maxWeight' || kind === 'max1RM' || kind === 'maxSetVolume') return 'kg';
  if (kind === 'maxReps') return 'lần';
  if (kind === 'maxSeconds') return 'giây';
  return 'km';
}

/** Tổng hợp tiến độ của một tháng (YYYY-MM) để hiển thị và vẽ ảnh chia sẻ. */
export function summarizeMonthProgress(input: {
  monthKey: string;
  workouts: Workout[];
  bodyMetrics: BodyMetric[];
  resolveExercise: (exerciseId: string) => { name: string; kind: ExerciseKind };
}): MonthProgressSummary {
  const { monthKey, workouts, bodyMetrics, resolveExercise } = input;
  const completed = workouts
    .filter((w) => !w.deletedAt && w.endedAt !== undefined)
    .slice()
    .sort((a, b) => a.startedAt - b.startedAt);

  const baselineByEx = new Map<string, ExerciseRecords>();
  const recordByKey = new Map<string, MonthRecordItem>();
  const bestInMonth = new Map<string, { name: string; kind: ExerciseKind; rec: ExerciseRecords }>();

  let workoutCount = 0;
  let totalSets = 0;
  let totalVolumeKg = 0;
  let totalMinutes = 0;

  for (const w of completed) {
    const wMonth = (w.dayKey || dayKey(w.startedAt)).slice(0, 7);
    if (wMonth > monthKey) continue;

    if (wMonth < monthKey) {
      for (const ex of w.exercises) {
        let rec = baselineByEx.get(ex.exerciseId) ?? emptyExerciseRecords();
        for (const s of ex.sets) {
          rec = mergeSetIntoRecords(rec, s, w.id, w.startedAt);
        }
        baselineByEx.set(ex.exerciseId, rec);
      }
      continue;
    }

    // Buổi tập nằm trong tháng đang xét
    workoutCount++;
    totalSets += workoutDoneSetCount(w);
    totalVolumeKg += workoutVolume(w);
    if (w.endedAt) {
      totalMinutes += Math.max(1, Math.round((w.endedAt - w.startedAt) / 60_000));
    }

    for (const ex of w.exercises) {
      const info = resolveExercise(ex.exerciseId);
      const kind = ex.kind ?? info.kind;
      const name = ex.exerciseName ?? info.name;
      const baseline = baselineByEx.get(ex.exerciseId) ?? emptyExerciseRecords();
      let nextBaseline = baseline;

      let monthTracker = bestInMonth.get(ex.exerciseId);
      if (!monthTracker) {
        monthTracker = { name, kind, rec: emptyExerciseRecords() };
        bestInMonth.set(ex.exerciseId, monthTracker);
      }

      for (const s of ex.sets) {
        if (!s.done) continue;
        monthTracker.rec = mergeSetIntoRecords(monthTracker.rec, s, w.id, w.startedAt);

        const hits = detectNewRecords(baseline, s, kind);
        for (const hit of hits) {
          const mapKey = `${ex.exerciseId}::${hit.kind}`;
          const prev = recordByKey.get(mapKey);
          if (!prev || hit.value > prev.value) {
            recordByKey.set(mapKey, {
              exerciseId: ex.exerciseId,
              exerciseName: name,
              kind: hit.kind,
              label: hit.label,
              value: hit.value,
              unit: unitForRecordKind(hit.kind),
            });
          }
        }
        nextBaseline = mergeSetIntoRecords(nextBaseline, s, w.id, w.startedAt);
      }

      baselineByEx.set(ex.exerciseId, nextBaseline);
    }
  }

  // Ưu tiên kỷ lục maxWeight / max1RM / maxReps / maxSeconds / maxKm cho gọn ảnh
  const priorityOrder: Record<RecordKind, number> = {
    maxWeight: 0,
    max1RM: 1,
    maxReps: 2,
    maxSeconds: 3,
    maxKm: 4,
    maxSetVolume: 5,
  };
  const records = Array.from(recordByKey.values()).sort(
    (a, b) => priorityOrder[a.kind] - priorityOrder[b.kind] || b.value - a.value,
  );

  const highlights: MonthHighlightItem[] = [];
  for (const [exerciseId, item] of bestInMonth) {
    const r = item.rec;
    let summary = '';
    if (item.kind === 'weight' && r.maxWeight) {
      summary = `${r.maxWeight.value} kg × ${r.maxWeight.reps ?? 0} lần`;
    } else if (item.kind === 'reps' && r.maxReps) {
      summary = `${r.maxReps.value} lần`;
    } else if (item.kind === 'time' && r.maxSeconds) {
      summary = `${r.maxSeconds.value} giây`;
    } else if (item.kind === 'cardio' && r.maxKm) {
      summary = `${r.maxKm.value} km`;
    } else if (item.kind === 'cardio' && r.maxSeconds) {
      summary = `${Math.round((r.maxSeconds.value / 60) * 10) / 10} phút`;
    }
    if (summary) {
      highlights.push({ exerciseId, exerciseName: item.name, summary });
    }
  }

  return {
    monthKey,
    monthLabel: formatMonthLabelVi(monthKey),
    workoutCount,
    totalSets,
    totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
    totalMinutes,
    weightProgress: getMonthWeightProgress(bodyMetrics, monthKey),
    records,
    highlights,
  };
}
