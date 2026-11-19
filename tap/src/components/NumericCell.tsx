import { useState } from 'react';

interface NumericCellProps {
  value: number | undefined;
  onChange: (val: number | undefined) => void;
  placeholder?: string;
  allowDecimal?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}

function formatNum(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v) || v === 0) return '';
  return String(v);
}

/** Ô nhập số gọn trên điện thoại: giữ dấu chấm/phẩy đang gõ, không nhảy con trỏ. */
export function NumericCell({
  value,
  onChange,
  placeholder = '0',
  allowDecimal = false,
  disabled = false,
  ariaLabel,
  className = '',
}: NumericCellProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = focused ? draft : formatNum(value);

  const handleFocus = () => {
    setDraft(formatNum(value));
    setFocused(true);
  };

  const handleChange = (raw: string) => {
    const normalized = raw.replace(/,/g, '.');
    const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
    if (!pattern.test(normalized)) return;
    setDraft(normalized);
    if (normalized === '' || normalized === '.') {
      onChange(undefined);
      return;
    }
    const parsed = allowDecimal ? Number.parseFloat(normalized) : Number.parseInt(normalized, 10);
    if (Number.isFinite(parsed)) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={displayValue}
      onFocus={handleFocus}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`num-input min-h-11 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-2 text-center text-base font-medium tabular-nums text-stone-900 outline-none transition-colors duration-150 placeholder:text-stone-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-600 ${className}`}
    />
  );
}
