import { useEffect, useRef, useState, type ReactNode } from 'react';
import { bluetoothSupported, printBluetooth } from '../../printing/escpos';
import { printCanvas, shareCanvas } from '../../printing/share';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';

export type AutoPrintMode = 'off' | 'bluetooth' | 'system';

export interface FollowUpPrint {
  label: string;
  render: () => Promise<HTMLCanvasElement>;
}

/** Xem ảnh hóa đơn / phiếu bếp và in hoặc chia sẻ. */
export function PrintModal({
  title,
  render,
  filename,
  autoPrint = 'off',
  top,
  followUp,
  onClose,
}: {
  title: string;
  render: () => Promise<HTMLCanvasElement>;
  filename: string;
  autoPrint?: AutoPrintMode;
  top?: ReactNode;
  followUp?: FollowUpPrint;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderRef = useRef(render);
  renderRef.current = render;
  const followUpRef = useRef(followUp);
  followUpRef.current = followUp;
  const autoPrintedRef = useRef(false);
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    let cleanupAfterPrint: (() => void) | undefined;

    renderRef.current().then((c) => {
      if (!alive) return;
      canvasRef.current = c;
      setSrc(c.toDataURL('image/png'));

      if (!autoPrintedRef.current && autoPrint !== 'off') {
        autoPrintedRef.current = true;
        const fu = followUpRef.current;
        if (autoPrint === 'bluetooth') {
          setBusy(true);
          printBluetooth(c)
            .then(async () => {
              toast('Đã gửi lệnh in');
              if (fu && alive) {
                try {
                  const kc = await fu.render();
                  if (!alive) return;
                  await printBluetooth(kc);
                  toast(`Đã gửi lệnh in · ${fu.label}`);
                } catch {
                  toast(`Chưa in được (${fu.label}). Bấm nút để thử lại`, 'error');
                }
              }
            })
            .catch(() => toast('Chưa in được. Bấm In Bluetooth để kết nối máy in', 'error'))
            .finally(() => {
              if (alive) setBusy(false);
            });
        } else if (autoPrint === 'system') {
          if (fu) {
            const onAfterPrint = () => {
              if (!alive) return;
              fu.render().then((kc) => {
                if (alive) printCanvas(kc);
              }, toastError);
            };
            window.addEventListener('afterprint', onAfterPrint, { once: true });
            cleanupAfterPrint = () => window.removeEventListener('afterprint', onAfterPrint);
          }
          printCanvas(c);
        }
      }
    }, toastError);
    return () => {
      alive = false;
      cleanupAfterPrint?.();
    };
  }, [filename, autoPrint]);

  const run = async (fn: (c: HTMLCanvasElement) => unknown) => {
    if (!canvasRef.current || busy) return;
    setBusy(true);
    try {
      await fn(canvasRef.current);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const runFollowUp = async () => {
    const fu = followUpRef.current;
    if (!fu || busy) return;
    setBusy(true);
    try {
      const kc = await fu.render();
      if (bluetoothSupported()) {
        await printBluetooth(kc);
        toast('Đã gửi lệnh in');
      } else {
        printCanvas(kc);
      }
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {bluetoothSupported() && (
              <button
                className="btn-secondary flex-1 px-2 text-sm sm:text-base"
                disabled={busy || !src}
                onClick={() => run(async (c) => (await printBluetooth(c), toast('Đã gửi lệnh in')))}
              >
                <Icon name="printer" size={18} /> In Bluetooth
              </button>
            )}
            <button
              className="btn-secondary flex-1 px-2 text-sm sm:text-base"
              disabled={busy || !src}
              onClick={() => run(printCanvas)}
            >
              <Icon name="printer" size={18} /> In thường
            </button>
            <button
              className="btn-secondary flex-1 px-2 text-sm sm:text-base"
              disabled={busy || !src}
              onClick={() => run((c) => shareCanvas(c, filename))}
            >
              <Icon name="share" size={18} /> Chia sẻ
            </button>
          </div>
          {followUp && (
            <button className="btn-secondary w-full" disabled={busy || !src} onClick={runFollowUp}>
              <Icon name="printer" size={18} /> {followUp.label}
            </button>
          )}
          <button className="btn-primary w-full" onClick={onClose}>
            Xong
          </button>
        </div>
      }
    >
      {top}
      <div className="flex justify-center rounded-2xl bg-stone-100 p-3">
        {src ? (
          <img src={src} alt={title} className="w-full max-w-xs border border-stone-200 bg-white" />
        ) : (
          <div className="py-16 text-stone-500">Đang tạo...</div>
        )}
      </div>
    </Modal>
  );
}
