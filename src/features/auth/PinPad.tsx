import { useEffect, useRef } from 'react';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  onComplete: (pin: string) => void;
  disabled?: boolean;
  error?: boolean;
  shakeKey?: number;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;

export function PinPad({ value, onChange, onComplete, disabled = false, error = false, shakeKey = 0 }: PinPadProps) {
  const latestRef = useRef({ value, onChange, onComplete, disabled });
  latestRef.current = { value, onChange, onComplete, disabled };

  const pressDigit = (digit: string) => {
    const cur = latestRef.current;
    if (cur.disabled || cur.value.length >= 4) return;
    const next = cur.value + digit;
    cur.onChange(next);
    if (next.length === 4) {
      cur.onComplete(next);
    }
  };

  const pressBack = () => {
    const cur = latestRef.current;
    if (cur.disabled || cur.value.length === 0) return;
    cur.onChange(cur.value.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      // Không nhận phím khi hộp thoại xác nhận đang mở phía trên
      if (document.querySelector('[role="alertdialog"]')) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex w-full flex-col items-center">
      <style>{`
        @keyframes sbh-pin-shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
      `}</style>

      <div
        key={shakeKey}
        aria-label={`Đã nhập ${value.length} trên 4 số`}
        className="flex items-center justify-center gap-4 py-3"
        style={shakeKey > 0 ? { animation: 'sbh-pin-shake 0.3s ease-in-out' } : undefined}
      >
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          return (
            <span
              key={idx}
              className={`h-3 w-3 rounded-full border-2 transition-colors duration-150 ${
                error
                  ? filled
                    ? 'border-red-600 bg-red-600'
                    : 'border-red-500 bg-transparent'
                  : filled
                    ? 'border-brand-600 bg-brand-600'
                    : 'border-stone-300 bg-transparent'
              }`}
            />
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-[repeat(3,4rem)] gap-4">
        {KEYS.map((k, i) => {
          if (k === '') {
            return <div key={`empty-${i}`} aria-hidden />;
          }
          if (k === 'back') {
            return (
              <button
                key="back"
                type="button"
                aria-label="Xóa"
                disabled={disabled || value.length === 0}
                onClick={pressBack}
                className="flex h-16 w-16 items-center justify-center rounded-2xl border border-stone-200 bg-stone-100 text-2xl font-medium text-stone-800 transition-[transform,background-color] duration-150 select-none hover:bg-stone-200 active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
              >
                ⌫
              </button>
            );
          }
          return (
            <button
              key={k}
              type="button"
              disabled={disabled}
              onClick={() => pressDigit(k)}
              className="flex h-16 w-16 items-center justify-center rounded-2xl border border-stone-200 bg-white text-2xl font-medium text-stone-900 tabular-nums transition-[transform,background-color] duration-150 select-none hover:bg-stone-50 active:scale-[0.98] active:bg-stone-100 disabled:opacity-40 disabled:active:scale-100"
            >
              {k}
            </button>
          );
        })}
      </div>
    </div>
  );
}
