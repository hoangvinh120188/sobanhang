import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { buildTemplateProgramRows, PROGRAM_TEMPLATES, recommendTemplateForGoal } from '../data/programTemplates';
import type { Program, Workout } from '../db';
import { findProgramDayExercise, pickNextProgramDay, suggestNextWeight } from './program';

function makeWorkout(
  id: string,
  startedAt: number,
  programDayId?: string,
  opts?: { endedAt?: number; deletedAt?: number },
): Workout {
  return {
    id,
    createdAt: startedAt,
    updatedAt: startedAt,
    startedAt,
    endedAt: opts && 'endedAt' in opts ? opts.endedAt : startedAt + 3600_000,
    deletedAt: opts?.deletedAt,
    dayKey: '2026-11-19',
    programDayId,
    note: '',
    exercises: [],
  };
}

describe('giáo trình mẫu & kiểm tra ID bài tập', () => {
  it('mọi bài trong 3 giáo trình mẫu đều tồn tại trong EXERCISES', () => {
    const validIds = new Set(EXERCISES.map((e) => e.id));
    expect(PROGRAM_TEMPLATES).toHaveLength(3);
    for (const tpl of PROGRAM_TEMPLATES) {
      expect(tpl.days.length).toBeGreaterThanOrEqual(3);
      for (const day of tpl.days) {
        expect(day.exercises.length).toBeGreaterThan(0);
        for (const ex of day.exercises) {
          expect(validIds.has(ex.exerciseId)).toBe(true);
          expect(ex.targetSets).toBeGreaterThan(0);
        }
      }
    }
  });

  it('gợi ý đúng giáo trình theo mục tiêu mở lần đầu', () => {
    expect(recommendTemplateForGoal('gain').id).toBe('tpl-push-pull-legs');
    expect(recommendTemplateForGoal('fit').id).toBe('tpl-full-body');
    expect(recommendTemplateForGoal('lose').id).toBe('tpl-full-body');
  });
});

describe('xoay vòng ngày giáo trình (pickNextProgramDay)', () => {
  const ppl: Program = buildTemplateProgramRows(1000).find((p) => p.id === 'tpl-push-pull-legs')!;

  it('trả về ngày đầu tiên (Đẩy) khi chưa có buổi tập nào theo giáo trình', () => {
    expect(pickNextProgramDay(ppl, [])?.name).toBe('Đẩy');
    expect(pickNextProgramDay(ppl, [makeWorkout('w1', 1000, undefined)])?.name).toBe('Đẩy');
  });

  it('xoay vòng Đẩy -> Kéo -> Chân -> Đẩy theo buổi hoàn thành gần nhất', () => {
    const wPush = makeWorkout('w1', 1000, 'tpl-ppl-push');
    expect(pickNextProgramDay(ppl, [wPush])?.name).toBe('Kéo');

    const wPull = makeWorkout('w2', 2000, 'tpl-ppl-pull');
    expect(pickNextProgramDay(ppl, [wPush, wPull])?.name).toBe('Chân');

    const wLegs = makeWorkout('w3', 3000, 'tpl-ppl-legs');
    expect(pickNextProgramDay(ppl, [wPush, wPull, wLegs])?.name).toBe('Đẩy');
  });

  it('bỏ qua buổi chưa kết thúc hoặc đã xóa', () => {
    const wPush = makeWorkout('w1', 1000, 'tpl-ppl-push');
    const wPullOpen = makeWorkout('w2', 2000, 'tpl-ppl-pull', { endedAt: undefined });
    const wLegsDeleted = makeWorkout('w3', 3000, 'tpl-ppl-legs', { deletedAt: 4000 });
    expect(pickNextProgramDay(ppl, [wPush, wPullOpen, wLegsDeleted])?.name).toBe('Kéo');
  });

  it('tìm đúng bài tập trong ngày của giáo trình', () => {
    const found = findProgramDayExercise([ppl], 'tpl-ppl-push', 'Barbell_Bench_Press_-_Medium_Grip', ppl.id);
    expect(found?.targetSets).toBe(3);
    expect(found?.targetReps).toBe(8);
  });
});

describe('gợi ý tăng tạ (suggestNextWeight)', () => {
  it('tăng +2,5 kg với bài tạ đòn / máy / cáp khi đạt đủ hiệp và lần mục tiêu', () => {
    const res = suggestNextWeight({
      previousSets: [
        { id: '1', kg: 45, reps: 10, done: true },
        { id: '2', kg: 45, reps: 10, done: true },
        { id: '3', kg: 45, reps: 12, done: true },
      ],
      targetSets: 3,
      targetReps: 10,
      equipment: 'Tạ đòn',
      kind: 'weight',
    });
    expect(res).toEqual({
      increase: true,
      previousKg: 45,
      incrementKg: 2.5,
      suggestedKg: 47.5,
    });
  });

  it('tăng +1 kg với bài tạ đơn khi đạt đủ mục tiêu', () => {
    const res = suggestNextWeight({
      previousSets: [
        { id: '1', kg: 14, reps: 10, done: true },
        { id: '2', kg: 14, reps: 10, done: true },
        { id: '3', kg: 14, reps: 10, done: true },
      ],
      targetSets: 3,
      targetReps: 10,
      equipment: 'Tạ đơn',
      kind: 'weight',
    });
    expect(res).toEqual({
      increase: true,
      previousKg: 14,
      incrementKg: 1,
      suggestedKg: 15,
    });
  });

  it('không tăng tạ khi thiếu số hiệp hoặc có hiệp chưa đủ số lần mục tiêu', () => {
    const missedReps = suggestNextWeight({
      previousSets: [
        { id: '1', kg: 45, reps: 10, done: true },
        { id: '2', kg: 45, reps: 9, done: true },
        { id: '3', kg: 45, reps: 8, done: true },
      ],
      targetSets: 3,
      targetReps: 10,
      equipment: 'Tạ đòn',
      kind: 'weight',
    });
    expect(missedReps).toEqual({
      increase: false,
      previousKg: 45,
      incrementKg: 0,
      suggestedKg: 45,
    });

    const missedSets = suggestNextWeight({
      previousSets: [
        { id: '1', kg: 45, reps: 10, done: true },
        { id: '2', kg: 45, reps: 10, done: true },
        { id: '3', kg: 45, reps: 10, done: false },
      ],
      targetSets: 3,
      targetReps: 10,
      equipment: 'Tạ đòn',
      kind: 'weight',
    });
    expect(missedSets?.increase).toBe(false);
  });

  it('trả về null với bài không dùng tạ hoặc chưa có lịch sử', () => {
    expect(
      suggestNextWeight({
        previousSets: [{ id: '1', reps: 20, done: true }],
        targetSets: 3,
        targetReps: 15,
        equipment: 'Không dụng cụ',
        kind: 'reps',
      }),
    ).toBeNull();
    expect(
      suggestNextWeight({
        previousSets: undefined,
        targetSets: 3,
        targetReps: 10,
        equipment: 'Tạ đòn',
        kind: 'weight',
      }),
    ).toBeNull();
  });
});
