import { create } from 'zustand';

interface ConfirmOpts {
  title: string;
  message?: string;
  okText?: string;
  danger?: boolean;
}

interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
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
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const id = ++toastId;
  useDialogs.setState((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
  setTimeout(() => useDialogs.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 2800);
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
  return (
    <>
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
          <div role="alertdialog" className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold">{confirm.title}</h2>
            {confirm.message && <p className="mt-2 text-stone-600">{confirm.message}</p>}
            <div className="mt-5 flex gap-2">
              <button className="btn-soft flex-1" onClick={() => close(false)}>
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
            className={`rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg ${t.kind === 'error' ? 'bg-red-600' : 'bg-stone-900'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
