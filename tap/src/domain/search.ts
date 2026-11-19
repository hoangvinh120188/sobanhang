import { stripDiacritics } from '../../../src/domain/util';
import type { Muscle } from '../data/exercises';
import type { Exercise } from '../db';

export function normalizeQuery(s: string): string {
  return stripDiacritics(s).toLowerCase().trim();
}

/** Khớp tìm kiếm không dấu theo từng từ (ví dụ "đẩy ngực tạ đòn" khớp "Đẩy ngực ngang tạ đòn"). */
export function matchesExerciseQuery(haystack: string, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  const normalizedHaystack = normalizeQuery(haystack);
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((token) => normalizedHaystack.includes(token));
}

export function filterExercises(
  exercises: Exercise[],
  opts: { query?: string; muscle?: Muscle | 'Tất cả' },
): Exercise[] {
  const muscle = opts.muscle ?? 'Tất cả';
  const query = opts.query ?? '';
  return exercises.filter((ex) => {
    if (ex.deletedAt) return false;
    if (muscle !== 'Tất cả' && ex.muscle !== muscle) return false;
    return matchesExerciseQuery(`${ex.name} ${ex.nameEn ?? ''}`, query);
  });
}
