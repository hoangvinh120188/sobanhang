import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dayKey, fmtDateTime, uid } from '../../../src/domain/util';
import { confirmDialog, toast } from '../../../src/ui/dialogs';
import { ExercisePickerSheet } from '../components/ExercisePickerSheet';
import { formatSecondsClock, RestTimerBanner } from '../components/RestTimerBanner';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import { WorkoutExerciseCard } from '../components/WorkoutExerciseCard';
import { WorkoutSummarySheet } from '../components/WorkoutSummarySheet';
import type { ExerciseKind } from '../data/exercises';
import type { Exercise, ProgramDay, Workout, WorkoutExercise, WorkoutSet } from '../db';
import {
  formatDecimalVi,
  getBmiInfo,
  getLatestWeightKg,
  getMonthWeightProgress,
} from '../domain/body';
import {
  findProgramDayById,
  findProgramDayExercise,
  pickNextProgramDay,
  suggestNextWeight,
} from '../domain/program';
import {
  checkSetNewRecords,
  getPreviousPerformance,
  getWeeklyStats,
  summarizeWorkoutRecords,
  workoutDoneSetCount,
  workoutVolume,
  type NewRecordHit,
  type WorkoutRecordSummary,
} from '../domain/progress';
import { useRestTimer } from '../hooks/useRestTimer';
import {
  finishWorkout,
  softDeleteWorkout,
  startEmptyWorkout,
  startProgramWorkout,
  updateWorkout,
  useActiveWorkout,
  useAllWorkouts,
  useBodyMetrics,
  useExercises,
  usePrograms,
  useTapSettings,
} from '../hooks/useTapData';

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function validateSetForDone(set: WorkoutSet, kind: ExerciseKind): string | null {
  if (kind === 'weight' || kind === 'reps') {
    if (!set.reps || set.reps <= 0) return 'Nhập số lần trước khi đánh dấu xong';
    return null;
  }
  if (kind === 'time') {
    if (!set.seconds || set.seconds <= 0) return 'Nhập hoặc bấm giờ số giây trước khi xong';
    return null;
  }
  if ((!set.seconds || set.seconds <= 0) && (!set.km || set.km <= 0)) {
    return 'Nhập số phút hoặc km trước khi xong';
  }
  return null;
}

export function WorkoutPage() {
  const settings = useTapSettings();
  const exercises = useExercises();
  const allWorkouts = useAllWorkouts();
  const activeWorkout = useActiveWorkout();
  const programs = usePrograms();
  const bodyMetrics = useBodyMetrics();

  const restTimer = useRestTimer({
    defaultRestSeconds: settings?.defaultRestSeconds ?? 90,
    audioEnabled: settings?.sound ?? true,
    vibrationEnabled: settings?.vibrate ?? true,
  });

  const [pickerOpen, setPickerOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [prBySetId, setPrBySetId] = useState<Record<string, NewRecordHit[]>>({});
  const [dayOverrideId, setDayOverrideId] = useState<string | null>(null);
  const [summary, setSummary] = useState<{
    workout: Workout;
    records: WorkoutRecordSummary[];
  } | null>(null);

  useEffect(() => {
    if (!activeWorkout) {
      setPrBySetId({});
      return;
    }
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout?.id]);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises ?? []) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const completedWorkouts = useMemo(
    () => (allWorkouts ?? []).filter((w) => w.endedAt !== undefined),
    [allWorkouts],
  );

  const weeklyStats = useMemo(
    () => getWeeklyStats(completedWorkouts),
    [completedWorkouts],
  );

  const activeProgram = useMemo(() => {
    if (!programs || !settings?.activeProgramId) return undefined;
    return programs.find((p) => p.id === settings.activeProgramId);
  }, [programs, settings?.activeProgramId]);

  const nextProgramDay = useMemo(
    () => pickNextProgramDay(activeProgram, completedWorkouts),
    [activeProgram, completedWorkouts],
  );

  const latestWeight = useMemo(
    () => getLatestWeightKg(bodyMetrics ?? []),
    [bodyMetrics],
  );

  const bmiInfo = useMemo(
    () => getBmiInfo(settings?.heightCm, latestWeight ?? undefined),
    [settings?.heightCm, latestWeight],
  );

  const monthWeight = useMemo(
    () => getMonthWeightProgress(bodyMetrics ?? [], dayKey(Date.now()).slice(0, 7)),
    [bodyMetrics],
  );

  if (!settings || !exercises || !allWorkouts || !programs || !bodyMetrics || activeWorkout === undefined) {
    return null;
  }

  const handleStartEmptyWorkout = async () => {
    setDayOverrideId(null);
    await startEmptyWorkout();
  };

  const handleStartProgramDay = async (day: ProgramDay) => {
    setDayOverrideId(null);
    await startProgramWorkout({
      day,
      allWorkouts,
      exerciseMap,
      defaultRestSeconds: settings.defaultRestSeconds,
    });
  };

  const handleAddExercise = async (ex: Exercise) => {
    if (!activeWorkout) return;
    setPickerOpen(false);
    const prev = getPreviousPerformance(allWorkouts, ex.id, activeWorkout.id);
    const initialSets: WorkoutSet[] =
      prev && prev.sets.length > 0
        ? prev.sets.map((s) => ({
            id: uid(),
            kg: s.kg,
            reps: s.reps,
            seconds: s.seconds,
            km: s.km,
            done: false,
          }))
        : [{ id: uid(), done: false }];

    const newItem: WorkoutExercise = {
      id: uid(),
      exerciseId: ex.id,
      exerciseName: ex.name,
      kind: ex.kind,
      sets: initialSets,
    };

    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: [...w.exercises, newItem],
    }));
  };

  const handleUpdateSet = async (exerciseItemId: string, setId: string, patch: Partial<WorkoutSet>) => {
    if (!activeWorkout) return;
    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: w.exercises.map((ex) =>
        ex.id !== exerciseItemId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id !== setId ? s : { ...s, ...patch })),
            },
      ),
    }));
  };

  const handleToggleSetDone = async (item: WorkoutExercise, set: WorkoutSet) => {
    if (!activeWorkout) return;
    const exInfo = exerciseMap.get(item.exerciseId);
    const kind: ExerciseKind = exInfo?.kind ?? item.kind ?? 'weight';

    if (set.done) {
      await handleUpdateSet(item.id, set.id, { done: false, completedAt: undefined });
      setPrBySetId((prev) => {
        if (!prev[set.id]) return prev;
        const next = { ...prev };
        delete next[set.id];
        return next;
      });
      return;
    }

    const err = validateSetForDone(set, kind);
    if (err) {
      toast(err, 'error');
      return;
    }

    const completedSet: WorkoutSet = {
      ...set,
      done: true,
      completedAt: Date.now(),
    };

    await handleUpdateSet(item.id, set.id, completedSet);

    const hits = checkSetNewRecords(
      allWorkouts,
      activeWorkout,
      item.exerciseId,
      completedSet,
      kind,
    );
    if (hits.length > 0) {
      setPrBySetId((prev) => ({ ...prev, [set.id]: hits }));
      toast(`Kỷ lục mới! ${hits.map((h) => h.label).join(' · ')}`);
    }

    restTimer.startTimer(item.restSeconds ?? settings.defaultRestSeconds);
  };

  const handleAddSet = async (item: WorkoutExercise) => {
    if (!activeWorkout) return;
    const last = item.sets[item.sets.length - 1];
    const nextSet: WorkoutSet = last
      ? {
          id: uid(),
          kg: last.kg,
          reps: last.reps,
          seconds: last.seconds,
          km: last.km,
          done: false,
        }
      : { id: uid(), done: false };

    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: w.exercises.map((ex) =>
        ex.id !== item.id ? ex : { ...ex, sets: [...ex.sets, nextSet] },
      ),
    }));
  };

  const handleRemoveExercise = async (item: WorkoutExercise) => {
    if (!activeWorkout) return;
    const hasDone = item.sets.some((s) => s.done);
    if (hasDone) {
      const ok = await confirmDialog({
        title: 'Xóa bài tập này?',
        message: 'Các hiệp đã ghi cho bài này trong buổi đang tập sẽ bị xóa.',
        okText: 'Xóa bài',
        danger: true,
      });
      if (!ok) return;
    }
    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: w.exercises.filter((ex) => ex.id !== item.id),
    }));
  };

  const handleRemoveSet = async (item: WorkoutExercise, setId: string) => {
    if (!activeWorkout) return;
    if (item.sets.length <= 1) {
      await handleRemoveExercise(item);
      return;
    }
    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: w.exercises.map((ex) =>
        ex.id !== item.id ? ex : { ...ex, sets: ex.sets.filter((s) => s.id !== setId) },
      ),
    }));
  };

  const handleDiscardWorkout = async () => {
    if (!activeWorkout) return;
    const ok = await confirmDialog({
      title: 'Hủy buổi tập này?',
      message: 'Toàn bộ bài tập và các hiệp vừa nhập trong buổi sẽ không được lưu.',
      okText: 'Hủy buổi',
      danger: true,
    });
    if (!ok) return;
    restTimer.stopTimer();
    await softDeleteWorkout(activeWorkout.id);
    toast('Đã hủy buổi tập');
  };

  const handleFinishWorkout = async () => {
    if (!activeWorkout) return;
    const doneCount = workoutDoneSetCount(activeWorkout);
    if (doneCount === 0) {
      const ok = await confirmDialog({
        title: 'Chưa có hiệp nào xong',
        message: 'Bạn chưa đánh dấu xong hiệp nào. Bạn muốn hủy buổi tập này?',
        okText: 'Hủy buổi',
        danger: true,
      });
      if (!ok) return;
      restTimer.stopTimer();
      await softDeleteWorkout(activeWorkout.id);
      return;
    }

    restTimer.stopTimer();
    const saved = await finishWorkout(activeWorkout.id);
    if (!saved) return;

    const recordHits = summarizeWorkoutRecords(allWorkouts, saved, (exerciseId) => {
      const ex = exerciseMap.get(exerciseId);
      return { name: ex?.name ?? 'Bài tập', kind: ex?.kind ?? 'weight' };
    });
    setSummary({ workout: saved, records: recordHits });
  };

  const handleApplySuggestedWeight = async (exerciseItemId: string, kg: number) => {
    if (!activeWorkout) return;
    await updateWorkout(activeWorkout.id, (w) => ({
      ...w,
      exercises: w.exercises.map((ex) =>
        ex.id !== exerciseItemId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.done ? s : { ...s, kg })),
            },
      ),
    }));
    toast(`Đã đặt ${formatDecimalVi(kg)} kg cho các hiệp chưa xong`);
  };

  // Màn hình chờ khi chưa có buổi tập nào đang diễn ra
  if (!activeWorkout) {
    const chosenDay =
      activeProgram && dayOverrideId
        ? (activeProgram.days.find((d) => d.id === dayOverrideId) ?? nextProgramDay)
        : nextProgramDay;
    const isNextDefault = !!nextProgramDay && chosenDay?.id === nextProgramDay.id;

    return (
      <>
        <TapPage title="Sổ Tập">
          <div className="space-y-4">
            <section className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-stone-900">Tuần này</h2>
                <Link to="/lich-su" className="text-sm font-medium text-brand-700">
                  Xem lịch sử
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-stone-50 p-2.5 text-center">
                  <div className="text-xs text-stone-500">Số buổi</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                    {weeklyStats.workoutsThisWeek}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 p-2.5 text-center">
                  <div className="text-xs text-stone-500">Chuỗi tuần</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
                    {weeklyStats.weekStreak} tuần
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 p-2.5 text-center">
                  <div className="text-xs text-stone-500">Tổng tạ</div>
                  <div className="mt-0.5 truncate text-lg font-semibold tabular-nums text-stone-900">
                    {weeklyStats.volumeThisWeek.toLocaleString('vi-VN')} kg
                  </div>
                </div>
              </div>

              {(bmiInfo || monthWeight) && (
                <Link
                  to="/co-the"
                  className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600 transition-colors duration-150 hover:bg-stone-100"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {bmiInfo && (
                      <span>
                        BMI{' '}
                        <strong className="font-semibold tabular-nums text-stone-900">
                          {formatDecimalVi(bmiInfo.bmi)}
                        </strong>{' '}
                        ({bmiInfo.label})
                      </span>
                    )}
                    {monthWeight && (
                      <span>
                        Tháng này:{' '}
                        <strong className="font-semibold tabular-nums text-stone-900">
                          {monthWeight.count === 1 ||
                          monthWeight.startDayKey === monthWeight.currentDayKey
                            ? `${formatDecimalVi(monthWeight.currentWeightKg)} kg`
                            : `${formatDecimalVi(monthWeight.startWeightKg)} → ${formatDecimalVi(monthWeight.currentWeightKg)} kg`}
                        </strong>
                      </span>
                    )}
                  </div>
                  <span className="font-medium text-brand-700">Cơ thể</span>
                </Link>
              )}
            </section>

            {activeProgram && chosenDay ? (
              <section className="card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-stone-500">Giáo trình đang theo</div>
                    <div className="truncate text-sm font-semibold text-stone-900">
                      {activeProgram.name}
                    </div>
                  </div>
                  <Link
                    to="/giao-trinh"
                    className="btn-ghost min-h-11 shrink-0 px-2.5 text-sm text-brand-700"
                  >
                    Đổi
                  </Link>
                </div>

                {activeProgram.days.length > 1 && (
                  <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                    {activeProgram.days.map((d) => {
                      const selected = d.id === chosenDay.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDayOverrideId(d.id)}
                          className={`chip ${selected ? 'chip-on' : ''}`}
                        >
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleStartProgramDay(chosenDay)}
                  className="btn-primary btn-lg w-full"
                >
                  <TapIcon name="play" size={20} />
                  {isNextDefault
                    ? `Tập ngày tiếp theo: ${chosenDay.name}`
                    : `Tập ngày: ${chosenDay.name}`}
                </button>

                <p className="truncate text-xs text-stone-500">
                  {chosenDay.exercises.length} bài:{' '}
                  {chosenDay.exercises
                    .map((pe) => exerciseMap.get(pe.exerciseId)?.name ?? pe.exerciseId)
                    .join(', ')}
                </p>

                <button
                  type="button"
                  onClick={handleStartEmptyWorkout}
                  className="btn-secondary w-full"
                >
                  <TapIcon name="plus" size={20} />
                  Bắt đầu buổi trống
                </button>
              </section>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleStartEmptyWorkout}
                  className="btn-primary btn-lg w-full"
                >
                  <TapIcon name="plus" size={22} />
                  Bắt đầu buổi trống
                </button>
                <Link
                  to="/giao-trinh"
                  className="card flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-sm transition-colors duration-150 hover:bg-stone-50"
                >
                  <span className="font-medium text-stone-700">
                    Chọn giáo trình để tự động gợi ý bài tập & tăng tạ
                  </span>
                  <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
                </Link>
              </div>
            )}

            {completedWorkouts.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-sm font-medium text-stone-600">Buổi tập gần đây</h2>
                {completedWorkouts.slice(0, 3).map((w) => {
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
                        </div>
                        <div className="mt-0.5 truncate text-xs text-stone-500">
                          {w.exercises
                            .map((ex) => exerciseMap.get(ex.exerciseId)?.name ?? ex.exerciseName ?? 'Bài tập')
                            .join(', ') || 'Buổi tập'}
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-xs tabular-nums text-stone-600">
                        <div className="font-semibold text-stone-900">{sets} hiệp</div>
                        {vol > 0 && <div>{vol.toLocaleString('vi-VN')} kg</div>}
                      </div>
                    </Link>
                  );
                })}
              </section>
            )}
          </div>
        </TapPage>

        {summary && (
          <WorkoutSummarySheet
            workout={summary.workout}
            records={summary.records}
            resolveName={(id, fallback) => exerciseMap.get(id)?.name ?? fallback ?? 'Bài tập'}
            onClose={() => setSummary(null)}
          />
        )}
      </>
    );
  }

  // Màn hình đang ghi buổi tập
  const activeDayInfo = findProgramDayById(
    programs,
    activeWorkout.programDayId,
    settings.activeProgramId,
  );
  const activeTitle = activeDayInfo
    ? `${activeDayInfo.day.name} · ${formatElapsed(now - activeWorkout.startedAt)}`
    : `Đang tập · ${formatElapsed(now - activeWorkout.startedAt)}`;

  return (
    <>
      <TapPage
        title={activeTitle}
        actions={
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleDiscardWorkout}
              aria-label="Hủy buổi tập"
              className="btn-icon text-stone-500 hover:text-red-600"
            >
              <TapIcon name="trash" size={20} />
            </button>
            <button
              type="button"
              onClick={handleFinishWorkout}
              className="btn-primary min-h-11 px-3.5 text-sm"
            >
              Kết thúc
            </button>
          </div>
        }
      >
        <RestTimerBanner
          timeRemaining={restTimer.timeRemaining}
          totalDuration={restTimer.totalDuration}
          isRunning={restTimer.isRunning}
          isPaused={restTimer.isPaused}
          isComplete={restTimer.isComplete}
          onExtend={restTimer.extendTimer}
          onPause={restTimer.pauseTimer}
          onResume={restTimer.resumeTimer}
          onSkip={restTimer.stopTimer}
        />

        {activeWorkout.exercises.length === 0 ? (
          <div className="card p-6 text-center">
            <p className="text-base font-medium text-stone-900">Buổi tập đang trống</p>
            <p className="mt-1 text-sm text-stone-500">
              Chọn bài tập để bắt đầu ghi số kg, số lần hoặc thời gian.
            </p>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="btn-primary mt-4 w-full"
            >
              <TapIcon name="plus" size={20} />
              Thêm bài tập
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {activeWorkout.exercises.map((item) => {
              const exInfo = exerciseMap.get(item.exerciseId);
              const previous = getPreviousPerformance(allWorkouts, item.exerciseId, activeWorkout.id);
              const programEx = findProgramDayExercise(
                programs,
                activeWorkout.programDayId,
                item.exerciseId,
                settings.activeProgramId,
              );
              const suggestion =
                programEx && exInfo
                  ? suggestNextWeight({
                      previousSets: previous?.sets,
                      targetSets: programEx.targetSets,
                      targetReps: programEx.targetReps,
                      equipment: exInfo.equipment,
                      kind: exInfo.kind,
                    })
                  : null;
              return (
                <WorkoutExerciseCard
                  key={item.id}
                  item={item}
                  exercise={exInfo}
                  previous={previous}
                  programExercise={programEx}
                  weightSuggestion={suggestion}
                  prBySetId={prBySetId}
                  vibrate={settings.vibrate}
                  onUpdateSet={(setId, patch) => handleUpdateSet(item.id, setId, patch)}
                  onApplySuggestedWeight={(kg) => handleApplySuggestedWeight(item.id, kg)}
                  onToggleSetDone={(set) => handleToggleSetDone(item, set)}
                  onAddSet={() => handleAddSet(item)}
                  onRemoveSet={(setId) => handleRemoveSet(item, setId)}
                  onRemoveExercise={() => handleRemoveExercise(item)}
                />
              );
            })}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="btn-primary flex-1"
              >
                <TapIcon name="plus" size={20} />
                Thêm bài tập
              </button>
              {!restTimer.isRunning && !restTimer.isComplete && (
                <button
                  type="button"
                  onClick={() => restTimer.startTimer(settings.defaultRestSeconds)}
                  className="btn-secondary shrink-0 px-3 text-sm"
                >
                  <TapIcon name="clock" size={18} />
                  Nghỉ {formatSecondsClock(settings.defaultRestSeconds)}
                </button>
              )}
            </div>

            <div className="card p-3">
              <label htmlFor="workout-note" className="label">
                Ghi chú buổi tập
              </label>
              <textarea
                id="workout-note"
                rows={2}
                value={activeWorkout.note}
                onChange={(e) =>
                  updateWorkout(activeWorkout.id, (w) => ({ ...w, note: e.target.value }))
                }
                placeholder="Cảm giác hôm nay, mức tạ, lưu ý..."
                className="input min-h-16 py-2"
              />
            </div>
          </div>
        )}
      </TapPage>

      {pickerOpen && (
        <ExercisePickerSheet
          exercises={exercises}
          onSelect={handleAddExercise}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
