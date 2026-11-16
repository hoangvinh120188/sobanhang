import { create } from 'zustand';

export const DISPLAY_STORAGE_KEY = 'sbh.display';

export type DisplaySize = 'vua' | 'lon' | 'rat-lon' | 'cuc-lon';
export type DisplayWeight = 'thuong' | 'dam';
export type DisplayFont = 'may' | 'be-vietnam';
export type DisplayAccent = 'xanh-la' | 'xanh-duong' | 'cam' | 'do' | 'tim';

export interface DisplayPrefs {
  size: DisplaySize;
  weight: DisplayWeight;
  font: DisplayFont;
  accent: DisplayAccent;
  contrast: boolean;
}

export const DEFAULT_DISPLAY: DisplayPrefs = {
  size: 'lon',
  weight: 'thuong',
  font: 'may',
  accent: 'xanh-la',
  contrast: false,
};

export const SIZE_OPTIONS: { value: DisplaySize; label: string; samplePx: number }[] = [
  { value: 'vua', label: 'Vừa', samplePx: 16 },
  { value: 'lon', label: 'Lớn', samplePx: 18 },
  { value: 'rat-lon', label: 'Rất lớn', samplePx: 20 },
  { value: 'cuc-lon', label: 'Cực lớn', samplePx: 22 },
];

export const WEIGHT_OPTIONS: { value: DisplayWeight; label: string }[] = [
  { value: 'thuong', label: 'Thường' },
  { value: 'dam', label: 'Đậm' },
];

export const FONT_OPTIONS: { value: DisplayFont; label: string; fontFamily: string }[] = [
  { value: 'may', label: 'Chữ của máy', fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  {
    value: 'be-vietnam',
    label: 'Be Vietnam Pro',
    fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
];

export const ACCENT_OPTIONS: { value: DisplayAccent; label: string; swatch: string }[] = [
  { value: 'xanh-la', label: 'Xanh lá', swatch: '#059669' },
  { value: 'xanh-duong', label: 'Xanh dương', swatch: '#2563eb' },
  { value: 'cam', label: 'Cam', swatch: '#ea580c' },
  { value: 'do', label: 'Đỏ', swatch: '#dc2626' },
  { value: 'tim', label: 'Tím', swatch: '#7c3aed' },
];

const SIZES = new Set<string>(SIZE_OPTIONS.map((o) => o.value));
const WEIGHTS = new Set<string>(WEIGHT_OPTIONS.map((o) => o.value));
const FONTS = new Set<string>(FONT_OPTIONS.map((o) => o.value));
const ACCENTS = new Set<string>(ACCENT_OPTIONS.map((o) => o.value));

/** Đọc chuỗi JSON cài đặt hiển thị; hỏng hoặc thiếu trường sẽ trả về mặc định cho trường đó. */
export function parseDisplay(raw: string | null): DisplayPrefs {
  if (!raw) return { ...DEFAULT_DISPLAY };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_DISPLAY };
    }
    const obj = parsed as Record<string, unknown>;
    return {
      size: typeof obj.size === 'string' && SIZES.has(obj.size) ? (obj.size as DisplaySize) : DEFAULT_DISPLAY.size,
      weight:
        typeof obj.weight === 'string' && WEIGHTS.has(obj.weight)
          ? (obj.weight as DisplayWeight)
          : DEFAULT_DISPLAY.weight,
      font: typeof obj.font === 'string' && FONTS.has(obj.font) ? (obj.font as DisplayFont) : DEFAULT_DISPLAY.font,
      accent:
        typeof obj.accent === 'string' && ACCENTS.has(obj.accent)
          ? (obj.accent as DisplayAccent)
          : DEFAULT_DISPLAY.accent,
      contrast: typeof obj.contrast === 'boolean' ? obj.contrast : DEFAULT_DISPLAY.contrast,
    };
  } catch {
    return { ...DEFAULT_DISPLAY };
  }
}

/** Chuyển cài đặt hiển thị thành các thuộc tính data-* gắn lên thẻ <html>. */
export function displayAttrs(p: DisplayPrefs): Record<string, string> {
  return {
    'data-size': p.size,
    'data-weight': p.weight,
    'data-font': p.font,
    'data-accent': p.accent,
    'data-contrast': p.contrast ? '1' : '0',
  };
}

/** Đọc cài đặt hiển thị từ localStorage. */
export function loadDisplay(): DisplayPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_DISPLAY };
    return parseDisplay(localStorage.getItem(DISPLAY_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_DISPLAY };
  }
}

/** Lưu cài đặt hiển thị xuống localStorage. */
export function saveDisplay(p: DisplayPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
  }
}

/** Áp dụng thuộc tính hiển thị lên thẻ <html> để CSS cập nhật ngay. */
export function applyDisplay(p: DisplayPrefs): void {
  if (typeof document === 'undefined') return;
  const el = document.documentElement;
  for (const [k, v] of Object.entries(displayAttrs(p))) {
    el.setAttribute(k, v);
  }
}

interface DisplayStore {
  prefs: DisplayPrefs;
  setPrefs: (patch: Partial<DisplayPrefs>) => void;
  reset: () => void;
}

/** Store giữ trạng thái chữ và màu hiện tại của ứng dụng. */
export const useDisplay = create<DisplayStore>((set, get) => ({
  prefs: loadDisplay(),
  setPrefs: (patch) => {
    const next = { ...get().prefs, ...patch };
    applyDisplay(next);
    saveDisplay(next);
    set({ prefs: next });
  },
  reset: () => {
    const next = { ...DEFAULT_DISPLAY };
    applyDisplay(next);
    saveDisplay(next);
    set({ prefs: next });
  },
}));
