import { useLiveQuery } from 'dexie-react-hooks';
import { dayKey, stamp, uid } from '../../../src/domain/util';
import type { Equipment, ExerciseKind, Muscle } from '../data/exercises';
import { buildTemplateProgramRows, type FitnessGoal } from '../data/programTemplates';
import {
  db,
  defaultTapSettings,
  type BodyMetric,
  type Exercise,
  type Program,
  type ProgramDay,
  type TapSettings,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '../db';
import { sortBodyMetricsDesc } from '../domain/body';
import { getPreviousPerformance } from '../domain/progress';

const alive = <T extends { deletedAt?: number }>(rows: T[]) => rows.filter((r) => !r.deletedAt);

export function useTapSettings(): TapSettings | undefined {
  return useLiveQuery(async () => (await db.settings.get('main')) ?? defaultTapSettings());
}

export async function saveTapSettings(patch: Partial<TapSettings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const existing = await db.settings.get('main');
    if (existing) {
      await db.settings.update('main', patch);
    } else {
      await db.settings.put({ ...defaultTapSettings(), ...patch });
    }
  });
}

export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () =>
    alive(await db.exercises.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  );
}

export function useAllWorkouts(): Workout[] | undefined {
  return useLiveQuery(async () =>
    alive(await db.workouts.toArray()).sort((a, b) => b.startedAt - a.startedAt),
  );
}

export function useCompletedWorkouts(): Workout[] | undefined {
  return useLiveQuery(async () =>
    alive(await db.workouts.toArray())
      .filter((w) => w.endedAt !== undefined)
      .sort((a, b) => b.startedAt - a.startedAt),
  );
}

export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => {
    const rows = alive(await db.workouts.toArray())
      .filter((w) => w.endedAt === undefined)
      .sort((a, b) => b.startedAt - a.startedAt);
    return rows[0] ?? null;
  });
}

export function useWorkout(id: string | undefined): Workout | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null;
    const w = await db.workouts.get(id);
    if (!w || w.deletedAt) return null;
    return w;
  }, [id]);
}

export async function startEmptyWorkout(): Promise<string> {
  const now = Date.now();
  const meta = stamp(now);
  const workout: Workout = {
    ...meta,
    startedAt: now,
    dayKey: dayKey(now),
    note: '',
    exercises: [],
  };
  await db.workouts.add(workout);
  return workout.id;
}

export async function updateWorkout(id: string, updater: (w: Workout) => Workout): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const cur = await db.workouts.get(id);
    if (!cur || cur.deletedAt) return;
    const next = updater(cur);
    await db.workouts.put({
      ...next,
      id: cur.id,
      updatedAt: Date.now(),
    });
  });
}

export async function finishWorkout(id: string): Promise<Workout | null> {
  let saved: Workout | null = null;
  const now = Date.now();
  await db.transaction('rw', db.workouts, async () => {
    const cur = await db.workouts.get(id);
    if (!cur || cur.deletedAt) return;
    const cleanedExercises = cur.exercises
      .map((ex) => ({
        ...ex,
        sets: ex.sets.filter((s) => s.done),
      }))
      .filter((ex) => ex.sets.length > 0);
    saved = {
      ...cur,
      exercises: cleanedExercises,
      endedAt: now,
      updatedAt: now,
    };
    await db.workouts.put(saved);
  });
  return saved;
}

export async function softDeleteWorkout(id: string): Promise<void> {
  const now = Date.now();
  await db.workouts.update(id, { deletedAt: now, updatedAt: now });
}

export async function createCustomExercise(input: {
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  kind: ExerciseKind;
}): Promise<Exercise> {
  const name = input.name.trim();
  if (!name) throw new Error('Chưa nhập tên bài tập');
  const meta = stamp();
  const exercise: Exercise = {
    ...meta,
    name,
    muscle: input.muscle,
    equipment: input.equipment,
    kind: input.kind,
    custom: true,
  };
  await db.exercises.add(exercise);
  return exercise;
}

export async function softDeleteExercise(id: string): Promise<void> {
  const now = Date.now();
  await db.exercises.update(id, { deletedAt: now, updatedAt: now });
}

export function usePrograms(): Program[] | undefined {
  return useLiveQuery(async () =>
    alive(await db.programs.toArray()).sort((a, b) => {
      const aTpl = a.template ? 1 : 0;
      const bTpl = b.template ? 1 : 0;
      if (aTpl !== bTpl) return aTpl - bTpl;
      if (aTpl === 0) return b.createdAt - a.createdAt;
      return a.createdAt - b.createdAt;
    }),
  );
}

export async function saveProgram(input: {
  id?: string;
  name: string;
  description?: string;
  days: ProgramDay[];
  template?: boolean;
}): Promise<Program> {
  const name = input.name.trim();
  if (!name) throw new Error('Chưa nhập tên giáo trình');
  if (input.days.length === 0) throw new Error('Giáo trình cần ít nhất 1 ngày tập');

  const now = Date.now();
  const cleanDays: ProgramDay[] = input.days.map((d, idx) => ({
    id: d.id || uid(),
    name: d.name.trim() || `Ngày ${idx + 1}`,
    exercises: d.exercises.map((ex) => ({ ...ex })),
  }));

  if (input.id) {
    const existing = await db.programs.get(input.id);
    if (existing && !existing.deletedAt) {
      const updated: Program = {
        ...existing,
        name,
        description: input.description?.trim() || undefined,
        days: cleanDays,
        updatedAt: now,
      };
      await db.programs.put(updated);
      return updated;
    }
  }

  const meta = stamp(now);
  const created: Program = {
    ...meta,
    name,
    description: input.description?.trim() || undefined,
    template: input.template,
    days: cleanDays,
  };
  await db.programs.add(created);
  return created;
}

export async function softDeleteProgram(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', [db.programs, db.settings], async () => {
    await db.programs.update(id, { deletedAt: now, updatedAt: now });
    const settings = await db.settings.get('main');
    if (settings?.activeProgramId === id) {
      await db.settings.update('main', { activeProgramId: undefined });
    }
  });
}

export async function setActiveProgram(programId: string | undefined): Promise<void> {
  await saveTapSettings({ activeProgramId: programId });
}

export async function restoreTemplatePrograms(): Promise<number> {
  const now = Date.now();
  const templates = buildTemplateProgramRows(now);
  let restored = 0;
  await db.transaction('rw', db.programs, async () => {
    for (const tpl of templates) {
      const existing = await db.programs.get(tpl.id);
      if (!existing || existing.deletedAt) {
        await db.programs.put({ ...tpl, createdAt: existing?.createdAt ?? now, updatedAt: now });
        restored++;
      }
    }
  });
  return restored;
}

export async function startProgramWorkout(input: {
  day: ProgramDay;
  allWorkouts: Workout[];
  exerciseMap: Map<string, Exercise>;
  defaultRestSeconds: number;
}): Promise<string> {
  const { day, allWorkouts, exerciseMap, defaultRestSeconds } = input;
  const now = Date.now();
  const meta = stamp(now);

  const exercises: WorkoutExercise[] = [];
  for (const pe of day.exercises) {
    const ex = exerciseMap.get(pe.exerciseId);
    if (!ex) continue;
    const prev = getPreviousPerformance(allWorkouts, pe.exerciseId);
    const setsCount = Math.max(1, pe.targetSets || 3);
    const sets: WorkoutSet[] = [];
    for (let i = 0; i < setsCount; i++) {
      const prevSet =
        prev && prev.sets.length > 0 ? (prev.sets[i] ?? prev.sets[prev.sets.length - 1]) : undefined;
      if (prevSet) {
        sets.push({
          id: uid(),
          kg: prevSet.kg,
          reps: prevSet.reps,
          seconds: prevSet.seconds,
          km: prevSet.km,
          done: false,
        });
      } else {
        sets.push({
          id: uid(),
          reps: ex.kind === 'weight' || ex.kind === 'reps' ? pe.targetReps : undefined,
          seconds: ex.kind === 'time' ? pe.targetSeconds : undefined,
          done: false,
        });
      }
    }

    exercises.push({
      id: uid(),
      exerciseId: ex.id,
      exerciseName: ex.name,
      kind: ex.kind,
      restSeconds: pe.restSeconds ?? defaultRestSeconds,
      sets,
    });
  }

  const workout: Workout = {
    ...meta,
    startedAt: now,
    dayKey: dayKey(now),
    programDayId: day.id,
    note: '',
    exercises,
  };
  await db.workouts.add(workout);
  return workout.id;
}

export function useBodyMetrics(): BodyMetric[] | undefined {
  return useLiveQuery(async () => sortBodyMetricsDesc(await db.bodyMetrics.toArray()));
}

export async function upsertBodyMetric(input: {
  dayKey: string;
  weightKg?: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  armCm?: number;
  thighCm?: number;
  photo?: string;
  note?: string;
}): Promise<BodyMetric> {
  const now = Date.now();
  const cleanNote = input.note?.trim() || undefined;
  let saved!: BodyMetric;

  await db.transaction('rw', db.bodyMetrics, async () => {
    const sameDay = await db.bodyMetrics.where('dayKey').equals(input.dayKey).toArray();
    const existing = sameDay.find((m) => !m.deletedAt);
    if (existing) {
      saved = {
        ...existing,
        at: now,
        updatedAt: now,
        weightKg: input.weightKg,
        bodyFatPct: input.bodyFatPct,
        chestCm: input.chestCm,
        waistCm: input.waistCm,
        hipCm: input.hipCm,
        armCm: input.armCm,
        thighCm: input.thighCm,
        photo: input.photo,
        note: cleanNote,
      };
      await db.bodyMetrics.put(saved);
    } else {
      const meta = stamp(now);
      saved = {
        ...meta,
        dayKey: input.dayKey,
        at: now,
        weightKg: input.weightKg,
        bodyFatPct: input.bodyFatPct,
        chestCm: input.chestCm,
        waistCm: input.waistCm,
        hipCm: input.hipCm,
        armCm: input.armCm,
        thighCm: input.thighCm,
        photo: input.photo,
        note: cleanNote,
      };
      await db.bodyMetrics.add(saved);
    }
  });

  return saved;
}

export async function softDeleteBodyMetric(id: string): Promise<void> {
  const now = Date.now();
  await db.bodyMetrics.update(id, { deletedAt: now, updatedAt: now });
}

export async function completeOnboarding(input: {
  userName?: string;
  heightCm?: number;
  weightKg?: number;
  goal?: FitnessGoal;
  activeProgramId?: string;
}): Promise<void> {
  const now = Date.now();
  const today = dayKey(now);
  await db.transaction('rw', [db.settings, db.bodyMetrics], async () => {
    const cur = (await db.settings.get('main')) ?? defaultTapSettings();
    await db.settings.put({
      ...cur,
      userName: input.userName?.trim() ?? cur.userName,
      heightCm: input.heightCm && input.heightCm > 0 ? input.heightCm : cur.heightCm,
      goal: input.goal ?? cur.goal,
      activeProgramId: input.activeProgramId ?? cur.activeProgramId,
      onboarded: true,
    });
    if (input.weightKg && input.weightKg > 0) {
      const sameDay = await db.bodyMetrics.where('dayKey').equals(today).toArray();
      const existing = sameDay.find((m) => !m.deletedAt);
      if (existing) {
        await db.bodyMetrics.put({
          ...existing,
          at: now,
          updatedAt: now,
          weightKg: input.weightKg,
        });
      } else {
        await db.bodyMetrics.add({
          ...stamp(now),
          dayKey: today,
          at: now,
          weightKg: input.weightKg,
        });
      }
    }
  });
}
