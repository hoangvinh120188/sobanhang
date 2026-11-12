import { useEffect, useRef, useState } from 'react';
import { toastError } from '../ui/dialogs';
import { loginWithGoogle, type Me } from './api';

// Thư viện đăng nhập của Google, nạp khi cần (chỉ dùng được lúc có mạng)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Gsi = any;

let gsiPromise: Promise<Gsi> | null = null;

function loadGsi(): Promise<Gsi> {
  gsiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve((window as Gsi).google);
    s.onerror = () => {
      gsiPromise = null;
      s.remove();
      reject(new Error('Không tải được đăng nhập Google. Hãy kiểm tra mạng'));
    };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

/** Nút "Đăng nhập bằng Google" chính thức. Google đưa mã, máy chủ của app kiểm tra lại mã đó. */
export function GoogleButton({ clientId, onLogin }: { clientId: string; onLogin?: (me: Me) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const onLoginRef = useRef(onLogin);
  onLoginRef.current = onLogin;

  useEffect(() => {
    let alive = true;
    loadGsi().then(
      (google) => {
        if (!alive || !ref.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (r: { credential: string }) => loginWithGoogle(r.credential).then((me) => onLoginRef.current?.(me), toastError),
        });
        google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'vi', width: 280 });
      },
      (e) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [clientId]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  return <div ref={ref} className="flex min-h-11 justify-center" />;
}
