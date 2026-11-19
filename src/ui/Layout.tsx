import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useCloud } from '../cloud/api';
import { useSettings } from '../db/hooks';
import { db } from '../db/schema';
import { InstallReminder } from '../features/settings/InstallBar';
import { Icon } from './Icon';
import { navItems } from './navItems';

const WEEK = 7 * 24 * 3600 * 1000;

/** Nhắc sao lưu khi đã có đơn hàng và quá 7 ngày chưa xuất file. */
function BackupReminder() {
  const settings = useSettings();
  const firstOrderAt = useLiveQuery(async () => (await db.orders.orderBy('createdAt').first())?.createdAt ?? null);
  const lastCloudBackupAt = useCloud((s) => s.lastCloudBackupAt);
  if (!firstOrderAt) return null;
  if (Date.now() - Math.max(settings.lastBackupAt ?? 0, lastCloudBackupAt, firstOrderAt) < WEEK) return null;
  return (
    <Link
      to="/backup"
      className="flex min-h-11 items-center gap-2 border-b border-amber-200 bg-amber-100 px-4 text-sm font-medium text-amber-900 transition-colors duration-150"
    >
      <Icon name="download" size={18} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">Quá 7 ngày chưa sao lưu dữ liệu. Bấm để sao lưu ngay</span>
      <Icon name="right" size={16} className="shrink-0" />
    </Link>
  );
}

export function Shell() {
  const settings = useSettings();
  const items = navItems(settings.modules, settings.businessType);
  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <InstallReminder />
        <BackupReminder />
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
      </div>
      <nav className="pb-safe flex shrink-0 border-t border-stone-200 bg-white md:order-first md:w-20 md:flex-col md:border-t-0 md:border-r md:pt-2">
        {items.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl ${items.length > 4 ? 'px-0.5' : 'px-1'} text-center text-xs leading-tight font-medium transition-colors duration-150 md:flex-none md:px-1 md:py-3 ${isActive ? 'text-brand-700' : 'text-stone-500'}`
            }
          >
            <Icon name={n.icon} size={24} />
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
        <div className="flex min-h-14 items-center gap-1 px-2 py-2">
          {back ? (
            <button
              className="btn-icon"
              aria-label="Quay lại"
              onClick={() => (back === true ? navigate(-1) : navigate(back))}
            >
              <Icon name="back" />
            </button>
          ) : (
            <span className="w-1" />
          )}
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">{title}</h1>
          {actions}
        </div>
        {toolbar && <div className="px-4 pb-3">{toolbar}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl p-4">{children}</div>
      </div>
    </div>
  );
}
