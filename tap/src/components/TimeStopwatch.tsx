import { useEffect, useState } from 'react';
import { formatSecondsClock } from './RestTimerBanner';
import { TapIcon } from './TapIcon';

const STORAGE_KEY = 'sotap.stopwatch';

interface PersistedStopwatch {
  setId: string;
  accumulatedMs: number;
  startedAt: number | null;
}

function loadStopwatch(setId: string): PersistedStopwatch {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { setId, accumulatedMs: 0, startedAt: null };
    const parsed = JSON.parse(raw) as Partial<PersistedStopwatch>;
    if (parsed.setId !== setId) return { setId, accumulatedMs: 0, startedAt: null };
    return {
      setId,
      accumulatedMs: typeof parsed.accumulatedMs === 'number' ? parsed.accumulatedMs : 0,
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : null,
    };
  } catch {
    return { setId, accumulatedMs: 0, startedAt: null };
  }
}

function saveStopwatch(state: PersistedStopwatch | null) {
  try {
    if (!state) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua
  }
}

interface TimeStopwatchProps {
  setId: string;
  setNumber: number;
  currentSeconds: number;
  onUpdateSeconds: (seconds: number) => void;
  onCompleteSet: (seconds: number) => void;
}

/** Đồng hồ bấm giờ cho bài tập tính theo giây (ví dụ Plank). */
export function TimeStopwatch({
  setId,
  setNumber,
  currentSeconds,
  onUpdateSeconds,
  onCompleteSet,
}: TimeStopwatchProps) {
  const [state, setState] = useState<PersistedStopwatch>(() => loadStopwatch(setId));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setState(loadStopwatch(setId));
  }, [setId]);

  const running = state.startedAt !== null;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsedMs = state.accumulatedMs + (state.startedAt !== null ? Math.max(0, now - state.startedAt) : 0);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const displaySeconds = elapsedSeconds > 0 ? elapsedSeconds : currentSeconds;

  const start = () => {
    const t = Date.now();
    const next: PersistedStopwatch = { setId, accumulatedMs: state.accumulatedMs, startedAt: t };
    setNow(t);
    setState(next);
    saveStopwatch(next);
  };

  const pause = () => {
    const t = Date.now();
    const total = state.accumulatedMs + (state.startedAt !== null ? Math.max(0, t - state.startedAt) : 0);
    const next: PersistedStopwatch = { setId, accumulatedMs: total, startedAt: null };
    setState(next);
    saveStopwatch(next);
    onUpdateSeconds(Math.floor(total / 1000));
  };

  const reset = () => {
    const next: PersistedStopwatch = { setId, accumulatedMs: 0, startedAt: null };
    setState(next);
    saveStopwatch(null);
    onUpdateSeconds(0);
  };

  const complete = () => {
    const totalSeconds = displaySeconds;
    if (totalSeconds <= 0) return;
    setState({ setId, accumulatedMs: 0, startedAt: null });
    saveStopwatch(null);
    onCompleteSet(totalSeconds);
  };

  return (
    <div className="mt-2 rounded-2xl border border-brand-200 bg-brand-50 p-3">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-medium text-brand-800">Bấm giờ hiệp {setNumber}</span>
          <div className="text-3xl font-semibold tabular-nums text-stone-900">
            {formatSecondsClock(displaySeconds)}
          </div>
        </div>

        <button
          type="button"
          onClick={running ? pause : start}
          className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-base font-medium transition-colors duration-150 ${
            running ? 'border border-stone-300 bg-white text-stone-900' : 'bg-brand-600 text-white'
          }`}
        >
          <TapIcon name={running ? 'pause' : 'play'} size={18} />
          {running ? 'Tạm dừng' : displaySeconds > 0 ? 'Tiếp tục' : 'Bắt đầu'}
        </button>
      </div>

      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={reset}
          disabled={!running && displaySeconds <= 0}
          className="btn-secondary min-h-11 px-3 text-sm"
        >
          Đặt lại
        </button>
        <button
          type="button"
          onClick={complete}
          disabled={displaySeconds <= 0}
          className="btn-primary min-h-11 flex-1 text-sm"
        >
          Xong hiệp ({displaySeconds} giây)
        </button>
      </div>
    </div>
  );
}
