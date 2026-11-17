import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkPin,
  clearPin,
  failState,
  getLastActive,
  getSellFree,
  hasPin,
  isValidPin,
  PIN_IDLE_MS,
  PIN_LOCKOUT_MS,
  registerFail,
  setPin,
  setSellFree,
  shouldLock,
  touchActive,
} from './pin';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('isValidPin', () => {
  it('chấp nhận đúng 4 chữ số', () => {
    expect(isValidPin('0000')).toBe(true);
    expect(isValidPin('2580')).toBe(true);
  });

  it('từ chối độ dài khác 4 hoặc có ký tự không phải số', () => {
    expect(isValidPin('')).toBe(false);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('12 4')).toBe(false);
  });
});

describe('shouldLock', () => {
  const now = 1_000_000;

  it('khóa khi chưa từng ghi nhận hoạt động', () => {
    expect(shouldLock(null, now)).toBe(true);
    expect(shouldLock(Number.NaN, now)).toBe(true);
  });

  it('không khóa khi trong hạn 5 phút (kể cả đúng mốc 5 phút)', () => {
    expect(shouldLock(now - 1000, now)).toBe(false);
    expect(shouldLock(now - PIN_IDLE_MS, now)).toBe(false);
  });

  it('khóa khi quá 5 phút không dùng', () => {
    expect(shouldLock(now - PIN_IDLE_MS - 1, now)).toBe(true);
  });
});

describe('failState và registerFail', () => {
  it('đếm sai 1 đến 4 lần, mỗi lần giảm số lượt còn lại', () => {
    let fails = { count: 0, until: 0 };
    expect(failState(fails, 1000)).toEqual({
      count: 0,
      until: 0,
      locked: false,
      waitSeconds: 0,
      remaining: 5,
    });

    fails = registerFail(fails, 1000);
    expect(failState(fails, 1000)).toEqual({
      count: 1,
      until: 0,
      locked: false,
      waitSeconds: 0,
      remaining: 4,
    });

    fails = registerFail(fails, 2000);
    fails = registerFail(fails, 3000);
    fails = registerFail(fails, 4000);
    expect(failState(fails, 4000)).toEqual({
      count: 4,
      until: 0,
      locked: false,
      waitSeconds: 0,
      remaining: 1,
    });
  });

  it('sai 5 lần liên tiếp thì khóa 30 giây và đếm ngược', () => {
    let fails = { count: 4, until: 0 };
    const t = 10_000;
    fails = registerFail(fails, t);
    expect(fails).toEqual({ count: 5, until: t + PIN_LOCKOUT_MS });

    expect(failState(fails, t)).toEqual({
      count: 5,
      until: t + 30_000,
      locked: true,
      waitSeconds: 30,
      remaining: 0,
    });

    expect(failState(fails, t + 29_100).waitSeconds).toBe(1);

    // Đang bị khóa thì registerFail giữ nguyên mốc khóa
    expect(registerFail(fails, t + 5000)).toEqual({ count: 5, until: t + 30_000 });
  });

  it('hết 30 giây được thử lại và đếm lại từ 0', () => {
    const t = 10_000;
    const locked = { count: 5, until: t + PIN_LOCKOUT_MS };

    expect(failState(locked, t + PIN_LOCKOUT_MS)).toEqual({
      count: 0,
      until: 0,
      locked: false,
      waitSeconds: 0,
      remaining: 5,
    });

    const nextFail = registerFail(locked, t + PIN_LOCKOUT_MS);
    expect(nextFail).toEqual({ count: 1, until: 0 });
  });
});

describe('lưu trữ và băm PIN trong localStorage', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('băm PIN bằng PBKDF2, không lưu PIN gốc, kiểm tra đúng/sai và xóa sạch 4 khóa', async () => {
    expect(hasPin()).toBe(false);

    await setPin('2580');
    expect(hasPin()).toBe(true);

    const raw = storage.getItem('sbh.pin');
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('2580');

    expect(await checkPin('2580')).toBe(true);
    expect(await checkPin('1234')).toBe(false);

    touchActive(123456);
    setSellFree(true);
    storage.setItem('sbh.pinFails', JSON.stringify({ count: 2, until: 0 }));

    expect(getLastActive()).toBe(123456);
    expect(getSellFree()).toBe(true);

    clearPin();
    expect(hasPin()).toBe(false);
    expect(getLastActive()).toBeNull();
    expect(getSellFree()).toBe(false);
    expect(storage.getItem('sbh.pinFails')).toBeNull();
  });
});
