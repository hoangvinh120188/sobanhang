import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Hộp thoại: trượt từ dưới lên trên điện thoại, nằm giữa trên màn hình lớn. */
export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
  hideHeader,
  flush,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  hideHeader?: boolean;
  flush?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal
        aria-label={hideHeader && typeof title === 'string' ? title : undefined}
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        {!hideHeader && (
          <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-stone-200 py-2 pr-2 pl-4">
            <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">{title}</h2>
            <button className="btn-icon" onClick={onClose} aria-label="Đóng">
              <Icon name="x" />
            </button>
          </div>
        )}
        {flush ? (
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        )}
        {footer && <div className="bottom-bar">{footer}</div>}
      </div>
    </div>
  );
}
