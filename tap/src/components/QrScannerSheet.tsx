import { useEffect, useRef, useState } from 'react';
import { toast } from '../../../src/ui/dialogs';
import { extractShareTokenFromQr } from '../domain/programShare';
import { TapIcon } from './TapIcon';

// BarcodeDetector chưa có trong kiểu chuẩn TypeScript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Detector = (globalThis as any).BarcodeDetector;

interface QrScannerSheetProps {
  onReceiveToken: (token: string) => void;
  onClose: () => void;
}

export function QrScannerSheet({ onReceiveToken, onClose }: QrScannerSheetProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onReceiveRef = useRef(onReceiveToken);
  onReceiveRef.current = onReceiveToken;
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const lastInvalidAtRef = useRef(0);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let done = false;

    const handleRaw = (raw: string) => {
      if (done) return;
      const token = extractShareTokenFromQr(raw);
      if (token) {
        done = true;
        onReceiveRef.current(token);
      } else {
        const now = Date.now();
        if (now - lastInvalidAtRef.current > 2000) {
          lastInvalidAtRef.current = now;
          toast('Mã QR không phải giáo trình Sổ Tập', 'error');
        }
      }
    };

    (async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Thiết bị này không hỗ trợ mở camera từ trình duyệt.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (done) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();

        if (typeof Detector === 'function') {
          let detector: InstanceType<typeof Detector>;
          try {
            detector = new Detector({ formats: ['qr_code'] });
          } catch {
            detector = new Detector();
          }
          timer = setInterval(async () => {
            if (done || video.readyState < 2) return;
            try {
              const codes = await detector.detect(video);
              if (codes.length && !done) {
                handleRaw(String(codes[0].rawValue));
              }
            } catch {
              // Bỏ qua khung hình lỗi
            }
          }, 250);
        } else {
          const { default: jsQR } = await import('jsqr');
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          timer = setInterval(() => {
            if (done || video.readyState < 2 || !ctx || !video.videoWidth || !video.videoHeight) return;
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
            const w = Math.max(1, Math.round(video.videoWidth * scale));
            const h = Math.max(1, Math.round(video.videoHeight * scale));
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const decoded = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
            if (decoded?.data && !done) {
              handleRaw(decoded.data);
            }
          }, 250);
        }
      } catch {
        setCameraError('Không mở được camera. Bạn có thể dán đường link bên dưới để nhận.');
      }
    })();

    return () => {
      done = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractShareTokenFromQr(manualInput);
    if (!token) {
      toast('Đường link hoặc mã giáo trình không hợp lệ', 'error');
      return;
    }
    onReceiveToken(token);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 id="qr-scanner-title" className="text-lg font-semibold text-stone-900">
            Nhận giáo trình
          </h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
            <TapIcon name="x" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {cameraError ? (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-center text-sm text-stone-600">
              {cameraError}
            </div>
          ) : (
            <div>
              <div className="overflow-hidden rounded-2xl bg-black">
                <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
              </div>
              <p className="mt-2 text-center text-sm text-stone-500">
                Đưa mã QR giáo trình vào giữa khung hình
              </p>
            </div>
          )}

          <form onSubmit={submitManual} className="space-y-2 border-t border-stone-200 pt-3">
            <label htmlFor="manual-program-link" className="label">
              Hoặc dán đường link nhận giáo trình
            </label>
            <div className="flex gap-2">
              <input
                id="manual-program-link"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Dán link .../tap/#/nhan?d=..."
                className="input flex-1 text-sm"
              />
              <button type="submit" className="btn-primary shrink-0 px-4 text-sm">
                Mở
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
