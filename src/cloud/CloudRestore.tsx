import { useEffect, useState } from 'react';
import { fmt } from '../domain/money';
import { fmtDateTime } from '../domain/util';
import { confirmDialog, toast, toastError } from '../ui/dialogs';
import { Empty } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { listCloudBackups, loadConfig, useCloud, type CloudBackup } from './api';
import { restoreCloudBackup } from './cloudBackup';
import { GoogleButton } from './GoogleButton';

/** Lấy lại dữ liệu từ đám mây: đăng nhập (nếu chưa) rồi chọn một bản sao lưu. */
export function CloudRestore({ onClose, onRestored }: { onClose: () => void; onRestored?: () => void }) {
  const { config, signedIn } = useCloud();
  const [list, setList] = useState<CloudBackup[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadConfig();
  }, []);

  useEffect(() => {
    if (signedIn) listCloudBackups().then(setList, toastError);
  }, [signedIn]);

  const restore = async (b: CloudBackup) => {
    const ok = await confirmDialog({
      title: 'Lấy lại bản sao lưu này?',
      message: `Bản lúc ${fmtDateTime(b.createdAt)}, ${fmt(b.orderCount)} đơn hàng. Toàn bộ dữ liệu đang có trên máy này sẽ bị thay thế.`,
      okText: 'Lấy lại',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await restoreCloudBackup(b.id);
      toast('Đã lấy lại dữ liệu');
      onRestored?.();
      onClose();
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <Modal title="Lấy lại từ đám mây" onClose={onClose}>
      {config === undefined && <Empty>Đang kết nối...</Empty>}
      {config === null && <Empty>Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.</Empty>}
      {config && !config.googleClientId && <Empty>Sao lưu đám mây chưa được bật.</Empty>}
      {config?.googleClientId && !signedIn && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-stone-600">Đăng nhập đúng tài khoản Google bạn đã dùng để sao lưu.</p>
          <GoogleButton clientId={config.googleClientId} />
        </div>
      )}
      {signedIn && list === null && <Empty>Đang tải danh sách...</Empty>}
      {signedIn && list?.length === 0 && <Empty>Tài khoản này chưa có bản sao lưu nào trên đám mây.</Empty>}
      <div className="flex flex-col gap-2">
        {signedIn &&
          list?.map((b, i) => (
            <button key={b.id} disabled={busy} className="card flex min-h-16 items-center gap-3 px-4 py-2 text-left disabled:opacity-40" onClick={() => restore(b)}>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {fmtDateTime(b.createdAt)} {i === 0 && <span className="text-sm font-normal text-brand-700">· mới nhất</span>}
                </span>
                <span className="block truncate text-sm text-stone-500">
                  {b.shopName || 'Tiệm'} · {fmt(b.orderCount)} đơn · {b.device}
                </span>
              </span>
            </button>
          ))}
      </div>
    </Modal>
  );
}
