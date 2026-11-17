import { useEffect, useRef, useState } from 'react';
import { bluetoothSupported, printBluetooth } from '../../printing/escpos';
import { printCanvas, shareCanvas } from '../../printing/share';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';

export type AutoPrintMode = 'off' | 'bluetooth' | 'system';

/** Xem ảnh hóa đơn / phiếu bếp và in hoặc chia sẻ. */
export function PrintModal({
  title,
  render,
  filename,
  autoPrint = 'off',
  onClose,
}: {
  title: string;
  render: () => Promise<HTMLCanvasElement>;
  filename: string;
  autoPrint?: AutoPrintMode;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderRef = useRef(render);
  renderRef.current = render;
  const autoPrintedRef = useRef(false);
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    renderRef.current().then((c) => {
      if (!alive) return;
      canvasRef.current = c;
      setSrc(c.toDataURL('image/png'));

      if (!autoPrintedRef.current && autoPrint !== 'off') {
        autoPrintedRef.current = true;
        if (autoPrint === 'bluetooth') {
          setBusy(true);
          printBluetooth(c)
            .then(() => toast('Đã gửi lệnh in'))
            .catch(() => toast('Chưa in được. Bấm In Bluetooth để kết nối máy in', 'error'))
            .finally(() => {
              if (alive) setBusy(false);
            });
        } else if (autoPrint === 'system') {
          printCanvas(c);
        }
      }
    }, toastError);
    return () => {
      alive = false;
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

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {bluetoothSupported() && (
              <button
                className="btn-outline flex-1 px-2 text-sm sm:text-base"
                disabled={busy || !src}
                onClick={() => run(async (c) => (await printBluetooth(c), toast('Đã gửi lệnh in')))}
              >
                <Icon name="printer" size={18} /> In Bluetooth
              </button>
            )}
            <button
              className="btn-outline flex-1 px-2 text-sm sm:text-base"
              disabled={busy || !src}
              onClick={() => run(printCanvas)}
            >
              <Icon name="printer" size={18} /> In thường
            </button>
            <button
              className="btn-outline flex-1 px-2 text-sm sm:text-base"
              disabled={busy || !src}
              onClick={() => run((c) => shareCanvas(c, filename))}
            >
              <Icon name="share" size={18} /> Chia sẻ
            </button>
          </div>
          <button className="btn-primary" onClick={onClose}>
            Xong
          </button>
        </div>
      }
    >
      <div className="flex justify-center rounded-2xl bg-stone-100 p-3">
        {src ? (
          <img src={src} alt={title} className="w-full max-w-xs bg-white shadow" />
        ) : (
          <div className="py-16 text-stone-500">Đang tạo...</div>
        )}
      </div>
    </Modal>
  );
}
