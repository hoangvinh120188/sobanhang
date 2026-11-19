import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../db/hooks';
import { BUSINESS_LABELS } from '../../db/schema';
import { Icon, type IconName } from '../../ui/Icon';
import { Page } from '../../ui/Layout';
import { GUIDE_DONE_KEY } from '../pos/FirstGuide';
import { isInstalled, isIOS, promptInstall, useInstall } from './install';

export function MorePage() {
  const settings = useSettings();
  const navigate = useNavigate();
  const installEvent = useInstall((s) => s.event);
  const m = settings.modules;

  const items: { to: string; label: string; hint: string; icon: IconName; show: boolean }[] = [
    { to: '/products', label: 'Hàng hóa', hint: 'Món, giá, danh mục', icon: 'box', show: true },
    { to: '/reports', label: 'Báo cáo', hint: 'Tiền hôm nay, lãi, món bán chạy', icon: 'chart', show: m.debt || settings.businessType === 'gym' },
    { to: '/tai-khoan', label: 'Tài khoản', hint: 'Gói, gia hạn, đăng xuất', icon: 'users', show: true },
    { to: '/hien-thi', label: 'Chữ và màu', hint: 'Cỡ chữ, độ đậm, màu', icon: 'edit', show: true },
    { to: '/inventory', label: 'Tồn kho', hint: 'Xem tồn, kiểm kê, hàng sắp hết', icon: 'box', show: m.stock },
    { to: '/purchase', label: 'Nhập hàng', hint: 'Ghi phiếu nhập, cộng vào kho', icon: 'truck', show: m.stock },
    settings.businessType === 'gym'
      ? { to: '/customers', label: 'Hội viên', hint: 'Gói tập, hạn, bảo lưu, nợ', icon: 'users', show: true }
      : { to: '/customers', label: 'Khách hàng & nợ', hint: 'Sổ nợ, thu nợ', icon: 'users', show: m.debt },
    { to: '/pt', label: 'Huấn luyện viên', hint: 'Danh sách PT, buổi dạy, tiền công', icon: 'users', show: settings.businessType === 'gym' },
    { to: '/tables', label: 'Bàn', hint: 'Thêm, đổi tên bàn', icon: 'table', show: m.tables },
    { to: '/cash', label: 'Thu chi khác', hint: 'Tiền điện, mặt bằng, mua lặt vặt', icon: 'cash', show: true },
    { to: '/ca', label: 'Chốt ca', hint: 'Mở ca, đếm két cuối ca', icon: 'clock', show: true },
    { to: '/backup', label: 'Sao lưu dữ liệu', hint: 'Xuất file, khôi phục, chuyển máy', icon: 'download', show: true },
    { to: '/settings', label: 'Cài đặt', hint: 'Tên tiệm, ngân hàng, máy in, tính năng', icon: 'settings', show: true },
    { to: '/huong-dan-cai', label: 'Hướng dẫn cài', hint: 'Thêm app vào màn hình chính', icon: 'phone', show: true },
    { to: '/chinh-sach', label: 'Chính sách bảo mật', hint: 'Dữ liệu lưu ở đâu, ai xem được', icon: 'receipt', show: true },
  ];

  return (
    <Page title={settings.shopName}>
      <p className="mb-3 px-1 text-sm text-stone-500">{BUSINESS_LABELS[settings.businessType]}</p>

      {!isInstalled() && (
        <div className="card mb-3 p-4">
          <div className="flex items-center gap-2 font-medium text-stone-900">
            <Icon name="phone" /> Cài ứng dụng lên máy
          </div>
          {installEvent ? (
            <>
              <p className="mt-1 text-sm text-stone-700">Cài xong mở như app thường, không cần mạng.</p>
              <button className="btn-primary mt-3 w-full" onClick={promptInstall}>
                Cài ngay
              </button>
            </>
          ) : isIOS() ? (
            <p className="mt-1 text-sm text-stone-700">
              Trên iPhone: mở bằng <span className="font-medium text-stone-900">Safari</span>, bấm nút{' '}
              <span className="font-medium text-stone-900">Chia sẻ</span> (ô vuông có mũi tên lên), chọn{' '}
              <span className="font-medium text-stone-900">Thêm vào MH chính</span>.
            </p>
          ) : (
            <p className="mt-1 text-sm text-stone-700">
              Mở menu <span className="font-medium text-stone-900">⋮</span> của trình duyệt Chrome, chọn{' '}
              <span className="font-medium text-stone-900">Cài đặt ứng dụng</span> hoặc{' '}
              <span className="font-medium text-stone-900">Thêm vào màn hình chính</span>.
            </p>
          )}
        </div>
      )}

      <div className="card divide-y divide-stone-100">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <Link
              key={i.to}
              to={i.to}
              className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-stone-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                <Icon name={i.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{i.label}</span>
                <span className="block truncate text-sm text-stone-500">{i.hint}</span>
              </span>
              <Icon name="right" size={18} className="text-stone-500" />
            </Link>
          ))}
        <button
          type="button"
          className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
          onClick={() => {
            try {
              localStorage.removeItem(GUIDE_DONE_KEY);
            } catch {
              // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
            }
            navigate('/');
          }}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
            <Icon name="check" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-stone-900">Xem lại hướng dẫn</span>
            <span className="block truncate text-sm text-stone-500">3 bước bán hàng</span>
          </span>
          <Icon name="right" size={18} className="text-stone-500" />
        </button>
      </div>
      <p className="mt-4 text-center text-xs text-stone-500">Sổ Bán Hàng · phiên bản {__APP_VERSION__}</p>
    </Page>
  );
}
