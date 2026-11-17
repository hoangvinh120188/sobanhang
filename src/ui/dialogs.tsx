import { create } from 'zustand';

interface ConfirmOpts {
  title: string;
  message?: string;
  okText?: string;
  danger?: boolean;
}

export interface ToastAction {
  label: string;
  run: () => void | Promise<void>;
}

interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
  action?: ToastAction;
}

interface DialogState {
  confirm?: ConfirmOpts & { resolve: (ok: boolean) => void };
  toasts: Toast[];
}

const useDialogs = create<DialogState>(() => ({ toasts: [] }));

/** Hỏi xác nhận, thay cho window.confirm. */
export function confirmDialog(opts: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => useDialogs.setState({ confirm: { ...opts, resolve } }));
}

let toastId = 0;
export function toast(text: string, kind: Toast['kind'] = 'ok', action?: ToastAction) {
  const id = ++toastId;
  useDialogs.setState((s) => ({ toasts: [...s.toasts, { id, text, kind, action }] }));
  setTimeout(
    () => useDialogs.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    action ? 6000 : 2800,
  );
}

/** Báo lỗi từ một thao tác bất đồng bộ. */
export function toastError(e: unknown) {
  toast(e instanceof Error ? e.message : 'Có lỗi xảy ra', 'error');
}

export function DialogHost() {
  const { confirm, toasts } = useDialogs();
  const close = (ok: boolean) => {
    confirm?.resolve(ok);
    useDialogs.setState({ confirm: undefined });
  };
  const runAction = async (t: Toast) => {
    if (!t.action) return;
    useDialogs.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) }));
    try {
      await t.action.run();
      toast('Đã lấy lại');
    } catch (e) {
      toastError(e);
    }
  };
  return (
    <>
      {confirm && (
        <div className="fixed inset-0 z-[58] flex items-center justify-center bg-black/50 p-6">
          <div role="alertdialog" className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-stone-900">{confirm.title}</h2>
            {confirm.message && <p className="mt-2 text-stone-600">{confirm.message}</p>}
            <div className="mt-6 flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => close(false)}>
                Không
              </button>
              <button className={`${confirm.danger ? 'btn-danger' : 'btn-primary'} flex-1`} onClick={() => close(true)}>
                {confirm.okText ?? 'Đồng ý'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`max-w-full text-sm font-medium text-white ${t.kind === 'error' ? 'bg-red-600' : 'bg-stone-900'} ${t.action ? 'pointer-events-auto flex items-center gap-2 rounded-2xl py-1 pr-2 pl-4' : 'rounded-full px-4 py-2'}`}
          >
            <span className="min-w-0 flex-1 break-words">{t.text}</span>
            {t.action && (
              <button
                type="button"
                className={`inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 font-medium whitespace-nowrap transition-colors duration-150 ${t.kind === 'error' ? 'bg-white/20 text-white' : 'text-brand-200 hover:bg-white/10 active:bg-white/20'}`}
                onClick={() => runAction(t)}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
