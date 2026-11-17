import { exportBackup, parseBackup, restoreBackup } from '../backup/backup';
import { WRONG_PASSWORD, decryptBackup, decryptWithPassword, encryptBackup, isEncrypted, readKeyId } from '../backup/crypto';
import { db } from '../db/schema';
import { apiFetch, hasSession, markCloudBackup, refreshMe, useCloud } from './api';
import { getBackupKey, saveBackupKey, type BackupKey } from './backupKey';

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
  const key = getBackupKey();
  if (!key) throw new Error('Chưa đặt mật khẩu sao lưu');
  const backup = await exportBackup();
  const zipped = await gzip(new TextEncoder().encode(JSON.stringify(backup)));
  const body = await encryptBackup(zipped, key.rawKey, key.keyId, key.salt);
  const settings = (backup.data.settings?.[0] ?? {}) as { shopName?: string };
  await apiFetch('/backups', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/octet-stream',
      'x-encrypted': '1',
      'x-shop-name': encodeURIComponent(settings.shopName ?? ''),
      'x-device': encodeURIComponent(deviceName()),
      'x-order-count': String(backup.data.orders?.length ?? 0),
    },
  });
  markCloudBackup(Date.now());
}

/**
 * Tải một bản sao lưu từ đám mây về và thay toàn bộ dữ liệu trên máy.
 * Bản đã khóa: dùng chìa khóa trên máy nếu cùng keyId, không thì cần mật khẩu.
 */
export async function restoreCloudBackup(id: string, password?: string): Promise<void> {
  const res = await apiFetch(`/backups/${id}`);
  let data: Uint8Array<ArrayBuffer> = new Uint8Array(await res.arrayBuffer());
  let learned: BackupKey | null = null;
  if (isEncrypted(data)) {
    const local = getBackupKey();
    const fileKeyId = readKeyId(data)!;
    const sameKey = !!local && local.keyId.length === fileKeyId.length && local.keyId.every((b, i) => b === fileKeyId[i]);
    // Giải mã + kiểm tra hết rồi mới ghi vào máy: sai mật khẩu thì dữ liệu trên máy không bị đụng
    if (sameKey) {
      data = await decryptBackup(data, local!.rawKey);
    } else {
      if (!password) throw new Error(WRONG_PASSWORD);
      const r = await decryptWithPassword(data, password);
      data = r.plain;
      learned = { keyId: r.keyId, salt: r.salt, rawKey: r.rawKey };
    }
  }
  const backup = parseBackup(new TextDecoder().decode(await gunzip(data)));
  await restoreBackup(backup);
  // Máy mới nhập mật khẩu: giữ chìa khóa của bản cũ để tiếp tục sao lưu bằng đúng mật khẩu đó
  if (learned) saveBackupKey(learned);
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
  // Chưa đặt mật khẩu sao lưu: chủ tiệm phải tự đặt trước
  if (!getBackupKey()) return;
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
