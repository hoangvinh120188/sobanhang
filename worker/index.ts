/* Máy chủ sao lưu đám mây: đăng nhập Google, thuê bao kích hoạt tay, lưu / lấy file sao lưu. */
import { signSession, verifyGoogleToken, verifySession } from './auth';
import { activeUntil, extend, isActive, newPayCode, PLAN_MONTHS, trialEnd, type Plan } from './sub';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SESSION_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  /** Email các quản trị viên, cách nhau bằng dấu phẩy */
  ADMIN_EMAILS: string;
  PRICE_MONTH: string;
  PRICE_YEAR: string;
  TRIAL_DAYS: string;
  PAY_BANK_BIN: string;
  PAY_ACCOUNT_NO: string;
  PAY_ACCOUNT_NAME: string;
}

const CHUNK = 1_000_000;
const MAX_BACKUP = 20 * CHUNK;
/** Giữ lại bấy nhiêu bản sao lưu gần nhất cho mỗi tài khoản */
const KEEP = 7;
const DAY = 24 * 3600 * 1000;
const LOCKED_MSG = 'Tài khoản đã bị khóa. Hãy liên hệ chủ app để được hỗ trợ';
const SELF_MSG = 'Không thể làm việc này với chính tài khoản quản trị';

interface UserRow {
  id: string;
  email: string;
  name: string;
  pay_code: string;
  created_at: number;
  trial_ends_at: number;
  paid_until: number;
  last_login_at: number;
  locked_at: number;
}

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const admins = (env: Env) =>
  (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

const prices = (env: Env): Record<Plan, number> => ({
  month: Number(env.PRICE_MONTH) || 25_000,
  year: Number(env.PRICE_YEAR) || 199_000,
});

function publicUser(u: UserRow, env: Env, now: number) {
  const s = { trialEndsAt: u.trial_ends_at, paidUntil: u.paid_until };
  return {
    email: u.email,
    name: u.name,
    payCode: u.pay_code,
    trialEndsAt: u.trial_ends_at,
    paidUntil: u.paid_until,
    activeUntil: activeUntil(s),
    active: isActive(s, now),
    isAdmin: admins(env).includes(u.email),
  };
}

async function requireUser(req: Request, env: Env): Promise<UserRow> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const uid = token ? await verifySession(token, env.SESSION_SECRET) : null;
  const user = uid ? await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(uid).first<UserRow>() : null;
  if (!user) throw new HttpError(401, 'Bạn cần đăng nhập lại');
  if (user.locked_at > 0) throw new HttpError(403, LOCKED_MSG);
  return user;
}

async function requireAdmin(req: Request, env: Env): Promise<UserRow> {
  const user = await requireUser(req, env);
  if (!admins(env).includes(user.email)) throw new HttpError(403, 'Không có quyền');
  return user;
}

async function login(req: Request, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { credential?: string };
  if (!body.credential) throw new HttpError(400, 'Thiếu thông tin đăng nhập');
  let g;
  try {
    g = await verifyGoogleToken(body.credential, env.GOOGLE_CLIENT_ID);
  } catch (e) {
    throw new HttpError(401, e instanceof Error ? e.message : 'Đăng nhập không hợp lệ');
  }
  const now = Date.now();
  let user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(g.sub).first<UserRow>();
  if (user) {
    if (user.locked_at > 0) throw new HttpError(403, LOCKED_MSG);
    await env.DB.prepare('UPDATE users SET email = ?, name = ?, last_login_at = ? WHERE id = ?')
      .bind(g.email, g.name, now, g.sub)
      .run();
    user = { ...user, email: g.email, name: g.name, last_login_at: now };
  } else {
    const trialDays = Number(env.TRIAL_DAYS) || 30;
    user = {
      id: g.sub,
      email: g.email,
      name: g.name,
      pay_code: '',
      created_at: now,
      trial_ends_at: trialEnd(now, trialDays),
      paid_until: 0,
      last_login_at: now,
      locked_at: 0,
    };
    // Mã chuyển khoản phải không trùng; hiếm khi trùng nên thử lại vài lần là đủ
    for (let attempt = 0; ; attempt++) {
      user.pay_code = newPayCode();
      try {
        await env.DB.prepare(
          'INSERT INTO users (id, email, name, pay_code, created_at, trial_ends_at, paid_until, last_login_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
        )
          .bind(user.id, user.email, user.name, user.pay_code, now, user.trial_ends_at, now)
          .run();
        break;
      } catch (e) {
        if (attempt >= 4) throw e;
      }
    }
  }
  return json({ token: await signSession(user.id, env.SESSION_SECRET), me: publicUser(user, env, now) });
}

async function listBackups(user: UserRow, env: Env) {
  const { results } = await env.DB.prepare(
    'SELECT id, created_at, size, shop_name, device, order_count, encrypted FROM backups WHERE user_id = ? ORDER BY created_at DESC',
  )
    .bind(user.id)
    .all<{
      id: string;
      created_at: number;
      size: number;
      shop_name: string;
      device: string;
      order_count: number;
      encrypted: number;
    }>();
  return results.map((b) => ({
    id: b.id,
    createdAt: b.created_at,
    size: b.size,
    shopName: b.shop_name,
    device: b.device,
    orderCount: b.order_count,
    encrypted: b.encrypted === 1,
  }));
}

const headerText = (req: Request, name: string) => {
  try {
    return decodeURIComponent(req.headers.get(name) ?? '').slice(0, 100);
  } catch {
    return '';
  }
};

async function uploadBackup(req: Request, user: UserRow, env: Env): Promise<Response> {
  const now = Date.now();
  if (!isActive({ trialEndsAt: user.trial_ends_at, paidUntil: user.paid_until }, now)) {
    throw new HttpError(402, 'Gói sao lưu đám mây đã hết hạn. Hãy gia hạn để sao lưu tiếp');
  }
  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length === 0) throw new HttpError(400, 'File sao lưu trống');
  if (data.length > MAX_BACKUP) throw new HttpError(413, 'File sao lưu quá lớn (tối đa 20MB)');

  // Bản mã hóa luôn bắt đầu bằng "SBHE"; máy chủ không đọc được phần còn lại
  const claimsEncrypted = req.headers.get('x-encrypted') === '1';
  const hasMagic = data.length >= 4 && data[0] === 0x53 && data[1] === 0x42 && data[2] === 0x48 && data[3] === 0x45;
  if (claimsEncrypted && !hasMagic) throw new HttpError(400, 'File sao lưu mã hóa không hợp lệ');
  const encrypted = claimsEncrypted && hasMagic ? 1 : 0;

  const id = crypto.randomUUID();
  const chunks = Math.ceil(data.length / CHUNK);
  // Ghi các khúc trước, dòng backups sau cùng: bản ghi dở dang không bao giờ hiện trong danh sách
  for (let i = 0; i < chunks; i++) {
    await env.DB.prepare('INSERT INTO backup_chunks (backup_id, seq, data) VALUES (?, ?, ?)')
      .bind(id, i, data.slice(i * CHUNK, (i + 1) * CHUNK))
      .run();
  }
  await env.DB.prepare(
    'INSERT INTO backups (id, user_id, created_at, size, chunks, shop_name, device, order_count, encrypted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      id,
      user.id,
      now,
      data.length,
      chunks,
      headerText(req, 'x-shop-name'),
      headerText(req, 'x-device'),
      Math.max(0, Math.floor(Number(req.headers.get('x-order-count')) || 0)),
      encrypted,
    )
    .run();

  // Đã có bản mã hóa thì xóa hết bản cũ chưa mã hóa của chính người này
  if (encrypted === 1) {
    const { results: plainOnes } = await env.DB.prepare('SELECT id FROM backups WHERE user_id = ? AND encrypted = 0')
      .bind(user.id)
      .all<{ id: string }>();
    for (const b of plainOnes) await deleteBackup(b.id, env);
  }

  await pruneBackups(user.id, env);

  return json({ id, createdAt: now, size: data.length });
}

/** Dọn các bản cũ, chỉ giữ KEEP bản mới nhất */
async function pruneBackups(userId: string, env: Env) {
  const { results: old } = await env.DB.prepare(
    'SELECT id FROM backups WHERE user_id = ? ORDER BY created_at DESC LIMIT -1 OFFSET ?',
  )
    .bind(userId, KEEP)
    .all<{ id: string }>();
  for (const b of old) await deleteBackup(b.id, env);
}

async function deleteBackup(id: string, env: Env) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM backups WHERE id = ?').bind(id),
    env.DB.prepare('DELETE FROM backup_chunks WHERE backup_id = ?').bind(id),
  ]);
}

/** Lấy lại file sao lưu. Hết hạn vẫn lấy được: dữ liệu là của chủ tiệm. */
async function downloadBackup(id: string, user: UserRow, env: Env): Promise<Response> {
  const meta = await env.DB.prepare('SELECT chunks, size FROM backups WHERE id = ? AND user_id = ?')
    .bind(id, user.id)
    .first<{ chunks: number; size: number }>();
  if (!meta) throw new HttpError(404, 'Không tìm thấy bản sao lưu');
  const out = new Uint8Array(meta.size);
  let offset = 0;
  for (let i = 0; i < meta.chunks; i++) {
    const row = await env.DB.prepare('SELECT data FROM backup_chunks WHERE backup_id = ? AND seq = ?')
      .bind(id, i)
      .first<{ data: ArrayBuffer | number[] }>();
    if (!row) throw new HttpError(500, 'Bản sao lưu bị thiếu dữ liệu');
    const part = new Uint8Array(row.data);
    out.set(part, offset);
    offset += part.length;
  }
  return new Response(out, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
}

async function wipeAccount(user: UserRow, env: Env) {
  const { results } = await env.DB.prepare('SELECT id FROM backups WHERE user_id = ?').bind(user.id).all<{ id: string }>();
  for (const b of results) await deleteBackup(b.id, env);
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
}

async function deleteAccount(user: UserRow, env: Env): Promise<Response> {
  await wipeAccount(user, env);
  return json({ ok: true });
}

async function adminUsers(url: URL, env: Env): Promise<Response> {
  const q = `%${(url.searchParams.get('q') ?? '').trim().toLowerCase()}%`;
  const { results } = await env.DB.prepare(
    `SELECT u.*, (SELECT MAX(created_at) FROM backups b WHERE b.user_id = u.id) AS last_backup_at,
            (SELECT COUNT(*) FROM backups b WHERE b.user_id = u.id) AS backup_count
     FROM users u
     WHERE lower(u.email) LIKE ?1 OR lower(u.pay_code) LIKE ?1 OR lower(u.name) LIKE ?1
     ORDER BY u.created_at DESC LIMIT 100`,
  )
    .bind(q)
    .all<UserRow & { last_backup_at: number | null; backup_count: number }>();
  const now = Date.now();
  return json(
    results.map((u) => ({
      id: u.id,
      createdAt: u.created_at,
      lastBackupAt: u.last_backup_at,
      locked: u.locked_at > 0,
      backupCount: u.backup_count,
      ...publicUser(u, env, now),
    })),
  );
}

async function adminActivate(req: Request, admin: UserRow, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { userId?: string; plan?: string };
  const plan = body.plan as Plan;
  if (!body.userId || !(plan in PLAN_MONTHS)) throw new HttpError(400, 'Thiếu thông tin');
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(body.userId).first<UserRow>();
  if (!user) throw new HttpError(404, 'Không tìm thấy tài khoản');
  const now = Date.now();
  const paidUntil = extend({ trialEndsAt: user.trial_ends_at, paidUntil: user.paid_until }, now, plan);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET paid_until = ? WHERE id = ?').bind(paidUntil, user.id),
    env.DB.prepare(
      'INSERT INTO payments (id, user_id, plan, amount, months, created_at, admin_email, paid_until_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), user.id, plan, prices(env)[plan], PLAN_MONTHS[plan], now, admin.email, paidUntil),
  ]);
  return json(publicUser({ ...user, paid_until: paidUntil }, env, now));
}

const logStmt = (env: Env, admin: UserRow, action: string, user: UserRow, detail: string, now: number) =>
  env.DB.prepare(
    'INSERT INTO admin_log (id, created_at, admin_email, action, user_id, user_email, detail) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), now, admin.email, action, user.id, user.email, detail);

const findUser = async (id: unknown, env: Env) => {
  if (typeof id !== 'string' || !id) throw new HttpError(400, 'Thiếu thông tin');
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
  if (!user) throw new HttpError(404, 'Không tìm thấy tài khoản');
  return user;
};

async function adminLock(req: Request, admin: UserRow, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { userId?: string; locked?: boolean };
  if (typeof body.locked !== 'boolean') throw new HttpError(400, 'Thiếu thông tin');
  const user = await findUser(body.userId, env);
  if (user.id === admin.id) throw new HttpError(400, SELF_MSG);
  const now = Date.now();
  const lockedAt = body.locked ? now : 0;
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET locked_at = ? WHERE id = ?').bind(lockedAt, user.id),
    logStmt(env, admin, body.locked ? 'lock' : 'unlock', user, '', now),
  ]);
  return json({ id: user.id, locked: body.locked, ...publicUser({ ...user, locked_at: lockedAt }, env, now) });
}

async function adminTransfer(req: Request, admin: UserRow, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { fromUserId?: string; toEmail?: string };
  const toEmail = (body.toEmail ?? '').trim().toLowerCase();
  if (!toEmail) throw new HttpError(400, 'Thiếu thông tin');
  const from = await findUser(body.fromUserId, env);
  const to = await env.DB.prepare('SELECT * FROM users WHERE lower(email) = ?').bind(toEmail).first<UserRow>();
  if (!to) throw new HttpError(404, 'Email này chưa đăng nhập app lần nào');
  if (to.id === from.id) throw new HttpError(400, 'Không thể chuyển cho chính tài khoản này');
  if (to.locked_at > 0) throw new HttpError(400, 'Tài khoản nhận đang bị khóa');
  const now = Date.now();
  const left = Math.max(0, from.paid_until - now);
  const toPaid = left > 0 ? Math.max(now, to.paid_until) + left : to.paid_until;
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS n FROM backups WHERE user_id = ?')
    .bind(from.id)
    .first<{ n: number }>();
  const count = countRow?.n ?? 0;
  const days = Math.round(left / DAY);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET paid_until = ? WHERE id = ?').bind(toPaid, to.id),
    env.DB.prepare('UPDATE users SET paid_until = 0 WHERE id = ?').bind(from.id),
    env.DB.prepare('UPDATE backups SET user_id = ? WHERE user_id = ?').bind(to.id, from.id),
    logStmt(env, admin, 'transfer', from, `→ ${to.email}, ${days} ngày, ${count} bản`, now),
  ]);
  await pruneBackups(to.id, env);
  return json({ ok: true, days, backups: count });
}

async function adminDelete(req: Request, admin: UserRow, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { userId?: string; confirmEmail?: string };
  const user = await findUser(body.userId, env);
  if (user.id === admin.id) throw new HttpError(400, SELF_MSG);
  if ((body.confirmEmail ?? '').trim().toLowerCase() !== user.email.toLowerCase()) {
    throw new HttpError(400, 'Email gõ lại chưa đúng');
  }
  await wipeAccount(user, env);
  await logStmt(env, admin, 'delete', user, '', Date.now()).run();
  return json({ ok: true });
}

async function adminLog(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT created_at, admin_email, action, user_email, detail FROM admin_log ORDER BY created_at DESC LIMIT 50',
  ).all<{ created_at: number; admin_email: string; action: string; user_email: string; detail: string }>();
  return json(
    results.map((r) => ({
      createdAt: r.created_at,
      adminEmail: r.admin_email,
      action: r.action,
      userEmail: r.user_email,
      detail: r.detail,
    })),
  );
}

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '');
  const route = `${req.method} ${path}`;

  if (route === 'GET /api/config') {
    const p = prices(env);
    return json({
      googleClientId: env.GOOGLE_CLIENT_ID ?? '',
      priceMonth: p.month,
      priceYear: p.year,
      trialDays: Number(env.TRIAL_DAYS) || 30,
      pay: { bin: env.PAY_BANK_BIN ?? '', accountNo: env.PAY_ACCOUNT_NO ?? '', accountName: env.PAY_ACCOUNT_NAME ?? '' },
    });
  }
  if (route === 'POST /api/auth/google') return login(req, env);
  if (route === 'GET /api/me') {
    const user = await requireUser(req, env);
    return json({ ...publicUser(user, env, Date.now()), token: await signSession(user.id, env.SESSION_SECRET) });
  }
  if (route === 'GET /api/backups') return json(await listBackups(await requireUser(req, env), env));
  if (route === 'POST /api/backups') return uploadBackup(req, await requireUser(req, env), env);
  if (route === 'DELETE /api/account') return deleteAccount(await requireUser(req, env), env);
  if (route === 'GET /api/admin/users') return (await requireAdmin(req, env), adminUsers(url, env));
  if (route === 'POST /api/admin/activate') return adminActivate(req, await requireAdmin(req, env), env);
  if (route === 'POST /api/admin/lock') return adminLock(req, await requireAdmin(req, env), env);
  if (route === 'POST /api/admin/transfer') return adminTransfer(req, await requireAdmin(req, env), env);
  if (route === 'POST /api/admin/delete') return adminDelete(req, await requireAdmin(req, env), env);
  if (route === 'GET /api/admin/log') return (await requireAdmin(req, env), adminLog(env));

  const m = /^\/api\/backups\/([0-9a-f-]{36})$/.exec(path);
  if (m && req.method === 'GET') return downloadBackup(m[1], await requireUser(req, env), env);

  throw new HttpError(404, 'Không có đường dẫn này');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Máy chủ gặp lỗi, hãy thử lại sau' }, 500);
    }
  },
};
