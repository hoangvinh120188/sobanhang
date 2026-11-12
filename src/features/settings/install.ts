import { create } from 'zustand';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Giữ lại lời mời cài đặt của trình duyệt để hiện nút "Cài ứng dụng" đúng lúc. */
export const useInstall = create<{ event: InstallPromptEvent | null }>(() => ({ event: null }));

export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ event: null }));
}

export async function promptInstall() {
  const { event } = useInstall.getState();
  if (!event) return;
  await event.prompt();
  await event.userChoice;
  useInstall.setState({ event: null });
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
