import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { shareCanvas } from '../../../src/printing/share';
import { toast, toastError } from '../../../src/ui/dialogs';
import type { Program } from '../db';
import { buildProgramShareUrl, encodeSharedProgram } from '../domain/programShare';
import { renderProgramQrImage } from '../lib/progressImage';
import { TapIcon } from './TapIcon';

interface ProgramShareSheetProps {
  program: Program;
  onClose: () => void;
}

export function ProgramShareSheet({ program, onClose }: ProgramShareSheetProps) {
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [shareUrl, setShareUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await encodeSharedProgram(program);
        const url = buildProgramShareUrl(token, window.location.origin, window.location.pathname);
        if (cancelled) return;
        setShareUrl(url);
        setError('');
        if (qrCanvasRef.current) {
          await QRCode.toCanvas(qrCanvasRef.current, url, {
            width: 240,
            margin: 2,
            errorCorrectionLevel: 'M',
          });
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Không tạo được mã chia sẻ');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [program]);

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast('Đã sao chép đường link giáo trình');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('Đã sao chép đường link giáo trình');
    }
  };

  const shareLink = async () => {
    if (!shareUrl) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Giáo trình: ${program.name}`,
          text: `Nhận giáo trình "${program.name}" trên Sổ Tập`,
          url: shareUrl,
        });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
    await copyLink();
  };

  const shareQrImage = async () => {
    if (!shareUrl) return;
    setBusy(true);
    try {
      const canvas = await renderProgramQrImage(program, shareUrl);
      const res = await shareCanvas(canvas, 'giao-trinh-so-tap.png', program.name);
      if (res === 'downloaded') toast('Đã tải ảnh QR về máy');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-program-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 id="share-program-title" className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">
            Gửi giáo trình
          </h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
            <TapIcon name="x" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-center">
          <div>
            <div className="text-base font-semibold text-stone-900">{program.name}</div>
            <p className="mt-1 text-xs text-stone-500">
              Chỉ gửi khung bài tập của giáo trình, không gửi lịch sử hay thông tin cá nhân.
            </p>
          </div>

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : (
            <>
              <div className="mx-auto inline-block rounded-2xl border border-stone-200 bg-white p-2">
                <canvas ref={qrCanvasRef} className="block h-[240px] w-[240px]" />
              </div>

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-left">
                <div className="mb-1 text-xs font-medium text-stone-500">Đường link nhận giáo trình</div>
                <div className="max-h-20 overflow-y-auto break-all text-xs text-stone-700">
                  {shareUrl || 'Đang tạo link...'}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="bottom-bar space-y-2">
          <button
            type="button"
            disabled={!shareUrl || busy}
            onClick={shareLink}
            className="btn-primary w-full"
          >
            <TapIcon name="share" size={20} />
            Chia sẻ link
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!shareUrl || busy}
              onClick={copyLink}
              className="btn-secondary flex-1 text-sm"
            >
              Sao chép link
            </button>
            <button
              type="button"
              disabled={!shareUrl || busy}
              onClick={shareQrImage}
              className="btn-secondary flex-1 text-sm"
            >
              Gửi ảnh QR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
