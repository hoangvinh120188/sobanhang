import { useEffect, useState } from 'react';
import { create } from 'zustand';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const useInstall = create<{ event: InstallPromptEvent | null }>(() => ({ event: null }));

export function listenForTapInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ event: null }));
}

export async function promptTapInstall() {
  const { event } = useInstall.getState();
  if (!event) return false;
  await event.prompt();
  await event.userChoice;
  useInstall.setState({ event: null });
  return true;
}

export const isTapInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function useIsTapInstalled(): boolean {
  const [installed, setInstalled] = useState(() => isTapInstalled());
  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener('appinstalled', onInstalled);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onChange = () => {
      if (isTapInstalled()) setInstalled(true);
    };
    mq?.addEventListener?.('change', onChange);
    return () => {
      window.removeEventListener('appinstalled', onInstalled);
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);
  return installed;
}
