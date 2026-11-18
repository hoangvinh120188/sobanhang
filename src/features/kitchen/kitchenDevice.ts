import { create } from 'zustand';
import { apiFetch } from '../../cloud/api';

export const KITCHEN_DEVICE_KEY = 'sbh.kitchen';

export interface KitchenDeviceAuth {
  token: string;
  deviceId: string;
  name: string;
  shopName: string;
}

function isKitchenDeviceAuth(v: unknown): v is KitchenDeviceAuth {
  if (!v || typeof v !== 'object') return false;
  const x = v as Record<string, unknown>;
  return (
    typeof x.token === 'string' &&
    x.token.length > 0 &&
    typeof x.deviceId === 'string' &&
    x.deviceId.length > 0 &&
    typeof x.name === 'string' &&
    x.name.length > 0 &&
    typeof x.shopName === 'string'
  );
}

/** Đọc thông tin máy làm món từ localStorage; trả null nếu chưa ghép hoặc dữ liệu hỏng. */
export function readKitchenDevice(): KitchenDeviceAuth | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(KITCHEN_DEVICE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isKitchenDeviceAuth(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const useKitchenDevice = create<{ device: KitchenDeviceAuth | null }>(() => ({
  device: readKitchenDevice(),
}));

/** Lưu thông tin máy làm món vào localStorage và cập nhật store. */
export function saveKitchenDevice(device: KitchenDeviceAuth): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KITCHEN_DEVICE_KEY, JSON.stringify(device));
    }
  } catch {
    // Chế độ riêng tư hoặc đầy bộ nhớ: vẫn cập nhật state trong phiên hiện tại
  }
  useKitchenDevice.setState({ device });
}

/** Xóa thông tin máy làm món khỏi localStorage và cập nhật store. */
export function clearKitchenDevice(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(KITCHEN_DEVICE_KEY);
    }
  } catch {
    // Bỏ qua lỗi bộ nhớ
  }
  useKitchenDevice.setState({ device: null });
}

/** Ghép máy làm món bằng mã 6 ký tự và tên người làm. */
export async function joinKitchen(code: string, name: string): Promise<KitchenDeviceAuth> {
  const res = await apiFetch('/kitchen/join', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: code.trim().toUpperCase(), name: name.trim() }),
  });
  const data = (await res.json()) as Partial<KitchenDeviceAuth>;
  if (!isKitchenDeviceAuth(data)) {
    throw new Error('Dữ liệu ghép máy không hợp lệ');
  }
  return {
    token: data.token,
    deviceId: data.deviceId,
    name: data.name,
    shopName: data.shopName,
  };
}
