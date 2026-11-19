import { useMemo, useState } from 'react';
import { confirmDialog, toast } from '../../../src/ui/dialogs';
import { ExerciseFormSheet } from '../components/ExerciseFormSheet';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import type { Muscle } from '../data/exercises';
import type { Exercise } from '../db';
import { filterExercises } from '../domain/search';
import { softDeleteExercise, useExercises } from '../hooks/useTapData';
import { KIND_SHORT_LABELS, MUSCLES } from '../lib/exerciseMeta';

export function ExercisesPage() {
  const exercises = useExercises();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'Tất cả'>('Tất cả');
  const [formOpen, setFormOpen] = useState(false);

  const filtered = useMemo(
    () => filterExercises(exercises ?? [], { query, muscle }),
    [exercises, query, muscle],
  );

  const handleDelete = async (ex: Exercise) => {
    const ok = await confirmDialog({
      title: `Xóa bài "${ex.name}"?`,
      message: 'Các buổi tập đã lưu trước đây vẫn giữ nguyên tên bài.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    await softDeleteExercise(ex.id);
    toast('Đã xóa bài tập');
  };

  return (
    <>
      <TapPage
        title="Thư viện bài tập"
        back="/them"
        actions={
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="btn-primary min-h-11 shrink-0 px-3 text-sm"
          >
            <TapIcon name="plus" size={18} />
            Thêm bài
          </button>
        }
        toolbar={
          <div className="space-y-2">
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
                placeholder="Tìm bài tập (không cần dấu)..."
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
        }
      >
        {filtered.length === 0 ? (
          <div className="card p-6 text-center text-sm text-stone-500">
            Không có bài tập phù hợp.
          </div>
        ) : (
          <div className="card divide-y divide-stone-100">
            {filtered.map((ex) => (
              <div
                key={ex.id}
                className="flex min-h-14 items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-stone-900">{ex.name}</div>
                  <div className="mt-0.5 text-xs text-stone-500">
                    {ex.muscle} · {ex.equipment} · {KIND_SHORT_LABELS[ex.kind]}
                    {ex.custom ? ' · Tự tạo' : ''}
                  </div>
                </div>
                {ex.custom && (
                  <button
                    type="button"
                    onClick={() => handleDelete(ex)}
                    aria-label={`Xóa ${ex.name}`}
                    className="btn-icon text-stone-400 hover:text-red-600"
                  >
                    <TapIcon name="trash" size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </TapPage>

      {formOpen && <ExerciseFormSheet onClose={() => setFormOpen(false)} />}
    </>
  );
}
