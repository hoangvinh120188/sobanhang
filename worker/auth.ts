/* Xác thực: kiểm tra mã đăng nhập của Google và phát phiên đăng nhập riêng của app. */

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
}

const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

interface Jwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
}

let certCache: { at: number; keys: Jwk[] } | null = null;

async function googleKeys(force = false): Promise<Jwk[]> {
  if (!force && certCache && Date.now() - certCache.at < 3600_000) return certCache.keys;
  const res = await fetch(GOOGLE_CERTS);
  if (!res.ok) throw new Error('Không lấy được khoá của Google');
  const body = (await res.json()) as { keys: Jwk[] };
  certCache = { at: Date.now(), keys: body.keys };
  return body.keys;
}

/** Kiểm tra ID token Google: chữ ký RS256, đúng app (aud), đúng nơi phát, còn hạn, email đã xác minh. */
export async function verifyGoogleToken(token: string, clientId: string, now = Date.now()): Promise<GoogleUser> {
  const bad = () => new Error('Đăng nhập Google không hợp lệ');
  const parts = token.split('.');
  if (parts.length !== 3 || !clientId) throw bad();
  let header: { kid?: string; alg?: string };
  let claims: Record<string, unknown>;
  try {
    header = JSON.parse(dec.decode(b64urlToBytes(parts[0])));
    claims = JSON.parse(dec.decode(b64urlToBytes(parts[1])));
  } catch {
    throw bad();
  }
  if (header.alg !== 'RS256' || !header.kid) throw bad();

  let jwk = (await googleKeys()).find((k) => k.kid === header.kid);
  if (!jwk) jwk = (await googleKeys(true)).find((k) => k.kid === header.kid); // Google vừa đổi khoá
  if (!jwk) throw bad();

  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    b64urlToBytes(parts[2]),
    enc.encode(`${parts[0]}.${parts[1]}`),
  );
  if (!ok) throw bad();

  if (claims.aud !== clientId) throw bad();
  if (!GOOGLE_ISSUERS.includes(String(claims.iss))) throw bad();
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < now) throw bad();
  if (claims.email_verified !== true && claims.email_verified !== 'true') throw bad();
  if (typeof claims.sub !== 'string' || typeof claims.email !== 'string') throw bad();

  return { sub: claims.sub, email: claims.email.toLowerCase(), name: typeof claims.name === 'string' ? claims.name : '' };
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const SESSION_DAYS = 90;

/** Phiên đăng nhập của app: "<nội dung>.<chữ ký HMAC>". */
export async function signSession(userId: string, secret: string, now = Date.now()): Promise<string> {
  if (!secret || secret.length < 16) throw new Error('Máy chủ chưa cài SESSION_SECRET');
  const payload = bytesToB64url(enc.encode(JSON.stringify({ uid: userId, exp: now + SESSION_DAYS * 24 * 3600 * 1000 })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${bytesToB64url(new Uint8Array(sig))}`;
}

/** Trả về mã người dùng, hoặc null nếu phiên sai / hết hạn. */
export async function verifySession(token: string, secret: string, now = Date.now()): Promise<string | null> {
  if (!secret || secret.length < 16) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), b64urlToBytes(sig), enc.encode(payload));
    if (!ok) return null;
    const data = JSON.parse(dec.decode(b64urlToBytes(payload))) as { uid?: unknown; exp?: unknown };
    if (typeof data.uid !== 'string' || typeof data.exp !== 'number' || data.exp < now) return null;
    return data.uid;
  } catch {
    return null;
  }
}
