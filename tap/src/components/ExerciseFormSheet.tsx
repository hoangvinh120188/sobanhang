import { useState } from 'react';
import { toast, toastError } from '../../../src/ui/dialogs';
import type { Equipment, ExerciseKind, Muscle } from '../data/exercises';
import type { Exercise } from '../db';
import { createCustomExercise } from '../hooks/useTapData';
import { EQUIPMENTS, KIND_LABELS, MUSCLES } from '../lib/exerciseMeta';
import { TapIcon } from './TapIcon';

interface ExerciseFormSheetProps {
  onClose: () => void;
  onCreated?: (exercise: Exercise) => void;
}

export function ExerciseFormSheet({ onClose, onCreated }: ExerciseFormSheetProps) {
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<Muscle>('Ngực');
  const [equipment, setEquipment] = useState<Equipment>('Tạ đơn');
  const [kind, setKind] = useState<ExerciseKind>('weight');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Nhập tên bài tập', 'error');
      return;
    }
    setSaving(true);
    try {
      const created = await createCustomExercise({ name, muscle, equipment, kind });
      toast('Đã thêm bài tập');
      onCreated?.(created);
      onClose();
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-exercise-title"
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 id="new-exercise-title" className="text-lg font-semibold text-stone-900">
            Thêm bài tập mới
          </h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
            <TapIcon name="x" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div>
            <label htmlFor="ex-name" className="label">
              Tên bài tập
            </label>
            <input
              id="ex-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Đẩy ngực máy Smith"
              className="input"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="ex-muscle" className="label">
              Nhóm cơ
            </label>
            <select
              id="ex-muscle"
              value={muscle}
              onChange={(e) => setMuscle(e.target.value as Muscle)}
              className="input"
            >
              {MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ex-equip" className="label">
              Dụng cụ
            </label>
            <select
              id="ex-equip"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value as Equipment)}
              className="input"
            >
              {EQUIPMENTS.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="label">Cách ghi bài tập</span>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(KIND_LABELS) as ExerciseKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`flex min-h-11 items-center justify-between rounded-xl border px-3 text-left text-sm font-medium transition-colors duration-150 ${
                    kind === k
                      ? 'border-brand-600 bg-brand-50 text-brand-800'
                      : 'border-stone-300 bg-white text-stone-800'
                  }`}
                >
                  <span>{KIND_LABELS[k]}</span>
                  {kind === k && <TapIcon name="check" size={18} className="text-brand-600" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bottom-bar flex gap-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Hủy
          </button>
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            Lưu bài tập
          </button>
        </div>
      </form>
    </div>
  );
}
