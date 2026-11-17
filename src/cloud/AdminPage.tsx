import { useCallback, useEffect, useState } from 'react';
import { fmtDate, fmtDateTime } from '../domain/util';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Empty, SearchBox } from '../ui/inputs';
import { Page } from '../ui/Layout';
import { Modal } from '../ui/Modal';
import {
  adminActivate,
  adminDelete,
  adminListUsers,
  adminLock,
  adminLog,
  adminTransfer,
  type AdminLogRow,
  type AdminUser,
} from './api';

const ACTION_TEXT: Record<AdminLogRow['action'], string> = {
  lock: 'Khóa tài khoản',
  unlock: 'Mở khóa',
  transfer: 'Chuyển gói',
  delete: 'Xóa tài khoản',
};

/** Hộp thao tác của một tài khoản: khóa / mở, chuyển sang email mới, xóa. */
function ManageModal({ user, onClose, onDone }: { user: AdminUser; onClose: () => void; onDone: () => void }) {
  const [toEmail, setToEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      toast(await fn());
      onDone();
      onClose();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const lock = async () => {
    const ok = await confirmDialog({
      title: user.locked ? 'Mở khóa tài khoản?' : 'Khóa tài khoản?',
      message: user.locked
        ? `${user.email} sẽ đăng nhập và sao lưu lại được.`
        : `${user.email}: chủ tiệm sẽ không đăng nhập và sao lưu được. Dữ liệu trên máy họ vẫn còn.`,
      okText: user.locked ? 'Mở khóa' : 'Khóa',
      danger: !user.locked,
    });
    if (!ok) return;
    await run(async () => {
      await adminLock(user.id, !user.locked);
      return user.locked ? 'Đã mở khóa' : 'Đã khóa tài khoản';
    });
  };

  const transfer = async () => {
    const ok = await confirmDialog({
      title: 'Chuyển sang email mới?',
      message: `${user.email} → ${toEmail.trim()}. Thời gian gói còn lại và các bản sao lưu sẽ chuyển sang email mới, tài khoản cũ hết gói.`,
      okText: 'Chuyển',
    });
    if (!ok) return;
    await run(async () => {
      const r = await adminTransfer(user.id, toEmail.trim());
      return `Đã chuyển ${r.days} ngày và ${r.backups} bản sao lưu`;
    });
  };

  const remove = () =>
    run(async () => {
      await adminDelete(user.id, confirmEmail.trim());
      return 'Đã xóa tài khoản';
    });

  return (
    <Modal title={user.email} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <button className="btn-secondary w-full" disabled={busy} onClick={lock}>
          {user.locked ? 'Mở khóa' : 'Khóa tài khoản'}
        </button>

        <div className="flex flex-col gap-2">
          <div className="font-medium text-stone-900">Chuyển sang email mới</div>
          <div className="text-sm text-stone-500">Người nhận phải mở app và đăng nhập bằng email mới trước.</div>
          <input
            className="input"
            type="email"
            inputMode="email"
            placeholder="Email mới"
            value={toEmail}
            onChange={(e) => setToEmail(e.target.value)}
          />
          <button className="btn-primary w-full" disabled={busy || !toEmail.includes('@')} onClick={transfer}>
            Chuyển sang email mới
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <div className="font-medium text-red-700">Xóa tài khoản</div>
          <div className="text-sm text-stone-500">
            Xóa vĩnh viễn mọi bản sao lưu trên mạng. Gõ lại đúng email của tài khoản để bấm được.
          </div>
          <input
            className="input"
            type="email"
            inputMode="email"
            placeholder={user.email}
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
          />
          <button
            className="btn-danger w-full"
            disabled={busy || confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()}
            onClick={remove}
          >
            Xóa tài khoản
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Trang của chủ dự án: tìm tài khoản theo email / mã chuyển khoản rồi kích hoạt bằng tay. */
export function AdminPage() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState<AdminUser | null>(null);
  const [log, setLog] = useState<AdminLogRow[]>([]);

  const load = useCallback(() => {
    adminLog().then(setLog, () => {});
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
      <div className="flex flex-col gap-3">
        {users?.map((u) => (
          <div key={u.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium text-stone-900">{u.email}</div>
                {u.locked && <div className="text-sm font-medium text-red-600">Đang khóa</div>}
                <div className="text-sm text-stone-500">
                  Mã <span className="font-medium text-stone-800">{u.payCode}</span> · tạo {fmtDate(u.createdAt)}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${u.active ? (u.paidUntil > u.trialEndsAt ? 'bg-stone-900 text-white' : 'bg-amber-100 text-amber-900') : 'bg-stone-200 text-stone-600'}`}
              >
                {u.active ? (u.paidUntil > u.trialEndsAt ? 'Đã trả tiền' : 'Dùng thử') : 'Hết hạn'}
              </span>
            </div>
            <div className="mt-1 text-sm text-stone-600">
              Hạn đến {fmtDate(u.activeUntil)} · sao lưu gần nhất: {u.lastBackupAt ? fmtDateTime(u.lastBackupAt) : 'chưa có'} · {u.backupCount} bản
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-secondary flex-1" onClick={() => activate(u, 'month')}>
                + 1 tháng
              </button>
              <button className="btn-secondary flex-1" onClick={() => activate(u, 'year')}>
                + 1 năm
              </button>
              <button className="btn-secondary" onClick={() => setManaging(u)}>
                Thêm
              </button>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mt-6 mb-3 text-lg font-medium text-stone-900">Nhật ký</h2>
      {log.length === 0 && <Empty>Chưa có thao tác nào.</Empty>}
      <div className="flex flex-col gap-3">
        {log.map((l, i) => (
          <div key={i} className="card p-4 text-sm">
            <div className="font-medium text-stone-900">
              {ACTION_TEXT[l.action] ?? l.action} · <span className="break-all">{l.userEmail}</span>
            </div>
            {l.detail && <div className="break-words text-stone-700">{l.detail}</div>}
            <div className="text-stone-500">
              {fmtDateTime(l.createdAt)} · {l.adminEmail}
            </div>
          </div>
        ))}
      </div>

      {managing && <ManageModal user={managing} onClose={() => setManaging(null)} onDone={load} />}
    </Page>
  );
}
