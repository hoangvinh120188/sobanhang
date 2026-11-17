import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadConfig, useCloud } from '../../cloud/api';
import { GoogleButton } from '../../cloud/GoogleButton';
import { InstallBar } from '../settings/InstallBar';

export function LoginPage({ onboarded }: { onboarded: boolean }) {
  const config = useCloud((s) => s.config);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    void loadConfig();
  }, []);

  const retry = async () => {
    setRetrying(true);
    await loadConfig(true);
    setRetrying(false);
  };

  const loading = config === undefined || retrying;
  const days = config?.trialDays;

  const benefits = [
    'Dùng tài khoản Google của bạn, không cần nhớ mật khẩu mới.',
    days ? `Dùng thử sao lưu đám mây miễn phí ${days} ngày.` : 'Dùng thử sao lưu đám mây miễn phí.',
    'Đăng nhập xong, bán hàng không cần mạng.',
  ];

  return (
    <div className="flex min-h-full flex-col items-center bg-stone-100 px-4 py-8 text-stone-900">
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center text-center">
        <img src="favicon.svg" alt="" className="h-16 w-16" />
        <div className="mt-3 text-lg font-medium text-stone-600">Sổ Bán Hàng</div>
        <h1 className="mt-6 text-2xl font-semibold">Đăng nhập để bắt đầu</h1>

        <ul className="mt-5 flex w-full flex-col gap-2 text-left text-stone-700">
          {benefits.map((b) => (
            <li key={b} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-stone-400" />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex min-h-12 w-full flex-col items-center justify-center">
          {loading ? (
            <p className="text-stone-500">Đang tải…</p>
          ) : config?.googleClientId ? (
            <GoogleButton clientId={config.googleClientId} />
          ) : (
            <div className="flex w-full flex-col items-center gap-3">
              <p className="text-stone-600">Lần đầu đăng nhập cần có mạng. Hãy bật wifi hoặc 4G rồi bấm Thử lại.</p>
              <button className="btn-primary w-full" onClick={retry}>
                Thử lại
              </button>
            </div>
          )}
        </div>

        {onboarded && <p className="mt-4 text-sm text-stone-600">Dữ liệu bán hàng trên máy này vẫn được giữ nguyên.</p>}
      </div>

      <p className="mt-8 max-w-sm text-center text-sm text-stone-500">
        Khi đăng nhập, bạn đồng ý với{' '}
        <Link to="/chinh-sach" className="underline">
          Chính sách bảo mật
        </Link>
        .{' '}
        <Link to="/gioi-thieu" className="underline">
          Xem giới thiệu
        </Link>
      </p>
      <InstallBar />
    </div>
  );
}
