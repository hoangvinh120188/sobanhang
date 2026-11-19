import { useMemo, useState } from 'react';
import { uid } from '../../../src/domain/util';
import { toast, toastError } from '../../../src/ui/dialogs';
import type { Exercise, Program, ProgramDay, ProgramExercise } from '../db';
import { saveProgram } from '../hooks/useTapData';
import { ExercisePickerSheet } from './ExercisePickerSheet';
import { NumericCell } from './NumericCell';
import { TapIcon } from './TapIcon';

interface ProgramEditorSheetProps {
  program?: Program;
  exercises: Exercise[];
  onClose: () => void;
  onSaved?: (saved: Program) => void;
}

export function ProgramEditorSheet({
  program,
  exercises,
  onClose,
  onSaved,
}: ProgramEditorSheetProps) {
  const [name, setName] = useState(program?.name ?? '');
  const [description, setDescription] = useState(program?.description ?? '');
  const [days, setDays] = useState<ProgramDay[]>(() =>
    program && program.days.length > 0
      ? program.days.map((d) => ({
          id: d.id,
          name: d.name,
          exercises: d.exercises.map((e) => ({ ...e })),
        }))
      : [{ id: uid(), name: 'Ngày 1', exercises: [] }],
  );
  const [pickingForDayIdx, setPickingForDayIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const addDay = () => {
    setDays((prev) => [
      ...prev,
      { id: uid(), name: `Ngày ${prev.length + 1}`, exercises: [] },
    ]);
  };

  const removeDay = (idx: number) => {
    if (days.length <= 1) {
      toast('Giáo trình cần ít nhất 1 ngày tập', 'error');
      return;
    }
    setDays((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveDay = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= days.length) return;
    setDays((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const updateDayName = (idx: number, nextName: string) => {
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, name: nextName } : d)));
  };

  const handlePickExercise = (ex: Exercise) => {
    if (pickingForDayIdx === null) return;
    const item: ProgramExercise = {
      exerciseId: ex.id,
      targetSets: 3,
      ...(ex.kind === 'time'
        ? { targetSeconds: 45 }
        : ex.kind === 'cardio'
          ? { targetSeconds: 1200 }
          : { targetReps: 10 }),
      restSeconds: 90,
    };
    setDays((prev) =>
      prev.map((d, i) =>
        i === pickingForDayIdx ? { ...d, exercises: [...d.exercises, item] } : d,
      ),
    );
    setPickingForDayIdx(null);
  };

  const updateExercise = (
    dayIdx: number,
    exIdx: number,
    patch: Partial<ProgramExercise>,
  ) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIdx
          ? d
          : {
              ...d,
              exercises: d.exercises.map((e, j) => (j === exIdx ? { ...e, ...patch } : e)),
            },
      ),
    );
  };

  const moveExercise = (dayIdx: number, exIdx: number, dir: -1 | 1) => {
    const list = days[dayIdx]?.exercises ?? [];
    const target = exIdx + dir;
    if (target < 0 || target >= list.length) return;
    setDays((prev) =>
      prev.map((d, i) => {
        if (i !== dayIdx) return d;
        const nextEx = [...d.exercises];
        const [item] = nextEx.splice(exIdx, 1);
        nextEx.splice(target, 0, item);
        return { ...d, exercises: nextEx };
      }),
    );
  };

  const removeExercise = (dayIdx: number, exIdx: number) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIdx
          ? d
          : { ...d, exercises: d.exercises.filter((_, j) => j !== exIdx) },
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Nhập tên giáo trình', 'error');
      return;
    }
    if (days.some((d) => d.exercises.length === 0)) {
      toast('Mỗi ngày tập cần ít nhất 1 bài tập', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalizedDays = days.map((d, idx) => ({
        ...d,
        name: d.name.trim() || `Ngày ${idx + 1}`,
        exercises: d.exercises.map((ex) => ({
          ...ex,
          targetSets: Math.max(1, ex.targetSets || 3),
          restSeconds: ex.restSeconds && ex.restSeconds >= 10 ? ex.restSeconds : 90,
        })),
      }));
      const saved = await saveProgram({
        id: program?.id,
        name,
        description,
        days: normalizedDays,
        template: program?.template,
      });
      toast(program ? 'Đã cập nhật giáo trình' : 'Đã tạo giáo trình mới');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="program-editor-title"
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="flex h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <h2 id="program-editor-title" className="text-lg font-semibold text-stone-900">
              {program ? 'Sửa giáo trình' : 'Tạo giáo trình mới'}
            </h2>
            <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
              <TapIcon name="x" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            <div className="space-y-3">
              <div>
                <label htmlFor="prog-name" className="label">
                  Tên giáo trình
                </label>
                <input
                  id="prog-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Tăng sức mạnh 4 buổi"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="prog-desc" className="label">
                  Mô tả ngắn (tùy chọn)
                </label>
                <input
                  id="prog-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú lịch tập, mục tiêu..."
                  className="input"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-800">
                  Các ngày tập ({days.length})
                </h3>
                <button
                  type="button"
                  onClick={addDay}
                  className="btn-secondary min-h-11 px-3 text-sm"
                >
                  <TapIcon name="plus" size={18} />
                  Thêm ngày
                </button>
              </div>

              {days.map((day, dIdx) => (
                <section
                  key={day.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={day.name}
                      onChange={(e) => updateDayName(dIdx, e.target.value)}
                      placeholder={`Ngày ${dIdx + 1}`}
                      aria-label={`Tên ngày ${dIdx + 1}`}
                      className="input min-h-11 flex-1 font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => moveDay(dIdx, -1)}
                      disabled={dIdx === 0}
                      aria-label="Đưa ngày lên"
                      className="btn-icon"
                    >
                      <TapIcon name="arrowUp" size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDay(dIdx, 1)}
                      disabled={dIdx === days.length - 1}
                      aria-label="Đưa ngày xuống"
                      className="btn-icon"
                    >
                      <TapIcon name="arrowDown" size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDay(dIdx)}
                      aria-label={`Xóa ${day.name}`}
                      className="btn-icon text-stone-500 hover:text-red-600"
                    >
                      <TapIcon name="trash" size={18} />
                    </button>
                  </div>

                  {day.exercises.length === 0 ? (
                    <p className="rounded-xl bg-white p-3 text-center text-xs text-stone-500">
                      Chưa có bài tập cho ngày này.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {day.exercises.map((pe, exIdx) => {
                        const exInfo = exerciseMap.get(pe.exerciseId);
                        const kind = exInfo?.kind ?? 'weight';
                        return (
                          <div
                            key={`${pe.exerciseId}-${exIdx}`}
                            className="rounded-xl border border-stone-200 bg-white p-2.5"
                          >
                            <div className="flex items-center gap-1">
                              <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
                                {exInfo?.name ?? 'Bài tập'}
                              </span>
                              <button
                                type="button"
                                onClick={() => moveExercise(dIdx, exIdx, -1)}
                                disabled={exIdx === 0}
                                aria-label="Đưa bài lên"
                                className="btn-icon h-11 w-9"
                              >
                                <TapIcon name="arrowUp" size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveExercise(dIdx, exIdx, 1)}
                                disabled={exIdx === day.exercises.length - 1}
                                aria-label="Đưa bài xuống"
                                className="btn-icon h-11 w-9"
                              >
                                <TapIcon name="arrowDown" size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeExercise(dIdx, exIdx)}
                                aria-label="Xóa bài khỏi ngày"
                                className="btn-icon h-11 w-9 text-stone-400 hover:text-red-600"
                              >
                                <TapIcon name="x" size={16} />
                              </button>
                            </div>

                            <div className="mt-2 grid grid-cols-3 gap-2">
                              <div>
                                <div className="mb-1 text-center text-[11px] text-stone-500">
                                  Số hiệp
                                </div>
                                <NumericCell
                                  value={pe.targetSets}
                                  onChange={(v) =>
                                    updateExercise(dIdx, exIdx, { targetSets: v ?? 1 })
                                  }
                                  ariaLabel="Số hiệp mục tiêu"
                                />
                              </div>

                              <div>
                                <div className="mb-1 text-center text-[11px] text-stone-500">
                                  {kind === 'time' || kind === 'cardio'
                                    ? 'Mục tiêu (giây)'
                                    : 'Mục tiêu (lần)'}
                                </div>
                                {kind === 'time' || kind === 'cardio' ? (
                                  <NumericCell
                                    value={pe.targetSeconds}
                                    onChange={(v) =>
                                      updateExercise(dIdx, exIdx, {
                                        targetSeconds: v,
                                        targetReps: undefined,
                                      })
                                    }
                                    ariaLabel="Số giây mục tiêu"
                                  />
                                ) : (
                                  <NumericCell
                                    value={pe.targetReps}
                                    onChange={(v) =>
                                      updateExercise(dIdx, exIdx, {
                                        targetReps: v,
                                        targetSeconds: undefined,
                                      })
                                    }
                                    ariaLabel="Số lần mục tiêu"
                                  />
                                )}
                              </div>

                              <div>
                                <div className="mb-1 text-center text-[11px] text-stone-500">
                                  Nghỉ (giây)
                                </div>
                                <NumericCell
                                  value={pe.restSeconds}
                                  onChange={(v) =>
                                    updateExercise(dIdx, exIdx, { restSeconds: v })
                                  }
                                  ariaLabel="Giây nghỉ"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPickingForDayIdx(dIdx)}
                    className="btn-secondary min-h-11 w-full text-sm"
                  >
                    <TapIcon name="plus" size={18} />
                    Thêm bài tập
                  </button>
                </section>
              ))}
            </div>
          </div>

          <div className="bottom-bar flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              Lưu giáo trình
            </button>
          </div>
        </form>
      </div>

      {pickingForDayIdx !== null && (
        <ExercisePickerSheet
          exercises={exercises}
          onSelect={handlePickExercise}
          onClose={() => setPickingForDayIdx(null)}
        />
      )}
    </>
  );
}
