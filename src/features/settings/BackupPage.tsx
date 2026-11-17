import { useState } from 'react';
import { backupFileName, exportBackup, parseBackup, restoreBackup } from '../../backup/backup';
import { useCloud } from '../../cloud/api';
import { CloudSection } from '../../cloud/CloudSection';
import { saveSettings, useSettings } from '../../db/hooks';
import { fmtDateTime } from '../../domain/util';
import { downloadBlob, shareFile } from '../../printing/share';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Page } from '../../ui/Layout';
import { useCart } from '../pos/cartStore';

export function BackupPage() {
  const settings = useSettings();
  const hasCloudPrimary = useCloud((s) => !!(s.config?.googleClientId && s.signedIn && s.me));
  const [busy, setBusy] = useState(false);

  const makeFile = async () => {
    const at = Date.now();
    // Ghi mốc sao lưu trước để chính file xuất ra cũng mang mốc này
    await saveSettings({ lastBackupAt: at });
    const blob = new Blob([JSON.stringify(await exportBackup())], { type: 'application/json' });
    return { blob, name: backupFileName(at) };
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const download = () =>
    run(async () => {
      const { blob, name } = await makeFile();
      downloadBlob(blob, name);
      toast('Đã lưu file sao lưu vào máy');
    });

  const share = () =>
    run(async () => {
      const { blob, name } = await makeFile();
      const result = await shareFile(blob, name, 'Sao lưu Sổ Bán Hàng');
      if (result === 'downloaded') toast('Đã lưu file sao lưu vào máy');
    });

  const restore = (file: File | undefined) =>
    run(async () => {
      if (!file) return;
      const backup = parseBackup(await file.text());
      const ok = await confirmDialog({
        title: 'Khôi phục từ file này?',
        message: `File sao lưu lúc ${fmtDateTime(backup.exportedAt)}, có ${backup.data.orders?.length ?? 0} đơn hàng. Toàn bộ dữ liệu đang có trên máy này sẽ bị thay thế.`,
        okText: 'Khôi phục',
        danger: true,
      });
      if (!ok) return;
      await restoreBackup(backup);
      useCart.getState().clear();
      toast('Đã khôi phục dữ liệu');
    });

  return (
    <Page title="Sao lưu dữ liệu" back="/more">
      <div className="flex flex-col gap-3">
        <CloudSection />
        <div className="card p-4">
          <h2 className="mb-1 font-medium text-stone-900">Sao lưu bằng file (miễn phí)</h2>
          <p className="text-stone-700">
            Dữ liệu bán hàng chỉ nằm trên máy này. Nếu mất máy, hỏng máy hoặc xóa dữ liệu trình duyệt thì{' '}
            <span className="font-medium text-stone-900">mất hết</span>, trừ khi bạn có file sao lưu.
          </p>
          <p className="mt-3 text-sm text-stone-500">
            Lần sao lưu gần nhất:{' '}
            <span className="font-medium text-stone-800">{settings.lastBackupAt ? fmtDateTime(settings.lastBackupAt) : 'chưa có'}</span>
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button className={hasCloudPrimary ? 'btn-secondary' : 'btn-primary'} disabled={busy} onClick={share}>
              <Icon name="share" size={20} /> Sao lưu và gửi đi
            </button>
            <button className="btn-secondary" disabled={busy} onClick={download}>
              <Icon name="download" size={20} /> Lưu file vào máy
            </button>
          </div>
          <p className="mt-3 text-sm text-stone-500">
            Nên gửi file ra ngoài máy mỗi tuần một lần: Zalo cho chính mình, Google Drive hoặc email.
          </p>
        </div>

        <div className="card p-4">
          <h2 className="font-medium text-stone-900">Khôi phục / chuyển sang máy khác</h2>
          <p className="mt-1 text-sm text-stone-600">
            Cài ứng dụng trên máy mới rồi chọn file sao lưu ở đây. Dữ liệu đang có trên máy này sẽ bị thay thế.
          </p>
          <label className={`btn-secondary mt-3 w-full cursor-pointer ${busy ? 'pointer-events-none opacity-40' : ''}`}>
            Chọn file sao lưu
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                restore(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </Page>
  );
}
