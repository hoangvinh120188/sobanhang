import { useCallback, useEffect, useState } from 'react';
import { fmtDate, fmtDateTime } from '../domain/util';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Empty, SearchBox } from '../ui/inputs';
import { Page } from '../ui/Layout';
import { adminActivate, adminListUsers, type AdminUser } from './api';

/** Trang của chủ dự án: tìm tài khoản theo email / mã chuyển khoản rồi kích hoạt bằng tay. */
export function AdminPage() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    adminListUsers(q).then(
      (u) => (setUsers(u), setError('')),
      (e) => setError(e.message),
    );
  }, [q]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const activate = async (u: AdminUser, plan: 'month' | 'year') => {
    const ok = await confirmDialog({
      title: `Kích hoạt ${plan === 'year' ? '1 năm' : '1 tháng'}?`,
      message: `${u.email} (mã ${u.payCode}). Chỉ bấm khi đã thấy tiền về tài khoản.`,
      okText: 'Kích hoạt',
    });
    if (!ok) return;
    try {
      const after = await adminActivate(u.id, plan);
      toast(`Đã kích hoạt đến ${fmtDate(after.activeUntil)}`);
      load();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Page
      title="Quản trị thuê bao"
      back="/backup"
      toolbar={<SearchBox value={q} onChange={setQ} placeholder="Tìm email hoặc mã chuyển khoản (SBH...)" />}
    >
      {error && <Empty>{error}</Empty>}
      {!error && users?.length === 0 && <Empty>Không tìm thấy tài khoản nào.</Empty>}
      <div className="flex flex-col gap-2">
        {users?.map((u) => (
          <div key={u.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-semibold">{u.email}</div>
                <div className="text-sm text-stone-500">
                  Mã <b className="text-stone-800">{u.payCode}</b> · tạo {fmtDate(u.createdAt)}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${u.active ? (u.paidUntil > u.trialEndsAt ? 'bg-brand-100 text-brand-800' : 'bg-amber-100 text-amber-900') : 'bg-stone-200 text-stone-600'}`}
              >
                {u.active ? (u.paidUntil > u.trialEndsAt ? 'Đã trả tiền' : 'Dùng thử') : 'Hết hạn'}
              </span>
            </div>
            <div className="mt-1 text-sm text-stone-600">
              Hạn đến {fmtDate(u.activeUntil)} · sao lưu gần nhất: {u.lastBackupAt ? fmtDateTime(u.lastBackupAt) : 'chưa có'}
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn-outline flex-1" onClick={() => activate(u, 'month')}>
                + 1 tháng
              </button>
              <button className="btn-primary flex-1" onClick={() => activate(u, 'year')}>
                + 1 năm
              </button>
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}
