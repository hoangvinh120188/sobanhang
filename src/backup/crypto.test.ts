import { describe, expect, it } from 'vitest';
import {
  decryptBackup,
  decryptWithPassword,
  deriveBackupKey,
  encryptBackup,
  generateKeyId,
  generateSalt,
  isEncrypted,
  isValidBackupPassword,
  readKeyId,
  readSalt,
} from './crypto';

const IT = 1000; // ít vòng cho test chạy nhanh
const plain = new TextEncoder().encode('{"data":"Bánh mì Cô Ba"}');
const WRONG = 'Mật khẩu sao lưu không đúng';

describe('luật mật khẩu sao lưu', () => {
  it('chấp nhận mật khẩu đạt luật', () => {
    expect(isValidBackupPassword('Abc@12')).toBeNull();
    expect(isValidBackupPassword('Đức#xx')).toBeNull();
    // chữ có dấu viết ở dạng tổ hợp vẫn được chuẩn hóa
    expect(isValidBackupPassword('D̂uc#xx'.normalize('NFD'))).toBeNull();
  });
  it('từ chối mật khẩu không đạt', () => {
    expect(isValidBackupPassword('abc@12')).toMatch(/viết hoa/);
    expect(isValidBackupPassword('Abc123')).toMatch(/đặc biệt/);
    expect(isValidBackupPassword('Ab@1')).toMatch(/6 ký tự/);
    expect(isValidBackupPassword(' Abc@12')).toMatch(/khoảng trắng/);
    expect(isValidBackupPassword('Abc@12 ')).toMatch(/khoảng trắng/);
    expect(isValidBackupPassword('Abc 12')).toMatch(/đặc biệt/);
  });
});

describe('mã hóa bản sao lưu', () => {
  const password = 'Abc@12';
  const keyId = generateKeyId();
  const salt = generateSalt();

  it('cùng mật khẩu + salt ra cùng chìa khóa; khác thì khác', async () => {
    const a = await deriveBackupKey(password, salt, IT);
    const b = await deriveBackupKey(password, salt, IT);
    expect(a).toHaveLength(32);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    expect(Buffer.from(await deriveBackupKey('Abc@13', salt, IT)).equals(Buffer.from(a))).toBe(false);
    expect(Buffer.from(await deriveBackupKey(password, generateSalt(), IT)).equals(Buffer.from(a))).toBe(false);
  });

  it('mã hóa rồi giải mã bằng chìa khóa ra đúng dữ liệu', async () => {
    const raw = await deriveBackupKey(password, salt, IT);
    const enc = await encryptBackup(plain, raw, keyId, salt);
    expect(isEncrypted(enc)).toBe(true);
    expect(isEncrypted(plain)).toBe(false);
    expect(Array.from(readKeyId(enc)!)).toEqual(Array.from(keyId));
    expect(Array.from(readSalt(enc)!)).toEqual(Array.from(salt));
    expect(readKeyId(plain)).toBeNull();
    expect(await decryptBackup(enc, raw)).toEqual(plain);
  });

  it('giải mã bằng mật khẩu trả về keyId, salt, chìa khóa khớp header', async () => {
    const raw = await deriveBackupKey(password, salt, IT);
    const enc = await encryptBackup(plain, raw, keyId, salt);
    const r = await decryptWithPassword(enc, password, IT);
    expect(r.plain).toEqual(plain);
    expect(Array.from(r.keyId)).toEqual(Array.from(keyId));
    expect(Array.from(r.salt)).toEqual(Array.from(salt));
    expect(Buffer.from(r.rawKey).equals(Buffer.from(raw))).toBe(true);
  });

  it('sai mật khẩu hoặc sai chìa khóa thì báo đúng câu', async () => {
    const raw = await deriveBackupKey(password, salt, IT);
    const enc = await encryptBackup(plain, raw, keyId, salt);
    await expect(decryptWithPassword(enc, 'Abc@13', IT)).rejects.toThrow(WRONG);
    await expect(decryptBackup(enc, await deriveBackupKey('Abc@13', salt, IT))).rejects.toThrow(WRONG);
    await expect(decryptWithPassword(plain, password, IT)).rejects.toThrow(WRONG);
  });

  it('sửa 1 byte header hoặc dữ liệu thì lỗi', async () => {
    const raw = await deriveBackupKey(password, salt, IT);
    const enc = await encryptBackup(plain, raw, keyId, salt);
    for (const pos of [6, 20, 35, 45, enc.length - 1]) {
      const bad = enc.slice();
      bad[pos] ^= 1;
      await expect(decryptBackup(bad, raw)).rejects.toThrow(WRONG);
    }
  });

  it('hai lần mã hóa cùng dữ liệu ra kết quả khác nhau', async () => {
    const raw = await deriveBackupKey(password, salt, IT);
    const a = await encryptBackup(plain, raw, keyId, salt);
    const b = await encryptBackup(plain, raw, keyId, salt);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
  });
});
