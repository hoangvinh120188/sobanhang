import Dexie, { type EntityTable } from 'dexie';
import { stamp } from '../../src/domain/util';
import { EXERCISES, type Equipment, type ExerciseKind, type Muscle } from './data/exercises';
import { buildTemplateProgramRows, type FitnessGoal } from './data/programTemplates';

export const SCHEMA_VERSION = 1;

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface Exercise extends Base {
  name: string;
  nameEn?: string;
  muscle: Muscle;
  equipment: Equipment;
  kind: ExerciseKind;
  custom: boolean;
}

export interface WorkoutSet {
  id: string;
  kg?: number;
  reps?: number;
  seconds?: number;
  km?: number;
  done: boolean;
  completedAt?: number;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  /** Chụp lại tên và kiểu bài lúc thêm vào buổi để lỡ sau sửa/xóa bài vẫn xem được lịch sử */
  exerciseName?: string;
  kind?: ExerciseKind;
  note?: string;
  restSeconds?: number;
  sets: WorkoutSet[];
}

export interface Workout extends Base {
  startedAt: number;
  endedAt?: number;
  dayKey: string;
  programDayId?: string;
  note: string;
  exercises: WorkoutExercise[];
}

export interface ProgramExercise {
  exerciseId: string;
  targetSets: number;
  targetReps?: number;
  targetSeconds?: number;
  restSeconds?: number;
}

export interface ProgramDay {
  id: string;
  name: string;
  exercises: ProgramExercise[];
}

export interface Program extends Base {
  name: string;
  description?: string;
  template?: boolean;
  days: ProgramDay[];
}

export interface BodyMetric extends Base {
  dayKey: string;
  at: number;
  weightKg?: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  armCm?: number;
  thighCm?: number;
  photo?: string;
  note?: string;
}

export interface TapSettings {
  id: 'main';
  userName: string;
  heightCm?: number;
  targetWeightKg?: number;
  defaultRestSeconds: number;
  vibrate: boolean;
  sound: boolean;
  activeProgramId?: string;
  goal?: FitnessGoal;
  lastBackupAt?: number;
  onboarded?: boolean;
}

export function defaultTapSettings(): TapSettings {
  return {
    id: 'main',
    userName: '',
    defaultRestSeconds: 90,
    vibrate: true,
    sound: true,
  };
}

export class TapDB extends Dexie {
  settings!: EntityTable<TapSettings, 'id'>;
  exercises!: EntityTable<Exercise, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  programs!: EntityTable<Program, 'id'>;
  bodyMetrics!: EntityTable<BodyMetric, 'id'>;

  constructor(name = 'so-tap') {
    super(name);
    this.version(1).stores({
      settings: 'id',
      exercises: 'id, muscle, equipment, kind',
      workouts: 'id, startedAt, endedAt, dayKey',
      programs: 'id',
      bodyMetrics: 'id, dayKey, at',
    });
  }
}

export const db = new TapDB();

export const TABLE_NAMES = ['settings', 'exercises', 'workouts', 'programs', 'bodyMetrics'] as const;

/** Nạp sẵn danh sách bài tập mẫu, giáo trình mẫu và cài đặt mặc định ở lần mở đầu tiên. */
export async function seedTapDatabase(database: TapDB = db): Promise<void> {
  await database.transaction('rw', [database.settings, database.exercises, database.programs], async () => {
    const existingSettings = await database.settings.get('main');
    if (!existingSettings) {
      await database.settings.put(defaultTapSettings());
    }
    const exerciseCount = await database.exercises.count();
    if (exerciseCount === 0) {
      const now = Date.now();
      const rows: Exercise[] = EXERCISES.map((ex) => {
        const meta = stamp(now);
        return {
          ...meta,
          id: ex.id,
          name: ex.name,
          nameEn: ex.nameEn,
          muscle: ex.muscle,
          equipment: ex.equipment,
          kind: ex.kind,
          custom: false,
        };
      });
      await database.exercises.bulkPut(rows);
    }
    const programCount = await database.programs.count();
    if (programCount === 0) {
      await database.programs.bulkPut(buildTemplateProgramRows(Date.now()));
    }
  });
}

let initPromise: Promise<void> | null = null;

export function ensureTapInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = seedTapDatabase(db).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
