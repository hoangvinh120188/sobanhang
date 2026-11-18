/* Máy chủ sao lưu đám mây: đăng nhập Google, thuê bao kích hoạt tay, lưu / lấy file sao lưu. */
import { signKitchenToken, signSession, verifyGoogleToken, verifyKitchenToken, verifySession } from './auth';
import { activeUntil, extend, isActive, newPayCode, PLAN_MONTHS, trialEnd, type Plan } from './sub';

export { KitchenRoom } from './kitchenRoom';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  KITCHEN: DurableObjectNamespace;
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
  await env.DB.batch([
    env.DB.prepare('DELETE FROM kitchen_pairings WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM kitchen_devices WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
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
    // Mã máy làm món ký theo tài khoản cũ nên không dùng tiếp được: gỡ hết, chủ tiệm ghép lại ở tài khoản mới
    env.DB.prepare('UPDATE kitchen_devices SET revoked_at = ? WHERE user_id = ? AND revoked_at = 0').bind(now, from.id),
    env.DB.prepare('DELETE FROM kitchen_pairings WHERE user_id = ?').bind(from.id),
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

const PAIR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bỏ I, O, 0, 1 như newPayCode
const PAIR_TTL_MS = 10 * 60 * 1000;
const MAX_PAIR_CODES = 5;
const MAX_KITCHEN_DEVICES = 5;

const newPairCode = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((b) => PAIR_ALPHABET[b % PAIR_ALPHABET.length]).join('');

const userActive = (u: Pick<UserRow, 'trial_ends_at' | 'paid_until'>, now: number) =>
  isActive({ trialEndsAt: u.trial_ends_at, paidUntil: u.paid_until }, now);

async function kitchenPair(req: Request, user: UserRow, env: Env): Promise<Response> {
  const now = Date.now();
  if (!userActive(user, now)) throw new HttpError(402, 'Cần gói sao lưu đám mây còn hạn');

  const body = (await req.json().catch(() => ({}))) as { shopName?: unknown };
  const shopName = typeof body.shopName === 'string' ? body.shopName.trim().slice(0, 100) : '';

  const alive = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM kitchen_pairings WHERE user_id = ? AND used_at = 0 AND expires_at > ?',
  )
    .bind(user.id, now)
    .first<{ n: number }>();
  if ((alive?.n ?? 0) >= MAX_PAIR_CODES) {
    throw new HttpError(400, 'Đang có quá nhiều mã ghép còn hiệu lực, hãy thử lại sau ít phút');
  }

  const expiresAt = now + PAIR_TTL_MS;
  let code = '';
  for (let attempt = 0; ; attempt++) {
    code = newPairCode();
    try {
      await env.DB.prepare(
        'INSERT INTO kitchen_pairings (code, user_id, shop_name, created_at, expires_at, used_at) VALUES (?, ?, ?, ?, ?, 0)',
      )
        .bind(code, user.id, shopName, now, expiresAt)
        .run();
      break;
    } catch (e) {
      if (attempt >= 4) throw e;
    }
  }
  return json({ code, expiresAt });
}

async function kitchenJoin(req: Request, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown; name?: unknown };
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!code) throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  if (!name || name.length > 30) throw new HttpError(400, 'Tên người làm cần từ 1 đến 30 ký tự');

  const now = Date.now();
  const pairing = await env.DB.prepare(
    'SELECT code, user_id, shop_name, expires_at, used_at FROM kitchen_pairings WHERE code = ?',
  )
    .bind(code)
    .first<{ code: string; user_id: string; shop_name: string; expires_at: number; used_at: number }>();
  if (!pairing || pairing.used_at > 0 || pairing.expires_at <= now) {
    throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  }

  const owner = await env.DB.prepare('SELECT id, trial_ends_at, paid_until, locked_at FROM users WHERE id = ?')
    .bind(pairing.user_id)
    .first<Pick<UserRow, 'id' | 'trial_ends_at' | 'paid_until' | 'locked_at'>>();
  if (!owner) throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  if (owner.locked_at > 0) throw new HttpError(403, LOCKED_MSG);
  if (!userActive(owner, now)) throw new HttpError(402, 'Cần gói sao lưu đám mây còn hạn');

  const countRow = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM kitchen_devices WHERE user_id = ? AND revoked_at = 0',
  )
    .bind(pairing.user_id)
    .first<{ n: number }>();
  if ((countRow?.n ?? 0) >= MAX_KITCHEN_DEVICES) {
    throw new HttpError(400, 'Tiệm đã có đủ 5 máy làm món, hãy gỡ bớt máy cũ');
  }

  const claimed = await env.DB.prepare(
    'UPDATE kitchen_pairings SET used_at = ? WHERE code = ? AND used_at = 0 AND expires_at > ?',
  )
    .bind(now, pairing.code, now)
    .run();
  if (!claimed.meta?.changes) {
    throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  }

  const deviceId = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO kitchen_devices (id, user_id, name, shop_name, created_at, last_seen_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, 0)',
  )
    .bind(deviceId, pairing.user_id, name, pairing.shop_name, now, now)
    .run();

  const token = await signKitchenToken(pairing.user_id, deviceId, env.SESSION_SECRET, now);
  return json({ token, deviceId, name, shopName: pairing.shop_name });
}

async function kitchenDevices(user: UserRow, env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT id, name, shop_name, created_at, last_seen_at FROM kitchen_devices WHERE user_id = ? AND revoked_at = 0 ORDER BY created_at DESC',
  )
    .bind(user.id)
    .all<{ id: string; name: string; shop_name: string; created_at: number; last_seen_at: number }>();
  return json(
    results.map((d) => ({
      id: d.id,
      name: d.name,
      shopName: d.shop_name,
      createdAt: d.created_at,
      lastSeenAt: d.last_seen_at,
    })),
  );
}

async function kitchenRemoveDevice(req: Request, user: UserRow, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) throw new HttpError(400, 'Thiếu thông tin');

  const now = Date.now();
  const res = await env.DB.prepare(
    'UPDATE kitchen_devices SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at = 0',
  )
    .bind(now, id, user.id)
    .run();
  if (!res.meta?.changes) throw new HttpError(404, 'Không tìm thấy máy làm món');

  if (env.KITCHEN) {
    try {
      const stub = env.KITCHEN.get(env.KITCHEN.idFromName(user.id));
      await stub.fetch(`https://kitchen.internal/kick?device=${encodeURIComponent(id)}`);
    } catch {
      // Đã ghi revoked_at vào DB; nếu phòng chưa chạy thì bỏ qua lỗi kick.
    }
  }
  return json({ ok: true });
}

function wsReject(code: 'auth' | 'expired' | 'locked' | 'revoked', msg: string, hasSbh: boolean): Response {
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  server.send(JSON.stringify({ t: 'error', code, msg }));
  server.close(4001, code);
  return new Response(null, {
    status: 101,
    webSocket: client,
    headers: hasSbh ? { 'Sec-WebSocket-Protocol': 'sbh' } : undefined,
  });
}

async function kitchenWs(req: Request, env: Env): Promise<Response> {
  if ((req.headers.get('upgrade') ?? '').toLowerCase() !== 'websocket') {
    throw new HttpError(426, 'Cần kết nối WebSocket');
  }

  const protocols = (req.headers.get('sec-websocket-protocol') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const hasSbh = protocols.includes('sbh');
  const rawAuth = protocols.find((p) => p.startsWith('m.') || p.startsWith('k.')) ?? '';
  if (!rawAuth) return wsReject('auth', 'Thiếu mã đăng nhập', hasSbh);

  const now = Date.now();
  let uid = '';
  let role: 'main' | 'kitchen' = 'main';
  let deviceId = '';
  let name = '';

  if (rawAuth.startsWith('m.')) {
    const verifiedUid = await verifySession(rawAuth.slice(2), env.SESSION_SECRET, now);
    if (!verifiedUid) return wsReject('auth', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn', hasSbh);
    uid = verifiedUid;
    role = 'main';
    deviceId = 'main';
    name = 'Máy bán hàng';
  } else {
    const verified = await verifyKitchenToken(rawAuth.slice(2), env.SESSION_SECRET, now);
    if (!verified) return wsReject('auth', 'Mã máy làm món không hợp lệ', hasSbh);
    const dev = await env.DB.prepare(
      'SELECT id, name, revoked_at FROM kitchen_devices WHERE id = ? AND user_id = ?',
    )
      .bind(verified.did, verified.uid)
      .first<{ id: string; name: string; revoked_at: number }>();
    if (!dev || dev.revoked_at > 0) return wsReject('revoked', 'Máy này đã bị gỡ khỏi tiệm', hasSbh);
    uid = verified.uid;
    role = 'kitchen';
    deviceId = dev.id;
    name = dev.name;
  }

  const user = await env.DB.prepare('SELECT id, trial_ends_at, paid_until, locked_at FROM users WHERE id = ?')
    .bind(uid)
    .first<Pick<UserRow, 'id' | 'trial_ends_at' | 'paid_until' | 'locked_at'>>();
  if (!user) return wsReject('auth', 'Tài khoản không tồn tại', hasSbh);
  if (user.locked_at > 0) return wsReject('locked', LOCKED_MSG, hasSbh);
  if (!userActive(user, now)) {
    const msg =
      role === 'kitchen'
        ? 'Tiệm đã hết hạn gói đám mây, báo chủ tiệm gia hạn'
        : 'Gói sao lưu đám mây đã hết hạn';
    return wsReject('expired', msg, hasSbh);
  }

  if (role === 'kitchen') {
    await env.DB.prepare('UPDATE kitchen_devices SET last_seen_at = ? WHERE id = ?').bind(now, deviceId).run();
  }

  const headers = new Headers(req.headers);
  for (const key of [...headers.keys()]) {
    if (key.toLowerCase().startsWith('x-kitchen-')) headers.delete(key);
  }
  headers.set('x-kitchen-role', role);
  headers.set('x-kitchen-device', deviceId);
  headers.set('x-kitchen-name', encodeURIComponent(name));

  const forwardReq = new Request(req.url, { method: req.method, headers });
  return env.KITCHEN.get(env.KITCHEN.idFromName(uid)).fetch(forwardReq);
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
  if (route === 'POST /api/kitchen/pair') return kitchenPair(req, await requireUser(req, env), env);
  if (route === 'POST /api/kitchen/join') return kitchenJoin(req, env);
  if (route === 'GET /api/kitchen/devices') return kitchenDevices(await requireUser(req, env), env);
  if (route === 'POST /api/kitchen/devices/remove') return kitchenRemoveDevice(req, await requireUser(req, env), env);
  if (route === 'GET /api/kitchen/ws') return kitchenWs(req, env);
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
