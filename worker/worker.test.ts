import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import { signSession, verifySession } from './auth';
import worker, { type Env } from './index';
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
  for (const file of ['migrations/0001_init.sql', 'migrations/0002_encrypted.sql', 'migrations/0003_admin.sql']) {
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
