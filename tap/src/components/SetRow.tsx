/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

import type { ExerciseKind } from '../data/exercises';
import type { WorkoutSet } from '../db';
import type { NewRecordHit } from '../domain/progress';
import { NumericCell } from './NumericCell';
import { TapIcon } from './TapIcon';

interface SetRowProps {
  set: WorkoutSet;
  setNumber: number;
  kind: ExerciseKind;
  previousSet?: WorkoutSet;
  prHits?: NewRecordHit[];
  onChange: (patch: Partial<WorkoutSet>) => void;
  onToggleDone: () => void;
  onRemove: () => void;
}

function formatPreviousCell(prev: WorkoutSet | undefined, kind: ExerciseKind): string {
  if (!prev) return '-';
  if (kind === 'weight') {
    const kg = prev.kg ?? 0;
    const reps = prev.reps ?? 0;
    if (!kg && !reps) return '-';
    return `${kg}×${reps}`;
  }
  if (kind === 'reps') {
    return prev.reps ? `${prev.reps}` : '-';
  }
  if (kind === 'time') {
    return prev.seconds ? `${prev.seconds}s` : '-';
  }
  const mins = prev.seconds ? Math.round((prev.seconds / 60) * 10) / 10 : 0;
  const km = prev.km ?? 0;
  if (!mins && !km) return '-';
  if (mins && km) return `${mins}p·${km}`;
  return mins ? `${mins}p` : `${km}km`;
}

export function SetRow({
  set,
  setNumber,
  kind,
  previousSet,
  prHits,
  onChange,
  onToggleDone,
  onRemove,
}: SetRowProps) {
  const cardioMinutes =
    set.seconds !== undefined && set.seconds > 0
      ? Math.round((set.seconds / 60) * 10) / 10
      : undefined;

  return (
    <div
      className={`rounded-xl px-1.5 py-1 transition-colors duration-150 ${set.done ? 'bg-brand-50' : ''}`}
    >
      <div className="flex items-center gap-1">
        <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-stone-500">
          {setNumber}
        </span>

        <span
          className="w-12 shrink-0 truncate text-center text-xs tabular-nums text-stone-400"
          title="Lần trước"
        >
          {formatPreviousCell(previousSet, kind)}
        </span>

        {kind === 'weight' && (
          <>
            <div className="min-w-0 flex-1">
              <NumericCell
                value={set.kg}
                allowDecimal
                onChange={(kg) => onChange({ kg })}
                ariaLabel={`Số kg hiệp ${setNumber}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <NumericCell
                value={set.reps}
                onChange={(reps) => onChange({ reps })}
                ariaLabel={`Số lần hiệp ${setNumber}`}
              />
            </div>
          </>
        )}

        {kind === 'reps' && (
          <div className="min-w-0 flex-1">
            <NumericCell
              value={set.reps}
              onChange={(reps) => onChange({ reps })}
              ariaLabel={`Số lần hiệp ${setNumber}`}
            />
          </div>
        )}

        {kind === 'time' && (
          <div className="min-w-0 flex-1">
            <NumericCell
              value={set.seconds}
              onChange={(seconds) => onChange({ seconds })}
              placeholder="giây"
              ariaLabel={`Số giây hiệp ${setNumber}`}
            />
          </div>
        )}

        {kind === 'cardio' && (
          <>
            <div className="min-w-0 flex-1">
              <NumericCell
                value={cardioMinutes}
                allowDecimal
                onChange={(mins) =>
                  onChange({ seconds: mins !== undefined ? Math.round(mins * 60) : undefined })
                }
                placeholder="phút"
                ariaLabel={`Số phút hiệp ${setNumber}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <NumericCell
                value={set.km}
                allowDecimal
                onChange={(km) => onChange({ km })}
                placeholder="km"
                ariaLabel={`Số km hiệp ${setNumber}`}
              />
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onToggleDone}
          aria-label={set.done ? `Bỏ hoàn thành hiệp ${setNumber}` : `Hoàn thành hiệp ${setNumber}`}
          aria-pressed={set.done}
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-150 active:scale-[0.98] ${
            set.done
              ? 'bg-brand-600 text-white'
              : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          <TapIcon name="check" size={20} />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Xóa hiệp ${setNumber}`}
          className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-400 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-700 active:scale-[0.98]"
        >
          <TapIcon name="x" size={18} />
        </button>
      </div>

      {prHits && prHits.length > 0 && set.done && (
        <div className="mt-1 ml-6 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            <TapIcon name="trophy" size={12} />
            Kỷ lục mới!
          </span>
          <span className="text-xs font-medium text-brand-700">
            {prHits.map((h) => h.label).join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
}
