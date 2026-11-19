interface RepsCounterProps {
  setNumber: number;
  reps: number;
  vibrate?: boolean;
  onChangeReps: (nextReps: number) => void;
  onCompleteSet: () => void;
}

/** Bộ đếm chạm to cho bài tập chỉ tính số lần (hít đất, xà đơn...). */
export function RepsCounter({
  setNumber,
  reps,
  vibrate = true,
  onChangeReps,
  onCompleteSet,
}: RepsCounterProps) {
  const increment = () => {
    if (vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(15);
      } catch {
        // Bỏ qua
      }
    }
    onChangeReps(reps + 1);
  };

  return (
    <div className="mt-2 rounded-2xl border border-brand-200 bg-brand-50 p-3">
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-brand-800">
        <span>Bộ đếm hiệp {setNumber}</span>
        <span>Chạm nút dưới để đếm</span>
      </div>

      <button
        type="button"
        onClick={increment}
        className="flex min-h-24 w-full flex-col items-center justify-center rounded-2xl border border-brand-300 bg-white px-4 py-3 text-brand-700 transition-transform duration-100 select-none active:scale-[0.98]"
      >
        <span className="text-4xl font-semibold tabular-nums text-stone-900">{reps}</span>
        <span className="mt-1 text-sm font-medium text-brand-700">Chạm +1 lần</span>
      </button>

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => onChangeReps(Math.max(0, reps - 1))}
          disabled={reps <= 0}
          className="btn-secondary min-h-11 px-4 text-base"
        >
          -1
        </button>
        <button
          type="button"
          onClick={onCompleteSet}
          disabled={reps <= 0}
          className="btn-primary min-h-11 flex-1"
        >
          Xong hiệp ({reps} lần)
        </button>
      </div>
    </div>
  );
}
