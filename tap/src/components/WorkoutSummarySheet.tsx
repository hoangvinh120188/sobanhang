import type { Workout } from '../db';
import {
  workoutDoneSetCount,
  workoutVolume,
  type WorkoutRecordSummary,
} from '../domain/progress';
import { TapIcon } from './TapIcon';

interface WorkoutSummarySheetProps {
  workout: Workout;
  records: WorkoutRecordSummary[];
  resolveName: (exerciseId: string, fallback?: string) => string;
  onClose: () => void;
}

export function WorkoutSummarySheet({
  workout,
  records,
  resolveName,
  onClose,
}: WorkoutSummarySheetProps) {
  const durationMin = Math.max(
    1,
    Math.round(((workout.endedAt ?? Date.now()) - workout.startedAt) / 60_000),
  );
  const doneSets = workoutDoneSetCount(workout);
  const totalKg = workoutVolume(workout);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="text-center">
            <div className="mx-auto mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-700">
              <TapIcon name="check" size={26} />
            </div>
            <h2 id="summary-title" className="text-xl font-semibold text-stone-900">
              Hoàn thành buổi tập
            </h2>
            <p className="mt-1 text-sm text-stone-500">Dữ liệu đã lưu trên máy</p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-center">
              <div className="text-xs text-stone-500">Thời gian</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                {durationMin} phút
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-center">
              <div className="text-xs text-stone-500">Số hiệp</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                {doneSets} hiệp
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-center">
              <div className="text-xs text-stone-500">Tổng tạ</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                {totalKg.toLocaleString('vi-VN')} kg
              </div>
            </div>
          </div>

          {records.length > 0 && (
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-brand-800">
                <TapIcon name="trophy" size={18} />
                <span>Kỷ lục mới trong buổi</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-sm text-stone-800">
                {records.map((r) => (
                  <li key={r.exerciseId}>
                    <span className="font-medium">{r.exerciseName}:</span>{' '}
                    <span className="text-brand-800">
                      {r.hits.map((h) => `${h.label} ${h.value}`).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1.5">
            <h3 className="text-sm font-medium text-stone-600">
              Các bài đã tập ({workout.exercises.length})
            </h3>
            <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
              {workout.exercises.map((ex) => (
                <li
                  key={ex.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <span className="min-w-0 truncate font-medium text-stone-900">
                    {resolveName(ex.exerciseId, ex.exerciseName)}
                  </span>
                  <span className="shrink-0 tabular-nums text-stone-500">
                    {ex.sets.length} hiệp
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bottom-bar">
          <button type="button" onClick={onClose} className="btn-primary w-full">
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
