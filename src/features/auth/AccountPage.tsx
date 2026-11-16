import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { logout, refreshMe, useCloud } from '../../cloud/api';
import { fmtDate } from '../../domain/util';
import { confirmDialog } from '../../ui/dialogs';
import { Page } from '../../ui/Layout';

export function AccountPage() {
  const me = useCloud((s) => s.me);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void refreshMe().finally(() => setLoading(false));
  }, []);

  const signOut = async () => {
    const ok = await confirmDialog({
      title: 'Đăng xuất?',
      message: 'Đăng xuất khỏi máy này? Dữ liệu bán hàng vẫn nằm trên máy. Muốn bán tiếp phải đăng nhập lại (cần mạng).',
      okText: 'Đăng xuất',
    });
    if (!ok) return;
    logout();
    navigate('/dang-nhap', { replace: true });
  };

  let status = '';
  let bad = false;
  if (me) {
    const onTrial = me.paidUntil < me.trialEndsAt;
    if (!me.active) {
      status = `Đã hết hạn ngày ${fmtDate(me.activeUntil)}`;
      bad = true;
    } else {
      status = `${onTrial ? 'Đang dùng thử' : 'Đã gia hạn'} đến ${fmtDate(me.activeUntil)}`;
    }
  }

  return (
    <Page title="Tài khoản" back="/more">
      <div className="flex flex-col gap-3 p-3">
        {me ? (
          <div className="card p-4">
            <div className="font-semibold">{me.name || 'Tài khoản Google'}</div>
            <div className="truncate text-sm text-stone-500">{me.email}</div>
            <div className={`mt-3 rounded-xl p-3 font-semibold ${bad ? 'bg-red-50 text-red-800' : 'bg-brand-50 text-brand-800'}`}>{status}</div>
            <div className="mt-3 rounded-xl bg-stone-100 p-3">
              <div className="text-sm text-stone-500">Mã chuyển khoản của bạn</div>
              <div className="text-xl font-semibold tracking-wider">{me.payCode}</div>
            </div>
          </div>
        ) : (
          <div className="card p-4 text-stone-600">{loading ? 'Đang tải…' : 'Cần có mạng để xem thông tin gói.'}</div>
        )}

        <Link to="/backup" className="btn-primary">
          Gia hạn / sao lưu đám mây
        </Link>
        {me?.isAdmin && (
          <Link to="/admin" className="text-center font-semibold text-brand-700 underline">
            Trang quản trị
          </Link>
        )}
        <button className="btn-outline" onClick={signOut}>
          Đăng xuất
        </button>
      </div>
    </Page>
  );
}
