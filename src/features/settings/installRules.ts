export const INSTALL_BAR_DISMISS_MS = 3 * 24 * 3600 * 1000;

/** Quyết định có hiện thanh "Cài app" ở đáy trang công khai/đăng nhập hay không. */
export function shouldShowInstallBar({
  installed,
  dismissedAt,
  now,
}: {
  installed: boolean;
  dismissedAt?: number | null;
  now: number;
}): boolean {
  if (installed) return false;
  if (dismissedAt != null && Number.isFinite(dismissedAt) && now - dismissedAt < INSTALL_BAR_DISMISS_MS) {
    return false;
  }
  return true;
}

/** Quyết định có hiện dải nhắc cài app ở đầu ứng dụng hay không. */
export function shouldShowInAppReminder({
  installed,
  done,
}: {
  installed: boolean;
  done: boolean;
}): boolean {
  return !installed && !done;
}

/** Nhận biết trình duyệt trên iPhone không phải Safari (Zalo, Facebook, Chrome, Firefox, Instagram). */
export function isNonSafariIOSBrowser(userAgent: string): boolean {
  return /CriOS|FxiOS|Zalo|FBAN|FBAV|Instagram/i.test(userAgent);
}
