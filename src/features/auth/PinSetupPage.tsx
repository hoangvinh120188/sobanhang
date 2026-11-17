import { useState } from 'react';
import { toast, toastError } from '../../ui/dialogs';
import { setPin, touchActive } from './pin';
import { PinPad } from './PinPad';

interface PinSetupPageProps {
  mode?: 'create' | 'change';
  onDone: () => void;
  onCancel?: () => void;
}

export function PinSetupPage({ mode = 'create', onDone, onCancel }: PinSetupPageProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const handleChange = (next: string) => {
    setPinInput(next);
    if (errorMsg) setErrorMsg('');
  };

  const handleComplete = async (entered: string) => {
    if (step === 1) {
      setFirstPin(entered);
      setPinInput('');
      setErrorMsg('');
      setStep(2);
      return;
    }

    if (entered !== firstPin) {
      setStep(1);
      setFirstPin('');
      setPinInput('');
      setErrorMsg('Hai lần nhập không giống nhau, nhập lại từ đầu.');
      setShakeKey((k) => k + 1);
      return;
    }

    setBusy(true);
    try {
      await setPin(entered);
      touchActive(Date.now());
      toast('Đã đặt mã PIN');
      onDone();
    } catch (e) {
      toastError(e);
      setStep(1);
      setFirstPin('');
      setPinInput('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full overflow-y-auto bg-stone-100 px-4 py-6 text-stone-900">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col items-center justify-center text-center">
        <h1 className="text-2xl font-semibold">{step === 1 ? 'Đặt mã PIN' : 'Nhập lại mã PIN'}</h1>
        <p className="mt-2 min-h-10 text-sm text-stone-600">
          {step === 1
            ? 'Mã 4 số để mở app trên máy này. Đừng dùng 1234 hay ngày sinh.'
            : 'Nhập lại 4 số vừa chọn để xác nhận.'}
        </p>

        <div className="mt-1 min-h-6 text-sm font-medium text-red-600" role="alert">
          {errorMsg}
        </div>

        <div className="mt-2 flex w-full justify-center">
          <PinPad
            value={pin}
            onChange={handleChange}
            onComplete={handleComplete}
            disabled={busy}
            error={!!errorMsg}
            shakeKey={shakeKey}
          />
        </div>

        {mode === 'change' && onCancel && (
          <button type="button" className="btn-secondary mt-6 min-w-36" disabled={busy} onClick={onCancel}>
            Hủy
          </button>
        )}
      </div>
    </div>
  );
}
