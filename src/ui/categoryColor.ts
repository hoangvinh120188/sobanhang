export interface CategoryColor {
  bg: string;
  text: string;
  ring: string;
}

export const CATEGORY_COLORS: readonly CategoryColor[] = [
  { bg: 'bg-amber-100', text: 'text-amber-800', ring: 'ring-amber-300' },
  { bg: 'bg-orange-100', text: 'text-orange-800', ring: 'ring-orange-300' },
  { bg: 'bg-rose-100', text: 'text-rose-800', ring: 'ring-rose-300' },
  { bg: 'bg-sky-100', text: 'text-sky-800', ring: 'ring-sky-300' },
  { bg: 'bg-teal-100', text: 'text-teal-800', ring: 'ring-teal-300' },
  { bg: 'bg-lime-100', text: 'text-lime-800', ring: 'ring-lime-300' },
  { bg: 'bg-violet-100', text: 'text-violet-800', ring: 'ring-violet-300' },
  { bg: 'bg-emerald-100', text: 'text-emerald-800', ring: 'ring-emerald-300' },
];

export const STONE_CATEGORY_COLOR: CategoryColor = {
  bg: 'bg-stone-100',
  text: 'text-stone-800',
  ring: 'ring-stone-300',
};

/** Trả bộ màu nhạt ổn định theo id nhóm món; không có id thì trả màu xám stone. */
export function categoryColor(categoryId: string | undefined): CategoryColor {
  const id = categoryId?.trim();
  if (!id) return STONE_CATEGORY_COLOR;
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return CATEGORY_COLORS[(hash >>> 0) % CATEGORY_COLORS.length];
}
