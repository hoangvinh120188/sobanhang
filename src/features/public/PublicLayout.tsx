import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCloud } from '../../cloud/api';
import { InstallBar } from '../settings/InstallBar';
import { BTN_PRIMARY_SM } from './styles';

const BASE_TITLE = 'Sổ Bán Hàng';

export function PublicLayout({
  onboarded,
  title,
  children,
}: {
  onboarded: boolean;
  title?: string;
  children: ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);
  const signedIn = useCloud((s) => s.signedIn);

  useEffect(() => {
    document.title = title ? `${title} – ${BASE_TITLE}` : BASE_TITLE;
    return () => {
      document.title = BASE_TITLE;
    };
  }, [title]);

  return (
    <div
      className="public-font h-full overflow-y-auto bg-[#faf8f5] text-stone-900"
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
    >
      <header
        className={`sticky top-0 z-20 border-b bg-[#faf8f5] transition-colors ${
          scrolled ? 'border-stone-900/8' : 'border-transparent'
        }`}
      >
        <div className="mx-auto flex min-h-16 max-w-[1120px] items-center justify-between gap-3 px-4">
          <Link to="/gioi-thieu" className="flex min-h-11 items-center gap-2">
            <img src="favicon.svg" alt="" className="h-8 w-8" />
            <span className="text-lg font-semibold">Sổ Bán Hàng</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-3">
            <Link
              to="/huong-dan-cai"
              className="hidden min-h-11 items-center px-3 text-sm font-medium text-stone-600 transition-colors hover:text-stone-900 sm:inline-flex"
            >
              Hướng dẫn cài
            </Link>
            <Link to={!signedIn ? '/dang-nhap' : onboarded ? '/' : '/bat-dau'} className={BTN_PRIMARY_SM}>
              {signedIn && onboarded ? 'Vào app' : 'Dùng ngay'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-4">{children}</main>

      <footer className="mt-20 border-t border-stone-900/8 sm:mt-24">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-2 px-4 py-6 text-sm text-stone-500">
          <div className="flex flex-wrap items-center gap-x-5">
            <span className="font-semibold text-stone-600">Sổ Bán Hàng</span>
            <Link to="/gioi-thieu" className="flex min-h-11 items-center transition-colors hover:text-stone-900">
              Giới thiệu
            </Link>
            <Link to="/huong-dan-cai" className="flex min-h-11 items-center transition-colors hover:text-stone-900">
              Hướng dẫn cài
            </Link>
            <Link to="/chinh-sach" className="flex min-h-11 items-center transition-colors hover:text-stone-900">
              Chính sách bảo mật và điều khoản
            </Link>
          </div>
          <p>© 2026 Sổ Bán Hàng</p>
        </div>
      </footer>
      <InstallBar />
    </div>
  );
}
