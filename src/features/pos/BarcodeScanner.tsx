import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../ui/Modal';

// BarcodeDetector chưa có trong kiểu dữ liệu chuẩn của TypeScript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Detector = (globalThis as any).BarcodeDetector;

export const scannerSupported = () => typeof Detector === 'function' && !!navigator.mediaDevices?.getUserMedia;

/** Quét mã vạch bằng camera sau. Gọi onDetect một lần rồi đóng. */
export function BarcodeScanner({
  onDetect,
  onClose,
  formats,
  title = 'Quét mã vạch',
  hint = 'Đưa mã vạch vào giữa khung hình',
}: {
  onDetect: (code: string) => void;
  onClose: () => void;
  formats?: string[];
  title?: string;
  hint?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectRef = useRef(onDetect);
  onDetectRef.current = onDetect;
  const [error, setError] = useState('');
  const formatsKey = formats?.join(',') ?? '';

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let done = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (done) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        let detector: InstanceType<typeof Detector>;
        try {
          detector = formatsKey ? new Detector({ formats: formatsKey.split(',') }) : new Detector();
        } catch {
          detector = new Detector();
        }
        timer = setInterval(async () => {
          if (done || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length && !done) {
              done = true;
              onDetectRef.current(String(codes[0].rawValue));
            }
          } catch {
            // khung hình lỗi thì thử khung sau
          }
        }, 250);
      } catch {
        setError('Không mở được camera. Hãy cho phép ứng dụng dùng camera.');
      }
    })();

    return () => {
      done = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [formatsKey]);

  return (
    <Modal title={title} onClose={onClose}>
      {error ? (
        <p className="py-8 text-center text-red-600">{error}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
        </div>
      )}
      <p className="mt-3 text-center text-sm text-stone-500">{hint}</p>
    </Modal>
  );
}
