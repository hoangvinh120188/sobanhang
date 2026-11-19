import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDateTime } from '../../../src/domain/util';
import { MonthProgressShareSheet } from '../components/MonthProgressShareSheet';
import { PersonalRecordsCard } from '../components/PersonalRecordsCard';
import { ProgressChart } from '../components/ProgressChart';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import { WorkoutCalendar } from '../components/WorkoutCalendar';
import type { Exercise } from '../db';
import {
  findExerciseRecords,
  getExerciseProgressTrend,
  getWeeklyStats,
  workoutDoneSetCount,
  workoutVolume,
} from '../domain/progress';
import { useCompletedWorkouts, useExercises } from '../hooks/useTapData';

function formatDayKeyVi(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

export function HistoryPage() {
  const workouts = useCompletedWorkouts();
  const exercises = useExercises();
  const now = new Date();
  const [calMonth, setCalMonth] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [shareOpen, setShareOpen] = useState(false);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises ?? []) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const exercisesWithHistory = useMemo(() => {
    if (!workouts || !exercises) return [];
    const seen = new Set<string>();
    for (const w of workouts) {
      for (const ex of w.exercises) {
        if (ex.sets.some((s) => s.done)) seen.add(ex.exerciseId);
      }
    }
    return exercises.filter((ex) => seen.has(ex.id));
  }, [workouts, exercises]);

  const activeExerciseId =
    selectedExerciseId && exercisesWithHistory.some((e) => e.id === selectedExerciseId)
      ? selectedExerciseId
      : (exercisesWithHistory[0]?.id ?? '');

  const activeExercise = activeExerciseId ? exerciseMap.get(activeExerciseId) : undefined;

  const weeklyStats = useMemo(() => getWeeklyStats(workouts ?? []), [workouts]);

  const trendPoints = useMemo(() => {
    if (!workouts || !activeExerciseId) return [];
    return getExerciseProgressTrend(workouts, activeExerciseId);
  }, [workouts, activeExerciseId]);

  const exerciseRecords = useMemo(() => {
    if (!workouts || !activeExerciseId) return null;
    return findExerciseRecords(workouts, activeExerciseId);
  }, [workouts, activeExerciseId]);

  const visibleWorkouts = useMemo(() => {
    if (!workouts) return [];
    if (!selectedDayKey) return workouts;
    return workouts.filter((w) => w.dayKey === selectedDayKey);
  }, [workouts, selectedDayKey]);

  if (!workouts || !exercises) return null;

  return (
    <>
      <TapPage
        title="Lịch sử"
        actions={
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="btn-secondary min-h-11 shrink-0 px-3 text-sm"
          >
            <TapIcon name="share" size={18} />
            Chia sẻ
          </button>
        }
      >
      <div className="space-y-4">
        <section className="card p-3.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Tổng buổi</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                {weeklyStats.totalWorkouts}
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Chuỗi tuần</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                {weeklyStats.weekStreak} tuần
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Tuần này</div>
              <div className="mt-0.5 truncate text-lg font-semibold tabular-nums text-stone-900">
                {weeklyStats.volumeThisWeek.toLocaleString('vi-VN')} kg
              </div>
            </div>
          </div>
        </section>

        <WorkoutCalendar
          workouts={workouts}
          year={calMonth.year}
          month={calMonth.month}
          selectedDayKey={selectedDayKey}
          onChangeMonth={(year, month) => setCalMonth({ year, month })}
          onSelectDay={setSelectedDayKey}
        />

        <section className="card p-3.5">
          <h2 className="text-base font-semibold text-stone-900">Biểu đồ & kỷ lục theo bài</h2>
          {exercisesWithHistory.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500">
              Hoàn thành ít nhất một buổi tập để xem biểu đồ tiến bộ và kỷ lục cá nhân.
            </p>
          ) : (
            <>
              <div className="mt-2.5">
                <label htmlFor="history-exercise-select" className="label">
                  Chọn bài tập
                </label>
                <select
                  id="history-exercise-select"
                  value={activeExerciseId}
                  onChange={(e) => setSelectedExerciseId(e.target.value)}
                  className="input"
                >
                  {exercisesWithHistory.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeExercise && (
                <>
                  <ProgressChart
                    key={activeExercise.id}
                    points={trendPoints}
                    kind={activeExercise.kind}
                  />
                  {exerciseRecords && (
                    <PersonalRecordsCard
                      records={exerciseRecords}
                      kind={activeExercise.kind}
                    />
                  )}
                </>
              )}
            </>
          )}
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900">
              {selectedDayKey ? `Buổi tập ngày ${formatDayKeyVi(selectedDayKey)}` : 'Các buổi đã tập'}
            </h2>
            {selectedDayKey && (
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                className="btn-ghost min-h-11 px-2 text-sm text-brand-700"
              >
                Hiện tất cả
              </button>
            )}
          </div>

          {visibleWorkouts.length === 0 ? (
            <div className="card p-5 text-center text-sm text-stone-500">
              Chưa có buổi tập nào{selectedDayKey ? ' trong ngày này' : ''}.
            </div>
          ) : (
            visibleWorkouts.map((w) => {
              const durationMin = w.endedAt
                ? Math.max(1, Math.round((w.endedAt - w.startedAt) / 60_000))
                : 0;
              const sets = workoutDoneSetCount(w);
              const vol = workoutVolume(w);
              return (
                <Link
                  key={w.id}
                  to={`/lich-su/${w.id}`}
                  className="card flex min-h-16 items-center justify-between gap-3 p-3.5 transition-colors duration-150 hover:bg-stone-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-stone-900">
                      {fmtDateTime(w.startedAt)}
                      {durationMin > 0 ? ` · ${durationMin} phút` : ''}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-stone-500">
                      {w.exercises
                        .map((ex) => exerciseMap.get(ex.exerciseId)?.name ?? ex.exerciseName ?? 'Bài tập')
                        .join(', ')}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-right">
                    <div className="text-xs tabular-nums text-stone-600">
                      <div className="font-semibold text-stone-900">{sets} hiệp</div>
                      {vol > 0 && <div>{vol.toLocaleString('vi-VN')} kg</div>}
                    </div>
                    <TapIcon name="right" size={18} className="text-stone-400" />
                  </div>
                </Link>
              );
            })
          )}
        </section>
      </div>
    </TapPage>
      {shareOpen && <MonthProgressShareSheet onClose={() => setShareOpen(false)} />}
    </>
  );
}
