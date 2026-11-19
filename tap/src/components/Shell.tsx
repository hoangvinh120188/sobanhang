import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useActiveWorkout } from '../hooks/useTapData';
import { TapIcon, type TapIconName } from './TapIcon';

const NAV_ITEMS: { to: string; label: string; icon: TapIconName }[] = [
  { to: '/', label: 'Tập', icon: 'dumbbell' },
  { to: '/lich-su', label: 'Lịch sử', icon: 'calendar' },
  { to: '/co-the', label: 'Cơ thể', icon: 'body' },
  { to: '/them', label: 'Thêm', icon: 'menu' },
];

export function Shell() {
  const activeWorkout = useActiveWorkout();
  const { pathname } = useLocation();
  const showActiveBar = !!activeWorkout && pathname !== '/';

  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {showActiveBar && (
          <Link
            to="/"
            className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-brand-200 bg-brand-50 px-4 text-sm font-medium text-brand-800"
          >
            <span className="truncate">Đang có buổi tập chưa kết thúc ({activeWorkout.exercises.length} bài)</span>
            <span className="shrink-0 font-semibold text-brand-700">Quay lại tập</span>
          </Link>
        )}
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
      </div>

      <nav className="pb-safe flex shrink-0 border-t border-stone-200 bg-white md:order-first md:w-20 md:flex-col md:border-t-0 md:border-r md:pt-2">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs leading-tight font-medium transition-colors duration-150 md:flex-none md:py-3 ${isActive ? 'text-brand-700' : 'text-stone-500'}`
            }
          >
            <TapIcon name={item.icon} size={24} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function TapPage({
  title,
  back,
  actions,
  toolbar,
  children,
}: {
  title: string;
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
              type="button"
              className="btn-icon"
              aria-label="Quay lại"
              onClick={() => (back === true ? navigate(-1) : navigate(back))}
            >
              <TapIcon name="back" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">{title}</h1>
          {actions}
        </div>
        {toolbar && <div className="px-3 pb-3 sm:px-4">{toolbar}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl p-3 sm:p-4">{children}</div>
      </div>
    </div>
  );
}
