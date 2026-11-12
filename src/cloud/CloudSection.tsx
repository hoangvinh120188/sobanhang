import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { vnd } from '../domain/money';
import { fmtDate, fmtDateTime } from '../domain/util';
import { bankReady, buildVietQR } from '../domain/vietqr';
import { useCart } from '../features/pos/cartStore';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { deleteCloudAccount, loadConfig, logout, refreshMe, useCloud, type CloudConfig, type Me } from './api';
import { uploadCloudBackup } from './cloudBackup';
import { CloudRestore } from './CloudRestore';
import { GoogleButton } from './GoogleButton';

const DAY = 24 * 3600 * 1000;

/** Khối "Sao lưu đám mây" trong trang Sao lưu: đăng nhập, trạng thái gói, sao lưu, lấy lại, gia hạn. */
export function CloudSection() {
  const { config, me, signedIn, lastCloudBackupAt } = useCloud();
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [renewing, setRenewing] = useState(false);

  useEffect(() => {
    void loadConfig();
    void refreshMe();
  }, []);

  // Máy chủ chưa bật đám mây (hoặc đang chạy bản chỉ có trang tĩnh): không hiện gì để khỏi rối
  if (!config?.googleClientId) {
    return config === null && signedIn ? (
      <div className="card p-4 text-sm text-stone-500">Đang không có mạng nên chưa kết nối được sao lưu đám mây.</div>
    ) : null;
  }

  const backupNow = async () => {
    setBusy(true);
    try {
      await uploadCloudBackup();
      toast('Đã sao lưu lên đám mây');
    } catch (e) {
      toastError(e);
      void refreshMe();
    } finally {
      setBusy(false);
    }
  };

  const removeAccount = async () => {
    const ok = await confirmDialog({
      title: 'Xóa tài khoản đám mây?',
      message: 'Mọi bản sao lưu trên đám mây sẽ bị xóa vĩnh viễn. Dữ liệu trên máy này vẫn giữ nguyên.',
      okText: 'Xóa hết',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteCloudAccount();
      toast('Đã xóa tài khoản đám mây');
    } catch (e) {
      toastError(e);
    }
  };

  if (!signedIn || !me) {
    return (
      <div className="card border-brand-200 bg-brand-50 p-4">
        <h2 className="flex items-center gap-2 font-semibold text-brand-800">
          <Icon name="download" /> Sao lưu đám mây tự động
        </h2>
        <p className="mt-1 text-stone-700">
          Mỗi ngày app tự cất một bản lên mạng. Mất máy, hỏng máy thì đăng nhập máy mới là lấy lại được.
        </p>
        <p className="mt-2 text-sm text-stone-600">
          Dùng thử miễn phí {config.trialDays} ngày, sau đó {vnd(config.priceMonth)}/tháng hoặc {vnd(config.priceYear)}/năm.
          Bán hàng và sao lưu bằng file vẫn miễn phí mãi mãi.
        </p>
        <div className="mt-3">
          {signedIn ? (
            <p className="text-sm text-stone-500">Đang kết nối...</p>
          ) : (
            <GoogleButton clientId={config.googleClientId} />
          )}
        </div>
        <button className="mt-3 w-full text-center text-sm font-semibold text-brand-700 underline" onClick={() => setRestoring(true)}>
          Đã có tài khoản? Lấy lại dữ liệu từ đám mây
        </button>
        {restoring && <CloudRestore onClose={() => setRestoring(false)} onRestored={() => useCart.getState().clear()} />}
      </div>
    );
  }

  const daysLeft = Math.ceil((me.activeUntil - Date.now()) / DAY);
  const onTrial = me.active && me.paidUntil < me.trialEndsAt;

  return (
    <div className="card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon name="download" /> Sao lưu đám mây
      </h2>
      <p className="mt-1 truncate text-sm text-stone-500">{me.email}</p>

      <div className={`mt-3 rounded-xl p-3 ${!me.active ? 'bg-red-50 text-red-800' : daysLeft <= 7 ? 'bg-amber-100 text-amber-900' : 'bg-brand-50 text-brand-800'}`}>
        <div className="font-semibold">
          {!me.active
            ? 'Gói đã hết hạn, app không tự sao lưu nữa'
            : `${onTrial ? 'Đang dùng thử' : 'Đang hoạt động'}, còn ${daysLeft} ngày (đến ${fmtDate(me.activeUntil)})`}
        </div>
        {!me.active && <div className="text-sm">Các bản đã sao lưu vẫn lấy lại được. Dữ liệu trên máy không ảnh hưởng.</div>}
      </div>

      <p className="mt-3 text-sm text-stone-500">
        Lần sao lưu lên mây gần nhất:{' '}
        <b className="text-stone-800">{lastCloudBackupAt ? fmtDateTime(lastCloudBackupAt) : 'chưa có'}</b>
        {me.active && '. App tự sao lưu mỗi ngày khi có mạng.'}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        {me.active && (
          <button className="btn-primary" disabled={busy} onClick={backupNow}>
            {busy ? 'Đang sao lưu...' : 'Sao lưu lên mây ngay'}
          </button>
        )}
        {(!me.active || daysLeft <= 14) && (
          <button className={me.active ? 'btn-outline' : 'btn-primary'} onClick={() => setRenewing(true)}>
            Gia hạn
          </button>
        )}
        <button className="btn-outline" onClick={() => setRestoring(true)}>
          Lấy lại từ đám mây
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {me.active && daysLeft > 14 && (
          <button className="font-semibold text-brand-700 underline" onClick={() => setRenewing(true)}>
            Gia hạn sớm
          </button>
        )}
        {me.isAdmin && (
          <Link to="/admin" className="font-semibold text-brand-700 underline">
            Quản trị
          </Link>
        )}
        <button className="text-stone-500 underline" onClick={logout}>
          Đăng xuất
        </button>
        <button className="text-stone-500 underline" onClick={removeAccount}>
          Xóa tài khoản đám mây
        </button>
      </div>

      {restoring && <CloudRestore onClose={() => setRestoring(false)} onRestored={() => useCart.getState().clear()} />}
      {renewing && <RenewModal config={config} me={me} onClose={() => (setRenewing(false), void refreshMe())} />}
    </div>
  );
}

function RenewModal({ config, me, onClose }: { config: CloudConfig; me: Me; onClose: () => void }) {
  const [plan, setPlan] = useState<'month' | 'year'>('year');
  const [qr, setQr] = useState('');
  const amount = plan === 'year' ? config.priceYear : config.priceMonth;
  const saved = config.priceMonth * 12 - config.priceYear;
  const ready = bankReady(config.pay);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const payload = buildVietQR({ bin: config.pay.bin, accountNo: config.pay.accountNo, amount, memo: me.payCode });
    QRCode.toDataURL(payload, { width: 560, margin: 1 }).then((url) => alive && setQr(url), toastError);
    return () => {
      alive = false;
    };
  }, [ready, config, amount, me.payCode]);

  return (
    <Modal title="Gia hạn sao lưu đám mây" onClose={onClose}>
      <div className="flex gap-2">
        {(['year', 'month'] as const).map((p) => (
          <button
            key={p}
            aria-pressed={plan === p}
            onClick={() => setPlan(p)}
            className={`flex-1 rounded-2xl border-2 p-3 text-left ${plan === p ? 'border-brand-600 bg-brand-50' : 'border-stone-200'}`}
          >
            <span className="block font-semibold">{p === 'year' ? '1 năm' : '1 tháng'}</span>
            <span className="block text-lg font-semibold tabular-nums">{vnd(p === 'year' ? config.priceYear : config.priceMonth)}</span>
            {p === 'year' && saved > 0 && <span className="block text-sm text-brand-700">Tiết kiệm {vnd(saved)}</span>}
          </button>
        ))}
      </div>

      {ready ? (
        <div className="mt-4 text-center">
          {qr && <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-60 max-w-full rounded-xl" />}
          <div className="mt-2 font-semibold">{config.pay.accountName}</div>
          <div className="text-sm text-stone-600">STK {config.pay.accountNo}</div>
          <div className="mt-2 rounded-xl bg-stone-100 p-3">
            <div className="text-sm text-stone-500">Nội dung chuyển khoản (ghi đúng để được kích hoạt)</div>
            <div className="text-2xl font-semibold tracking-wider">{me.payCode}</div>
          </div>
          <p className="mt-3 text-sm text-stone-600">
            Quét mã bằng app ngân hàng. Sau khi nhận được tiền, gói sẽ được kích hoạt trong vòng 24 giờ.
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-stone-100 p-4 text-stone-600">
          Chưa có thông tin chuyển khoản. Hãy liên hệ người cung cấp ứng dụng và báo mã <b>{me.payCode}</b>.
        </p>
      )}
    </Modal>
  );
}
