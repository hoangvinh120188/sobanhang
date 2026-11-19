import { useMemo, useState } from 'react';
import type { Muscle } from '../data/exercises';
import type { Exercise } from '../db';
import { filterExercises } from '../domain/search';
import { KIND_SHORT_LABELS, MUSCLES } from '../lib/exerciseMeta';
import { ExerciseFormSheet } from './ExerciseFormSheet';
import { TapIcon } from './TapIcon';

interface ExercisePickerSheetProps {
  exercises: Exercise[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

export function ExercisePickerSheet({ exercises, onSelect, onClose }: ExercisePickerSheetProps) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'Tất cả'>('Tất cả');
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(
    () => filterExercises(exercises, { query, muscle }),
    [exercises, query, muscle],
  );

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
            <h2 id="picker-title" className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">
              Thêm bài tập
            </h2>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="btn-secondary min-h-11 shrink-0 px-3 text-sm"
            >
              <TapIcon name="plus" size={18} />
              Tạo mới
            </button>
            <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
              <TapIcon name="x" />
            </button>
          </div>

          <div className="space-y-2.5 border-b border-stone-200 bg-stone-50 p-3">
            <div className="relative">
              <TapIcon
                name="search"
                size={18}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm bài tập (gõ không dấu cũng được)..."
                className="input pr-10 pl-10"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Xóa tìm kiếm"
                  className="btn-icon absolute top-1/2 right-1 -translate-y-1/2"
                >
                  <TapIcon name="x" size={18} />
                </button>
              )}
            </div>

            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setMuscle('Tất cả')}
                className={`chip ${muscle === 'Tất cả' ? 'chip-on' : ''}`}
              >
                Tất cả
              </button>
              {MUSCLES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMuscle(m)}
                  className={`chip ${muscle === m ? 'chip-on' : ''}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-stone-100">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-stone-500">
                <p>Không tìm thấy bài tập phù hợp.</p>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="btn-secondary mt-3"
                >
                  Tạo bài tập "{query.trim() || 'mới'}"
                </button>
              </div>
            ) : (
              filtered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onSelect(ex)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-100 hover:bg-stone-50 active:bg-stone-100"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-stone-900">{ex.name}</div>
                    <div className="mt-0.5 text-xs text-stone-500">
                      {ex.muscle} · {ex.equipment} · {KIND_SHORT_LABELS[ex.kind]}
                      {ex.custom ? ' · Tự tạo' : ''}
                    </div>
                  </div>
                  <TapIcon name="plus" size={20} className="shrink-0 text-brand-600" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {creating && (
        <ExerciseFormSheet
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false);
            onSelect(created);
          }}
        />
      )}
    </>
  );
}
