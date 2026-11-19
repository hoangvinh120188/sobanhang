import { useLiveQuery } from 'dexie-react-hooks';
import { dayKey, stamp } from '../../../src/domain/util';
import type { Equipment, ExerciseKind, Muscle } from '../data/exercises';
import { db, defaultTapSettings, type Exercise, type TapSettings, type Workout } from '../db';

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
