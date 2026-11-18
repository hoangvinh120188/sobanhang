import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getPlatformProxy } from 'wrangler';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    protected ctx: unknown;
    protected env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

import { signKitchenToken, signSession, verifyKitchenToken, verifySession } from './auth';
import worker, { type Env } from './index';
import { applyKitchen, KitchenRoom, type KitchenActor, type KitchenTicket } from './kitchenRoom';
import { addMonths, extend, isActive, newPayCode, trialEnd } from './sub';

const DAY = 24 * 3600 * 1000;
const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const SECRET = 'test-secret-0123456789abcdef';

const b64url = (data: Uint8Array | string) =>
  Buffer.from(data as Uint8Array)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let env: Env;
let googleKey: CryptoKeyPair;

/** Tạo ID token giả, ký bằng khoá mà test đưa ra như thể là khoá của Google. */
async function googleToken(claims: Record<string, unknown> = {}, key = googleKey.privateKey) {
  const header = b64url(JSON.stringify({ alg: 'RS256', kid: 'test-kid' }));
  const payload = b64url(
    JSON.stringify({
      iss: 'https://accounts.google.com',
      aud: CLIENT_ID,
      sub: 'user-1',
      email: 'Chu.Tiem@example.com',
      email_verified: true,
      name: 'Chủ Tiệm',
      exp: Math.floor(Date.now() / 1000) + 600,
      ...claims,
    }),
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(new Uint8Array(sig))}`;
}

const call = (path: string, init: RequestInit & { token?: string } = {}) =>
  worker.fetch(
    new Request(`https://app.test${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
    }),
    env,
  );

async function login(claims: Record<string, unknown> = {}) {
  const res = await call('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: await googleToken(claims) }) });
  expect(res.status).toBe(200);
  return (await res.json()) as { token: string; me: { email: string; active: boolean; isAdmin: boolean; payCode: string } };
}

beforeAll(async () => {
  proxy = await getPlatformProxy({ persist: false });
  env = {
    ...(proxy.env as unknown as Env),
    SESSION_SECRET: SECRET,
    GOOGLE_CLIENT_ID: CLIENT_ID,
    ADMIN_EMAILS: 'admin@example.com',
    PRICE_MONTH: '25000',
    PRICE_YEAR: '199000',
    TRIAL_DAYS: '30',
  };
  for (const file of [
    'migrations/0001_init.sql',
    'migrations/0002_encrypted.sql',
    'migrations/0003_admin.sql',
    'migrations/0004_kitchen.sql',
  ]) {
    const sql = readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n');
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await env.DB.prepare(stmt).run();
  }

  googleKey = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey('jwk', googleKey.publicKey);
  vi.stubGlobal('fetch', async (url: string) => {
    if (String(url).includes('googleapis.com/oauth2/v3/certs')) {
      return new Response(JSON.stringify({ keys: [{ ...jwk, kid: 'test-kid' }] }));
    }
    throw new Error(`fetch ngoài dự kiến: ${url}`);
  });
}, 60_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await proxy?.dispose();
});

describe('thuê bao', () => {
  const t = Date.UTC(2026, 0, 31, 10);
  it('cộng tháng theo lịch', () => {
    expect(new Date(addMonths(t, 1)).toISOString()).toBe('2026-02-28T10:00:00.000Z');
    expect(new Date(addMonths(t, 12)).toISOString()).toBe('2027-01-31T10:00:00.000Z');
  });
  it('gia hạn nối tiếp phần dùng thử còn lại, hết hạn thì tính từ hôm nay', () => {
    const user = { trialEndsAt: trialEnd(t, 30), paidUntil: 0 };
    expect(isActive(user, t + 29 * DAY)).toBe(true);
    expect(isActive(user, t + 31 * DAY)).toBe(false);
    expect(extend(user, t + 5 * DAY, 'month')).toBe(addMonths(user.trialEndsAt, 1));
    expect(extend(user, t + 100 * DAY, 'year')).toBe(addMonths(t + 100 * DAY, 12));
    expect(extend({ ...user, paidUntil: t + 200 * DAY }, t + 100 * DAY, 'month')).toBe(addMonths(t + 200 * DAY, 1));
  });
  it('mã chuyển khoản dễ đọc', () => {
    expect(newPayCode()).toMatch(/^SBH[A-HJ-NP-Z2-9]{5}$/);
  });
});

describe('phiên đăng nhập', () => {
  it('ký và kiểm tra', async () => {
    const token = await signSession('user-9', SECRET);
    expect(await verifySession(token, SECRET)).toBe('user-9');
    expect(await verifySession(token, 'another-secret-0123456789')).toBeNull();
    // Sửa một ký tự giữa chữ ký: ký tự cuối base64url có thể chỉ chứa bit đệm, đổi nó không làm sai chữ ký
    const mid = token.length - 10;
    const tampered = token.slice(0, mid) + (token[mid] === 'A' ? 'B' : 'A') + token.slice(mid + 1);
    expect(await verifySession(tampered, SECRET)).toBeNull();
    expect(await verifySession(token, SECRET, Date.now() + 91 * DAY)).toBeNull();
    await expect(signSession('u', '')).rejects.toThrow();
  });
});

describe('API', () => {
  it('từ chối đăng nhập Google giả', async () => {
    const post = (credential: string) => call('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) });
    expect((await post(await googleToken({ aud: 'app-khac' }))).status).toBe(401);
    expect((await post(await googleToken({ exp: Math.floor(Date.now() / 1000) - 10 }))).status).toBe(401);
    expect((await post(await googleToken({ email_verified: false }))).status).toBe(401);
    expect((await post(await googleToken({ iss: 'https://evil.example' }))).status).toBe(401);
    const other = (await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    expect((await post(await googleToken({}, other.privateKey))).status).toBe(401);
    expect((await post('khong.phai.token')).status).toBe(401);
  });

  it('chặn khi chưa đăng nhập', async () => {
    expect((await call('/api/me')).status).toBe(401);
    expect((await call('/api/backups', { token: 'sai.sai' })).status).toBe(401);
    expect((await call('/api/backups', { method: 'POST', body: 'x' })).status).toBe(401);
  });

  it('đăng nhập, sao lưu file lớn, lấy lại đúng từng byte', async () => {
    const { token, me } = await login();
    expect(me.email).toBe('chu.tiem@example.com');
    expect(me.active).toBe(true);
    expect(me.isAdmin).toBe(false);

    const data = new Uint8Array(2_500_000);
    for (let i = 0; i < data.length; i += 65536) crypto.getRandomValues(data.subarray(i, Math.min(i + 65536, data.length)));
    const up = await call('/api/backups', {
      method: 'POST',
      token,
      body: data,
      headers: { 'x-shop-name': encodeURIComponent('Bánh mì Cô Ba'), 'x-device': 'Android', 'x-order-count': '42' },
    });
    expect(up.status).toBe(200);
    const { id } = (await up.json()) as { id: string };

    const list = (await (await call('/api/backups', { token })).json()) as { id: string; shopName: string; orderCount: number; size: number }[];
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id, shopName: 'Bánh mì Cô Ba', orderCount: 42, size: 2_500_000 });

    const down = await call(`/api/backups/${id}`, { token });
    expect(down.status).toBe(200);
    expect(Buffer.from(await down.arrayBuffer()).equals(Buffer.from(data))).toBe(true);

    // Người khác không lấy được file của mình
    const stranger = await login({ sub: 'user-2', email: 'khac@example.com' });
    expect((await call(`/api/backups/${id}`, { token: stranger.token })).status).toBe(404);
    expect(await (await call('/api/backups', { token: stranger.token })).json()).toEqual([]);
  });

  it('chỉ giữ 7 bản gần nhất', async () => {
    const { token } = await login({ sub: 'user-3', email: 'ba@example.com' });
    for (let i = 0; i < 9; i++) {
      expect((await call('/api/backups', { method: 'POST', token, body: new Uint8Array([i + 1]) })).status).toBe(200);
    }
    const list = (await (await call('/api/backups', { token })).json()) as { id: string }[];
    expect(list).toHaveLength(7);
    const chunks = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id IN (SELECT id FROM backups WHERE user_id = ?)',
    )
      .bind('user-3')
      .first<{ n: number }>();
    expect(chunks!.n).toBe(7);
    const orphans = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id NOT IN (SELECT id FROM backups)',
    ).first<{ n: number }>();
    expect(orphans!.n).toBe(0);
  });

  it('bản mã hóa: đánh dấu, kiểm byte đầu, dọn bản cũ chưa mã hóa của chính người đó', async () => {
    const sbhe = (n: number) => new Uint8Array([0x53, 0x42, 0x48, 0x45, 1, n]);
    const a = await login({ sub: 'user-6', email: 'sau@example.com' });
    const b = await login({ sub: 'user-7', email: 'bay@example.com' });
    const post = (token: string, body: Uint8Array, enc: boolean) =>
      call('/api/backups', { method: 'POST', token, body, headers: enc ? { 'x-encrypted': '1' } : {} });
    const list = async (token: string) =>
      (await (await call('/api/backups', { token })).json()) as { id: string; encrypted: boolean }[];

    expect((await post(a.token, new Uint8Array([1]), false)).status).toBe(200);
    expect((await post(a.token, new Uint8Array([2]), false)).status).toBe(200);
    expect((await post(b.token, new Uint8Array([3]), false)).status).toBe(200);
    expect((await list(a.token)).every((x) => x.encrypted === false)).toBe(true);

    // Header có nhưng byte sai: từ chối, không ghi gì
    const bad = await post(a.token, new Uint8Array([9, 9, 9, 9, 9]), true);
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: string }).error).toBe('File sao lưu mã hóa không hợp lệ');
    expect(await list(a.token)).toHaveLength(2);

    expect((await post(a.token, sbhe(1), true)).status).toBe(200);
    const after = await list(a.token);
    expect(after).toHaveLength(1);
    expect(after[0].encrypted).toBe(true);

    const orphans = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id NOT IN (SELECT id FROM backups)',
    ).first<{ n: number }>();
    expect(orphans!.n).toBe(0);
    const chunksA = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id IN (SELECT id FROM backups WHERE user_id = ?)',
    )
      .bind('user-6')
      .first<{ n: number }>();
    expect(chunksA!.n).toBe(1);

    // Người khác vẫn còn bản chưa mã hóa của mình
    const others = await list(b.token);
    expect(others).toHaveLength(1);
    expect(others[0].encrypted).toBe(false);
  });

  it('hết hạn thì không sao lưu được nhưng vẫn lấy lại được; quản trị kích hoạt thì dùng tiếp', async () => {
    const { token } = await login({ sub: 'user-4', email: 'bon@example.com' });
    const up = await call('/api/backups', { method: 'POST', token, body: new Uint8Array([7, 7, 7]) });
    const { id } = (await up.json()) as { id: string };

    await env.DB.prepare('UPDATE users SET trial_ends_at = ? WHERE id = ?').bind(Date.now() - DAY, 'user-4').run();
    const me = (await (await call('/api/me', { token })).json()) as { active: boolean };
    expect(me.active).toBe(false);
    expect((await call('/api/backups', { method: 'POST', token, body: new Uint8Array([1]) })).status).toBe(402);
    expect((await call(`/api/backups/${id}`, { token })).status).toBe(200);

    // Người thường không kích hoạt được, kể cả cho chính mình
    const body = JSON.stringify({ userId: 'user-4', plan: 'year' });
    expect((await call('/api/admin/activate', { method: 'POST', token, body })).status).toBe(403);
    expect((await call('/api/admin/users', { token })).status).toBe(403);

    const admin = await login({ sub: 'admin-1', email: 'admin@example.com' });
    expect(admin.me.isAdmin).toBe(true);
    const users = (await (await call('/api/admin/users?q=bon@', { token: admin.token })).json()) as { id: string }[];
    expect(users.map((u) => u.id)).toEqual(['user-4']);

    const act = await call('/api/admin/activate', { method: 'POST', token: admin.token, body });
    expect(act.status).toBe(200);
    const after = (await act.json()) as { active: boolean; paidUntil: number };
    expect(after.active).toBe(true);
    expect(after.paidUntil).toBeGreaterThan(Date.now() + 360 * DAY);
    expect((await call('/api/backups', { method: 'POST', token, body: new Uint8Array([1]) })).status).toBe(200);

    const pay = await env.DB.prepare('SELECT * FROM payments WHERE user_id = ?').bind('user-4').first<{ amount: number; admin_email: string }>();
    expect(pay).toMatchObject({ amount: 199000, admin_email: 'admin@example.com' });
    expect((await call('/api/admin/activate', { method: 'POST', token: admin.token, body: '{"userId":"user-4","plan":"x"}' })).status).toBe(400);
  });

  it('xoá tài khoản thì xoá hết dữ liệu', async () => {
    const { token } = await login({ sub: 'user-5', email: 'nam@example.com' });
    await call('/api/backups', { method: 'POST', token, body: new Uint8Array([1, 2]) });
    expect((await call('/api/account', { method: 'DELETE', token })).status).toBe(200);
    expect((await call('/api/me', { token })).status).toBe(401);
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM backups WHERE user_id = ?').bind('user-5').first<{ n: number }>();
    expect(left!.n).toBe(0);
  });

  it('quản trị: người thường bị chặn ở cả 4 route mới', async () => {
    const u = await login({ sub: 'adm-u1', email: 'thuong@example.com' });
    const post = (path: string, body: object) => call(path, { method: 'POST', token: u.token, body: JSON.stringify(body) });
    expect((await post('/api/admin/lock', { userId: 'adm-u1', locked: true })).status).toBe(403);
    expect((await post('/api/admin/transfer', { fromUserId: 'adm-u1', toEmail: 'x@example.com' })).status).toBe(403);
    expect((await post('/api/admin/delete', { userId: 'adm-u1', confirmEmail: 'thuong@example.com' })).status).toBe(403);
    expect((await call('/api/admin/log', { token: u.token })).status).toBe(403);
  });

  it('khóa và mở khóa; admin không tự khóa / tự xóa mình', async () => {
    const admin = await login({ sub: 'admin-1', email: 'admin@example.com' });
    const u = await login({ sub: 'lock-1', email: 'khoa@example.com' });
    await call('/api/backups', { method: 'POST', token: u.token, body: new Uint8Array([1]) });
    const id = ((await (await call('/api/backups', { token: u.token })).json()) as { id: string }[])[0].id;
    const post = (path: string, body: object) => call(path, { method: 'POST', token: admin.token, body: JSON.stringify(body) });

    expect((await post('/api/admin/lock', { userId: 'lock-1', locked: true })).status).toBe(200);
    const msg = 'Tài khoản đã bị khóa. Hãy liên hệ chủ app để được hỗ trợ';
    const res = await call('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: await googleToken({ sub: 'lock-1', email: 'khoa@example.com' }) }) });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe(msg);
    expect((await call('/api/me', { token: u.token })).status).toBe(403);
    expect((await call('/api/backups', { method: 'POST', token: u.token, body: new Uint8Array([1]) })).status).toBe(403);
    expect((await call(`/api/backups/${id}`, { token: u.token })).status).toBe(403);
    const list = (await (await call('/api/admin/users?q=khoa@', { token: admin.token })).json()) as { locked: boolean; backupCount: number }[];
    expect(list[0]).toMatchObject({ locked: true, backupCount: 1 });

    expect((await post('/api/admin/lock', { userId: 'lock-1', locked: false })).status).toBe(200);
    expect((await call('/api/me', { token: u.token })).status).toBe(200);
    expect((await call(`/api/backups/${id}`, { token: u.token })).status).toBe(200);
    await login({ sub: 'lock-1', email: 'khoa@example.com' });

    expect((await post('/api/admin/lock', { userId: 'admin-1', locked: true })).status).toBe(400);
    expect((await post('/api/admin/delete', { userId: 'admin-1', confirmEmail: 'admin@example.com' })).status).toBe(400);
    const log = (await (await call('/api/admin/log', { token: admin.token })).json()) as { action: string }[];
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['lock', 'unlock']));
  });

  it('chuyển gói và bản sao lưu sang email mới', async () => {
    const admin = await login({ sub: 'admin-1', email: 'admin@example.com' });
    const a = await login({ sub: 'tr-a', email: 'cu@example.com' });
    const b = await login({ sub: 'tr-b', email: 'Moi@example.com' });
    const post = (body: object) => call('/api/admin/transfer', { method: 'POST', token: admin.token, body: JSON.stringify(body) });
    const now = Date.now();
    await env.DB.prepare('UPDATE users SET paid_until = ? WHERE id = ?').bind(now + 100 * DAY, 'tr-a').run();
    await env.DB.prepare('UPDATE users SET paid_until = ? WHERE id = ?').bind(now + 10 * DAY, 'tr-b').run();
    for (let i = 0; i < 5; i++) {
      await call('/api/backups', { method: 'POST', token: a.token, body: new Uint8Array([i + 1]) });
      await call('/api/backups', { method: 'POST', token: b.token, body: new Uint8Array([i + 11]) });
    }

    expect((await post({ fromUserId: 'tr-a', toEmail: 'chuadangnhap@example.com' })).status).toBe(404);
    expect((await post({ fromUserId: 'tr-a', toEmail: 'CU@example.com' })).status).toBe(400);

    const ok = await post({ fromUserId: 'tr-a', toEmail: 'moi@EXAMPLE.com' });
    expect(ok.status).toBe(200);
    const row = (id: string) => env.DB.prepare('SELECT paid_until FROM users WHERE id = ?').bind(id).first<{ paid_until: number }>();
    const days = ((await row('tr-b'))!.paid_until - now) / DAY;
    expect(days).toBeGreaterThan(109.9);
    expect(days).toBeLessThan(110.1);
    expect((await row('tr-a'))!.paid_until).toBe(0);
    const count = (id: string) => env.DB.prepare('SELECT COUNT(*) AS n FROM backups WHERE user_id = ?').bind(id).first<{ n: number }>();
    expect((await count('tr-a'))!.n).toBe(0);
    expect((await count('tr-b'))!.n).toBe(7);
    const orphans = await env.DB.prepare('SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id NOT IN (SELECT id FROM backups)').first<{ n: number }>();
    expect(orphans!.n).toBe(0);
    const log = await env.DB.prepare("SELECT detail FROM admin_log WHERE action = 'transfer' AND user_id = 'tr-a'").first<{ detail: string }>();
    expect(log!.detail).toContain('→ moi@example.com, 100 ngày, 5 bản');

    // Người nhận đang bị khóa thì không chuyển
    await env.DB.prepare('UPDATE users SET locked_at = ? WHERE id = ?').bind(now, 'tr-a').run();
    expect((await post({ fromUserId: 'tr-b', toEmail: 'cu@example.com' })).status).toBe(400);
  });

  it('xóa tài khoản bằng quản trị: giữ lịch sử tiền, ghi nhật ký', async () => {
    const admin = await login({ sub: 'admin-1', email: 'admin@example.com' });
    const u = await login({ sub: 'del-1', email: 'xoa@example.com' });
    await call('/api/backups', { method: 'POST', token: u.token, body: new Uint8Array([1, 2]) });
    const post = (body: object) => call('/api/admin/delete', { method: 'POST', token: admin.token, body: JSON.stringify(body) });
    await call('/api/admin/activate', { method: 'POST', token: admin.token, body: JSON.stringify({ userId: 'del-1', plan: 'month' }) });

    expect((await post({ userId: 'del-1', confirmEmail: 'sai@example.com' })).status).toBe(400);
    const still = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE id = ?').bind('del-1').first<{ n: number }>();
    expect(still!.n).toBe(1);

    expect((await post({ userId: 'del-1', confirmEmail: 'XOA@example.com' })).status).toBe(200);
    const n = async (sql: string) => (await env.DB.prepare(sql).bind('del-1').first<{ n: number }>())!.n;
    expect(await n('SELECT COUNT(*) AS n FROM users WHERE id = ?')).toBe(0);
    expect(await n('SELECT COUNT(*) AS n FROM backups WHERE user_id = ?')).toBe(0);
    expect(await n('SELECT COUNT(*) AS n FROM payments WHERE user_id = ?')).toBe(1);
    expect(await n("SELECT COUNT(*) AS n FROM admin_log WHERE action = 'delete' AND user_id = ?")).toBe(1);
    const orphans = await env.DB.prepare('SELECT COUNT(*) AS n FROM backup_chunks WHERE backup_id NOT IN (SELECT id FROM backups)').first<{ n: number }>();
    expect(orphans!.n).toBe(0);
  });

  it('đường dẫn lạ trả 404, cấu hình công khai không lộ bí mật', async () => {
    expect((await call('/api/khong-co')).status).toBe(404);
    const cfg = await (await call('/api/config')).text();
    expect(cfg).toContain(CLIENT_ID);
    expect(cfg).not.toContain(SECRET);
    expect(cfg).not.toContain('admin@example.com');
  });

  it('/me trả token mới khi phiên hợp lệ; token hết hạn vẫn 401; tài khoản bị khóa vẫn 403 và không có token', async () => {
    await login({ sub: 'me-refresh-1', email: 'giahan@example.com' });
    const oldToken = await signSession('me-refresh-1', SECRET, Date.now() - 10_000);

    const res = await call('/api/me', { token: oldToken });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { email: string; token?: string };
    expect(body.email).toBe('giahan@example.com');
    expect(typeof body.token).toBe('string');
    expect(body.token!.length).toBeGreaterThan(0);
    expect(body.token).not.toBe(oldToken);

    const nextRes = await call('/api/me', { token: body.token });
    expect(nextRes.status).toBe(200);

    const expiredToken = await signSession('me-refresh-1', SECRET, Date.now() - 91 * DAY);
    expect((await call('/api/me', { token: expiredToken })).status).toBe(401);

    await env.DB.prepare('UPDATE users SET locked_at = ? WHERE id = ?').bind(Date.now(), 'me-refresh-1').run();
    const lockedRes = await call('/api/me', { token: body.token });
    expect(lockedRes.status).toBe(403);
    const lockedBody = (await lockedRes.json()) as { error?: string; token?: string };
    expect(lockedBody.token).toBeUndefined();
  });
});

describe('mã máy làm món', () => {
  it('ký/kiểm đúng, hết hạn trả null, không dùng lẫn với phiên đăng nhập', async () => {
    const now = 1_700_000_000_000;
    const kToken = await signKitchenToken('user-k1', 'dev-1', SECRET, now);
    expect(await verifyKitchenToken(kToken, SECRET, now)).toEqual({ uid: 'user-k1', did: 'dev-1' });
    expect(await verifyKitchenToken(kToken, SECRET, now + 365 * DAY)).toEqual({ uid: 'user-k1', did: 'dev-1' });
    expect(await verifyKitchenToken(kToken, SECRET, now + 365 * DAY + 1)).toBeNull();
    expect(await verifyKitchenToken(kToken, 'another-secret-0123456789', now)).toBeNull();

    const mid = kToken.length - 10;
    const tampered = kToken.slice(0, mid) + (kToken[mid] === 'A' ? 'B' : 'A') + kToken.slice(mid + 1);
    expect(await verifyKitchenToken(tampered, SECRET, now)).toBeNull();
    await expect(signKitchenToken('u', 'd', '')).rejects.toThrow();
    expect(await verifyKitchenToken(kToken, '')).toBeNull();

    // Không dùng lẫn giữa mã máy làm món và phiên đăng nhập
    const sToken = await signSession('user-k1', SECRET, now);
    expect(await verifySession(kToken, SECRET, now)).toBeNull();
    expect(await verifyKitchenToken(sToken, SECRET, now)).toBeNull();

    // Gọi API sao lưu hoặc quản lý bếp bằng mã máy làm món đều bị từ chối 401
    expect((await call('/api/backups', { token: kToken })).status).toBe(401);
    expect((await call('/api/kitchen/devices', { token: kToken })).status).toBe(401);
  });
});

describe('applyKitchen', () => {
  const main: KitchenActor = { role: 'main', deviceId: 'main', name: 'Máy bán hàng' };
  const kitchenA: KitchenActor = { role: 'kitchen', deviceId: 'dev-a', name: 'Tuấn' };
  const kitchenB: KitchenActor = { role: 'kitchen', deviceId: 'dev-b', name: 'Lan' };
  const now = 1_700_000_000_000;
  const MIN = 60 * 1000;

  const sampleTicket = (id: string, orderId = `ord-${id}`, createdAt = now) => ({
    id,
    orderId,
    code: `1811-${id}`,
    label: 'Bàn 3',
    lines: [{ name: 'Bánh mì thịt', qty: 2, modifiers: ['Ít ớt'], note: 'Nướng giòn' }],
    createdAt,
  });

  it('add thành công, không sửa mảng gốc, trùng id thì bỏ qua, sai quyền thì lỗi', () => {
    const initial: KitchenTicket[] = [];
    const res1 = applyKitchen(initial, { t: 'add', ticket: sampleTicket('t1') }, main, now);
    expect(res1.error).toBeUndefined();
    expect(res1.tickets).toHaveLength(1);
    expect(res1.tickets[0]).toMatchObject({ id: 't1', status: 'new' });
    expect(res1.changed).toHaveLength(1);
    expect(initial).toHaveLength(0);

    // Gửi kèm status giả từ client vẫn luôn tạo status 'new'
    const spoof = { ...sampleTicket('t1b'), status: 'done', doneBy: 'Hacker' };
    const resSpoof = applyKitchen(res1.tickets, { t: 'add', ticket: spoof }, main, now);
    expect(resSpoof.tickets[1].status).toBe('new');
    expect(resSpoof.tickets[1].doneBy).toBeUndefined();

    // Trùng id → bỏ qua, không lỗi
    const resDup = applyKitchen(res1.tickets, { t: 'add', ticket: sampleTicket('t1') }, main, now);
    expect(resDup.error).toBeUndefined();
    expect(resDup.tickets).toHaveLength(1);
    expect(resDup.changed).toEqual([]);

    // Máy làm món không được add / cancelOrder / served
    expect(applyKitchen([], { t: 'add', ticket: sampleTicket('t2') }, kitchenA, now).error).toBeTruthy();
    expect(applyKitchen(res1.tickets, { t: 'cancelOrder', orderId: 'ord-t1' }, kitchenA, now).error).toBeTruthy();
    expect(applyKitchen(res1.tickets, { t: 'served', orderId: 'ord-t1' }, kitchenA, now).error).toBeTruthy();
  });

  it('claim, unclaim, done, undo đúng và sai máy, undo quá 10 phút', () => {
    const added = applyKitchen([], { t: 'add', ticket: sampleTicket('t1') }, main, now).tickets;

    // Máy bán hàng không được claim / unclaim / done / undo
    for (const t of ['claim', 'unclaim', 'done', 'undo']) {
      expect(applyKitchen(added, { t, id: 't1' }, main, now).error).toBeTruthy();
    }

    // A claim
    const claimed = applyKitchen(added, { t: 'claim', id: 't1' }, kitchenA, now + 1000);
    expect(claimed.error).toBeUndefined();
    expect(claimed.tickets[0]).toMatchObject({ status: 'doing', doingById: 'dev-a', doingBy: 'Tuấn' });

    // B claim / done / unclaim phiếu đang do A làm → từ chối, báo "Tuấn đang làm"
    const bClaim = applyKitchen(claimed.tickets, { t: 'claim', id: 't1' }, kitchenB, now + 2000);
    expect(bClaim.error).toContain('Tuấn đang làm');
    const bDone = applyKitchen(claimed.tickets, { t: 'done', id: 't1' }, kitchenB, now + 2000);
    expect(bDone.error).toContain('Tuấn đang làm');
    const bUnclaim = applyKitchen(claimed.tickets, { t: 'unclaim', id: 't1' }, kitchenB, now + 2000);
    expect(bUnclaim.error).toContain('Tuấn đang làm');

    // A unclaim → về new, xoá doing*
    const unclaimed = applyKitchen(claimed.tickets, { t: 'unclaim', id: 't1' }, kitchenA, now + 3000);
    expect(unclaimed.error).toBeUndefined();
    expect(unclaimed.tickets[0].status).toBe('new');
    expect(unclaimed.tickets[0].doingById).toBeUndefined();
    expect(unclaimed.tickets[0].doingBy).toBeUndefined();

    // Không unclaim được phiếu đang new
    expect(applyKitchen(unclaimed.tickets, { t: 'unclaim', id: 't1' }, kitchenA, now + 3500).error).toBeTruthy();

    // new → done trực tiếp (máy B làm xong luôn)
    const doneAt = now + 4000;
    const directDone = applyKitchen(unclaimed.tickets, { t: 'done', id: 't1' }, kitchenB, doneAt);
    expect(directDone.error).toBeUndefined();
    expect(directDone.tickets[0]).toMatchObject({ status: 'done', doneAt, doneBy: 'Lan' });

    // Không claim/done được phiếu đã done
    expect(applyKitchen(directDone.tickets, { t: 'claim', id: 't1' }, kitchenA, doneAt + 1000).error).toBeTruthy();
    expect(applyKitchen(directDone.tickets, { t: 'done', id: 't1' }, kitchenA, doneAt + 1000).error).toBeTruthy();

    // Quá 10 phút không undo được
    expect(applyKitchen(directDone.tickets, { t: 'undo', id: 't1' }, kitchenA, doneAt + 10 * MIN + 1).error).toBeTruthy();

    // Trong 10 phút (kể cả đúng 10 phút), máy nào undo cũng được → doing(máy bấm)
    const undone = applyKitchen(directDone.tickets, { t: 'undo', id: 't1' }, kitchenA, doneAt + 10 * MIN);
    expect(undone.error).toBeUndefined();
    expect(undone.tickets[0].status).toBe('doing');
    expect(undone.tickets[0].doingById).toBe('dev-a');
    expect(undone.tickets[0].doingBy).toBe('Tuấn');
    expect(undone.tickets[0].doneAt).toBeUndefined();
    expect(undone.tickets[0].doneBy).toBeUndefined();

    // doing(A) → done(A)
    const doneByA = applyKitchen(undone.tickets, { t: 'done', id: 't1' }, kitchenA, doneAt + 11 * MIN);
    expect(doneByA.error).toBeUndefined();
    expect(doneByA.tickets[0]).toMatchObject({ status: 'done', doneBy: 'Tuấn' });
  });

  it('cancelOrder và served tác động đúng lên phiếu new | doing của cùng orderId', () => {
    let tickets: KitchenTicket[] = [];
    tickets = applyKitchen(tickets, { t: 'add', ticket: sampleTicket('a1', 'ord-1') }, main, now).tickets;
    tickets = applyKitchen(tickets, { t: 'add', ticket: sampleTicket('a2', 'ord-1') }, main, now).tickets;
    tickets = applyKitchen(tickets, { t: 'add', ticket: sampleTicket('a3', 'ord-1') }, main, now).tickets;
    tickets = applyKitchen(tickets, { t: 'add', ticket: sampleTicket('b1', 'ord-2') }, main, now).tickets;

    tickets = applyKitchen(tickets, { t: 'claim', id: 'a2' }, kitchenA, now + 1000).tickets;
    tickets = applyKitchen(tickets, { t: 'done', id: 'a3' }, kitchenB, now + 2000).tickets;

    const cancelled = applyKitchen(tickets, { t: 'cancelOrder', orderId: 'ord-1' }, main, now + 3000);
    expect(cancelled.error).toBeUndefined();
    expect(cancelled.changed?.map((x) => x.id)).toEqual(['a1', 'a2']);
    expect(cancelled.tickets.find((x) => x.id === 'a1')?.status).toBe('cancelled');
    expect(cancelled.tickets.find((x) => x.id === 'a2')?.status).toBe('cancelled');
    expect(cancelled.tickets.find((x) => x.id === 'a2')?.doingById).toBeUndefined();
    expect(cancelled.tickets.find((x) => x.id === 'a3')?.status).toBe('done');
    expect(cancelled.tickets.find((x) => x.id === 'b1')?.status).toBe('new');

    // Không claim/done được phiếu cancelled
    expect(applyKitchen(cancelled.tickets, { t: 'claim', id: 'a1' }, kitchenA, now + 4000).error).toBeTruthy();
    expect(applyKitchen(cancelled.tickets, { t: 'done', id: 'a1' }, kitchenA, now + 4000).error).toBeTruthy();

    // served chuyển new | doing của ord-2 thành done với doneBy "Máy bán hàng"
    const claimedB1 = applyKitchen(cancelled.tickets, { t: 'claim', id: 'b1' }, kitchenA, now + 4000).tickets;
    const served = applyKitchen(claimedB1, { t: 'served', orderId: 'ord-2' }, main, now + 5000);
    expect(served.error).toBeUndefined();
    expect(served.changed).toHaveLength(1);
    expect(served.tickets.find((x) => x.id === 'b1')).toMatchObject({
      status: 'done',
      doneAt: now + 5000,
      doneBy: 'Máy bán hàng',
    });
  });

  it('bỏ phiếu > 24 giờ, giữ tối đa 300 phiếu (bỏ cũ nhất), cắt chuỗi 200 ký tự, từ chối tin sai dạng', () => {
    const old: KitchenTicket = { ...sampleTicket('old', 'ord-old', now - DAY - 1), status: 'new' };
    const edge: KitchenTicket = { ...sampleTicket('edge', 'ord-edge', now - DAY), status: 'new' };
    const afterPrune = applyKitchen([old, edge], { t: 'add', ticket: sampleTicket('fresh', 'ord-f', now) }, main, now);
    expect(afterPrune.tickets.map((x) => x.id)).toEqual(['edge', 'fresh']);

    // Giới hạn 300 phiếu
    let many: KitchenTicket[] = [];
    for (let i = 0; i < 300; i++) {
      many.push({ ...sampleTicket(`p-${i}`, `o-${i}`, now + i), status: 'new' });
    }
    const added301 = applyKitchen(many, { t: 'add', ticket: sampleTicket('p-300', 'o-300', now + 300) }, main, now + 300);
    expect(added301.tickets).toHaveLength(300);
    expect(added301.tickets[0].id).toBe('p-1');
    expect(added301.tickets[299].id).toBe('p-300');

    // Cắt chuỗi > 200 ký tự và cho phép qty âm (huỷ bớt)
    const longStr = 'a'.repeat(250);
    const clamped = applyKitchen(
      [],
      {
        t: 'add',
        ticket: {
          id: 'clamp-1',
          orderId: 'o-clamp',
          code: longStr,
          label: longStr,
          createdAt: now,
          lines: [{ name: longStr, qty: -2, modifiers: [longStr], note: longStr }],
        },
      },
      main,
      now,
    );
    expect(clamped.error).toBeUndefined();
    const ct = clamped.tickets[0];
    expect(ct.code).toHaveLength(200);
    expect(ct.label).toHaveLength(200);
    expect(ct.lines[0].name).toHaveLength(200);
    expect(ct.lines[0].qty).toBe(-2);
    expect(ct.lines[0].modifiers[0]).toHaveLength(200);
    expect(ct.lines[0].note).toHaveLength(200);

    // Tin sai dạng → error
    const badMsgs: unknown[] = [
      null,
      [],
      'str',
      {},
      { t: 'unknown' },
      { t: 'claim' },
      { t: 'claim', id: '' },
      { t: 'cancelOrder', orderId: 123 },
      { t: 'add', ticket: { ...sampleTicket('bad1'), lines: [] } },
      {
        t: 'add',
        ticket: {
          ...sampleTicket('bad2'),
          lines: Array.from({ length: 51 }, (_, i) => ({ name: `Món ${i}`, qty: 1, modifiers: [] })),
        },
      },
      {
        t: 'add',
        ticket: { ...sampleTicket('bad3'), lines: [{ name: 'Trà', qty: 0, modifiers: [] }] },
      },
      {
        t: 'add',
        ticket: { ...sampleTicket('bad4'), lines: [{ name: 'Trà', qty: 1.5, modifiers: [] }] },
      },
      {
        t: 'add',
        ticket: { ...sampleTicket('bad5'), lines: [{ name: '   ', qty: 1, modifiers: [] }] },
      },
      {
        t: 'add',
        ticket: { ...sampleTicket('bad6'), lines: [{ name: 'Trà', qty: 1, modifiers: [123] }] },
      },
    ];
    for (const m of badMsgs) {
      expect(applyKitchen([], m, main, now).error).toBeTruthy();
    }
  });
});

interface FakeWebSocket {
  accepted: boolean;
  sent: string[];
  closed: { code?: number; reason?: string } | null;
  attachment: unknown;
  accept(): void;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(v: unknown): void;
  deserializeAttachment(): unknown;
}

function makeFakeSocket(): FakeWebSocket {
  return {
    accepted: false,
    sent: [],
    closed: null,
    attachment: null,
    accept() {
      this.accepted = true;
    },
    send(data: string) {
      this.sent.push(data);
    },
    close(code?: number, reason?: string) {
      if (!this.closed) this.closed = { code, reason };
    },
    serializeAttachment(v: unknown) {
      this.attachment = v;
    },
    deserializeAttachment() {
      return this.attachment;
    },
  };
}

async function withFakeWsRuntime<T>(fn: (createdPairs: [FakeWebSocket, FakeWebSocket][]) => Promise<T>): Promise<T> {
  const OrigResponse = globalThis.Response;
  const OrigPair = (globalThis as { WebSocketPair?: unknown }).WebSocketPair;
  const createdPairs: [FakeWebSocket, FakeWebSocket][] = [];

  class FakePair {
    0: FakeWebSocket;
    1: FakeWebSocket;
    constructor() {
      this[0] = makeFakeSocket();
      this[1] = makeFakeSocket();
      createdPairs.push([this[0], this[1]]);
    }
  }
  class FakeResponse {
    status = 200;
    webSocket: unknown = null;
    headers = new Headers();
    constructor(body?: BodyInit | null, init?: ResponseInit) {
      if (init?.status === 101) {
        this.status = 101;
        this.webSocket = (init as { webSocket?: unknown }).webSocket ?? null;
        this.headers = new Headers(init.headers);
        return;
      }
      return new OrigResponse(body, init) as unknown as FakeResponse;
    }
  }

  vi.stubGlobal('WebSocketPair', FakePair);
  vi.stubGlobal('Response', FakeResponse);
  try {
    return await fn(createdPairs);
  } finally {
    vi.stubGlobal('Response', OrigResponse);
    if (OrigPair === undefined) {
      delete (globalThis as { WebSocketPair?: unknown }).WebSocketPair;
    } else {
      vi.stubGlobal('WebSocketPair', OrigPair);
    }
  }
}

describe('KitchenRoom', () => {
  it('nâng cấp WS gửi state, broadcast ticket cho mọi socket, lỗi chỉ gửi lại máy gửi, /kick đóng 4001', async () => {
    await withFakeWsRuntime(async (pairs) => {
      const store = new Map<string, unknown>();
      const sockets: FakeWebSocket[] = [];
      const ctx = {
        storage: {
          get: async (k: string) => store.get(k),
          put: async (k: string, v: unknown) => {
            store.set(k, v);
          },
        },
        blockConcurrencyWhile: async (cb: () => Promise<void>) => cb(),
        acceptWebSocket: (ws: FakeWebSocket) => sockets.push(ws),
        getWebSockets: () => sockets.filter((s) => s.closed === null),
      };

      const room = new KitchenRoom(ctx as unknown as DurableObjectState, {});
      const connect = (role: string, device: string, name: string) =>
        room.fetch(
          new Request('https://kitchen.internal/ws', {
            headers: {
              upgrade: 'websocket',
              'sec-websocket-protocol': 'sbh',
              'x-kitchen-role': role,
              'x-kitchen-device': device,
              'x-kitchen-name': encodeURIComponent(name),
            },
          }),
        );

      const resMain = await connect('main', 'main', 'Máy bán hàng');
      expect(resMain.status).toBe(101);
      expect(resMain.headers.get('Sec-WebSocket-Protocol')).toBe('sbh');
      const mainServer = pairs[0][1];
      expect(JSON.parse(mainServer.sent[0])).toMatchObject({ t: 'state', tickets: [] });

      const resKit = await connect('kitchen', 'dev-1', 'Bếp 1');
      expect(resKit.status).toBe(101);
      const kitServer = pairs[1][1];

      // Không phải Upgrade → 426
      expect((await room.fetch(new Request('https://kitchen.internal/ws'))).status).toBe(426);

      // Máy bán hàng gửi phiếu hợp lệ → lưu storage và broadcast cho cả 2 socket
      await room.webSocketMessage(
        mainServer as unknown as WebSocket,
        JSON.stringify({
          t: 'add',
          ticket: {
            id: 'k-t1',
            orderId: 'o1',
            code: '01',
            label: 'Số 1',
            lines: [{ name: 'Cà phê đá', qty: 1, modifiers: [] }],
            createdAt: Date.now(),
          },
        }),
      );
      expect(store.get('tickets')).toHaveLength(1);
      expect(JSON.parse(mainServer.sent[1])).toMatchObject({ t: 'ticket', ticket: { id: 'k-t1', status: 'new' } });
      expect(JSON.parse(kitServer.sent[1])).toMatchObject({ t: 'ticket', ticket: { id: 'k-t1', status: 'new' } });

      // Tin JSON lỗi chỉ gửi lại socket vừa gửi
      await room.webSocketMessage(kitServer as unknown as WebSocket, '{bad-json');
      expect(JSON.parse(kitServer.sent[2]).t).toBe('error');
      expect(mainServer.sent).toHaveLength(2);

      // /kick?device=dev-1 → đóng đúng socket dev-1 với 4001 revoked
      const kickRes = await room.fetch(new Request('https://kitchen.internal/kick?device=dev-1'));
      expect(kickRes.status).toBe(200);
      expect(kitServer.closed).toEqual({ code: 4001, reason: 'revoked' });
      expect(mainServer.closed).toBeNull();

      await expect(room.webSocketClose(mainServer as unknown as WebSocket)).resolves.toBeUndefined();
      await expect(room.webSocketError(mainServer as unknown as WebSocket)).resolves.toBeUndefined();
    });
  });
});

describe('API màn hình làm món', () => {
  const makeFakeKitchenEnv = () => {
    const forwarded: { id: string; req: Request }[] = [];
    const fakeKitchen = {
      idFromName: (name: string) => name as unknown as DurableObjectId,
      get: (id: DurableObjectId) => ({
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const req = input instanceof Request ? input : new Request(input, init);
          forwarded.push({ id: String(id), req });
          return new Response('ok', { status: 200 });
        },
      }),
    } as unknown as DurableObjectNamespace;
    return { testEnv: { ...env, KITCHEN: fakeKitchen }, forwarded };
  };

  it('ghép máy, giới hạn 5 mã / 5 máy, danh sách chỉ thấy máy mình, gỡ máy khác 404', async () => {
    const { testEnv, forwarded } = makeFakeKitchenEnv();
    const callWithEnv = (path: string, init: RequestInit & { token?: string } = {}) =>
      worker.fetch(
        new Request(`https://app.test${path}`, {
          ...init,
          headers: { ...(init.headers as Record<string, string>), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
        }),
        testEnv,
      );

    // Chưa đăng nhập → 401
    expect((await callWithEnv('/api/kitchen/pair', { method: 'POST', body: '{}' })).status).toBe(401);

    // Hết hạn gói → 402
    const expiredUser = await login({ sub: 'k-exp', email: 'kexp@example.com' });
    await env.DB.prepare('UPDATE users SET trial_ends_at = ? WHERE id = ?').bind(Date.now() - DAY, 'k-exp').run();
    const pairExp = await callWithEnv('/api/kitchen/pair', {
      method: 'POST',
      token: expiredUser.token,
      body: JSON.stringify({ shopName: 'Quán Hết Hạn' }),
    });
    expect(pairExp.status).toBe(402);

    // Chủ tiệm hợp lệ tạo mã
    const shopA = await login({ sub: 'k-shop-a', email: 'shopa@example.com' });
    const shopB = await login({ sub: 'k-shop-b', email: 'shopb@example.com' });

    const pairRes = await callWithEnv('/api/kitchen/pair', {
      method: 'POST',
      token: shopA.token,
      body: JSON.stringify({ shopName: 'Tiệm Bánh Mì A' }),
    });
    expect(pairRes.status).toBe(200);
    const pair1 = (await pairRes.json()) as { code: string; expiresAt: number };
    expect(pair1.code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
    expect(pair1.expiresAt).toBeGreaterThan(Date.now() + 9 * 60 * 1000);

    // Join với tên rỗng hoặc quá 30 ký tự → 400
    expect(
      (await callWithEnv('/api/kitchen/join', { method: 'POST', body: JSON.stringify({ code: pair1.code, name: '   ' }) })).status,
    ).toBe(400);
    expect(
      (
        await callWithEnv('/api/kitchen/join', {
          method: 'POST',
          body: JSON.stringify({ code: pair1.code, name: 'a'.repeat(31) }),
        })
      ).status,
    ).toBe(400);

    // Join đúng → có token, tên được cắt khoảng trắng
    const join1 = await callWithEnv('/api/kitchen/join', {
      method: 'POST',
      body: JSON.stringify({ code: pair1.code, name: '  Tuấn Bếp  ' }),
    });
    expect(join1.status).toBe(200);
    const joined1 = (await join1.json()) as { token: string; deviceId: string; name: string; shopName: string };
    expect(joined1.name).toBe('Tuấn Bếp');
    expect(joined1.shopName).toBe('Tiệm Bánh Mì A');
    expect(await verifyKitchenToken(joined1.token, SECRET)).toEqual({ uid: 'k-shop-a', did: joined1.deviceId });

    // Join lần 2 cùng mã → 400
    const joinAgain = await callWithEnv('/api/kitchen/join', {
      method: 'POST',
      body: JSON.stringify({ code: pair1.code, name: 'Lan' }),
    });
    expect(joinAgain.status).toBe(400);

    // Mã quá 10 phút → 400
    const pairExpired = (await (
      await callWithEnv('/api/kitchen/pair', {
        method: 'POST',
        token: shopA.token,
        body: JSON.stringify({ shopName: 'Tiệm Bánh Mì A' }),
      })
    ).json()) as { code: string };
    await env.DB.prepare('UPDATE kitchen_pairings SET expires_at = ? WHERE code = ?')
      .bind(Date.now() - 1000, pairExpired.code)
      .run();
    expect(
      (
        await callWithEnv('/api/kitchen/join', {
          method: 'POST',
          body: JSON.stringify({ code: pairExpired.code, name: 'Hết Hạn' }),
        })
      ).status,
    ).toBe(400);

    // Giới hạn tối đa 5 mã còn sống cho mỗi tiệm
    const liveCodes: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await callWithEnv('/api/kitchen/pair', {
        method: 'POST',
        token: shopA.token,
        body: JSON.stringify({ shopName: 'Tiệm Bánh Mì A' }),
      });
      expect(r.status).toBe(200);
      liveCodes.push(((await r.json()) as { code: string }).code);
    }
    expect(
      (
        await callWithEnv('/api/kitchen/pair', {
          method: 'POST',
          token: shopA.token,
          body: JSON.stringify({ shopName: 'Tiệm Bánh Mì A' }),
        })
      ).status,
    ).toBe(400);

    // Ghép thêm 4 máy nữa (tổng 5 máy), máy thứ 6 → 400
    for (let i = 0; i < 4; i++) {
      const jr = await callWithEnv('/api/kitchen/join', {
        method: 'POST',
        body: JSON.stringify({ code: liveCodes[i], name: `Máy ${i + 2}` }),
      });
      expect(jr.status).toBe(200);
    }
    const sixth = await callWithEnv('/api/kitchen/join', {
      method: 'POST',
      body: JSON.stringify({ code: liveCodes[4], name: 'Máy 6' }),
    });
    expect(sixth.status).toBe(400);

    // Devices chỉ thấy máy của mình
    const devsA = (await (await callWithEnv('/api/kitchen/devices', { token: shopA.token })).json()) as { id: string }[];
    const devsB = (await (await callWithEnv('/api/kitchen/devices', { token: shopB.token })).json()) as { id: string }[];
    expect(devsA).toHaveLength(5);
    expect(devsB).toHaveLength(0);

    // Shop B gỡ máy của Shop A → 404
    expect(
      (
        await callWithEnv('/api/kitchen/devices/remove', {
          method: 'POST',
          token: shopB.token,
          body: JSON.stringify({ id: joined1.deviceId }),
        })
      ).status,
    ).toBe(404);

    // Shop A tự gỡ máy 1 → 200, gọi /kick?device=... lên KITCHEN
    const remRes = await callWithEnv('/api/kitchen/devices/remove', {
      method: 'POST',
      token: shopA.token,
      body: JSON.stringify({ id: joined1.deviceId }),
    });
    expect(remRes.status).toBe(200);
    expect(forwarded.some((f) => f.id === 'k-shop-a' && f.req.url.includes(`/kick?device=${joined1.deviceId}`))).toBe(
      true,
    );
    const devsAAfter = (await (await callWithEnv('/api/kitchen/devices', { token: shopA.token })).json()) as {
      id: string;
    }[];
    expect(devsAAfter).toHaveLength(4);

    // Gỡ 1 máy xong thì ghép lại máy thứ 5 (dùng liveCodes[4]) thành công
    expect(
      (
        await callWithEnv('/api/kitchen/join', {
          method: 'POST',
          body: JSON.stringify({ code: liveCodes[4], name: 'Máy thay thế' }),
        })
      ).status,
    ).toBe(200);
  });

  it('/api/kitchen/ws kiểm Upgrade 426, header nội bộ, bỏ qua x-kitchen-* giả, mã sai không gọi stub', async () => {
    const { testEnv, forwarded } = makeFakeKitchenEnv();
    const callWs = (headers: Record<string, string>) =>
      worker.fetch(new Request('https://app.test/api/kitchen/ws', { headers }), testEnv);

    // Không có Upgrade → 426
    expect((await callWs({})).status).toBe(426);
    expect(forwarded).toHaveLength(0);

    const shop = await login({ sub: 'ws-shop-1', email: 'wsshop@example.com' });
    const pair = (await (
      await worker.fetch(
        new Request('https://app.test/api/kitchen/pair', {
          method: 'POST',
          headers: { authorization: `Bearer ${shop.token}` },
          body: JSON.stringify({ shopName: 'Quán Cafe' }),
        }),
        testEnv,
      )
    ).json()) as { code: string };
    const joined = (await (
      await worker.fetch(
        new Request('https://app.test/api/kitchen/join', {
          method: 'POST',
          body: JSON.stringify({ code: pair.code, name: 'Hùng Pha Chế' }),
        }),
        testEnv,
      )
    ).json()) as { token: string; deviceId: string };

    // 1. Máy bán hàng hợp lệ + cố tình giả mạo header x-kitchen-* từ ngoài
    const resMain = await callWs({
      upgrade: 'websocket',
      'sec-websocket-protocol': `sbh, m.${shop.token}`,
      'x-kitchen-role': 'kitchen',
      'x-kitchen-device': 'fake-dev',
      'x-kitchen-name': 'Fake',
      'x-kitchen-evil': '1',
    });
    expect(resMain.status).toBe(200);
    expect(forwarded).toHaveLength(1);
    expect(forwarded[0].id).toBe('ws-shop-1');
    expect(forwarded[0].req.headers.get('x-kitchen-role')).toBe('main');
    expect(forwarded[0].req.headers.get('x-kitchen-device')).toBe('main');
    expect(decodeURIComponent(forwarded[0].req.headers.get('x-kitchen-name') ?? '')).toBe('Máy bán hàng');
    expect(forwarded[0].req.headers.get('x-kitchen-evil')).toBeNull();

    // 2. Máy làm món hợp lệ → cập nhật last_seen_at và chuyển tiếp đúng header
    await env.DB.prepare('UPDATE kitchen_devices SET last_seen_at = 0 WHERE id = ?').bind(joined.deviceId).run();
    const resKit = await callWs({
      upgrade: 'websocket',
      'sec-websocket-protocol': `sbh, k.${joined.token}`,
    });
    expect(resKit.status).toBe(200);
    expect(forwarded).toHaveLength(2);
    expect(forwarded[1].req.headers.get('x-kitchen-role')).toBe('kitchen');
    expect(forwarded[1].req.headers.get('x-kitchen-device')).toBe(joined.deviceId);
    expect(decodeURIComponent(forwarded[1].req.headers.get('x-kitchen-name') ?? '')).toBe('Hùng Pha Chế');
    const seenRow = await env.DB.prepare('SELECT last_seen_at FROM kitchen_devices WHERE id = ?')
      .bind(joined.deviceId)
      .first<{ last_seen_at: number }>();
    expect(seenRow!.last_seen_at).toBeGreaterThan(0);

    // 3. Các trường hợp mã sai / hết hạn / bị khoá / bị gỡ → trả 101 error + 4001, KHÔNG gọi stub
    await withFakeWsRuntime(async (pairs) => {
      const checkReject = async (protocol: string, expectedCode: string) => {
        const beforeStubCalls = forwarded.length;
        const beforePairs = pairs.length;
        const res = await callWs({ upgrade: 'websocket', 'sec-websocket-protocol': protocol });
        expect(res.status).toBe(101);
        expect(forwarded).toHaveLength(beforeStubCalls);
        const serverWs = pairs[beforePairs][1];
        expect(serverWs.accepted).toBe(true);
        expect(JSON.parse(serverWs.sent[0])).toMatchObject({ t: 'error', code: expectedCode });
        expect(serverWs.closed).toEqual({ code: 4001, reason: expectedCode });
      };

      await checkReject('sbh', 'auth');
      await checkReject('sbh, m.token-sai', 'auth');
      await checkReject(`sbh, m.${joined.token}`, 'auth'); // dùng mã bếp thay phiên
      await checkReject(`sbh, k.${shop.token}`, 'auth'); // dùng phiên thay mã bếp

      // Gỡ máy → revoked
      await worker.fetch(
        new Request('https://app.test/api/kitchen/devices/remove', {
          method: 'POST',
          headers: { authorization: `Bearer ${shop.token}` },
          body: JSON.stringify({ id: joined.deviceId }),
        }),
        testEnv,
      );
      await checkReject(`sbh, k.${joined.token}`, 'revoked');

      // Hết hạn gói → expired
      await env.DB.prepare('UPDATE users SET trial_ends_at = ? WHERE id = ?').bind(Date.now() - DAY, 'ws-shop-1').run();
      await checkReject(`sbh, m.${shop.token}`, 'expired');

      // Tài khoản bị khoá → locked
      await env.DB.prepare('UPDATE users SET locked_at = ? WHERE id = ?').bind(Date.now(), 'ws-shop-1').run();
      await checkReject(`sbh, m.${shop.token}`, 'locked');
    });
  });

  it('xoá tài khoản và chuyển tài khoản đồng bộ kitchen_pairings và kitchen_devices', async () => {
    const admin = await login({ sub: 'admin-1', email: 'admin@example.com' });
    const src = await login({ sub: 'k-tr-a', email: 'ktra@example.com' });
    const dst = await login({ sub: 'k-tr-b', email: 'ktrb@example.com' });

    const p1 = (await (
      await call('/api/kitchen/pair', {
        method: 'POST',
        token: src.token,
        body: JSON.stringify({ shopName: 'Tiệm Chuyển' }),
      })
    ).json()) as { code: string };
    const j1 = (await (
      await call('/api/kitchen/join', {
        method: 'POST',
        body: JSON.stringify({ code: p1.code, name: 'Bếp Chuyển' }),
      })
    ).json()) as { deviceId: string };

    // Chuyển tài khoản → máy làm món cũ bị gỡ (mã ký theo tài khoản cũ), dst không thấy máy nào
    expect(
      (
        await call('/api/admin/transfer', {
          method: 'POST',
          token: admin.token,
          body: JSON.stringify({ fromUserId: 'k-tr-a', toEmail: 'ktrb@example.com' }),
        })
      ).status,
    ).toBe(200);

    const dstDevs = (await (await call('/api/kitchen/devices', { token: dst.token })).json()) as { id: string }[];
    expect(dstDevs).toEqual([]);
    const oldDev = await env.DB.prepare('SELECT revoked_at FROM kitchen_devices WHERE id = ?')
      .bind(j1.deviceId)
      .first<{ revoked_at: number }>();
    expect(oldDev!.revoked_at).toBeGreaterThan(0);

    // Tạo thêm pairing ở dst rồi tự xoá tài khoản → xoá hết pairings và devices
    await call('/api/kitchen/pair', {
      method: 'POST',
      token: dst.token,
      body: JSON.stringify({ shopName: 'Tiệm Chuyển' }),
    });
    expect((await call('/api/account', { method: 'DELETE', token: dst.token })).status).toBe(200);
    const leftPair = await env.DB.prepare('SELECT COUNT(*) AS n FROM kitchen_pairings WHERE user_id = ?')
      .bind('k-tr-b')
      .first<{ n: number }>();
    const leftDev = await env.DB.prepare('SELECT COUNT(*) AS n FROM kitchen_devices WHERE user_id = ?')
      .bind('k-tr-b')
      .first<{ n: number }>();
    expect(leftPair!.n).toBe(0);
    expect(leftDev!.n).toBe(0);

    // Admin xoá src → xoá sạch kitchen_pairings của src
    expect(
      (
        await call('/api/admin/delete', {
          method: 'POST',
          token: admin.token,
          body: JSON.stringify({ userId: 'k-tr-a', confirmEmail: 'ktra@example.com' }),
        })
      ).status,
    ).toBe(200);
    const leftSrcPair = await env.DB.prepare('SELECT COUNT(*) AS n FROM kitchen_pairings WHERE user_id = ?')
      .bind('k-tr-a')
      .first<{ n: number }>();
    expect(leftSrcPair!.n).toBe(0);
  });
});
