import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '../../../src/ui/dialogs';
import { MonthProgressShareSheet } from '../components/MonthProgressShareSheet';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import { useExercises, usePrograms, useTapSettings } from '../hooks/useTapData';
import { isIOS, promptTapInstall, useInstall, useIsTapInstalled } from '../lib/install';

function IosInstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tap-ios-install-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="p-5">
          <h2 id="tap-ios-install-title" className="text-lg font-semibold text-stone-900">
            Cài Sổ Tập lên iPhone
          </h2>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-stone-700">
            <li>
              1. Mở trang này bằng <span className="font-medium text-stone-900">Safari</span>, bấm nút{' '}
              <span className="font-medium text-stone-900">Chia sẻ</span> ở thanh dưới.
            </li>
            <li>
              2. Kéo xuống, chọn{' '}
              <span className="font-medium text-stone-900">Thêm vào MH chính</span>, rồi bấm{' '}
              <span className="font-medium text-stone-900">Thêm</span>.
            </li>
          </ol>
        </div>
        <div className="bottom-bar">
          <button type="button" onClick={onClose} className="btn-primary w-full">
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

export function MorePage() {
  const settings = useTapSettings();
  const exercises = useExercises();
  const programs = usePrograms();
  const installEvent = useInstall((s) => s.event);
  const installed = useIsTapInstalled();
  const [iosOpen, setIosOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const activeProgram = programs?.find((p) => p.id === settings?.activeProgramId);

  const handleInstall = async () => {
    if (installEvent) {
      await promptTapInstall();
      return;
    }
    if (isIOS()) {
      setIosOpen(true);
      return;
    }
    toast('Mở menu trình duyệt và chọn Cài đặt hoặc Thêm vào màn hình chính');
  };

  return (
    <>
      <TapPage title="Thêm">
        <div className="space-y-3">
          <Link
            to="/giao-trinh"
            className="card flex min-h-16 items-center justify-between gap-3 p-4 transition-colors duration-150 hover:bg-stone-50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <TapIcon name="clipboard" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900">Giáo trình tập</div>
                <div className="truncate text-xs text-stone-500">
                  {activeProgram
                    ? `Đang theo: ${activeProgram.name}`
                    : `${programs ? programs.length : 0} giáo trình · Mẫu, tự tạo, gửi/nhận QR`}
                </div>
              </div>
            </div>
            <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
          </Link>

          <Link
            to="/bai-tap"
            className="card flex min-h-16 items-center justify-between gap-3 p-4 transition-colors duration-150 hover:bg-stone-50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <TapIcon name="dumbbell" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900">Thư viện bài tập</div>
                <div className="truncate text-xs text-stone-500">
                  {exercises ? `${exercises.length} bài tập` : 'Đang tải'} · Thêm bài tự tạo
                </div>
              </div>
            </div>
            <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
          </Link>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="card flex min-h-16 w-full items-center justify-between gap-3 p-4 text-left transition-colors duration-150 hover:bg-stone-50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <TapIcon name="share" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900">Chia sẻ tiến độ tháng</div>
                <div className="truncate text-xs text-stone-500">
                  Tạo ảnh tóm tắt số buổi, tổng tạ, cân nặng & kỷ lục để gửi Zalo
                </div>
              </div>
            </div>
            <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
          </button>

          <Link
            to="/cai-dat"
            className="card flex min-h-16 items-center justify-between gap-3 p-4 transition-colors duration-150 hover:bg-stone-50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <TapIcon name="settings" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900">Cài đặt hồ sơ & đồng hồ nghỉ</div>
                <div className="truncate text-xs text-stone-500">
                  Nghỉ {settings?.defaultRestSeconds ?? 90} giây · Chiều cao, rung & âm báo
                </div>
              </div>
            </div>
            <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
          </Link>

          <Link
            to="/sao-luu"
            className="card flex min-h-16 items-center justify-between gap-3 p-4 transition-colors duration-150 hover:bg-stone-50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <TapIcon name="download" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-stone-900">Sao lưu & khôi phục</div>
                <div className="truncate text-xs text-stone-500">
                  Xuất file JSON miễn phí, chuyển sang máy khác
                </div>
              </div>
            </div>
            <TapIcon name="right" size={18} className="shrink-0 text-stone-400" />
          </Link>

          <section className="card p-4">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                <TapIcon name="phone" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-medium text-stone-900">Cài ứng dụng lên máy</h2>
                <p className="mt-0.5 text-sm text-stone-500">
                  {installed
                    ? 'Sổ Tập đã được cài lên màn hình chính.'
                    : 'Mở nhanh từ màn hình chính và tập không cần mạng.'}
                </p>
              </div>
            </div>
            {!installed && (
              <button
                type="button"
                onClick={handleInstall}
                className="btn-primary mt-3 w-full"
              >
                Cài Sổ Tập lên màn hình chính
              </button>
            )}
          </section>
        </div>
      </TapPage>

      {iosOpen && <IosInstallSheet onClose={() => setIosOpen(false)} />}
      {shareOpen && <MonthProgressShareSheet onClose={() => setShareOpen(false)} />}
    </>
  );
}
