import { useEffect, useState } from 'react';
import { fmt } from '../domain/money';
import { fmtDateTime } from '../domain/util';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Empty } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { listCloudBackups, loadConfig, useCloud, type CloudBackup } from './api';
import { restoreCloudBackup } from './cloudBackup';
import { GoogleButton } from './GoogleButton';
import { PasswordInput } from './PasswordInput';
import { WRONG_PASSWORD } from '../backup/crypto';
import { getBackupKey } from './backupKey';

/** Lấy lại dữ liệu từ đám mây: đăng nhập (nếu chưa) rồi chọn một bản sao lưu. */
export function CloudRestore({ onClose, onRestored }: { onClose: () => void; onRestored?: () => void }) {
  const { config, session } = useCloud();
  const [list, setList] = useState<CloudBackup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<CloudBackup | null>(null);

  useEffect(() => {
    void loadConfig();
  }, []);

  useEffect(() => {
    if (session) listCloudBackups().then(setList, toastError);
    else setList(null);
  }, [session]);

  const restore = async (b: CloudBackup) => {
    const ok = await confirmDialog({
      title: 'Lấy lại bản sao lưu này?',
      message: `Bản lúc ${fmtDateTime(b.createdAt)}, ${fmt(b.orderCount)} đơn hàng. Toàn bộ dữ liệu đang có trên máy này sẽ bị thay thế.`,
      okText: 'Lấy lại',
      danger: true,
    });
    if (!ok) return;
    if (b.encrypted && !getBackupKey()) {
      setAsking(b);
      return;
    }
    await run(b);
  };

  const run = async (b: CloudBackup, code?: string): Promise<boolean> => {
    setBusy(true);
    try {
      await restoreCloudBackup(b.id, code);
      toast('Đã lấy lại dữ liệu');
      onRestored?.();
      onClose();
      return true;
    } catch (e) {
      setBusy(false);
      // Chìa khóa trên máy không mở được bản này (mật khẩu khác): hỏi mật khẩu
      if (b.encrypted && !code && e instanceof Error && e.message === WRONG_PASSWORD) setAsking(b);
      else if (!(code && e instanceof Error && e.message === WRONG_PASSWORD)) toastError(e);
      return false;
    }
  };

  return (
    <Modal title="Lấy lại từ đám mây" onClose={onClose}>
      {config === undefined && <Empty>Đang kết nối...</Empty>}
      {config === null && <Empty>Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.</Empty>}
      {config && !config.googleClientId && <Empty>Sao lưu đám mây chưa được bật.</Empty>}
      {config?.googleClientId && !session && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-stone-600">Đăng nhập đúng tài khoản Google bạn đã dùng để sao lưu.</p>
          <GoogleButton clientId={config.googleClientId} />
        </div>
      )}
      {session && list === null && <Empty>Đang tải danh sách...</Empty>}
      {session && list?.length === 0 && <Empty>Tài khoản này chưa có bản sao lưu nào trên đám mây.</Empty>}
      <div className="flex flex-col gap-3">
        {session &&
          list?.map((b, i) => (
            <button
              key={b.id}
              disabled={busy}
              className="card flex min-h-16 items-center gap-3 p-4 text-left transition-colors duration-150 hover:bg-stone-50 disabled:opacity-40"
              onClick={() => restore(b)}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">
                  {fmtDateTime(b.createdAt)} {i === 0 && <span className="text-sm font-normal text-stone-600">· mới nhất</span>}
                </span>
                <span className="block truncate text-sm text-stone-500">
                  {b.shopName || 'Tiệm'} · {fmt(b.orderCount)} đơn · {b.device}
                </span>
                <span className={`block text-sm ${b.encrypted ? 'text-stone-600' : 'text-amber-700'}`}>
                  {b.encrypted ? 'Đã khóa' : 'Bản cũ chưa khóa'}
                </span>
              </span>
            </button>
          ))}
      </div>
      {asking && (
        <CodeModal
          onClose={() => setAsking(null)}
          onSubmit={async (code) => {
            const ok = await run(asking, code);
            if (ok) setAsking(null);
            return ok;
          }}
        />
      )}
    </Modal>
  );
}

/** Nhập mật khẩu sao lưu; sai thì báo và cho nhập lại. */
function CodeModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (password: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setBusy(true);
    const ok = await onSubmit(text);
    setBusy(false);
    if (!ok) setError(WRONG_PASSWORD);
  };

  return (
    <Modal
      title="Nhập mật khẩu sao lưu"
      onClose={onClose}
      footer={
        <button className="btn-primary w-full" disabled={busy || !text} onClick={() => void submit()}>
          {busy ? 'Đang mở...' : 'Mở bản sao lưu'}
        </button>
      }
    >
      <p className="text-stone-600">Nhập mật khẩu bạn đã đặt khi bật sao lưu đám mây.</p>
      <div className="mt-3">
        <PasswordInput value={text} onChange={setText} placeholder="Mật khẩu sao lưu" onEnter={() => void submit()} autoFocus />
      </div>
      {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
    </Modal>
  );
}
