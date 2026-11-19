import { useEffect, useRef, useState } from 'react';
import { canvasToBlob, downloadBlob, shareCanvas } from '../../printing/share';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';

/** Xem ảnh báo cáo (ca / tháng) và gửi qua Zalo hoặc tải về máy. */
export function ReportShareModal({
  title,
  render,
  filename,
  shareTitle,
  shareLabel = 'Gửi báo cáo',
  onClose,
}: {
  title: string;
  render: () => Promise<HTMLCanvasElement>;
  filename: string;
  shareTitle: string;
  shareLabel?: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderRef = useRef(render);
  renderRef.current = render;
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setSrc('');
    canvasRef.current = null;
    renderRef.current().then(
      (c) => {
        if (!alive) return;
        canvasRef.current = c;
        setSrc(c.toDataURL('image/png'));
      },
      (e) => {
        if (alive) toastError(e);
      },
    );
    return () => {
      alive = false;
    };
  }, [filename]);

  const handleShare = async () => {
    if (!canvasRef.current || busy) return;
    setBusy(true);
    try {
      const result = await shareCanvas(canvasRef.current, filename, shareTitle);
      if (result === 'downloaded') toast('Đã tải ảnh báo cáo');
      else if (result === 'shared') toast('Đã gửi báo cáo');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!canvasRef.current || busy) return;
    setBusy(true);
    try {
      const blob = await canvasToBlob(canvasRef.current);
      downloadBlob(blob, filename);
      toast('Đã tải ảnh báo cáo');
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
          <button type="button" className="btn-primary w-full" disabled={busy || !src} onClick={handleShare}>
            <Icon name="share" size={18} /> {shareLabel}
          </button>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1" disabled={busy || !src} onClick={handleDownload}>
              <Icon name="download" size={18} /> Tải ảnh
            </button>
            <button type="button" className="btn-secondary flex-1" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      }
    >
      <div className="flex justify-center rounded-2xl bg-stone-100 p-3">
        {src ? (
          <img src={src} alt={title} className="w-full max-w-sm rounded-xl border border-stone-200 bg-white" />
        ) : (
          <div className="py-16 text-stone-500">Đang tạo ảnh...</div>
        )}
      </div>
    </Modal>
  );
}
