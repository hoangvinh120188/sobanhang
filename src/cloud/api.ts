import { create } from 'zustand';
import { clearBackupKey } from './backupKey';

/* Kết nối tới máy chủ sao lưu đám mây. App vẫn chạy bình thường khi không có mạng hoặc không có máy chủ. */

export interface CloudConfig {
  googleClientId: string;
  priceMonth: number;
  priceYear: number;
  trialDays: number;
  pay: { bin: string; accountNo: string; accountName: string };
}

export interface Me {
  email: string;
  name: string;
  payCode: string;
  trialEndsAt: number;
  paidUntil: number;
  activeUntil: number;
  active: boolean;
  isAdmin: boolean;
}

export interface CloudBackup {
  id: string;
  createdAt: number;
  size: number;
  shopName: string;
  device: string;
  orderCount: number;
  /** true: đã khóa bằng mật khẩu sao lưu; false: bản cũ chưa mã hóa */
  encrypted: boolean;
}

export interface AdminUser extends Me {
  id: string;
  createdAt: number;
  lastBackupAt: number | null;
  locked: boolean;
  backupCount: number;
}

export interface AdminLogRow {
  createdAt: number;
  adminEmail: string;
  action: 'lock' | 'unlock' | 'transfer' | 'delete';
  userEmail: string;
  detail: string;
}

const TOKEN_KEY = 'sbh.session';
const LAST_KEY = 'sbh.lastCloudBackupAt';

// Phiên đăng nhập để ở localStorage (không nằm trong IndexedDB) nên không lọt vào file sao lưu.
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

interface CloudState {
  /** undefined: chưa hỏi; null: không có máy chủ / mất mạng */
  config: CloudConfig | null | undefined;
  me: Me | null;
  signedIn: boolean;
  lastCloudBackupAt: number;
}

export const useCloud = create<CloudState>(() => ({
  config: undefined,
  me: null,
  signedIn: !!store.get(TOKEN_KEY),
  lastCloudBackupAt: Number(store.get(LAST_KEY)) || 0,
}));

export const hasSession = () => !!store.get(TOKEN_KEY);

export function markCloudBackup(at: number) {
  store.set(LAST_KEY, String(at));
  useCloud.setState({ lastCloudBackupAt: at });
}

export function logout() {
  store.set(TOKEN_KEY, null);
  useCloud.setState({ me: null, signedIn: false });
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = store.get(TOKEN_KEY);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại');
  }
  if (!res.ok) {
    let message = 'Máy chủ gặp lỗi, hãy thử lại sau';
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {
      // máy chủ không trả JSON
    }
    if (res.status === 401) logout();
    throw new ApiError(res.status, message);
  }
  return res;
}

const getJson = async <T>(path: string, init?: RequestInit) => (await apiFetch(path, init)).json() as Promise<T>;

/** force: hỏi lại máy chủ khi lần trước không được (mất mạng). */
export async function loadConfig(force = false): Promise<CloudConfig | null> {
  const cached = useCloud.getState().config;
  if (cached && !force) return cached;
  if (force) useCloud.setState({ config: undefined });
  let config: CloudConfig | null = null;
  try {
    const c = await getJson<CloudConfig>('/config');
    // Máy chủ tĩnh (không có /api) trả về trang HTML: coi như không có đám mây
    if (c && typeof c.googleClientId === 'string') config = c;
  } catch {
    config = null;
  }
  useCloud.setState({ config });
  return config;
}

export async function refreshMe(): Promise<Me | null> {
  if (!hasSession()) return null;
  try {
    const me = await getJson<Me>('/me');
    useCloud.setState({ me, signedIn: true });
    return me;
  } catch {
    return useCloud.getState().me;
  }
}

export async function loginWithGoogle(credential: string): Promise<Me> {
  const { token, me } = await getJson<{ token: string; me: Me }>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
  store.set(TOKEN_KEY, token);
  useCloud.setState({ me, signedIn: true });
  return me;
}

export const listCloudBackups = () => getJson<CloudBackup[]>('/backups');

export async function deleteCloudAccount() {
  await apiFetch('/account', { method: 'DELETE' });
  store.set(LAST_KEY, null);
  clearBackupKey();
  logout();
  useCloud.setState({ lastCloudBackupAt: 0 });
}

export const adminListUsers = (q: string) => getJson<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}`);

const postJson = <T>(path: string, body: unknown) => getJson<T>(path, { method: 'POST', body: JSON.stringify(body) });

// Lỗi 403 (tài khoản bị khóa / không có quyền) chỉ báo lỗi, không đăng xuất: chỉ 401 mới đăng xuất.
export const adminLock = (userId: string, locked: boolean) => postJson<unknown>('/admin/lock', { userId, locked });

export const adminTransfer = (fromUserId: string, toEmail: string) =>
  postJson<{ ok: boolean; days: number; backups: number }>('/admin/transfer', { fromUserId, toEmail });

export const adminDelete = (userId: string, confirmEmail: string) =>
  postJson<{ ok: boolean }>('/admin/delete', { userId, confirmEmail });

export const adminLog = () => getJson<AdminLogRow[]>('/admin/log');

export const adminActivate =(userId: string, plan: 'month' | 'year') =>
  getJson<Me>('/admin/activate', { method: 'POST', body: JSON.stringify({ userId, plan }) });
