import { useState } from 'react';

/** Ô nhập mật khẩu có nút Hiện / Ẩn. */
export function PasswordInput({
  value,
  onChange,
  placeholder,
  onEnter,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  onEnter?: () => void;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input
        className="input min-w-0 flex-1"
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        autoComplete="new-password"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
      />
      <button type="button" className="btn-outline min-h-11 shrink-0" onClick={() => setShow((s) => !s)}>
        {show ? 'Ẩn' : 'Hiện'}
      </button>
    </div>
  );
}
