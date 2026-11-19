import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../data/exercises';
import type { Exercise } from '../db';
import { filterExercises, matchesExerciseQuery } from './search';

const sampleExercises: Exercise[] = EXERCISES.slice(0, 20).map((e) => ({
  ...e,
  custom: false,
  createdAt: 1,
  updatedAt: 1,
}));

describe('tìm kiếm bài tập không dấu', () => {
  it('khớp từ khóa tiếng Việt có dấu và không dấu, theo từng từ', () => {
    expect(matchesExerciseQuery('Đẩy ngực ngang tạ đòn (Bench Press)', 'đẩy ngực tạ đòn')).toBe(true);
    expect(matchesExerciseQuery('Đẩy ngực ngang tạ đòn (Bench Press)', 'day nguc ta don')).toBe(true);
    expect(matchesExerciseQuery('Đẩy ngực ngang tạ đòn (Bench Press)', 'bench press')).toBe(true);
    expect(matchesExerciseQuery('Đẩy ngực ngang tạ đòn (Bench Press)', 'squat')).toBe(false);
  });

  it('lọc theo nhóm cơ và bỏ bài đã xóa mềm', () => {
    const deleted: Exercise = {
      ...sampleExercises[0],
      id: 'deleted-1',
      name: 'Bài đã xóa',
      deletedAt: 100,
    };
    const all = [...sampleExercises, deleted];

    const chest = filterExercises(all, { muscle: 'Ngực', query: 'ta don' });
    expect(chest.length).toBeGreaterThan(0);
    expect(chest.every((e) => e.muscle === 'Ngực')).toBe(true);
    expect(chest.some((e) => e.id === 'deleted-1')).toBe(false);

    const allFiltered = filterExercises(all, { muscle: 'Tất cả', query: 'hit dat' });
    expect(allFiltered.some((e) => e.id === 'Pushups')).toBe(true);
  });
});
