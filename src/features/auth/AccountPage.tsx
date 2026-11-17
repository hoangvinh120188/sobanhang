import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadConfig, logout, refreshMe, useCloud } from '../../cloud/api';
import { GoogleButton } from '../../cloud/GoogleButton';
import { useSettings } from '../../db/hooks';
import { fmtDate } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { setSellFree, usePin } from './pin';
import { PinLock } from './PinLock';
import { PinSetupPage } from './PinSetupPage';

type PinFlow = null | 'verify-change' | 'setup-change' | 'verify-toggle';

export function AccountPage() {
  const { config, me, session } = useCloud();
  const settings = useSettings();
  const sellFree = usePin((s) => s.sellFree);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [pinFlow, setPinFlow] = useState<PinFlow>(null);

  useEffect(() => {
    void loadConfig();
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
      <div className="flex flex-col gap-3">
        {!session ? (
          <div className="card p-4">
            <p className="rounded-xl bg-amber-100 p-3 text-sm font-medium text-amber-900">
              Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục sao lưu tự động.
            </p>
            <div className="mt-3">
              {config?.googleClientId ? (
                <GoogleButton clientId={config.googleClientId} />
              ) : (
                <p className="text-sm text-stone-500">
                  {config === undefined ? 'Đang tải…' : 'Cần có mạng để đăng nhập lại.'}
                </p>
              )}
            </div>
          </div>
        ) : me ? (
          <div className="card p-4">
            <div className="font-medium text-stone-900">{me.name || 'Tài khoản Google'}</div>
            <div className="truncate text-sm text-stone-500">{me.email}</div>
            <div className={`mt-3 rounded-xl p-3 font-medium ${bad ? 'bg-red-50 text-red-800' : 'bg-stone-100 text-stone-900'}`}>{status}</div>
            <div className="mt-3 rounded-xl bg-stone-100 p-3">
              <div className="text-sm text-stone-500">Mã chuyển khoản của bạn</div>
              <div className="text-xl font-semibold text-stone-900 tabular-nums">{me.payCode}</div>
            </div>
          </div>
        ) : (
          <div className="card p-4 text-stone-600">{loading ? 'Đang tải…' : 'Cần có mạng để xem thông tin gói.'}</div>
        )}

        <div className="card p-4">
          <h2 className="font-medium text-stone-900">Mã PIN</h2>
          <div className="mt-2">
            <Toggle
              checked={sellFree}
              onChange={() => setPinFlow('verify-toggle')}
              label="Bán hàng không cần PIN"
              hint="Hợp tiệm có nhân viên: bán hàng không cần mã, chỉ hỏi mã khi vào báo cáo, hàng hóa, cài đặt."
            />
          </div>
          <button type="button" className="btn-secondary mt-3 w-full" onClick={() => setPinFlow('verify-change')}>
            Đổi mã PIN
          </button>
        </div>

        <Link to="/backup" className="btn-primary">
          Gia hạn / sao lưu đám mây
        </Link>
        {me?.isAdmin && (
          <Link to="/admin" className="btn-ghost">
            Trang quản trị
          </Link>
        )}
        <button className="btn-secondary" onClick={signOut}>
          Đăng xuất
        </button>
      </div>

      {pinFlow === 'verify-change' && (
        <PinLock
          shopName={settings.shopName}
          title="Nhập mã PIN hiện tại"
          onUnlock={() => setPinFlow('setup-change')}
          onCancel={() => setPinFlow(null)}
        />
      )}
      {pinFlow === 'setup-change' && (
        <div className="fixed inset-0 z-40 bg-stone-100">
          <PinSetupPage mode="change" onDone={() => setPinFlow(null)} onCancel={() => setPinFlow(null)} />
        </div>
      )}
      {pinFlow === 'verify-toggle' && (
        <PinLock
          shopName={settings.shopName}
          title="Nhập mã PIN"
          onUnlock={() => {
            const next = !sellFree;
            setSellFree(next);
            toast(next ? 'Đã bật bán hàng không cần PIN' : 'Đã tắt bán hàng không cần PIN');
            setPinFlow(null);
          }}
          onCancel={() => setPinFlow(null)}
        />
      )}
    </Page>
  );
}
