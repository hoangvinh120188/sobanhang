import { useState } from 'react';
import { fmtDateTime } from '../../../src/domain/util';
import { downloadBlob, shareFile } from '../../../src/printing/share';
import { confirmDialog, toast, toastError } from '../../../src/ui/dialogs';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import {
  exportTapBackup,
  parseTapBackup,
  restoreTapBackup,
  tapBackupFileName,
} from '../domain/backup';
import { saveTapSettings, useTapSettings } from '../hooks/useTapData';

export function BackupPage() {
  const settings = useTapSettings();
  const [busy, setBusy] = useState(false);

  const makeFile = async () => {
    const at = Date.now();
    await saveTapSettings({ lastBackupAt: at });
    const blob = new Blob([JSON.stringify(await exportTapBackup())], {
      type: 'application/json',
    });
    return { blob, name: tapBackupFileName(at) };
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
      const res = await shareFile(blob, name, 'Sao lưu Sổ Tập');
      if (res === 'downloaded') toast('Đã lưu file sao lưu vào máy');
    });

  const restore = (file: File | undefined) =>
    run(async () => {
      if (!file) return;
      const backup = parseTapBackup(await file.text());
      const workoutCount = backup.data.workouts?.length ?? 0;
      const programCount = backup.data.programs?.length ?? 0;
      const metricCount = backup.data.bodyMetrics?.length ?? 0;
      const ok = await confirmDialog({
        title: 'Khôi phục từ file này?',
        message: `File sao lưu lúc ${fmtDateTime(backup.exportedAt)}, có ${workoutCount} buổi tập, ${programCount} giáo trình, ${metricCount} bản ghi cơ thể. Toàn bộ dữ liệu Sổ Tập đang có trên máy này sẽ bị thay thế.`,
        okText: 'Khôi phục',
        danger: true,
      });
      if (!ok) return;
      await restoreTapBackup(backup);
      try {
        localStorage.removeItem('sotap.restTimer');
        localStorage.removeItem('sotap.stopwatch');
      } catch {
        // Bỏ qua
      }
      toast('Đã khôi phục dữ liệu');
    });

  return (
    <TapPage title="Sao lưu & khôi phục" back="/them">
      <div className="space-y-3">
        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Sao lưu ra file (miễn phí)</h2>
          <p className="mt-1 text-sm leading-relaxed text-stone-700">
            Lịch sử tập luyện chỉ lưu trên máy này. Hãy xuất file sao lưu định kỳ để giữ an toàn khi đổi máy hoặc xóa dữ liệu trình duyệt.
          </p>
          <p className="mt-3 text-sm text-stone-500">
            Lần sao lưu gần nhất:{' '}
            <span className="font-medium text-stone-800">
              {settings?.lastBackupAt ? fmtDateTime(settings.lastBackupAt) : 'chưa có'}
            </span>
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" disabled={busy} onClick={share} className="btn-primary">
              <TapIcon name="share" size={20} />
              Sao lưu và gửi đi
            </button>
            <button type="button" disabled={busy} onClick={download} className="btn-secondary">
              <TapIcon name="download" size={20} />
              Lưu file vào máy
            </button>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Khôi phục từ file</h2>
          <p className="mt-1 text-sm text-stone-600">
            Chọn file JSON đã sao lưu từ Sổ Tập. Dữ liệu hiện tại trên máy sẽ được thay thế bằng nội dung file.
          </p>
          <label
            className={`btn-secondary mt-3 w-full cursor-pointer ${busy ? 'pointer-events-none opacity-40' : ''}`}
          >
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
        </section>
      </div>
    </TapPage>
  );
}
