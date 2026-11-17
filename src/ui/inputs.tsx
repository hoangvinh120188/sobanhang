import type { ReactNode } from 'react';
import { fmt, parseMoney } from '../domain/money';
import { Icon } from './Icon';

/** Ô nhập số tiền / số lượng nguyên, tự chèn dấu chấm hàng nghìn. */
export function MoneyInput({
  value,
  onChange,
  placeholder = '0',
  className = '',
  autoFocus,
  id,
}: {
  value: number;
  onChange: (n: number) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  return (
    <input
      id={id}
      className={`input text-right tabular-nums ${className}`}
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      placeholder={placeholder}
      value={value ? fmt(value) : ''}
      onChange={(e) => onChange(parseMoney(e.target.value))}
      onFocus={(e) => e.target.select()}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-stone-900">{label}</span>
        {hint && <span className="block text-sm text-stone-500">{hint}</span>}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-150 ${checked ? 'bg-brand-600' : 'bg-stone-300'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white transition-transform duration-150 ${checked ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </span>
    </button>
  );
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        disabled={value <= min}
        className="group inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label="Giảm"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-800 transition-colors duration-150 group-hover:bg-stone-200 group-disabled:group-hover:bg-stone-100">
          <Icon name="minus" size={18} />
        </span>
      </button>
      <span className="w-8 text-center text-base font-medium text-stone-900 tabular-nums">{value}</span>
      <button
        type="button"
        className="group inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 active:scale-[0.98]"
        onClick={() => onChange(value + 1)}
        aria-label="Tăng"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-800 transition-colors duration-150 group-hover:bg-stone-200">
          <Icon name="plus" size={18} />
        </span>
      </button>
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = 'Tìm',
  onEnter,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  onEnter?: () => void;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Icon
        name="search"
        size={18}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-500"
      />
      <input
        className="input pl-9"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
      />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-6 py-12 text-center text-stone-500">{children}</div>;
}

/** Đọc ảnh người dùng chọn, thu nhỏ về JPEG dạng data URL để lưu trong IndexedDB. */
export function readImage(file: File, max = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh'));
    };
    img.src = url;
  });
}
