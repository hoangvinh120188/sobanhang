import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast, toastError } from '../../ui/dialogs';
import { Field } from '../../ui/inputs';
import { joinKitchen, saveKitchenDevice } from './kitchenDevice';

export function KitchenJoinPage({ onboarded }: { onboarded: boolean }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialCode = (searchParams.get('ma') ?? '').trim().toUpperCase();

  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  if (onboarded) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-stone-100 px-4 py-8 text-stone-900">
        <div className="card w-full max-w-sm p-6 text-center">
          <img src="favicon.svg" alt="" className="mx-auto h-14 w-14" />
          <h1 className="mt-4 text-xl font-semibold text-stone-900">Không thể vào màn hình làm món</h1>
          <p className="mt-3 text-base text-stone-700">
            Máy này đang là máy bán hàng của tiệm. Hãy quét mã bằng máy khác.
          </p>
          <Link to="/" className="btn-secondary mt-6 w-full">
            Về trang bán hàng
          </Link>
        </div>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanCode) {
      toast('Hãy nhập mã ghép máy', 'error');
      return;
    }
    if (!cleanName) {
      toast('Hãy nhập tên người làm', 'error');
      return;
    }

    setBusy(true);
    try {
      const device = await joinKitchen(cleanCode, cleanName);
      saveKitchenDevice(device);
      navigate('/lam-mon', { replace: true });
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-stone-100 px-4 py-8 text-stone-900">
      <form onSubmit={submit} className="card w-full max-w-sm p-6">
        <div className="flex flex-col items-center text-center">
          <img src="favicon.svg" alt="" className="h-14 w-14" />
          <h1 className="mt-3 text-xl font-semibold text-stone-900">Vào màn hình làm món</h1>
          <p className="mt-1 text-sm text-stone-600">Nhập mã 6 ký tự trên máy bán hàng và tên của bạn.</p>
        </div>

        <div className="mt-5 flex flex-col gap-4">
          <Field label="Mã ghép máy">
            <input
              className="input text-center text-lg font-semibold tracking-widest uppercase tabular-nums"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: ABC234"
              maxLength={12}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <Field label="Tên người làm">
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Tuấn"
              maxLength={30}
              autoComplete="off"
              autoFocus={initialCode.length > 0}
            />
          </Field>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Đang kết nối…' : 'Vào làm món'}
          </button>
        </div>
      </form>
    </div>
  );
}
