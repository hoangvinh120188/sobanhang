import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isValidBackupPassword } from '../backup/crypto';
import { vnd } from '../domain/money';
import { PinPad } from '../features/auth/PinPad';
import { checkPin, clearFails, failState, getFails, hasPin, registerFail, saveFails } from '../features/auth/pin';
import { db } from '../db/schema';
import { fmtDate, fmtDateTime } from '../domain/util';
import { bankReady, buildVietQR } from '../domain/vietqr';
import { useCart } from '../features/pos/cartStore';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { setBackupPassword, useBackupKey } from './backupKey';
import { deleteCloudAccount, loadConfig, logout, refreshMe, useCloud, type CloudConfig, type Me } from './api';
import { uploadCloudBackup } from './cloudBackup';
import { CloudRestore } from './CloudRestore';
import { GoogleButton } from './GoogleButton';
import { PasswordInput } from './PasswordInput';

const DAY = 24 * 3600 * 1000;

/** Khối "Sao lưu đám mây" trong trang Sao lưu: đăng nhập, trạng thái gói, sao lưu, lấy lại, gia hạn. */
export function CloudSection() {
  const { config, me, signedIn, session, lastCloudBackupAt } = useCloud();
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [settingPw, setSettingPw] = useState(false);
  const [askingPin, setAskingPin] = useState(false);
  const hasKey = useBackupKey((s) => s.has);

  useEffect(() => {
    void loadConfig();
    void refreshMe();
  }, []);

  // Máy chủ chưa bật đám mây (hoặc đang chạy bản chỉ có trang tĩnh): không hiện gì để khỏi rối
  if (!config?.googleClientId) {
    return config === null && session ? (
      <div className="card p-4 text-sm text-stone-500">Đang không có mạng nên chưa kết nối được sao lưu đám mây.</div>
    ) : null;
  }

  const backupNow = async () => {
    // Máy mới chưa có đơn: đẩy lên sẽ thay các bản tốt trên mạng bằng bản trống
    if ((await db.orders.count()) === 0) {
      const ok = await confirmDialog({
        title: 'Máy này chưa có đơn nào',
        message:
          'Nếu bạn đã từng sao lưu ở máy khác, hãy bấm "Lấy lại từ đám mây" trước. Sao lưu bây giờ có thể xóa các bản cũ chưa khóa trên mạng.',
        okText: 'Vẫn sao lưu',
        danger: true,
      });
      if (!ok) return;
    }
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

  const warnThenSet = async () => {
    const ok = await confirmDialog({
      title: 'Đặt mật khẩu sao lưu mới?',
      message: 'Các bản đã sao lưu trước đây vẫn cần mật khẩu cũ để mở. Từ giờ app sao lưu bằng mật khẩu mới.',
      okText: 'Tiếp tục',
    });
    if (ok) setSettingPw(true);
  };

  const changePassword = () => (hasPin() ? setAskingPin(true) : void warnThenSet());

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

  if (!session || !me) {
    return (
      <div className="card p-4">
        <h2 className="flex items-center gap-2 font-medium text-stone-900">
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
          {session ? (
            <p className="text-sm text-stone-500">Đang kết nối...</p>
          ) : (
            <>
              {signedIn && (
                <p className="mb-3 rounded-xl bg-amber-100 p-3 text-sm font-medium text-amber-900">
                  Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục sao lưu tự động.
                </p>
              )}
              <GoogleButton clientId={config.googleClientId} />
            </>
          )}
        </div>
        <button className="btn-ghost mt-3 w-full" onClick={() => setRestoring(true)}>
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
      <h2 className="flex items-center gap-2 font-medium text-stone-900">
        <Icon name="download" /> Sao lưu đám mây
      </h2>
      <p className="mt-1 truncate text-sm text-stone-500">{me.email}</p>

      <div className={`mt-3 rounded-xl p-3 ${!me.active ? 'bg-red-50 text-red-800' : daysLeft <= 7 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-900'}`}>
        <div className="font-medium">
          {!me.active
            ? 'Gói đã hết hạn, app không tự sao lưu nữa'
            : `${onTrial ? 'Đang dùng thử' : 'Đang hoạt động'}, còn ${daysLeft} ngày (đến ${fmtDate(me.activeUntil)})`}
        </div>
        {!me.active && <div className="text-sm">Các bản đã sao lưu vẫn lấy lại được. Dữ liệu trên máy không ảnh hưởng.</div>}
      </div>

      <p className="mt-3 text-sm text-stone-500">
        Lần sao lưu lên mây gần nhất:{' '}
        <span className="font-medium text-stone-800">{lastCloudBackupAt ? fmtDateTime(lastCloudBackupAt) : 'chưa có'}</span>
        {me.active && '. App tự sao lưu mỗi ngày khi có mạng.'}
      </p>

      {hasKey ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-stone-100 p-3">
          <p className="min-w-0 flex-1 text-sm font-medium text-stone-800">Đã khóa bằng mật khẩu sao lưu</p>
          <button className="btn-secondary shrink-0" onClick={changePassword}>
            Đặt mật khẩu mới
          </button>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-3">
          <h3 className="font-medium text-amber-900">Đặt mật khẩu sao lưu</h3>
          <p className="mt-1 text-sm text-amber-900">
            Bản sao lưu trên mạng được khóa bằng mật khẩu này. Quên mật khẩu thì không ai lấy lại được bản trên mạng (dữ liệu trên máy vẫn còn).
          </p>
          <button className="btn-primary mt-3 w-full" onClick={() => setSettingPw(true)}>
            Đặt mật khẩu
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        {me.active && hasKey && (
          <button className="btn-primary" disabled={busy} onClick={backupNow}>
            {busy ? 'Đang sao lưu...' : 'Sao lưu lên mây ngay'}
          </button>
        )}
        {(!me.active || daysLeft <= 14) && (
          <button className={!me.active && hasKey ? 'btn-primary' : 'btn-secondary'} onClick={() => setRenewing(true)}>
            Gia hạn
          </button>
        )}
        <button className="btn-secondary" onClick={() => setRestoring(true)}>
          Lấy lại từ đám mây
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {me.active && daysLeft > 14 && (
          <button className="inline-flex min-h-11 items-center font-medium text-stone-700 underline" onClick={() => setRenewing(true)}>
            Gia hạn sớm
          </button>
        )}
        {me.isAdmin && (
          <Link to="/admin" className="inline-flex min-h-11 items-center font-medium text-stone-700 underline">
            Quản trị
          </Link>
        )}
        <button className="inline-flex min-h-11 items-center text-stone-500 underline" onClick={logout}>
          Đăng xuất
        </button>
        <button className="inline-flex min-h-11 items-center text-stone-500 underline" onClick={removeAccount}>
          Xóa tài khoản đám mây
        </button>
      </div>

      {restoring && <CloudRestore onClose={() => setRestoring(false)} onRestored={() => useCart.getState().clear()} />}
      {settingPw && <SetPasswordModal onClose={() => setSettingPw(false)} />}
      {askingPin && (
        <PinGateModal
          onClose={() => setAskingPin(false)}
          onPassed={() => {
            setAskingPin(false);
            void warnThenSet();
          }}
        />
      )}
      {renewing && <RenewModal config={config} me={me} onClose={() => (setRenewing(false), void refreshMe())} />}
    </div>
  );
}

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={`flex items-center gap-2 text-sm ${ok ? 'font-medium text-stone-900' : 'text-stone-500'}`}>
      <span className="flex h-5 w-5 shrink-0 items-center justify-center">{ok ? <Icon name="check" /> : <span className="h-1.5 w-1.5 rounded-full bg-stone-400" />}</span>
      {children}
    </li>
  );
}

/** Đặt mật khẩu sao lưu: chỉ lưu chìa khóa ra từ mật khẩu, không lưu chính mật khẩu. */
function SetPasswordModal({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [saving, setSaving] = useState(false);
  const np = pw.normalize('NFC');
  const rules = {
    len: [...np].length >= 6 && np === np.trim(),
    upper: /\p{Lu}/u.test(np),
    special: /[^\p{L}\p{N}\s]/u.test(np),
  };
  const ok = isValidBackupPassword(pw) === null && pw === again;

  const save = async () => {
    setSaving(true);
    try {
      await setBackupPassword(pw);
      toast('Đã đặt mật khẩu sao lưu');
      onClose();
    } catch (e) {
      toastError(e);
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Mật khẩu sao lưu"
      onClose={() => !saving && onClose()}
      footer={
        <button className="btn-primary w-full" disabled={!ok || saving} onClick={() => void save()}>
          {saving ? 'Đang lưu...' : 'Lưu mật khẩu'}
        </button>
      }
    >
      <p className="text-sm text-stone-600">
        Hãy nhớ hoặc chép mật khẩu ra giấy. Quên mật khẩu thì không ai lấy lại được bản trên mạng.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <PasswordInput value={pw} onChange={setPw} placeholder="Mật khẩu" autoFocus />
        <PasswordInput value={again} onChange={setAgain} placeholder="Nhập lại mật khẩu" />
      </div>
      <ul className="mt-3 flex flex-col gap-1">
        <Rule ok={rules.len}>Ít nhất 6 ký tự, không có khoảng trắng đầu/cuối</Rule>
        <Rule ok={rules.upper}>Có ít nhất 1 chữ viết hoa</Rule>
        <Rule ok={rules.special}>Có ít nhất 1 ký tự đặc biệt (ví dụ @ # ! $)</Rule>
        <Rule ok={pw !== '' && pw === again}>Hai ô nhập giống nhau</Rule>
      </ul>
    </Modal>
  );
}

/** Hỏi mã PIN trước khi đổi mật khẩu; dùng chung bộ đếm sai với màn khóa. */
function PinGateModal({ onClose, onPassed }: { onClose: () => void; onPassed: () => void }) {
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(0);
  const [checking, setChecking] = useState(false);

  const submit = async (value: string) => {
    const state = failState(getFails(), Date.now());
    if (state.locked) {
      setPin('');
      toast(`Sai quá nhiều lần, chờ ${state.waitSeconds} giây rồi thử lại`);
      return;
    }
    setChecking(true);
    const ok = await checkPin(value);
    setChecking(false);
    if (ok) {
      clearFails();
      onPassed();
    } else {
      saveFails(registerFail(getFails(), Date.now()));
      setWrong((n) => n + 1);
      setPin('');
    }
  };

  return (
    <Modal title="Nhập mã PIN" onClose={onClose}>
      <div className="flex flex-col items-center">
        <p className="text-center text-stone-600">Nhập mã PIN để đặt mật khẩu sao lưu mới.</p>
        {wrong > 0 && <p className="mt-1 text-sm font-medium text-red-600">Mã PIN chưa đúng, thử lại nhé</p>}
        <PinPad value={pin} onChange={setPin} onComplete={(v) => void submit(v)} disabled={checking} error={wrong > 0} shakeKey={wrong} />
      </div>
    </Modal>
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
      <div className="flex gap-3">
        {(['year', 'month'] as const).map((p) => (
          <button
            key={p}
            aria-pressed={plan === p}
            onClick={() => setPlan(p)}
            className={`flex-1 rounded-2xl border-2 p-3 text-left transition-colors duration-150 ${plan === p ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
          >
            <span className="block font-medium text-stone-900">{p === 'year' ? '1 năm' : '1 tháng'}</span>
            <span className="block text-lg font-semibold text-stone-900 tabular-nums">{vnd(p === 'year' ? config.priceYear : config.priceMonth)}</span>
            {p === 'year' && saved > 0 && (
              <span className={`block text-sm ${plan === p ? 'text-brand-700' : 'text-stone-600'}`}>
                Tiết kiệm {vnd(saved)}
              </span>
            )}
          </button>
        ))}
      </div>

      {ready ? (
        <div className="mt-4 text-center">
          {qr && <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-60 max-w-full rounded-xl" />}
          <div className="mt-2 font-medium text-stone-900">{config.pay.accountName}</div>
          <div className="text-sm text-stone-600">STK {config.pay.accountNo}</div>
          <div className="mt-2 rounded-xl bg-stone-100 p-3">
            <div className="text-sm text-stone-500">Nội dung chuyển khoản (ghi đúng để được kích hoạt)</div>
            <div className="text-2xl font-semibold text-stone-900 tabular-nums">{me.payCode}</div>
          </div>
          <p className="mt-3 text-sm text-stone-600">
            Quét mã bằng app ngân hàng. Sau khi nhận được tiền, gói sẽ được kích hoạt trong vòng 24 giờ.
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-stone-100 p-4 text-stone-600">
          Chưa có thông tin chuyển khoản. Hãy liên hệ người cung cấp ứng dụng và báo mã{' '}
          <span className="font-medium text-stone-900">{me.payCode}</span>.
        </p>
      )}
    </Modal>
  );
}
