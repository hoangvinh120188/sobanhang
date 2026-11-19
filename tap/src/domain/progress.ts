/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

import { dayKey } from '../../../src/domain/util';
import type { ExerciseKind } from '../data/exercises';
import type { Workout, WorkoutSet } from '../db';

/** Ước tính 1RM theo công thức Epley: kg * (1 + reps / 30), làm tròn 1 chữ số thập phân. */
export function estimateOneRepMax(kg: number, reps: number): number {
  if (!Number.isFinite(kg) || !Number.isFinite(reps) || kg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(kg * 10) / 10;
  return Math.round(kg * (1 + reps / 30) * 10) / 10;
}

/** Khối lượng 1 hiệp (kg × lần). Bài không tạ hoặc thiếu số trả về 0. */
export function setVolume(set: Pick<WorkoutSet, 'kg' | 'reps'>): number {
  const kg = set.kg ?? 0;
  const reps = set.reps ?? 0;
  if (!Number.isFinite(kg) || !Number.isFinite(reps) || kg <= 0 || reps <= 0) return 0;
  return Math.round(kg * reps * 100) / 100;
}

/** Tổng khối lượng các hiệp đã xong của một bài trong buổi. */
export function exerciseVolume(sets: WorkoutSet[]): number {
  let total = 0;
  for (const s of sets) {
    if (s.done) total += setVolume(s);
  }
  return Math.round(total * 100) / 100;
}

/** Tổng khối lượng cả buổi tập (chỉ tính hiệp đã đánh dấu xong). */
export function workoutVolume(workout: Pick<Workout, 'exercises'>): number {
  let total = 0;
  for (const ex of workout.exercises) {
    total += exerciseVolume(ex.sets);
  }
  return Math.round(total * 100) / 100;
}

/** Số hiệp đã xong trong buổi tập. */
export function workoutDoneSetCount(workout: Pick<Workout, 'exercises'>): number {
  let count = 0;
  for (const ex of workout.exercises) {
    for (const s of ex.sets) {
      if (s.done) count++;
    }
  }
  return count;
}

export type RecordKind =
  | 'maxWeight'
  | 'max1RM'
  | 'maxReps'
  | 'maxSetVolume'
  | 'maxSeconds'
  | 'maxKm';

export const RECORD_LABELS: Record<RecordKind, string> = {
  maxWeight: 'Nặng nhất',
  max1RM: '1RM cao nhất',
  maxReps: 'Nhiều lần nhất',
  maxSetVolume: 'Khối lượng 1 hiệp',
  maxSeconds: 'Lâu nhất',
  maxKm: 'Xa nhất',
};

export interface RecordEntry {
  value: number;
  kg?: number;
  reps?: number;
  seconds?: number;
  km?: number;
  workoutId: string;
  at: number;
}

export interface ExerciseRecords {
  maxWeight: RecordEntry | null;
  max1RM: RecordEntry | null;
  maxReps: RecordEntry | null;
  maxSetVolume: RecordEntry | null;
  maxSeconds: RecordEntry | null;
  maxKm: RecordEntry | null;
}

export function emptyExerciseRecords(): ExerciseRecords {
  return {
    maxWeight: null,
    max1RM: null,
    maxReps: null,
    maxSetVolume: null,
    maxSeconds: null,
    maxKm: null,
  };
}

export function mergeSetIntoRecords(
  records: ExerciseRecords,
  set: WorkoutSet,
  workoutId: string,
  at: number,
): ExerciseRecords {
  if (!set.done) return records;
  const next = { ...records };
  const kg = set.kg ?? 0;
  const reps = set.reps ?? 0;
  const seconds = set.seconds ?? 0;
  const km = set.km ?? 0;

  if (kg > 0 && reps > 0) {
    if (
      !next.maxWeight ||
      kg > next.maxWeight.value ||
      (kg === next.maxWeight.value && reps > (next.maxWeight.reps ?? 0))
    ) {
      next.maxWeight = { value: kg, kg, reps, workoutId, at };
    }

    const oneRM = estimateOneRepMax(kg, reps);
    if (!next.max1RM || oneRM > next.max1RM.value) {
      next.max1RM = { value: oneRM, kg, reps, workoutId, at };
    }

    const vol = setVolume({ kg, reps });
    if (!next.maxSetVolume || vol > next.maxSetVolume.value) {
      next.maxSetVolume = { value: vol, kg, reps, workoutId, at };
    }
  }

  if (reps > 0) {
    if (
      !next.maxReps ||
      reps > next.maxReps.value ||
      (reps === next.maxReps.value && kg > (next.maxReps.kg ?? 0))
    ) {
      next.maxReps = { value: reps, kg: kg > 0 ? kg : undefined, reps, workoutId, at };
    }
  }

  if (seconds > 0) {
    if (!next.maxSeconds || seconds > next.maxSeconds.value) {
      next.maxSeconds = { value: seconds, seconds, workoutId, at };
    }
  }

  if (km > 0) {
    if (!next.maxKm || km > next.maxKm.value) {
      next.maxKm = { value: km, km, seconds: seconds > 0 ? seconds : undefined, workoutId, at };
    }
  }

  return next;
}

/** Tính 4 loại kỷ lục (và thời gian / quãng đường nếu có) cho một bài tập từ các buổi đã hoàn thành. */
export function findExerciseRecords(workouts: Workout[], exerciseId: string): ExerciseRecords {
  let records = emptyExerciseRecords();
  const completed = workouts
    .filter((w) => !w.deletedAt && w.endedAt !== undefined)
    .sort((a, b) => a.startedAt - b.startedAt);

  for (const w of completed) {
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets) {
        records = mergeSetIntoRecords(records, s, w.id, w.startedAt);
      }
    }
  }

  return records;
}

export interface NewRecordHit {
  kind: RecordKind;
  label: string;
  value: number;
  previousValue: number;
}

/**
 * So sánh một hiệp vừa xong với kỷ lục nền trước đó.
 * Chỉ báo kỷ lục mới khi đã có mốc trước đó để vượt qua (tránh nhiễu ở buổi tập đầu tiên).
 */
export function detectNewRecords(
  baseline: ExerciseRecords,
  set: WorkoutSet,
  exerciseKind: ExerciseKind,
): NewRecordHit[] {
  if (!set.done) return [];
  const hits: NewRecordHit[] = [];
  const kg = set.kg ?? 0;
  const reps = set.reps ?? 0;
  const seconds = set.seconds ?? 0;
  const km = set.km ?? 0;

  if (exerciseKind === 'weight') {
    if (kg > 0 && reps > 0) {
      if (baseline.maxWeight && kg > baseline.maxWeight.value) {
        hits.push({
          kind: 'maxWeight',
          label: RECORD_LABELS.maxWeight,
          value: kg,
          previousValue: baseline.maxWeight.value,
        });
      }
      const oneRM = estimateOneRepMax(kg, reps);
      if (baseline.max1RM && oneRM > baseline.max1RM.value) {
        hits.push({
          kind: 'max1RM',
          label: RECORD_LABELS.max1RM,
          value: oneRM,
          previousValue: baseline.max1RM.value,
        });
      }
      const vol = setVolume({ kg, reps });
      if (baseline.maxSetVolume && vol > baseline.maxSetVolume.value) {
        hits.push({
          kind: 'maxSetVolume',
          label: RECORD_LABELS.maxSetVolume,
          value: vol,
          previousValue: baseline.maxSetVolume.value,
        });
      }
    }
    if (reps > 0 && baseline.maxReps && reps > baseline.maxReps.value) {
      hits.push({
        kind: 'maxReps',
        label: RECORD_LABELS.maxReps,
        value: reps,
        previousValue: baseline.maxReps.value,
      });
    }
  } else if (exerciseKind === 'reps') {
    if (reps > 0 && baseline.maxReps && reps > baseline.maxReps.value) {
      hits.push({
        kind: 'maxReps',
        label: RECORD_LABELS.maxReps,
        value: reps,
        previousValue: baseline.maxReps.value,
      });
    }
  } else if (exerciseKind === 'time') {
    if (seconds > 0 && baseline.maxSeconds && seconds > baseline.maxSeconds.value) {
      hits.push({
        kind: 'maxSeconds',
        label: RECORD_LABELS.maxSeconds,
        value: seconds,
        previousValue: baseline.maxSeconds.value,
      });
    }
  } else if (exerciseKind === 'cardio') {
    if (km > 0 && baseline.maxKm && km > baseline.maxKm.value) {
      hits.push({
        kind: 'maxKm',
        label: RECORD_LABELS.maxKm,
        value: km,
        previousValue: baseline.maxKm.value,
      });
    }
    if (seconds > 0 && baseline.maxSeconds && seconds > baseline.maxSeconds.value) {
      hits.push({
        kind: 'maxSeconds',
        label: RECORD_LABELS.maxSeconds,
        value: seconds,
        previousValue: baseline.maxSeconds.value,
      });
    }
  }

  return hits;
}

/**
 * Kiểm tra kỷ lục mới khi tick xong một hiệp trong buổi đang tập:
 * gộp kỷ lục từ các buổi đã hoàn thành trước đó và các hiệp đã xong khác của cùng bài trong buổi hiện tại.
 */
export function checkSetNewRecords(
  allWorkouts: Workout[],
  activeWorkout: Workout,
  exerciseId: string,
  set: WorkoutSet,
  exerciseKind: ExerciseKind,
): NewRecordHit[] {
  const priorCompleted = allWorkouts.filter((w) => w.id !== activeWorkout.id && !w.deletedAt && w.endedAt !== undefined);
  let baseline = findExerciseRecords(priorCompleted, exerciseId);

  const hasHistory =
    (exerciseKind === 'weight' &&
      (baseline.maxWeight !== null || baseline.maxReps !== null)) ||
    (exerciseKind === 'reps' && baseline.maxReps !== null) ||
    (exerciseKind === 'time' && baseline.maxSeconds !== null) ||
    (exerciseKind === 'cardio' && (baseline.maxKm !== null || baseline.maxSeconds !== null));

  if (!hasHistory) return [];

  for (const ex of activeWorkout.exercises) {
    if (ex.exerciseId !== exerciseId) continue;
    for (const s of ex.sets) {
      if (s.id === set.id || !s.done) continue;
      baseline = mergeSetIntoRecords(baseline, s, activeWorkout.id, activeWorkout.startedAt);
    }
  }

  return detectNewRecords(baseline, set, exerciseKind);
}

export interface WorkoutRecordSummary {
  exerciseId: string;
  exerciseName: string;
  hits: NewRecordHit[];
}

/** Liệt kê toàn bộ kỷ lục mới đạt được trong buổi tập vừa kết thúc (so với các buổi trước đó). */
export function summarizeWorkoutRecords(
  priorWorkouts: Workout[],
  finishedWorkout: Workout,
  resolveExercise: (exerciseId: string) => { name: string; kind: ExerciseKind },
): WorkoutRecordSummary[] {
  const completedPrior = priorWorkouts.filter(
    (w) => w.id !== finishedWorkout.id && !w.deletedAt && w.endedAt !== undefined && w.startedAt < finishedWorkout.startedAt,
  );
  const byExercise = new Map<string, WorkoutRecordSummary>();

  for (const ex of finishedWorkout.exercises) {
    const info = resolveExercise(ex.exerciseId);
    const kind = ex.kind ?? info.kind;
    const name = ex.exerciseName ?? info.name;
    const baseline = findExerciseRecords(completedPrior, ex.exerciseId);

    const bestHits = new Map<RecordKind, NewRecordHit>();
    for (const s of ex.sets) {
      if (!s.done) continue;
      for (const hit of detectNewRecords(baseline, s, kind)) {
        const cur = bestHits.get(hit.kind);
        if (!cur || hit.value > cur.value) {
          bestHits.set(hit.kind, hit);
        }
      }
    }

    if (bestHits.size > 0) {
      const existing = byExercise.get(ex.exerciseId);
      if (existing) {
        for (const hit of bestHits.values()) {
          const prev = existing.hits.find((h) => h.kind === hit.kind);
          if (!prev) existing.hits.push(hit);
          else if (hit.value > prev.value) prev.value = hit.value;
        }
      } else {
        byExercise.set(ex.exerciseId, {
          exerciseId: ex.exerciseId,
          exerciseName: name,
          hits: Array.from(bestHits.values()),
        });
      }
    }
  }

  return Array.from(byExercise.values());
}

export interface PreviousPerformance {
  workoutId: string;
  startedAt: number;
  sets: WorkoutSet[];
}

/** Lấy các hiệp đã xong của buổi hoàn thành gần nhất có chứa bài tập này. */
export function getPreviousPerformance(
  workouts: Workout[],
  exerciseId: string,
  excludeWorkoutId?: string,
): PreviousPerformance | null {
  const candidates = workouts
    .filter((w) => !w.deletedAt && w.endedAt !== undefined && w.id !== excludeWorkoutId)
    .sort((a, b) => b.startedAt - a.startedAt);

  for (const w of candidates) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const doneSets = ex.sets.filter((s) => s.done);
    if (doneSets.length > 0) {
      return { workoutId: w.id, startedAt: w.startedAt, sets: doneSets };
    }
  }

  return null;
}

/** Trả về timestamp 00:00:00 ngày Thứ Hai đầu tuần chứa ts (theo giờ máy). */
export function mondayStartOfWeek(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  // getDay(): 0 = Chủ nhật .. 6 = Thứ bảy -> đổi sang 0 = Thứ hai .. 6 = Chủ nhật
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d.getTime();
}

function shiftDays(ts: number, deltaDays: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + deltaDays);
  return d.getTime();
}

export interface WeeklyStats {
  workoutsThisWeek: number;
  volumeThisWeek: number;
  setsThisWeek: number;
  weekStreak: number;
  totalWorkouts: number;
}

/** Thống kê tuần hiện tại và chuỗi tuần tập liên tục (tuần tính từ Thứ Hai đến Chủ Nhật). */
export function getWeeklyStats(workouts: Workout[], now = Date.now()): WeeklyStats {
  const completed = workouts.filter((w) => !w.deletedAt && w.endedAt !== undefined);
  const currentWeekStart = mondayStartOfWeek(now);
  const currentWeekKey = dayKey(currentWeekStart);

  let workoutsThisWeek = 0;
  let volumeThisWeek = 0;
  let setsThisWeek = 0;
  const activeWeeks = new Set<string>();

  for (const w of completed) {
    const wWeekKey = dayKey(mondayStartOfWeek(w.startedAt));
    activeWeeks.add(wWeekKey);
    if (wWeekKey === currentWeekKey) {
      workoutsThisWeek++;
      volumeThisWeek += workoutVolume(w);
      setsThisWeek += workoutDoneSetCount(w);
    }
  }

  let weekStreak = 0;
  let cursor = currentWeekStart;
  if (!activeWeeks.has(dayKey(cursor))) {
    // Nếu tuần này chưa tập buổi nào, giữ chuỗi nếu tuần trước có tập
    cursor = shiftDays(cursor, -7);
  }
  while (activeWeeks.has(dayKey(cursor))) {
    weekStreak++;
    cursor = shiftDays(cursor, -7);
  }

  return {
    workoutsThisWeek,
    volumeThisWeek: Math.round(volumeThisWeek * 100) / 100,
    setsThisWeek,
    weekStreak,
    totalWorkouts: completed.length,
  };
}

export interface ExerciseTrendPoint {
  workoutId: string;
  startedAt: number;
  dayKey: string;
  maxWeight: number;
  best1RM: number;
  maxReps: number;
  totalVolume: number;
  bestSeconds: number;
  totalSeconds: number;
  totalKm: number;
}

/** Dữ liệu tiến bộ theo từng buổi tập của một bài tập (sắp xếp cũ -> mới để vẽ biểu đồ). */
export function getExerciseProgressTrend(workouts: Workout[], exerciseId: string): ExerciseTrendPoint[] {
  const completed = workouts
    .filter((w) => !w.deletedAt && w.endedAt !== undefined)
    .sort((a, b) => a.startedAt - b.startedAt);

  const points: ExerciseTrendPoint[] = [];

  for (const w of completed) {
    const matching = w.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matching.length === 0) continue;

    let maxWeight = 0;
    let best1RM = 0;
    let maxReps = 0;
    let totalVolume = 0;
    let bestSeconds = 0;
    let totalSeconds = 0;
    let totalKm = 0;
    let hasDone = false;

    for (const ex of matching) {
      for (const s of ex.sets) {
        if (!s.done) continue;
        hasDone = true;
        const kg = s.kg ?? 0;
        const reps = s.reps ?? 0;
        const sec = s.seconds ?? 0;
        const km = s.km ?? 0;

        if (kg > maxWeight) maxWeight = kg;
        if (reps > maxReps) maxReps = reps;
        if (kg > 0 && reps > 0) {
          const rm = estimateOneRepMax(kg, reps);
          if (rm > best1RM) best1RM = rm;
          totalVolume += setVolume({ kg, reps });
        }
        if (sec > bestSeconds) bestSeconds = sec;
        totalSeconds += sec;
        totalKm += km;
      }
    }

    if (hasDone) {
      points.push({
        workoutId: w.id,
        startedAt: w.startedAt,
        dayKey: w.dayKey || dayKey(w.startedAt),
        maxWeight,
        best1RM,
        maxReps,
        totalVolume: Math.round(totalVolume * 100) / 100,
        bestSeconds,
        totalSeconds,
        totalKm: Math.round(totalKm * 100) / 100,
      });
    }
  }

  return points;
}

export interface MonthDaySummary {
  dayKey: string;
  day: number;
  workouts: Workout[];
}

/** Gom các buổi tập hoàn thành theo từng ngày trong tháng (month từ 0 đến 11). */
export function getMonthCalendar(workouts: Workout[], year: number, month: number): MonthDaySummary[] {
  const completed = workouts.filter((w) => !w.deletedAt && w.endedAt !== undefined);
  const byDay = new Map<string, Workout[]>();

  for (const w of completed) {
    const key = w.dayKey || dayKey(w.startedAt);
    const list = byDay.get(key) ?? [];
    list.push(w);
    byDay.set(key, list);
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const result: MonthDaySummary[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const ts = new Date(year, month, d).getTime();
    const key = dayKey(ts);
    result.push({
      dayKey: key,
      day: d,
      workouts: byDay.get(key) ?? [],
    });
  }
  return result;
}
