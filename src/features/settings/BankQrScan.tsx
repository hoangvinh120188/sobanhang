import { useEffect, useRef, useState } from 'react';
import { BANKS } from '../../domain/vietqr';
import { parseBankQR, type ParsedBankQR } from '../../domain/vietqrParse';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { BarcodeScanner, scannerSupported } from '../pos/BarcodeScanner';

// BarcodeDetector chưa có trong kiểu dữ liệu chuẩn của TypeScript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Detector = (globalThis as any).BarcodeDetector;

const MAX_IMAGE_SIDE = 1200;
const INVALID_QR_MSG = 'Không đọc được mã QR ngân hàng. Hãy chụp rõ mã QR Nhận tiền trong app ngân hàng';

export interface PickedBankQR {
  bin: string;
  accountNo: string;
  reference?: string;
}

function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (!img.width || !img.height) reject(new Error('Ảnh không hợp lệ'));
      else resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh'));
    };
    img.src = url;
  });
}

async function decodeBankQrFromFile(file: File): Promise<ParsedBankQR | null> {
  const img = await loadImageFile(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  if (typeof Detector === 'function') {
    try {
      const detector = new Detector({ formats: ['qr_code'] });
      const codes = await detector.detect(canvas);
      for (const item of codes) {
        const parsed = parseBankQR(String(item.rawValue));
        if (parsed) return parsed;
      }
    } catch {
      // Máy không hỗ trợ BarcodeDetector cho canvas hoặc lỗi giải mã: chuyển sang jsQR
    }
  }

  const { default: jsQR } = await import('jsqr');
  const imageData = ctx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
  return decoded ? parseBankQR(decoded.data) : null;
}

/** Hộp thoại quét hoặc chọn ảnh mã QR nhận tiền của ngân hàng / MoMo. */
export function BankQrScan({
  onPick,
  onClose,
}: {
  onPick: (bank: PickedBankQR) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<ParsedBankQR | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const aliveRef = useRef(true);
  const canScanCamera = scannerSupported();

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const result = await decodeBankQrFromFile(file);
      if (!aliveRef.current) return;
      if (result) {
        setPicked(result);
      } else {
        setPicked(null);
        setError(INVALID_QR_MSG);
      }
    } catch {
      if (!aliveRef.current) return;
      setPicked(null);
      setError(INVALID_QR_MSG);
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  };

  const handleCameraDetect = (raw: string) => {
    setCameraOpen(false);
    const result = parseBankQR(raw);
    if (result) {
      setPicked(result);
      setError('');
    } else {
      setPicked(null);
      setError(INVALID_QR_MSG);
    }
  };

  const bankName = picked ? BANKS.find((b) => b.bin === picked.bin)?.name : undefined;

  return (
    <>
      <Modal
        title="Quét mã QR nhận tiền"
        onClose={() => {
          if (!cameraOpen) onClose();
        }}
        footer={
          picked ? (
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() =>
                onPick({
                  bin: picked.bin,
                  accountNo: picked.accountNo,
                  reference: picked.reference,
                })
              }
            >
              Dùng tài khoản này
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-stone-600">
            Chụp ảnh màn hình mã QR Nhận tiền trong app ngân hàng hoặc MoMo rồi chọn ảnh ở đây.
          </p>

          <div className="flex flex-col gap-2">
            <label
              className={`${picked ? 'btn-secondary' : 'btn-primary'} w-full cursor-pointer focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2 ${busy ? 'pointer-events-none opacity-40' : ''}`}
            >
              {busy ? 'Đang đọc mã QR…' : 'Chọn ảnh mã QR'}
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFile(file);
                }}
              />
            </label>

            {canScanCamera && (
              <button
                type="button"
                className="btn-secondary w-full"
                disabled={busy}
                onClick={() => setCameraOpen(true)}
              >
                <Icon name="scan" size={20} /> Mở camera
              </button>
            )}
          </div>

          {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-600">{error}</p>}

          {picked && (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <p className="font-medium text-stone-900">
                Ngân hàng: {bankName ?? `Mã BIN ${picked.bin}`} · Số tài khoản:{' '}
                <span className="tabular-nums">{picked.accountNo}</span>
              </p>
              {!bankName && (
                <p className="mt-1 text-sm text-stone-500">
                  Ngân hàng chưa có trong danh sách, app sẽ tự điền mã BIN.
                </p>
              )}
            </div>
          )}
        </div>
      </Modal>

      {cameraOpen && (
        <BarcodeScanner
          formats={['qr_code']}
          title="Quét mã QR nhận tiền"
          hint="Đưa mã QR vào giữa khung hình"
          onClose={() => setCameraOpen(false)}
          onDetect={handleCameraDetect}
        />
      )}
    </>
  );
}
