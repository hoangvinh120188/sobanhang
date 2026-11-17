/* Mã hóa bản sao lưu đám mây bằng mật khẩu sao lưu do chủ tiệm tự đặt. Logic thuần, dùng crypto.subtle có sẵn.
   Máy chỉ giữ "chìa khóa" đã băm ra từ mật khẩu, không giữ chính mật khẩu. */

export const PBKDF2_ITERATIONS = 600_000;
export const WRONG_PASSWORD = 'Mật khẩu sao lưu không đúng';

const MAGIC = [0x53, 0x42, 0x48, 0x45]; // "SBHE"
const VERSION = 1;
const KEY_ID_LEN = 8;
const SALT_LEN = 16;
const IV_LEN = 12;
const HEADER_LEN = 4 + 1 + KEY_ID_LEN + SALT_LEN + IV_LEN; // 41

type Bytes = Uint8Array<ArrayBuffer>;

const norm = (pw: string) => pw.normalize('NFC');

/** Trả câu báo lỗi tiếng Việt, hoặc null nếu mật khẩu đạt luật. */
export function isValidBackupPassword(pw: string): string | null {
  const p = norm(pw);
  if (p !== p.trim()) return 'Mật khẩu không được có khoảng trắng ở đầu hoặc cuối';
  if ([...p].length < 6) return 'Mật khẩu cần ít nhất 6 ký tự';
  if (!/\p{Lu}/u.test(p)) return 'Mật khẩu cần ít nhất 1 chữ viết hoa';
  if (!/[^\p{L}\p{N}\s]/u.test(p)) return 'Mật khẩu cần ít nhất 1 ký tự đặc biệt, ví dụ @ # ! $';
  return null;
}

export const generateKeyId = (): Bytes => crypto.getRandomValues(new Uint8Array(KEY_ID_LEN));
export const generateSalt = (): Bytes => crypto.getRandomValues(new Uint8Array(SALT_LEN));

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(hex: string): Bytes | null {
  if (!/^([0-9a-f]{2})+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Mật khẩu + salt → chìa khóa AES 32 byte. */
export async function deriveBackupKey(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<Bytes> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as Bytes, iterations, hash: 'SHA-256' }, base, 256);
  return new Uint8Array(bits);
}

const aesKey = (raw: Uint8Array) => crypto.subtle.importKey('raw', raw as Bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);

export function isEncrypted(data: Uint8Array): boolean {
  return data.length >= HEADER_LEN && MAGIC.every((b, i) => data[i] === b);
}

export function readKeyId(data: Uint8Array): Bytes | null {
  return isEncrypted(data) ? data.slice(5, 5 + KEY_ID_LEN) : null;
}

export function readSalt(data: Uint8Array): Bytes | null {
  return isEncrypted(data) ? data.slice(5 + KEY_ID_LEN, 5 + KEY_ID_LEN + SALT_LEN) : null;
}

/** salt phải là salt đã dùng để ra rawKey; nó được ghi vào header để máy khác derive lại được. */
export async function encryptBackup(plain: Uint8Array, rawKey: Uint8Array, keyId: Uint8Array, salt: Uint8Array): Promise<Bytes> {
  if (keyId.length !== KEY_ID_LEN) throw new Error('keyId phải đúng 8 byte');
  if (salt.length !== SALT_LEN) throw new Error('salt phải đúng 16 byte');
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const header = new Uint8Array(HEADER_LEN);
  header.set(MAGIC, 0);
  header[4] = VERSION;
  header.set(keyId, 5);
  header.set(salt, 5 + KEY_ID_LEN);
  header.set(iv, 5 + KEY_ID_LEN + SALT_LEN);
  const body = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, await aesKey(rawKey), plain as Bytes),
  );
  const out = new Uint8Array(HEADER_LEN + body.length);
  out.set(header, 0);
  out.set(body, HEADER_LEN);
  return out;
}

export async function decryptBackup(data: Uint8Array, rawKey: Uint8Array): Promise<Bytes> {
  if (!isEncrypted(data) || data[4] !== VERSION) throw new Error(WRONG_PASSWORD);
  const header = data.slice(0, HEADER_LEN);
  const iv = data.slice(HEADER_LEN - IV_LEN, HEADER_LEN);
  try {
    return new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: header }, await aesKey(rawKey), data.slice(HEADER_LEN)),
    );
  } catch {
    throw new Error(WRONG_PASSWORD);
  }
}

/** Máy chưa có chìa khóa: dùng mật khẩu gõ tay. Trả cả chìa khóa để máy lưu lại. */
export async function decryptWithPassword(data: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS) {
  const keyId = readKeyId(data);
  const salt = readSalt(data);
  if (!keyId || !salt || data[4] !== VERSION) throw new Error(WRONG_PASSWORD);
  const rawKey = await deriveBackupKey(password, salt, iterations);
  const plain = await decryptBackup(data, rawKey);
  return { plain, rawKey, keyId, salt };
}
