import { afterEach, describe, expect, it } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { defaultTapSettings, SCHEMA_VERSION, seedTapDatabase, TapDB } from '../db';
import { exportTapBackup, parseTapBackup, restoreTapBackup, tapBackupFileName } from './backup';

const dbs: TapDB[] = [];

function createTestDb() {
  const db = new TapDB(`so-tap-test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  for (const db of dbs) {
    await db.delete();
  }
  dbs.length = 0;
});

describe('sao lưu và khôi phục Sổ Tập', () => {
  it('nạp sẵn toàn bộ danh sách bài tập ở lần đầu', async () => {
    const db = createTestDb();
    await seedTapDatabase(db);
    const count = await db.exercises.count();
    expect(count).toBe(EXERCISES.length);
    const settings = await db.settings.get('main');
    expect(settings).toEqual(defaultTapSettings());
  });

  it('xuất và khôi phục lại đúng dữ liệu', async () => {
    const db = createTestDb();
    await seedTapDatabase(db);
    await db.settings.update('main', { defaultRestSeconds: 120, vibrate: false });
    await db.workouts.add({
      id: 'w1',
      createdAt: 1000,
      updatedAt: 2000,
      startedAt: 1000,
      endedAt: 2000,
      dayKey: '2026-11-19',
      note: 'Buổi thử',
      exercises: [
        {
          id: 'we1',
          exerciseId: 'Barbell_Bench_Press_-_Medium_Grip',
          sets: [{ id: 's1', kg: 60, reps: 10, done: true }],
        },
      ],
    });
    await db.programs.add({
      id: 'prog-custom-1',
      createdAt: 1500,
      updatedAt: 1500,
      name: 'Giáo trình riêng',
      days: [
        {
          id: 'day-1',
          name: 'Ngày 1',
          exercises: [
            {
              exerciseId: 'Barbell_Bench_Press_-_Medium_Grip',
              targetSets: 4,
              targetReps: 8,
              restSeconds: 120,
            },
          ],
        },
      ],
    });
    await db.bodyMetrics.add({
      id: 'bm-1',
      createdAt: 1600,
      updatedAt: 1600,
      dayKey: '2026-11-19',
      at: 1600,
      weightKg: 67.5,
      bodyFatPct: 18.2,
      waistCm: 79,
      photo: 'data:image/jpeg;base64,abc',
      note: 'Sáng sớm',
    });

    const exported = await exportTapBackup(db);
    const text = JSON.stringify(exported);
    const parsed = parseTapBackup(text);

    // Xóa sạch rồi khôi phục
    await db.workouts.clear();
    await db.programs.clear();
    await db.bodyMetrics.clear();
    await db.settings.update('main', { defaultRestSeconds: 60, vibrate: true });
    await restoreTapBackup(parsed, db);

    const restoredWorkout = await db.workouts.get('w1');
    expect(restoredWorkout?.note).toBe('Buổi thử');
    expect(restoredWorkout?.exercises[0].sets[0].kg).toBe(60);
    const restoredProgram = await db.programs.get('prog-custom-1');
    expect(restoredProgram?.name).toBe('Giáo trình riêng');
    expect(restoredProgram?.days[0].exercises[0].targetSets).toBe(4);
    const restoredMetric = await db.bodyMetrics.get('bm-1');
    expect(restoredMetric?.weightKg).toBe(67.5);
    expect(restoredMetric?.waistCm).toBe(79);
    expect(restoredMetric?.photo).toBe('data:image/jpeg;base64,abc');
    const restoredSettings = await db.settings.get('main');
    expect(restoredSettings?.defaultRestSeconds).toBe(120);
    expect(restoredSettings?.vibrate).toBe(false);
  });

  it('từ chối file không phải Sổ Tập hoặc sai định dạng', () => {
    expect(() => parseTapBackup('not json')).toThrow('File không đúng định dạng sao lưu');
    expect(() =>
      parseTapBackup(JSON.stringify({ app: 'quanly-shop', schemaVersion: 1, exportedAt: 1, data: {} })),
    ).toThrow('Đây không phải file sao lưu của Sổ Tập');
    expect(() =>
      parseTapBackup(JSON.stringify({ app: 'so-tap', schemaVersion: SCHEMA_VERSION + 1, exportedAt: 1, data: {} })),
    ).toThrow('phiên bản mới hơn');
    expect(() =>
      parseTapBackup(JSON.stringify({ app: 'so-tap', schemaVersion: 1, exportedAt: 1, data: { workouts: 'bad' } })),
    ).toThrow('File sao lưu bị hỏng');
  });

  it('đặt tên file sao lưu đúng định dạng', () => {
    const ts = new Date(2026, 10, 19, 8, 5).getTime();
    expect(tapBackupFileName(ts)).toBe('so-tap-20261119-0805.json');
  });
});
