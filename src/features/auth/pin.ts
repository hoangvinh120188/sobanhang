import { create } from 'zustand';

const PIN_KEY = 'sbh.pin';
const LAST_ACTIVE_KEY = 'sbh.pinLastActive';
const SELL_FREE_KEY = 'sbh.pinSellFree';
const FAILS_KEY = 'sbh.pinFails';

export const PIN_IDLE_MS = 5 * 60 * 1000;
export const MAX_PIN_FAILS = 5;
export const PIN_LOCKOUT_MS = 30_000;

interface StoredPin {
  salt: string;
  hash: string;
}

export interface PinFails {
  count: number;
  until: number;
}

export interface PinFailState {
  count: number;
  until: number;
  locked: boolean;
  waitSeconds: number;
  remaining: number;
}

// Lưu trong localStorage (ngoài IndexedDB) để không lọt vào file sao lưu dữ liệu.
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

function parseStoredPin(): StoredPin | null {
  const raw = store.get(PIN_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPin>;
    if (typeof parsed?.salt === 'string' && parsed.salt && typeof parsed?.hash === 'string' && parsed.hash) {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasPin(): boolean {
  return parseStoredPin() !== null;
}

export function getSellFree(): boolean {
  return store.get(SELL_FREE_KEY) === '1';
}

export const usePin = create<{ hasPin: boolean; sellFree: boolean }>(() => ({
  hasPin: hasPin(),
  sellFree: getSellFree(),
}));

export function setSellFree(on: boolean): void {
  store.set(SELL_FREE_KEY, on ? '1' : null);
  usePin.setState({ sellFree: on });
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function hashPin(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function setPin(pin: string): Promise<void> {
  if (!isValidPin(pin)) throw new Error('Mã PIN phải gồm đúng 4 chữ số');
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await hashPin(pin, salt);
  store.set(PIN_KEY, JSON.stringify({ salt: toBase64(salt), hash }));
  store.set(FAILS_KEY, null);
  usePin.setState({ hasPin: true });
}

export async function checkPin(pin: string): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  const stored = parseStoredPin();
  if (!stored) return false;
  try {
    const salt = fromBase64(stored.salt);
    const hash = await hashPin(pin, salt);
    return constantTimeEqual(hash, stored.hash);
  } catch {
    return false;
  }
}

export function clearPin(): void {
  store.set(PIN_KEY, null);
  store.set(LAST_ACTIVE_KEY, null);
  store.set(SELL_FREE_KEY, null);
  store.set(FAILS_KEY, null);
  usePin.setState({ hasPin: false, sellFree: false });
}

export function touchActive(now = Date.now()): void {
  store.set(LAST_ACTIVE_KEY, String(now));
}

export function getLastActive(): number | null {
  const raw = store.get(LAST_ACTIVE_KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function shouldLock(lastActive: number | null, now: number): boolean {
  if (lastActive === null || !Number.isFinite(lastActive)) return true;
  return now - lastActive > PIN_IDLE_MS;
}

export function failState(fails: PinFails | null | undefined, now: number): PinFailState {
  if (!fails) {
    return { count: 0, until: 0, locked: false, waitSeconds: 0, remaining: MAX_PIN_FAILS };
  }
  const count = Number.isFinite(fails.count) && fails.count > 0 ? Math.floor(fails.count) : 0;
  const until = Number.isFinite(fails.until) && fails.until > 0 ? fails.until : 0;

  if (until > now) {
    return {
      count,
      until,
      locked: true,
      waitSeconds: Math.ceil((until - now) / 1000),
      remaining: 0,
    };
  }

  // Hết 30 giây khóa: cho thử lại và đếm lại từ 0.
  if (until > 0 && now >= until) {
    return { count: 0, until: 0, locked: false, waitSeconds: 0, remaining: MAX_PIN_FAILS };
  }

  const clamped = Math.min(count, MAX_PIN_FAILS);
  return {
    count: clamped,
    until: 0,
    locked: false,
    waitSeconds: 0,
    remaining: Math.max(0, MAX_PIN_FAILS - clamped),
  };
}

export function registerFail(fails: PinFails | null | undefined, now: number): PinFails {
  const current = failState(fails, now);
  if (current.locked) {
    return { count: current.count, until: current.until };
  }
  const nextCount = current.count + 1;
  if (nextCount >= MAX_PIN_FAILS) {
    return { count: nextCount, until: now + PIN_LOCKOUT_MS };
  }
  return { count: nextCount, until: 0 };
}

export function getFails(): PinFails {
  const raw = store.get(FAILS_KEY);
  if (!raw) return { count: 0, until: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<PinFails>;
    return {
      count: typeof parsed?.count === 'number' ? parsed.count : 0,
      until: typeof parsed?.until === 'number' ? parsed.until : 0,
    };
  } catch {
    return { count: 0, until: 0 };
  }
}

export function saveFails(fails: PinFails): void {
  store.set(FAILS_KEY, JSON.stringify(fails));
}

export function clearFails(): void {
  store.set(FAILS_KEY, null);
}
