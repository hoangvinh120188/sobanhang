import { fmtDate } from '../../../src/domain/util';
import type { ExerciseKind } from '../data/exercises';
import type { Exercise, ProgramExercise, WorkoutExercise, WorkoutSet } from '../db';
import { formatDecimalVi } from '../domain/body';
import type { WeightSuggestion } from '../domain/program';
import type { NewRecordHit, PreviousPerformance } from '../domain/progress';
import { RepsCounter } from './RepsCounter';
import { SetRow } from './SetRow';
import { TapIcon } from './TapIcon';
import { TimeStopwatch } from './TimeStopwatch';

interface WorkoutExerciseCardProps {
  item: WorkoutExercise;
  exercise?: Exercise;
  previous: PreviousPerformance | null;
  programExercise?: ProgramExercise | null;
  weightSuggestion?: WeightSuggestion | null;
  prBySetId: Record<string, NewRecordHit[]>;
  vibrate?: boolean;
  onUpdateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  onApplySuggestedWeight?: (kg: number) => void;
  onToggleSetDone: (set: WorkoutSet) => void;
  onAddSet: () => void;
  onRemoveSet: (setId: string) => void;
  onRemoveExercise: () => void;
}

function summarizePreviousLine(prev: PreviousPerformance, kind: ExerciseKind): string {
  const parts = prev.sets.slice(0, 5).map((s) => {
    if (kind === 'weight') return `${s.kg ?? 0}×${s.reps ?? 0}`;
    if (kind === 'reps') return `${s.reps ?? 0} lần`;
    if (kind === 'time') return `${s.seconds ?? 0}s`;
    const mins = s.seconds ? Math.round((s.seconds / 60) * 10) / 10 : 0;
    return [mins ? `${mins}p` : '', s.km ? `${s.km}km` : ''].filter(Boolean).join(' ');
  });
  const suffix = prev.sets.length > 5 ? ', ...' : '';
  return `Lần trước (${fmtDate(prev.startedAt)}): ${parts.join(', ')}${suffix}`;
}

export function WorkoutExerciseCard({
  item,
  exercise,
  previous,
  programExercise,
  weightSuggestion,
  prBySetId,
  vibrate = true,
  onUpdateSet,
  onApplySuggestedWeight,
  onToggleSetDone,
  onAddSet,
  onRemoveSet,
  onRemoveExercise,
}: WorkoutExerciseCardProps) {
  const name = exercise?.name ?? item.exerciseName ?? 'Bài tập';
  const kind: ExerciseKind = exercise?.kind ?? item.kind ?? 'weight';

  const firstUndoneIndex = item.sets.findIndex((s) => !s.done);
  const activeSet = firstUndoneIndex >= 0 ? item.sets[firstUndoneIndex] : null;
  const hasUndoneToApply =
    weightSuggestion?.increase &&
    item.sets.some((s) => !s.done && s.kg !== weightSuggestion.suggestedKg);

  return (
    <section className="card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-stone-900">{name}</h2>
          {exercise && (
            <p className="text-xs text-stone-500">
              {exercise.muscle} · {exercise.equipment}
              {programExercise?.targetReps
                ? ` · Mục tiêu ${programExercise.targetSets} × ${programExercise.targetReps} lần`
                : programExercise?.targetSeconds
                  ? ` · Mục tiêu ${programExercise.targetSets} × ${programExercise.targetSeconds} giây`
                  : ''}
            </p>
          )}
          {previous && (
            <p className="mt-1 text-xs text-stone-500">{summarizePreviousLine(previous, kind)}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onRemoveExercise}
          aria-label={`Xóa bài ${name}`}
          className="btn-icon text-stone-400 hover:text-red-600"
        >
          <TapIcon name="trash" size={18} />
        </button>
      </div>

      {weightSuggestion?.increase && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2">
          <div className="min-w-0 text-xs font-medium text-brand-800">
            Gợi ý hôm nay:{' '}
            <span className="text-sm font-semibold tabular-nums text-brand-700">
              {formatDecimalVi(weightSuggestion.suggestedKg)} kg
            </span>{' '}
            <span className="text-brand-700">
              (+{formatDecimalVi(weightSuggestion.incrementKg)} kg)
            </span>
          </div>
          {onApplySuggestedWeight && hasUndoneToApply && (
            <button
              type="button"
              onClick={() => onApplySuggestedWeight(weightSuggestion.suggestedKg)}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-brand-600 px-3 text-xs font-semibold text-white transition-colors duration-150 active:scale-[0.98]"
            >
              Áp dụng
            </button>
          )}
        </div>
      )}

      {/* Tiêu đề cột */}
      <div className="mt-2.5 flex items-center gap-1 px-1.5 text-center text-xs font-medium text-stone-500">
        <span className="w-5 shrink-0">#</span>
        <span className="w-12 shrink-0">Trước</span>
        {kind === 'weight' && (
          <>
            <span className="min-w-0 flex-1">kg</span>
            <span className="min-w-0 flex-1">Lần</span>
          </>
        )}
        {kind === 'reps' && <span className="min-w-0 flex-1">Số lần</span>}
        {kind === 'time' && <span className="min-w-0 flex-1">Giây</span>}
        {kind === 'cardio' && (
          <>
            <span className="min-w-0 flex-1">Phút</span>
            <span className="min-w-0 flex-1">km</span>
          </>
        )}
        <span className="w-11 shrink-0">Xong</span>
        <span className="w-10 shrink-0" />
      </div>

      <div className="mt-1 space-y-1">
        {item.sets.map((set, idx) => (
          <SetRow
            key={set.id}
            set={set}
            setNumber={idx + 1}
            kind={kind}
            previousSet={previous?.sets[idx]}
            prHits={prBySetId[set.id]}
            onChange={(patch) => onUpdateSet(set.id, patch)}
            onToggleDone={() => onToggleSetDone(set)}
            onRemove={() => onRemoveSet(set.id)}
          />
        ))}
      </div>

      {kind === 'reps' && activeSet && (
        <RepsCounter
          setNumber={firstUndoneIndex + 1}
          reps={activeSet.reps ?? 0}
          vibrate={vibrate}
          onChangeReps={(reps) => onUpdateSet(activeSet.id, { reps })}
          onCompleteSet={() => onToggleSetDone(activeSet)}
        />
      )}

      {kind === 'time' && activeSet && (
        <TimeStopwatch
          setId={activeSet.id}
          setNumber={firstUndoneIndex + 1}
          currentSeconds={activeSet.seconds ?? 0}
          onUpdateSeconds={(seconds) => onUpdateSet(activeSet.id, { seconds })}
          onCompleteSet={(seconds) => {
            onToggleSetDone({ ...activeSet, seconds });
          }}
        />
      )}

      <button
        type="button"
        onClick={onAddSet}
        className="btn-secondary mt-2.5 min-h-11 w-full text-sm"
      >
        <TapIcon name="plus" size={18} />
        Thêm hiệp
      </button>
    </section>
  );
}
