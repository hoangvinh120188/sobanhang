import { create } from 'zustand';
import { deriveBackupKey, fromHex, generateKeyId, generateSalt, toHex } from '../backup/crypto';

/* Chìa khóa sao lưu (không phải mật khẩu) lưu ở localStorage, ngoài IndexedDB nên không lọt vào file sao lưu.
   Đăng xuất không xóa chìa khóa. */

const KEY = 'sbh.backupKey';

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // chế độ riêng tư: bỏ qua
    }
  },
};

// Bản thử cũ lưu thẳng mã: xóa đi
store.set('sbh.recoveryCode', null);
store.set('sbh.recoveryKeyId', null);

export interface BackupKey {
  keyId: Uint8Array<ArrayBuffer>;
  salt: Uint8Array<ArrayBuffer>;
  rawKey: Uint8Array<ArrayBuffer>;
}

export function getBackupKey(): BackupKey | null {
  const raw = store.get(KEY);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as { keyId?: string; salt?: string; key?: string };
    const keyId = fromHex(p.keyId ?? '');
    const salt = fromHex(p.salt ?? '');
    const rawKey = fromHex(p.key ?? '');
    return keyId && salt && rawKey && rawKey.length === 32 ? { keyId, salt, rawKey } : null;
  } catch {
    return null;
  }
}

export const useBackupKey = create<{ has: boolean }>(() => ({ has: getBackupKey() !== null }));

export function saveBackupKey(k: BackupKey): void {
  store.set(KEY, JSON.stringify({ keyId: toHex(k.keyId), salt: toHex(k.salt), key: toHex(k.rawKey) }));
  useBackupKey.setState({ has: true });
}

/** Đặt mật khẩu mới: sinh keyId + salt mới, ra chìa khóa rồi lưu chìa khóa (không lưu mật khẩu). */
export async function setBackupPassword(password: string): Promise<void> {
  const keyId = generateKeyId();
  const salt = generateSalt();
  const rawKey = await deriveBackupKey(password, salt);
  saveBackupKey({ keyId, salt, rawKey });
}

export function clearBackupKey(): void {
  store.set(KEY, null);
  useBackupKey.setState({ has: false });
}
