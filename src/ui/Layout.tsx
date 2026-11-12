import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useCloud } from '../cloud/api';
import { useSettings } from '../db/hooks';
import { db } from '../db/schema';
import { Icon, type IconName } from './Icon';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Bán hàng', icon: 'cart' },
  { to: '/orders', label: 'Đơn hàng', icon: 'receipt' },
  { to: '/products', label: 'Hàng hóa', icon: 'box' },
  { to: '/reports', label: 'Báo cáo', icon: 'chart' },
  { to: '/more', label: 'Thêm', icon: 'menu' },
];

const WEEK = 7 * 24 * 3600 * 1000;

/** Nhắc sao lưu khi đã có đơn hàng và quá 7 ngày chưa xuất file. */
function BackupReminder() {
  const settings = useSettings();
  const firstOrderAt = useLiveQuery(async () => (await db.orders.orderBy('createdAt').first())?.createdAt ?? null);
  const lastCloudBackupAt = useCloud((s) => s.lastCloudBackupAt);
  if (!firstOrderAt) return null;
  if (Date.now() - Math.max(settings.lastBackupAt ?? 0, lastCloudBackupAt, firstOrderAt) < WEEK) return null;
  return (
    <Link to="/backup" className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm font-medium text-amber-900">
      <Icon name="download" size={18} />
      <span className="flex-1">Đã hơn 7 ngày chưa sao lưu dữ liệu. Bấm để sao lưu ngay.</span>
      <Icon name="right" size={16} />
    </Link>
  );
}

export function Shell() {
  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <BackupReminder />
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
      </div>
      <nav className="pb-safe flex shrink-0 border-t border-stone-200 bg-white md:order-first md:w-20 md:flex-col md:border-t-0 md:border-r md:pt-2">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold md:flex-none md:py-3 ${isActive ? 'text-brand-700' : 'text-stone-500'}`
            }
          >
            <Icon name={n.icon} />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Khung trang: thanh tiêu đề cố định, nội dung cuộn. */
export function Page({
  title,
  back,
  actions,
  toolbar,
  children,
}: {
  title: string;
  /** Đường dẫn quay lại; true = quay về trang trước */
  back?: string | true;
  actions?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-stone-200 bg-white">
        <div className="flex min-h-14 items-center gap-1 px-2">
          {back ? (
            <button
              className="btn-icon"
              aria-label="Quay lại"
              onClick={() => (back === true ? navigate(-1) : navigate(back))}
            >
              <Icon name="back" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">{title}</h1>
          {actions}
        </div>
        {toolbar && <div className="px-3 pb-3">{toolbar}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl p-3">{children}</div>
      </div>
    </div>
  );
}
