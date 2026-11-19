import type { Equipment, ExerciseKind } from '../data/exercises';
import type { Program, ProgramDay, ProgramExercise, Workout, WorkoutSet } from '../db';

/** Chọn ngày tập tiếp theo trong giáo trình đang theo, xoay vòng theo buổi hoàn thành gần nhất. */
export function pickNextProgramDay(
  program: Program | null | undefined,
  workouts: Workout[],
): ProgramDay | null {
  if (!program || program.deletedAt || program.days.length === 0) return null;

  const dayIndexById = new Map<string, number>();
  program.days.forEach((d, idx) => dayIndexById.set(d.id, idx));

  const completed = workouts
    .filter((w) => !w.deletedAt && w.endedAt !== undefined && !!w.programDayId)
    .sort((a, b) => b.startedAt - a.startedAt);

  for (const w of completed) {
    if (!w.programDayId) continue;
    const idx = dayIndexById.get(w.programDayId);
    if (idx !== undefined) {
      return program.days[(idx + 1) % program.days.length];
    }
  }

  return program.days[0];
}

export function findProgramDayById(
  programs: Program[],
  programDayId: string | undefined,
  activeProgramId?: string,
): { program: Program; day: ProgramDay } | null {
  if (!programDayId) return null;
  const alive = programs.filter((p) => !p.deletedAt);
  const ordered = activeProgramId
    ? [...alive].sort((a, b) => (a.id === activeProgramId ? -1 : b.id === activeProgramId ? 1 : 0))
    : alive;

  for (const p of ordered) {
    const day = p.days.find((d) => d.id === programDayId);
    if (day) return { program: p, day };
  }
  return null;
}

export function findProgramDayExercise(
  programs: Program[],
  programDayId: string | undefined,
  exerciseId: string,
  activeProgramId?: string,
): ProgramExercise | null {
  const found = findProgramDayById(programs, programDayId, activeProgramId);
  if (!found) return null;
  return found.day.exercises.find((e) => e.exerciseId === exerciseId) ?? null;
}

export interface WeightSuggestion {
  increase: boolean;
  previousKg: number;
  incrementKg: number;
  suggestedKg: number;
}

/**
 * Gợi ý tăng tạ theo mục 11:
 * nếu buổi trước làm đủ số hiệp mục tiêu và mọi hiệp đều đạt số lần mục tiêu -> tăng +2,5 kg (tạ đơn +1 kg).
 */
export function suggestNextWeight(input: {
  previousSets: WorkoutSet[] | undefined;
  targetSets: number;
  targetReps: number | undefined;
  equipment: Equipment;
  kind: ExerciseKind;
}): WeightSuggestion | null {
  const { previousSets, targetSets, targetReps, equipment, kind } = input;
  if (kind !== 'weight' || !targetSets || targetSets <= 0 || !targetReps || targetReps <= 0) {
    return null;
  }
  if (!previousSets || previousSets.length === 0) return null;

  const doneSets = previousSets.filter((s) => s.done && (s.kg ?? 0) > 0);
  if (doneSets.length === 0) return null;

  const previousKg = Math.max(...doneSets.map((s) => s.kg ?? 0));
  if (previousKg <= 0) return null;

  const allMet =
    doneSets.length >= targetSets &&
    doneSets.every((s) => (s.reps ?? 0) >= targetReps && (s.kg ?? 0) > 0);

  if (!allMet) {
    return {
      increase: false,
      previousKg,
      incrementKg: 0,
      suggestedKg: previousKg,
    };
  }

  const incrementKg = equipment === 'Tạ đơn' ? 1 : 2.5;
  const suggestedKg = Math.round((previousKg + incrementKg) * 10) / 10;

  return {
    increase: true,
    previousKg,
    incrementKg,
    suggestedKg,
  };
}
