import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fmtDateTime } from '../../../src/domain/util';
import { confirmDialog, toast } from '../../../src/ui/dialogs';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import type { ExerciseKind } from '../data/exercises';
import type { Exercise, WorkoutSet } from '../db';
import { workoutDoneSetCount, workoutVolume } from '../domain/progress';
import { softDeleteWorkout, useExercises, useWorkout } from '../hooks/useTapData';

function formatSetDetail(set: WorkoutSet, kind: ExerciseKind): string {
  if (kind === 'weight') {
    return `${set.kg ?? 0} kg × ${set.reps ?? 0} lần`;
  }
  if (kind === 'reps') {
    return `${set.reps ?? 0} lần`;
  }
  if (kind === 'time') {
    return `${set.seconds ?? 0} giây`;
  }
  const mins = set.seconds ? Math.round((set.seconds / 60) * 10) / 10 : 0;
  return [mins ? `${mins} phút` : '', set.km ? `${set.km} km` : ''].filter(Boolean).join(' · ') || '0 phút';
}

export function WorkoutDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const workout = useWorkout(id);
  const exercises = useExercises();

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises ?? []) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  if (workout === undefined || exercises === undefined) return null;

  if (!workout) {
    return (
      <TapPage title="Chi tiết buổi tập" back="/lich-su">
        <div className="card p-6 text-center text-stone-600">Không tìm thấy buổi tập này.</div>
      </TapPage>
    );
  }

  const durationMin = workout.endedAt
    ? Math.max(1, Math.round((workout.endedAt - workout.startedAt) / 60_000))
    : 0;
  const setsCount = workoutDoneSetCount(workout);
  const totalKg = workoutVolume(workout);

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Xóa buổi tập này?',
      message: 'Buổi tập sẽ bị xóa khỏi lịch sử và thống kê.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    await softDeleteWorkout(workout.id);
    toast('Đã xóa buổi tập');
    navigate('/lich-su', { replace: true });
  };

  return (
    <TapPage
      title="Chi tiết buổi tập"
      back="/lich-su"
      actions={
        <button
          type="button"
          onClick={handleDelete}
          aria-label="Xóa buổi tập"
          className="btn-icon text-red-600"
        >
          <TapIcon name="trash" size={20} />
        </button>
      }
    >
      <div className="space-y-3">
        <section className="card p-4">
          <div className="text-base font-semibold text-stone-900">
            {fmtDateTime(workout.startedAt)}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Thời gian</div>
              <div className="mt-0.5 text-base font-semibold tabular-nums text-stone-900">
                {durationMin} phút
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Số hiệp</div>
              <div className="mt-0.5 text-base font-semibold tabular-nums text-stone-900">
                {setsCount} hiệp
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5">
              <div className="text-xs text-stone-500">Tổng tạ</div>
              <div className="mt-0.5 text-base font-semibold tabular-nums text-stone-900">
                {totalKg.toLocaleString('vi-VN')} kg
              </div>
            </div>
          </div>

          {workout.note.trim() && (
            <p className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
              {workout.note}
            </p>
          )}
        </section>

        {workout.exercises.map((item) => {
          const ex = exerciseMap.get(item.exerciseId);
          const name = ex?.name ?? item.exerciseName ?? 'Bài tập';
          const kind: ExerciseKind = ex?.kind ?? item.kind ?? 'weight';
          const doneSets = item.sets.filter((s) => s.done);
          return (
            <section key={item.id} className="card p-3.5">
              <h2 className="font-semibold text-stone-900">{name}</h2>
              <ul className="mt-2 divide-y divide-stone-100">
                {doneSets.map((s, idx) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between py-2 text-sm tabular-nums"
                  >
                    <span className="text-stone-500">Hiệp {idx + 1}</span>
                    <span className="font-medium text-stone-900">{formatSetDetail(s, kind)}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <button type="button" onClick={handleDelete} className="btn-danger w-full">
          <TapIcon name="trash" size={18} />
          Xóa buổi tập
        </button>
      </div>
    </TapPage>
  );
}
