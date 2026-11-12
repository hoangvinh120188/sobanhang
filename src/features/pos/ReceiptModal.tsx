import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { bluetoothSupported, printBluetooth } from '../../printing/escpos';
import { renderReceipt } from '../../printing/receipt';
import { printCanvas, shareCanvas } from '../../printing/share';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';

/** Xem hóa đơn và in / chia sẻ. */
export function ReceiptModal({ order, onClose, title }: { order: Order; onClose: () => void; title?: string }) {
  const settings = useSettings();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    renderReceipt(order, settings).then((c) => {
      if (!alive) return;
      canvasRef.current = c;
      setSrc(c.toDataURL('image/png'));
    }, toastError);
    return () => {
      alive = false;
    };
  }, [order, settings]);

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
      title={title ?? `Hóa đơn ${order.code}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {bluetoothSupported() && (
              <button
                className="btn-outline flex-1 px-2"
                disabled={busy}
                onClick={() => run(async (c) => (await printBluetooth(c), toast('Đã gửi lệnh in')))}
              >
                <Icon name="printer" size={18} /> In Bluetooth
              </button>
            )}
            <button className="btn-outline flex-1 px-2" disabled={busy} onClick={() => run(printCanvas)}>
              <Icon name="printer" size={18} /> In thường
            </button>
            <button
              className="btn-outline flex-1 px-2"
              disabled={busy}
              onClick={() => run((c) => shareCanvas(c, `hoa-don-${order.code}.png`))}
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
          <img src={src} alt="Hóa đơn" className="w-full max-w-xs bg-white shadow" />
        ) : (
          <div className="py-16 text-stone-500">Đang tạo hóa đơn...</div>
        )}
      </div>
    </Modal>
  );
}
