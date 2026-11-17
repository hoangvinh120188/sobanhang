import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from './api';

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

const sampleMe: Me = {
  email: 'chutiem@example.com',
  name: 'Chủ Tiệm',
  payCode: 'SBH23456',
  trialEndsAt: 2_000_000,
  paidUntil: 0,
  activeUntil: 2_000_000,
  active: true,
  isAdmin: false,
};

describe('phiên đăng nhập phía app (useCloud)', () => {
  let storage: Storage;

  beforeEach(() => {
    vi.resetModules();
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('khởi tạo khi máy mới chưa đăng nhập', async () => {
    const { useCloud, hasSession } = await import('./api');
    expect(useCloud.getState().signedIn).toBe(false);
    expect(useCloud.getState().session).toBe(false);
    expect(hasSession()).toBe(false);
    expect(storage.getItem('sbh.signedIn')).toBeNull();
  });

  it('máy cũ chỉ có sbh.session: vẫn vào thẳng app và tự ghi sbh.signedIn = 1', async () => {
    storage.setItem('sbh.session', 'legacy-token');
    const { useCloud, hasSession } = await import('./api');
    expect(useCloud.getState().signedIn).toBe(true);
    expect(useCloud.getState().session).toBe(true);
    expect(hasSession()).toBe(true);
    expect(storage.getItem('sbh.signedIn')).toBe('1');
  });

  it('máy đã hết phiên (chỉ còn sbh.signedIn): vẫn giữ signedIn = true, session = false', async () => {
    storage.setItem('sbh.signedIn', '1');
    const { useCloud, hasSession } = await import('./api');
    expect(useCloud.getState().signedIn).toBe(true);
    expect(useCloud.getState().session).toBe(false);
    expect(hasSession()).toBe(false);
  });

  it('loginWithGoogle, refreshMe gia hạn token không lọt vào me, 401 hạ phiên, 403 giữ phiên, logout xóa hết', async () => {
    const { useCloud, loginWithGoogle, refreshMe, apiFetch, logout, hasSession } = await import('./api');

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/google') {
        return new Response(JSON.stringify({ token: 'tok-1', me: sampleMe }), { status: 200 });
      }
      if (url === '/api/me') {
        return new Response(JSON.stringify({ ...sampleMe, token: 'tok-2' }), { status: 200 });
      }
      if (url === '/api/locked') {
        return new Response(JSON.stringify({ error: 'Tài khoản đã bị khóa' }), { status: 403 });
      }
      if (url === '/api/expired') {
        return new Response(JSON.stringify({ error: 'Bạn cần đăng nhập lại' }), { status: 401 });
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await loginWithGoogle('google-cred');
    expect(storage.getItem('sbh.session')).toBe('tok-1');
    expect(storage.getItem('sbh.signedIn')).toBe('1');
    expect(useCloud.getState().signedIn).toBe(true);
    expect(useCloud.getState().session).toBe(true);
    expect(useCloud.getState().me).toEqual(sampleMe);

    const refreshed = await refreshMe();
    expect(storage.getItem('sbh.session')).toBe('tok-2');
    expect(refreshed).toEqual(sampleMe);
    expect('token' in (refreshed ?? {})).toBe(false);
    expect('token' in (useCloud.getState().me ?? {})).toBe(false);

    // 403 không hạ phiên
    await expect(apiFetch('/locked')).rejects.toMatchObject({ status: 403 });
    expect(storage.getItem('sbh.session')).toBe('tok-2');
    expect(useCloud.getState().session).toBe(true);
    expect(useCloud.getState().signedIn).toBe(true);

    // 401 chỉ gọi dropSession: xóa token, giữ signedIn
    await expect(apiFetch('/expired')).rejects.toMatchObject({ status: 401 });
    expect(storage.getItem('sbh.session')).toBeNull();
    expect(storage.getItem('sbh.signedIn')).toBe('1');
    expect(hasSession()).toBe(false);
    expect(useCloud.getState().session).toBe(false);
    expect(useCloud.getState().me).toBeNull();
    expect(useCloud.getState().signedIn).toBe(true);

    // Đăng nhập lại rồi logout chủ động: xóa sạch cả hai khóa
    await loginWithGoogle('google-cred');
    logout();
    expect(storage.getItem('sbh.session')).toBeNull();
    expect(storage.getItem('sbh.signedIn')).toBeNull();
    expect(useCloud.getState().signedIn).toBe(false);
    expect(useCloud.getState().session).toBe(false);
    expect(useCloud.getState().me).toBeNull();
  });

  it('refreshMe bỏ qua token rỗng hoặc không phải chuỗi', async () => {
    storage.setItem('sbh.session', 'tok-keep');
    storage.setItem('sbh.signedIn', '1');
    const { refreshMe } = await import('./api');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ...sampleMe, token: '' }), { status: 200 })),
    );
    await refreshMe();
    expect(storage.getItem('sbh.session')).toBe('tok-keep');
  });
});
