import { exportBackup, parseBackup, restoreBackup } from '../backup/backup';
import { db } from '../db/schema';
import { apiFetch, hasSession, markCloudBackup, refreshMe, useCloud } from './api';

async function pipe(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Blob([data]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export const gzip = (data: Uint8Array<ArrayBuffer>) => pipe(data, new CompressionStream('gzip'));
export const gunzip = (data: Uint8Array<ArrayBuffer>) => pipe(data, new DecompressionStream('gzip'));

function deviceName(): string {
  const ua = navigator.userAgent;
  if (/iphone|ipad/i.test(ua)) return 'iPhone/iPad';
  if (/android/i.test(ua)) return 'Android';
  if (/windows/i.test(ua)) return 'Máy tính Windows';
  if (/mac/i.test(ua)) return 'Máy Mac';
  return 'Thiết bị khác';
}

/** Nén toàn bộ dữ liệu và đẩy lên đám mây. */
export async function uploadCloudBackup(): Promise<void> {
  const backup = await exportBackup();
  const body = await gzip(new TextEncoder().encode(JSON.stringify(backup)));
  const settings = (backup.data.settings?.[0] ?? {}) as { shopName?: string };
  await apiFetch('/backups', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/octet-stream',
      'x-shop-name': encodeURIComponent(settings.shopName ?? ''),
      'x-device': encodeURIComponent(deviceName()),
      'x-order-count': String(backup.data.orders?.length ?? 0),
    },
  });
  markCloudBackup(Date.now());
}

/** Tải một bản sao lưu từ đám mây về và thay toàn bộ dữ liệu trên máy. */
export async function restoreCloudBackup(id: string): Promise<void> {
  const res = await apiFetch(`/backups/${id}`);
  const text = new TextDecoder().decode(await gunzip(new Uint8Array(await res.arrayBuffer())));
  await restoreBackup(parseBackup(text));
  // Vừa lấy về xong thì không cần đẩy ngược lên ngay
  markCloudBackup(Date.now());
}

const AUTO_EVERY = 20 * 3600 * 1000;
let running = false;

/**
 * Tự sao lưu mỗi ngày một lần khi đang có mạng. Im lặng nếu lỗi (lần sau thử lại).
 * Không đẩy khi máy chưa có đơn nào, để máy mới cài không ghi đè bản tốt bằng dữ liệu trống.
 */
export async function autoCloudBackup(): Promise<void> {
  if (running || !hasSession() || !navigator.onLine) return;
  if (Date.now() - useCloud.getState().lastCloudBackupAt < AUTO_EVERY) return;
  running = true;
  try {
    if ((await db.orders.count()) === 0) return;
    const me = await refreshMe();
    if (!me?.active) return;
    await uploadCloudBackup();
  } catch {
    // mất mạng giữa chừng, hết hạn...: bỏ qua, lần sau thử lại
  } finally {
    running = false;
  }
}

export function startAutoCloudBackup() {
  setTimeout(autoCloudBackup, 15_000);
  setInterval(autoCloudBackup, 3600 * 1000);
  window.addEventListener('online', () => void autoCloudBackup());
}
