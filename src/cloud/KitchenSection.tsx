import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { saveSettings, useSettings } from '../db/hooks';
import { fmtDateTime } from '../domain/util';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Toggle } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import {
  kitchenPair,
  listKitchenDevices,
  loadConfig,
  refreshMe,
  removeKitchenDevice,
  useCloud,
  type KitchenDevice,
  type KitchenPairing,
} from './api';
import { startKitchenLink, stopKitchenLink, useKitchenLink, type KitchenLinkStatus } from './kitchenLink';

function statusInfo(status: KitchenLinkStatus): { text: string; dot: string; textCls: string } {
  if (status === 'online') {
    return { text: 'Đã nối', dot: 'bg-emerald-600', textCls: 'text-emerald-700' };
  }
  if (status === 'expired') {
    return { text: 'Gói đã hết hạn', dot: 'bg-red-600', textCls: 'text-red-700' };
  }
  if (status === 'error') {
    return { text: 'Mất nối, cần kiểm tra tài khoản', dot: 'bg-red-600', textCls: 'text-red-700' };
  }
  return { text: 'Mất nối, đang nối lại', dot: 'bg-stone-400', textCls: 'text-stone-600' };
}

function fmtCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Khối "Màn hình làm món" trong Cài đặt: bật/tắt, trạng thái kết nối, thêm máy bằng QR, gỡ máy. */
export function KitchenSection() {
  const s = useSettings();
  const { me, session } = useCloud();
  const linkStatus = useKitchenLink((x) => x.status);

  const [checkingMe, setCheckingMe] = useState(() => session && !me);
  const [devices, setDevices] = useState<KitchenDevice[] | null>(null);
  const [devicesErr, setDevicesErr] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairing, setPairing] = useState<KitchenPairing | null>(null);

  useEffect(() => {
    void loadConfig();
    if (!session) {
      setCheckingMe(false);
      return;
    }
    let alive = true;
    void refreshMe().finally(() => {
      if (alive) setCheckingMe(false);
    });
    return () => {
      alive = false;
    };
  }, [session]);

  const loadDevices = useCallback(async () => {
    if (!session || !me?.active) return;
    setDevicesErr('');
    try {
      setDevices(await listKitchenDevices());
    } catch (e) {
      setDevicesErr(e instanceof Error ? e.message : 'Chưa tải được danh sách máy');
    }
  }, [session, me?.active]);

  useEffect(() => {
    if (session && me?.active) {
      void loadDevices();
    } else {
      setDevices(null);
      setDevicesErr('');
    }
  }, [session, me?.active, loadDevices]);

  const toggleKitchen = async (next: boolean) => {
    await saveSettings({ kitchenScreen: next });
    if (next) void startKitchenLink();
    else stopKitchenLink();
  };

  const createPairing = async () => {
    if (pairingBusy) return;
    setPairingBusy(true);
    try {
      const p = await kitchenPair(s.shopName);
      setPairing(p);
    } catch (e) {
      toastError(e);
    } finally {
      setPairingBusy(false);
    }
  };

  const removeDevice = async (d: KitchenDevice) => {
    const ok = await confirmDialog({
      title: `Gỡ máy “${d.name}”?`,
      message: 'Máy này sẽ ngắt kết nối và không nhận phiếu nữa.',
      okText: 'Gỡ',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeKitchenDevice(d.id);
      setDevices((cur) => (cur ? cur.filter((x) => x.id !== d.id) : cur));
      toast(`Đã gỡ máy “${d.name}”`);
    } catch (e) {
      toastError(e);
    }
  };

  const retryCheck = () => {
    setCheckingMe(true);
    void refreshMe().finally(() => setCheckingMe(false));
  };

  const st = statusInfo(linkStatus);

  // Chưa đăng nhập hoặc gói hết hạn
  if (!session || (me && !me.active)) {
    return (
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="font-medium text-stone-900">Màn hình làm món</h2>
        {s.kitchenScreen && (
          <Toggle
            label="Màn hình làm món"
            hint="Đang bật trên máy này"
            checked={!!s.kitchenScreen}
            onChange={(v) => void toggleKitchen(v)}
          />
        )}
        <p className="text-sm text-stone-600">Cần gói sao lưu đám mây để dùng màn hình làm món</p>
        {s.kitchenScreen && linkStatus === 'expired' && (
          <div className="flex items-center gap-2 text-sm font-medium text-red-700">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
            <span>Gói đã hết hạn</span>
          </div>
        )}
        <Link to="/tai-khoan" className="btn-secondary w-full">
          Xem tài khoản & gói
        </Link>
      </section>
    );
  }

  // Đã có phiên nhưng chưa tải được thông tin gói (đang kiểm tra hoặc mất mạng)
  if (!me) {
    return (
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="font-medium text-stone-900">Màn hình làm món</h2>
        {s.kitchenScreen && (
          <>
            <Toggle
              label="Màn hình làm món"
              hint="Gửi đơn sang máy người làm món (không hiện giá)"
              checked={!!s.kitchenScreen}
              onChange={(v) => void toggleKitchen(v)}
            />
            <div className={`flex items-center gap-2 text-sm font-medium ${st.textCls}`}>
              <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
              <span>{st.text}</span>
            </div>
          </>
        )}
        {checkingMe ? (
          <p className="text-sm text-stone-500">Đang kiểm tra gói đám mây...</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-stone-500">Không kết nối được máy chủ để kiểm tra gói đám mây.</p>
            <button type="button" className="btn-secondary w-full" onClick={retryCheck}>
              Thử lại
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="font-medium text-stone-900">Màn hình làm món</h2>
      <Toggle
        label="Màn hình làm món"
        hint="Gửi đơn sang máy người làm món (không hiện giá)"
        checked={!!s.kitchenScreen}
        onChange={(v) => void toggleKitchen(v)}
      />

      {s.kitchenScreen && (
        <div className={`flex items-center gap-2 rounded-xl bg-stone-100 px-3 py-2 text-sm font-medium ${st.textCls}`}>
          <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
          <span>{st.text}</span>
        </div>
      )}

      <button type="button" className="btn-secondary w-full" disabled={pairingBusy} onClick={() => void createPairing()}>
        {pairingBusy ? 'Đang tạo mã...' : 'Thêm máy làm món'}
      </button>

      <div>
        <div className="label flex items-center justify-between gap-2">
          <span>Máy làm món đã ghép</span>
          {devices && <span className="tabular-nums">{devices.length}/5 máy</span>}
        </div>
        {devicesErr ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 p-3 text-sm text-stone-600">
            <span className="min-w-0 flex-1 break-words">{devicesErr}</span>
            <button type="button" className="btn-secondary min-h-11 shrink-0 px-3 text-sm" onClick={() => void loadDevices()}>
              Thử lại
            </button>
          </div>
        ) : devices === null ? (
          <p className="text-sm text-stone-500">Đang tải danh sách máy...</p>
        ) : devices.length === 0 ? (
          <p className="text-sm text-stone-500">Chưa có máy làm món nào.</p>
        ) : (
          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {devices.map((d) => (
              <div key={d.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-stone-900">{d.name}</div>
                  <div className="truncate text-xs text-stone-500">
                    {d.lastSeenAt ? `Nối gần nhất: ${fmtDateTime(d.lastSeenAt)}` : 'Chưa nối'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary min-h-11 shrink-0 px-3 text-sm text-red-600"
                  onClick={() => void removeDevice(d)}
                >
                  Gỡ
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {pairing && (
        <PairModal
          pairing={pairing}
          busy={pairingBusy}
          onRenew={() => void createPairing()}
          onClose={() => {
            setPairing(null);
            void loadDevices();
          }}
        />
      )}
    </section>
  );
}

function PairModal({
  pairing,
  busy,
  onRenew,
  onClose,
}: {
  pairing: KitchenPairing;
  busy: boolean;
  onRenew: () => void;
  onClose: () => void;
}) {
  const [qr, setQr] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const joinUrl = `${location.origin}${location.pathname}#/lam-mon/vao?ma=${pairing.code}`;

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(joinUrl, { width: 560, margin: 1 }).then((url) => alive && setQr(url), toastError);
    return () => {
      alive = false;
    };
  }, [joinUrl]);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [pairing.expiresAt]);

  const leftSec = Math.max(0, Math.ceil((pairing.expiresAt - now) / 1000));

  return (
    <Modal
      title="Thêm máy làm món"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          {leftSec === 0 && (
            <button type="button" className="btn-secondary flex-1" disabled={busy} onClick={onRenew}>
              {busy ? 'Đang tạo...' : 'Tạo mã mới'}
            </button>
          )}
          <button type="button" className="btn-primary flex-1" onClick={onClose}>
            Xong
          </button>
        </div>
      }
    >
      <div className="text-center">
        {qr ? (
          <img src={qr} alt="Mã QR ghép máy làm món" className="mx-auto w-60 max-w-full rounded-xl" />
        ) : (
          <div className="mx-auto flex h-60 w-60 max-w-full items-center justify-center rounded-xl bg-stone-100 text-stone-500">
            Đang tạo mã QR...
          </div>
        )}
        <div className="mt-3 rounded-xl bg-stone-100 p-3">
          <div className="text-xs text-stone-500">Mã ghép máy</div>
          <div className="mt-0.5 text-3xl font-semibold tracking-widest text-stone-900 tabular-nums">
            {pairing.code}
          </div>
          <div className={`mt-1 text-sm font-medium tabular-nums ${leftSec > 0 ? 'text-stone-600' : 'text-red-600'}`}>
            {leftSec > 0 ? `Còn hiệu lực ${fmtCountdown(leftSec)}` : 'Mã đã hết hạn'}
          </div>
        </div>
        <p className="mt-3 text-sm font-medium text-stone-700">Mở camera máy kia quét mã này</p>
      </div>
    </Modal>
  );
}
