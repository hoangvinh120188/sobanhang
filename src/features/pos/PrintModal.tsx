import { useEffect, useRef, useState, type ReactNode } from 'react';
import { bluetoothSupported, printBluetooth } from '../../printing/escpos';
import { printCanvas, shareCanvas } from '../../printing/share';
import {
  getUsbPrinterKind,
  printUsb,
  serialSupported,
  usbDirectSupported,
  usbSupported,
  type UsbPrinterKind,
} from '../../printing/usb';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';

export type AutoPrintMode = 'off' | 'bluetooth' | 'usb' | 'system';

export interface FollowUpPrint {
  label: string;
  render: () => Promise<HTMLCanvasElement>;
}

/** Xem ảnh hóa đơn / phiếu bếp và in hoặc chia sẻ. */
export function PrintModal({
  title,
  render,
  filename,
  shareTitle,
  autoPrint = 'off',
  top,
  followUp,
  onClose,
}: {
  title: string;
  render: () => Promise<HTMLCanvasElement>;
  filename: string;
  shareTitle?: string;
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
  const [pickingUsbKind, setPickingUsbKind] = useState(false);

  useEffect(() => {
    if (!pickingUsbKind) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setPickingUsbKind(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pickingUsbKind]);

  useEffect(() => {
    let alive = true;
    let cleanupAfterPrint: (() => void) | undefined;

    const autoPrintDirect = (
      c: HTMLCanvasElement,
      send: (canvas: HTMLCanvasElement) => Promise<void>,
      failMessage: string,
      fu: FollowUpPrint | undefined,
    ) => {
      setBusy(true);
      send(c)
        .then(async () => {
          toast('Đã gửi lệnh in');
          if (fu && alive) {
            try {
              const kc = await fu.render();
              if (!alive) return;
              await send(kc);
              toast(`Đã gửi lệnh in · ${fu.label}`);
            } catch {
              toast(`Chưa in được (${fu.label}). Bấm nút để thử lại`, 'error');
            }
          }
        })
        .catch(() => toast(failMessage, 'error'))
        .finally(() => {
          if (alive) setBusy(false);
        });
    };

    renderRef.current().then((c) => {
      if (!alive) return;
      canvasRef.current = c;
      setSrc(c.toDataURL('image/png'));

      if (!autoPrintedRef.current && autoPrint !== 'off') {
        autoPrintedRef.current = true;
        const fu = followUpRef.current;
        if (autoPrint === 'bluetooth') {
          autoPrintDirect(c, printBluetooth, 'Chưa in được. Bấm In Bluetooth để kết nối máy in', fu);
        } else if (autoPrint === 'usb') {
          autoPrintDirect(c, (canvas) => printUsb(canvas), 'Chưa in được. Bấm In USB để kết nối máy in', fu);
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

  const onUsbClick = () => {
    if (!canvasRef.current || busy) return;
    const savedKind = getUsbPrinterKind();
    if (!savedKind && serialSupported() && usbDirectSupported()) {
      setPickingUsbKind(true);
      return;
    }
    if (!savedKind) {
      void run(async (c) => (await printUsb(c, { pick: true }), toast('Đã gửi lệnh in')));
      return;
    }
    void run(async (c) => {
      try {
        await printUsb(c);
      } catch (e) {
        if (e instanceof Error && e.message === 'Chưa chọn máy in') {
          await printUsb(c, { pick: true });
        } else {
          throw e;
        }
      }
      toast('Đã gửi lệnh in');
    });
  };

  const pickUsbKind = (kind: UsbPrinterKind) => {
    setPickingUsbKind(false);
    void run(async (c) => {
      await printUsb(c, { pick: true, kind });
      toast('Đã gửi lệnh in');
    });
  };

  const runFollowUp = async () => {
    const fu = followUpRef.current;
    if (!fu || busy) return;
    setBusy(true);
    try {
      const kc = await fu.render();
      if (autoPrint === 'usb' && usbSupported()) {
        await printUsb(kc);
        toast('Đã gửi lệnh in');
      } else if (bluetoothSupported()) {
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
    <>
      <Modal
        title={title}
        onClose={onClose}
        footer={
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {bluetoothSupported() && (
                <button
                  className="btn-secondary min-w-32 flex-1 px-2 text-sm whitespace-nowrap sm:text-base"
                  disabled={busy || !src}
                  onClick={() => run(async (c) => (await printBluetooth(c), toast('Đã gửi lệnh in')))}
                >
                  <Icon name="printer" size={18} /> In Bluetooth
                </button>
              )}
              {usbSupported() && (
                <button
                  className="btn-secondary min-w-32 flex-1 px-2 text-sm whitespace-nowrap sm:text-base"
                  disabled={busy || !src}
                  onClick={onUsbClick}
                >
                  <Icon name="printer" size={18} /> In USB
                </button>
              )}
              <button
                className="btn-secondary min-w-32 flex-1 px-2 text-sm whitespace-nowrap sm:text-base"
                disabled={busy || !src}
                onClick={() => run(printCanvas)}
              >
                <Icon name="printer" size={18} /> In thường
              </button>
              <button
                className="btn-secondary min-w-32 flex-1 px-2 text-sm whitespace-nowrap sm:text-base"
                disabled={busy || !src}
                onClick={() => run((c) => shareCanvas(c, filename, shareTitle ?? title))}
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
      {pickingUsbKind && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setPickingUsbKind(false)}
        >
          <div
            role="dialog"
            aria-modal
            aria-labelledby="usb-kind-title"
            className="w-full rounded-t-3xl border border-stone-200 bg-white p-5 sm:max-w-sm sm:rounded-3xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="usb-kind-title" className="text-lg font-semibold text-stone-900">
                Máy in nối cáp USB
              </h3>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setPickingUsbKind(false)}
                aria-label="Đóng"
              >
                <Icon name="x" />
              </button>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Trên Windows thường dùng Cổng COM. Chỉ chọn USB trực tiếp nếu máy chưa cài driver máy in.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" className="btn-primary w-full" onClick={() => pickUsbKind('serial')}>
                Cổng COM (nên chọn)
              </button>
              <button type="button" className="btn-secondary w-full" onClick={() => pickUsbKind('usb')}>
                USB trực tiếp
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
