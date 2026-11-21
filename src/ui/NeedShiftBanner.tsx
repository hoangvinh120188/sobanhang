import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { useSettings } from '../db/hooks';
import { getOpenShift } from '../domain/shift';

/** Trả về true khi tiệm là phòng gym và hiện không có ca nào đang mở. */
export function useNeedsShiftForGym(): boolean {
  const settings = useSettings();
  const isGym = settings.businessType === 'gym';
  const hasOpen = useLiveQuery(
    async () => {
      if (!isGym) return true;
      return !!(await getOpenShift());
    },
    [isGym],
  );
  if (!isGym) return false;
  return hasOpen === false;
}

/** Khối cảnh báo chưa mở ca kèm nút đi tới trang Mở ca cho phòng gym. */
export function NeedShiftBanner({
  show = true,
  className = '',
}: {
  show?: boolean;
  className?: string;
}) {
  const needsShift = useNeedsShiftForGym();
  if (!show || !needsShift) return null;

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ${className}`}
    >
      <span className="min-w-0 flex-1 leading-snug font-medium">
        Chưa mở ca. Mở ca để bắt đầu thu tiền.
      </span>
      <Link
        to="/ca"
        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-900 px-3.5 text-sm font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-amber-800 active:scale-[0.98]"
      >
        Mở ca
      </Link>
    </div>
  );
}
