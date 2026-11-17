import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../../ui/Icon';
import { isInstalled, isIOS, promptInstall, useInstall } from './install';
import { isNonSafariIOSBrowser, shouldShowInAppReminder, shouldShowInstallBar } from './installRules';

const DISMISS_AT_KEY = 'sbh.installBarDismissedAt';
const REMINDER_DONE_KEY = 'sbh.installReminderDone';

function readDismissedAt(): number | null {
  try {
    const raw = localStorage.getItem(DISMISS_AT_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function writeDismissedAt(now: number) {
  try {
    localStorage.setItem(DISMISS_AT_KEY, String(now));
  } catch {
    // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
  }
}

function readReminderDone(): boolean {
  try {
    return localStorage.getItem(REMINDER_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeReminderDone() {
  try {
    localStorage.setItem(REMINDER_DONE_KEY, '1');
  } catch {
    // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
  }
}

function useIsInstalled() {
  const [installed, setInstalled] = useState(() => isInstalled());

  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener('appinstalled', onInstalled);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onChange = () => {
      if (isInstalled()) setInstalled(true);
    };
    mq?.addEventListener?.('change', onChange);
    return () => {
      window.removeEventListener('appinstalled', onInstalled);
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);

  return installed;
}

function useInstallAction() {
  const installEvent = useInstall((s) => s.event);
  const navigate = useNavigate();
  const [iosSheetOpen, setIosSheetOpen] = useState(false);

  const handleInstall = () => {
    if (installEvent) {
      void promptInstall();
      return;
    }
    if (isIOS()) {
      setIosSheetOpen(true);
      return;
    }
    navigate('/huong-dan-cai');
  };

  return {
    handleInstall,
    iosSheetOpen,
    closeIosSheet: () => setIosSheetOpen(false),
  };
}

function IosInstallSheet({ onClose }: { onClose: () => void }) {
  const nonSafari = isNonSafariIOSBrowser(navigator.userAgent);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-sheet-title"
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300" aria-hidden />
          <h2 id="ios-install-sheet-title" className="text-lg font-semibold text-stone-900">
            Cài Sổ Bán Hàng lên iPhone
          </h2>

          {nonSafari && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base font-medium text-amber-900">
              Hãy mở link này bằng Safari trước.
            </p>
          )}

          <ol className="mt-4 flex flex-col gap-3 text-base leading-relaxed text-stone-800">
            <li>
              1. Bấm nút <span className="font-medium text-stone-900">Chia sẻ</span> ở thanh dưới của Safari (ô vuông có mũi tên lên{' '}
              <Icon name="share" size={18} className="inline-block align-text-bottom text-brand-700" />)
            </li>
            <li>
              2. Kéo xuống, chọn <span className="font-medium text-stone-900">Thêm vào MH chính</span>, rồi bấm{' '}
              <span className="font-medium text-stone-900">Thêm</span>
            </li>
          </ol>

          <Link
            to="/huong-dan-cai"
            onClick={onClose}
            className="mt-3 inline-flex min-h-11 items-center text-base font-medium text-brand-700 underline underline-offset-4"
          >
            Xem hướng dẫn có hình
          </Link>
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

/** Thanh cố định ở đáy màn hình nhắc cài ứng dụng khi mở trên trình duyệt. */
export function InstallBar() {
  const installed = useIsInstalled();
  const [dismissedAt, setDismissedAt] = useState<number | null>(() => readDismissedAt());
  const { handleInstall, iosSheetOpen, closeIosSheet } = useInstallAction();
  const barRef = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(124);

  const visible = shouldShowInstallBar({
    installed,
    dismissedAt,
    now: Date.now(),
  });

  useLayoutEffect(() => {
    if (!visible) return;
    const el = barRef.current;
    if (!el) return;
    const update = () => setBarHeight(el.getBoundingClientRect().height);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible]);

  if (!visible) return null;

  const dismiss = () => {
    const now = Date.now();
    writeDismissedAt(now);
    setDismissedAt(now);
  };

  return (
    <>
      <div className="w-full shrink-0" style={{ height: barHeight }} aria-hidden />
      <div ref={barRef} className="bottom-bar fixed inset-x-0 bottom-0 z-30">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src="favicon.svg" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug font-medium text-stone-900">Cài Sổ Bán Hàng vào điện thoại</p>
              <p className="text-xs leading-snug text-stone-500">Mở nhanh như app, bán không cần mạng</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={dismiss} className="btn-ghost shrink-0 px-3 text-sm">
              Để sau
            </button>
            <button type="button" onClick={handleInstall} className="btn-primary flex-1 sm:flex-none sm:px-6">
              Cài app
            </button>
          </div>
        </div>
      </div>

      {iosSheetOpen && <IosInstallSheet onClose={closeIosSheet} />}
    </>
  );
}

/** Dải nhắc cài ứng dụng ở đầu app sau khi đã đăng nhập nhưng chưa cài. */
export function InstallReminder() {
  const { pathname } = useLocation();
  const installed = useIsInstalled();
  const [done, setDone] = useState<boolean>(() => readReminderDone());
  const { handleInstall, iosSheetOpen, closeIosSheet } = useInstallAction();

  if (pathname !== '/' || !shouldShowInAppReminder({ installed, done })) return null;

  const close = () => {
    writeReminderDone();
    setDone(true);
  };

  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-brand-200 bg-brand-50 pr-1 pl-4 text-sm font-medium text-stone-900">
        <Icon name="phone" size={18} className="shrink-0 text-brand-700" />
        <span className="min-w-0 flex-1 truncate">Cài app lên màn hình chính</span>
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl px-3 text-sm font-medium text-brand-700 underline underline-offset-4 transition-colors duration-150 hover:bg-brand-100 active:scale-[0.98]"
        >
          Cài
        </button>
        <button type="button" onClick={close} aria-label="Đóng" className="btn-icon text-stone-600 hover:bg-brand-100">
          <Icon name="x" size={18} />
        </button>
      </div>

      {iosSheetOpen && <IosInstallSheet onClose={closeIosSheet} />}
    </>
  );
}
