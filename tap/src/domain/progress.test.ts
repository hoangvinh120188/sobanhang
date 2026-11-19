import { describe, expect, it } from 'vitest';
import type { Workout } from '../db';
import {
  checkSetNewRecords,
  detectNewRecords,
  emptyExerciseRecords,
  estimateOneRepMax,
  exerciseVolume,
  findExerciseRecords,
  getExerciseProgressTrend,
  getMonthCalendar,
  getPreviousPerformance,
  getWeeklyStats,
  mondayStartOfWeek,
  setVolume,
  summarizeWorkoutRecords,
  workoutVolume,
} from './progress';

function makeWorkout(
  id: string,
  startedAt: number,
  exercises: Workout['exercises'],
  opts?: { endedAt?: number; deletedAt?: number },
): Workout {
  const d = new Date(startedAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    id,
    createdAt: startedAt,
    updatedAt: startedAt,
    startedAt,
    endedAt: opts && 'endedAt' in opts ? opts.endedAt : startedAt + 3600_000,
    deletedAt: opts?.deletedAt,
    dayKey: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    note: '',
    exercises,
  };
}

describe('estimateOneRepMax & volume', () => {
  it('tính 1RM theo công thức Epley', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 10)).toBe(133.3);
    expect(estimateOneRepMax(60, 3)).toBe(66);
    expect(estimateOneRepMax(0, 10)).toBe(0);
    expect(estimateOneRepMax(60, 0)).toBe(0);
  });

  it('tính khối lượng hiệp, bài và buổi (chỉ tính hiệp đã xong)', () => {
    expect(setVolume({ kg: 60, reps: 10 })).toBe(600);
    expect(setVolume({ kg: 2.5, reps: 3 })).toBe(7.5);
    expect(setVolume({ reps: 20 })).toBe(0);

    const sets = [
      { id: 's1', kg: 60, reps: 10, done: true },
      { id: 's2', kg: 60, reps: 8, done: true },
      { id: 's3', kg: 60, reps: 8, done: false },
    ];
    expect(exerciseVolume(sets)).toBe(1080);

    const w = makeWorkout('w1', 1_700_000_000_000, [
      { id: 'we1', exerciseId: 'bench', sets },
      {
        id: 'we2',
        exerciseId: 'squat',
        sets: [{ id: 's4', kg: 100, reps: 5, done: true }],
      },
    ]);
    expect(workoutVolume(w)).toBe(1580);
  });
});

describe('kỷ lục theo bài (4 loại) & phát hiện kỷ lục mới', () => {
  const t1 = new Date(2026, 10, 1, 9, 0).getTime();
  const t2 = new Date(2026, 10, 5, 9, 0).getTime();

  const w1 = makeWorkout('w1', t1, [
    {
      id: 'e1',
      exerciseId: 'bench',
      sets: [
        { id: 's1', kg: 40, reps: 15, done: true }, // maxReps=15, vol=600, 1RM=60
        { id: 's2', kg: 60, reps: 8, done: true }, // maxWeight=60, 1RM=76, vol=480
      ],
    },
  ]);

  const wDeleted = makeWorkout(
    'w-del',
    t2,
    [
      {
        id: 'e2',
        exerciseId: 'bench',
        sets: [{ id: 's3', kg: 120, reps: 10, done: true }],
      },
    ],
    { deletedAt: t2 + 100 },
  );

  const wUnfinished = makeWorkout(
    'w-open',
    t2,
    [
      {
        id: 'e3',
        exerciseId: 'bench',
        sets: [{ id: 's4', kg: 110, reps: 10, done: true }],
      },
    ],
    { endedAt: undefined },
  );

  it('tính đủ 4 loại kỷ lục và bỏ qua buổi đã xóa / chưa kết thúc', () => {
    const recs = findExerciseRecords([w1, wDeleted, wUnfinished], 'bench');
    expect(recs.maxWeight?.value).toBe(60);
    expect(recs.max1RM?.value).toBe(76);
    expect(recs.maxReps?.value).toBe(15);
    expect(recs.maxSetVolume?.value).toBe(600);
  });

  it('phát hiện kỷ lục mới khi tick hiệp vượt mốc cũ', () => {
    const baseline = findExerciseRecords([w1], 'bench');
    // 65kg x 10 -> vượt cả 4 trừ maxReps (10 < 15): maxWeight=65, 1RM=86.7, vol=650
    const hits = detectNewRecords(
      baseline,
      { id: 'new1', kg: 65, reps: 10, done: true },
      'weight',
    );
    expect(hits.map((h) => h.kind).sort()).toEqual(['max1RM', 'maxSetVolume', 'maxWeight']);

    // Bằng mốc cũ -> không báo kỷ lục mới
    const sameHits = detectNewRecords(
      baseline,
      { id: 'same', kg: 60, reps: 8, done: true },
      'weight',
    );
    expect(sameHits).toEqual([]);

    // Chưa có lịch sử trước đó -> không báo kỷ lục mới ở lần đầu
    expect(
      detectNewRecords(emptyExerciseRecords(), { id: 'first', kg: 50, reps: 10, done: true }, 'weight'),
    ).toEqual([]);
  });

  it('kiểm tra kỷ lục mới trong buổi đang tập không tự so với chính nó', () => {
    const active = makeWorkout(
      'w-active',
      t2,
      [
        {
          id: 'ea',
          exerciseId: 'bench',
          sets: [
            { id: 'sa1', kg: 65, reps: 8, done: true },
            { id: 'sa2', kg: 70, reps: 8, done: true },
          ],
        },
      ],
      { endedAt: undefined },
    );

    const hitsSet2 = checkSetNewRecords([w1, active], active, 'bench', active.exercises[0].sets[1], 'weight');
    expect(hitsSet2.map((h) => h.kind)).toContain('maxWeight');
    expect(hitsSet2.find((h) => h.kind === 'maxWeight')?.previousValue).toBe(65);
  });

  it('tóm tắt kỷ lục sau buổi tập', () => {
    const finished = makeWorkout('w2', t2, [
      {
        id: 'e2',
        exerciseId: 'bench',
        exerciseName: 'Đẩy ngực ngang tạ đòn',
        kind: 'weight',
        sets: [
          { id: 's1', kg: 65, reps: 8, done: true },
          { id: 's2', kg: 70, reps: 8, done: true },
        ],
      },
    ]);
    const summary = summarizeWorkoutRecords([w1], finished, () => ({ name: 'Bench', kind: 'weight' }));
    expect(summary).toHaveLength(1);
    expect(summary[0].hits.find((h) => h.kind === 'maxWeight')?.value).toBe(70);
  });
});

describe('lần trước & biểu đồ tiến bộ', () => {
  const t1 = new Date(2026, 10, 1, 9, 0).getTime();
  const t2 = new Date(2026, 10, 5, 9, 0).getTime();
  const t3 = new Date(2026, 10, 9, 9, 0).getTime();

  const w1 = makeWorkout('w1', t1, [
    { id: 'e1', exerciseId: 'bench', sets: [{ id: 's1', kg: 50, reps: 10, done: true }] },
  ]);
  const w2 = makeWorkout('w2', t2, [
    {
      id: 'e2',
      exerciseId: 'bench',
      sets: [
        { id: 's2', kg: 60, reps: 8, done: true },
        { id: 's3', kg: 60, reps: 8, done: false },
      ],
    },
  ]);
  const w3EmptySets = makeWorkout('w3', t3, [
    { id: 'e3', exerciseId: 'bench', sets: [{ id: 's4', kg: 70, reps: 5, done: false }] },
  ]);

  it('lấy các hiệp đã xong của buổi hoàn thành gần nhất', () => {
    const prev = getPreviousPerformance([w1, w2, w3EmptySets], 'bench');
    expect(prev?.workoutId).toBe('w2');
    expect(prev?.sets).toHaveLength(1);
    expect(prev?.sets[0].kg).toBe(60);
  });

  it('lấy dữ liệu xu hướng theo thời gian', () => {
    const trend = getExerciseProgressTrend([w2, w1, w3EmptySets], 'bench');
    expect(trend).toHaveLength(2);
    expect(trend[0].workoutId).toBe('w1');
    expect(trend[1].workoutId).toBe('w2');
    expect(trend[1].best1RM).toBe(76);
  });
});

describe('thống kê tuần & lịch tháng', () => {
  it('tính thứ Hai đầu tuần chính xác', () => {
    // Thứ Tư 18/11/2026 -> Thứ Hai phải là 16/11/2026
    const wed = new Date(2026, 10, 18, 15, 30).getTime();
    const mon = new Date(mondayStartOfWeek(wed));
    expect(mon.getFullYear()).toBe(2026);
    expect(mon.getMonth()).toBe(10);
    expect(mon.getDate()).toBe(16);
    expect(mon.getDay()).toBe(1);
  });

  it('tính số buổi, tổng khối lượng tuần này và chuỗi tuần liên tục', () => {
    const now = new Date(2026, 10, 19, 10, 0).getTime(); // Thứ Năm 19/11/2026
    const thisWeek1 = new Date(2026, 10, 16, 18, 0).getTime(); // Thứ Hai tuần này
    const thisWeek2 = new Date(2026, 10, 18, 18, 0).getTime(); // Thứ Tư tuần này
    const lastWeek = new Date(2026, 10, 11, 18, 0).getTime(); // Tuần trước
    const twoWeeksAgo = new Date(2026, 10, 3, 18, 0).getTime(); // 2 tuần trước
    const fourWeeksAgo = new Date(2026, 9, 20, 18, 0).getTime(); // Đứt chuỗi

    const workouts = [
      makeWorkout('w1', thisWeek1, [
        { id: '1', exerciseId: 'squat', sets: [{ id: 'a', kg: 80, reps: 5, done: true }] },
      ]),
      makeWorkout('w2', thisWeek2, [
        { id: '2', exerciseId: 'bench', sets: [{ id: 'b', kg: 60, reps: 10, done: true }] },
      ]),
      makeWorkout('w3', lastWeek, [
        { id: '3', exerciseId: 'bench', sets: [{ id: 'c', kg: 55, reps: 10, done: true }] },
      ]),
      makeWorkout('w4', twoWeeksAgo, [
        { id: '4', exerciseId: 'bench', sets: [{ id: 'd', kg: 50, reps: 10, done: true }] },
      ]),
      makeWorkout('w5', fourWeeksAgo, [
        { id: '5', exerciseId: 'bench', sets: [{ id: 'e', kg: 50, reps: 10, done: true }] },
      ]),
    ];

    const stats = getWeeklyStats(workouts, now);
    expect(stats.workoutsThisWeek).toBe(2);
    expect(stats.volumeThisWeek).toBe(1000);
    expect(stats.setsThisWeek).toBe(2);
    expect(stats.weekStreak).toBe(3);
    expect(stats.totalWorkouts).toBe(5);
  });

  it('giữ chuỗi tuần nếu tuần hiện tại mới bắt đầu và chưa tập, và reset nếu tuần trước cũng bỏ', () => {
    const now = new Date(2026, 10, 16, 9, 0).getTime(); // Thứ Hai tuần này
    const lastWeek = new Date(2026, 10, 12, 18, 0).getTime();
    const twoWeeksAgo = new Date(2026, 10, 5, 18, 0).getTime();

    const alive = getWeeklyStats(
      [
        makeWorkout('w1', lastWeek, []),
        makeWorkout('w2', twoWeeksAgo, []),
      ],
      now,
    );
    expect(alive.workoutsThisWeek).toBe(0);
    expect(alive.weekStreak).toBe(2);

    const broken = getWeeklyStats([makeWorkout('w2', twoWeeksAgo, [])], now);
    expect(broken.weekStreak).toBe(0);
  });

  it('gom lịch tháng đúng số ngày', () => {
    const t = new Date(2026, 10, 10, 8, 0).getTime();
    const days = getMonthCalendar([makeWorkout('w1', t, [])], 2026, 10);
    expect(days).toHaveLength(30);
    expect(days[9].dayKey).toBe('2026-11-10');
    expect(days[9].workouts).toHaveLength(1);
  });
});
