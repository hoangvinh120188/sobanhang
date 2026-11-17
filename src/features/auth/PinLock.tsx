import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../../cloud/api';
import { confirmDialog } from '../../ui/dialogs';
import { checkPin, clearFails, clearPin, failState, getFails, registerFail, saveFails, touchActive } from './pin';
import { PinPad } from './PinPad';

interface PinLockProps {
  shopName?: string;
  title?: string;
  onUnlock: () => void;
  onCancel?: () => void;
  fullScreen?: boolean;
}

export function PinLock({
  shopName,
  title = 'Nhập mã PIN',
  onUnlock,
  onCancel,
  fullScreen = true,
}: PinLockProps) {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [fails, setFails] = useState(() => getFails());
  const [now, setNow] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);
  const [wrongMsg, setWrongMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const state = failState(fails, now);

  useEffect(() => {
    if (!state.locked) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [state.locked]);

  const handleChange = (next: string) => {
    setPin(next);
    if (wrongMsg) setWrongMsg('');
  };

  const handleComplete = async (entered: string) => {
    const t = Date.now();
    setNow(t);
    const current = failState(getFails(), t);
    if (current.locked) {
      setFails(getFails());
      setPin('');
      return;
    }

    setChecking(true);
    const ok = await checkPin(entered);
    setChecking(false);

    if (ok) {
      clearFails();
      touchActive(Date.now());
      onUnlock();
      return;
    }

    const failNow = Date.now();
    const nextFails = registerFail(getFails(), failNow);
    saveFails(nextFails);
    const nextState = failState(nextFails, failNow);
    setFails(nextFails);
    setNow(failNow);
    setPin('');
    setShakeKey((k) => k + 1);
    setWrongMsg(nextState.locked ? '' : `Sai mã PIN, còn ${nextState.remaining} lần thử`);
  };

  const onForgot = async () => {
    const ok = await confirmDialog({
      title: 'Quên mã PIN?',
      message: 'Đăng nhập Google lại để đặt mã mới? Dữ liệu bán hàng vẫn giữ nguyên. Cần có mạng.',
      okText: 'Đăng nhập lại',
    });
    if (!ok) return;
    clearPin();
    logout();
    navigate('/dang-nhap', { replace: true });
  };

  const statusText = state.locked ? `Thử lại sau ${state.waitSeconds} giây` : wrongMsg;

  return (
    <div
      className={`${
        fullScreen ? 'fixed inset-0 z-[55]' : 'h-full'
      } overflow-y-auto bg-stone-100 px-4 py-6 text-stone-900`}
    >
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col items-center justify-center text-center">
        {shopName && <p className="max-w-full truncate text-sm font-medium text-stone-500">{shopName}</p>}
        <h1 className="mt-1 text-2xl font-semibold">{title}</h1>

        <div className="mt-2 min-h-6 text-sm font-medium text-red-600" role="alert">
          {statusText}
        </div>

        <div className="mt-2 flex w-full justify-center">
          <PinPad
            value={pin}
            onChange={handleChange}
            onComplete={handleComplete}
            disabled={checking || state.locked}
            error={!!wrongMsg || state.locked}
            shakeKey={shakeKey}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {onCancel && (
            <button type="button" className="btn-outline min-w-28" onClick={onCancel}>
              Hủy
            </button>
          )}
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-brand-700 underline"
            onClick={onForgot}
          >
            Quên mã PIN?
          </button>
        </div>
      </div>
    </div>
  );
}
