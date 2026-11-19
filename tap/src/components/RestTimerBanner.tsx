/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

export function formatSecondsClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface RestTimerBannerProps {
  timeRemaining: number;
  totalDuration: number;
  isRunning: boolean;
  isPaused: boolean;
  isComplete: boolean;
  onExtend: (deltaSeconds: number) => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
}

export function RestTimerBanner({
  timeRemaining,
  totalDuration,
  isRunning,
  isPaused,
  isComplete,
  onExtend,
  onPause,
  onResume,
  onSkip,
}: RestTimerBannerProps) {
  if (!isRunning && !isComplete) return null;

  if (isComplete) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="card mb-3 border-brand-600 bg-brand-600 p-3 text-white"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-semibold">Hết giờ nghỉ</p>
            <p className="text-sm text-brand-100">Sẵn sàng cho hiệp tiếp theo</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onExtend(30)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white/15 px-3 text-sm font-medium text-white"
            >
              +30s
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-brand-700"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ratio = totalDuration > 0 ? Math.min(1, Math.max(0, timeRemaining / totalDuration)) : 0;

  return (
    <div
      role="region"
      aria-label="Đồng hồ nghỉ giữa hiệp"
      className="card mb-3 border-brand-200 bg-brand-50 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-medium text-brand-800">
            {isPaused ? 'Đang tạm dừng nghỉ' : 'Nghỉ giữa hiệp'}
          </span>
          <div className="text-3xl font-semibold tabular-nums text-brand-700">
            {formatSecondsClock(timeRemaining)}
          </div>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="btn-secondary min-h-11 shrink-0 px-3 text-sm"
        >
          Bỏ qua
        </button>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-200">
        <div
          className="h-full bg-brand-600 transition-[width] duration-200"
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onExtend(-15)}
          disabled={timeRemaining <= 5}
          className="btn-secondary min-h-11 flex-1 px-2 text-sm"
        >
          -15s
        </button>
        <button
          type="button"
          onClick={() => onExtend(15)}
          className="btn-secondary min-h-11 flex-1 px-2 text-sm"
        >
          +15s
        </button>
        {isPaused ? (
          <button
            type="button"
            onClick={onResume}
            className="btn-primary min-h-11 flex-1 px-2 text-sm"
          >
            Tiếp tục
          </button>
        ) : (
          <button
            type="button"
            onClick={onPause}
            className="btn-secondary min-h-11 flex-1 px-2 text-sm"
          >
            Tạm dừng
          </button>
        )}
      </div>
    </div>
  );
}
