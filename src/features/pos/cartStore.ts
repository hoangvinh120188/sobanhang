import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Order, OrderItem, Product } from '../../db/schema';
import { addOrderLine, normalizeNote, splitLineWithNote, type OrderDraft } from '../../domain/order';

export const CART_STORAGE_KEY = 'sbh.cart';

export interface CartData {
  /** Có khi giỏ đang là một đơn chờ đã lưu */
  orderId?: string;
  orderCode?: string;
  items: OrderItem[];
  discount: number;
  tableId?: string;
  tableName?: string;
  customerId?: string;
  customerName?: string;
  note: string;
  /** Có thay đổi chưa lưu vào đơn chờ */
  dirty: boolean;
}

interface CartState extends CartData {
  add: (
    p: Product,
    modifiers?: OrderItem['modifiers'],
    qty?: number,
    note?: string,
    override?: { name?: string; price?: number; level?: string; trainerId?: string },
  ) => void;
  setQty: (itemId: string, qty: number) => void;
  setItemNote: (itemId: string, note: string) => void;
  setItemTrainer: (itemId: string, trainerId?: string) => void;
  splitItemNote: (itemId: string, note: string) => void;
  setDiscount: (n: number) => void;
  setTable: (t?: { id: string; name: string }) => void;
  setCustomer: (c?: { id: string; name: string }) => void;
  setNote: (s: string) => void;
  /** Mở lại một đơn chờ để bán tiếp */
  load: (o: Order) => void;
  markSaved: (o: Order) => void;
  clear: () => void;
}

const EMPTY: CartData = {
  orderId: undefined,
  orderCode: undefined,
  items: [],
  discount: 0,
  tableId: undefined,
  tableName: undefined,
  customerId: undefined,
  customerName: undefined,
  note: '',
  dirty: false,
};

const emptyCart = (): CartData => ({ ...EMPTY, items: [] });

// Bọc localStorage bằng try/catch để chế độ riêng tư hoặc môi trường thiếu DOM vẫn chạy bình thường.
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(name);
      if (raw === null) return null;
      JSON.parse(raw);
      return raw;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(name, value);
    } catch {
      // chế độ riêng tư hoặc đầy bộ nhớ: bỏ qua
    }
  },
  removeItem: (name) => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(name);
    } catch {
      // chế độ riêng tư: bỏ qua
    }
  },
};

const isOptStr = (v: unknown): v is string | undefined => v === undefined || typeof v === 'string';

function isValidModifier(m: unknown): m is { name: string; price: number } {
  if (!m || typeof m !== 'object') return false;
  const x = m as Record<string, unknown>;
  return typeof x.name === 'string' && typeof x.price === 'number' && Number.isFinite(x.price);
}

function isValidOrderItem(item: unknown): item is OrderItem {
  if (!item || typeof item !== 'object') return false;
  const x = item as Record<string, unknown>;
  return (
    typeof x.id === 'string' &&
    typeof x.productId === 'string' &&
    typeof x.name === 'string' &&
    typeof x.price === 'number' &&
    Number.isFinite(x.price) &&
    x.price >= 0 &&
    typeof x.cost === 'number' &&
    Number.isFinite(x.cost) &&
    x.cost >= 0 &&
    typeof x.qty === 'number' &&
    Number.isFinite(x.qty) &&
    x.qty > 0 &&
    Array.isArray(x.modifiers) &&
    x.modifiers.every(isValidModifier) &&
    isOptStr(x.note) &&
    isOptStr(x.level) &&
    isOptStr(x.trainerId) &&
    (x.sentQty === undefined || (typeof x.sentQty === 'number' && Number.isFinite(x.sentQty)))
  );
}

/** Kiểm tra dữ liệu giỏ đọc từ localStorage; hỏng thì trả về null để dùng giỏ trống. */
export function sanitizeCartData(raw: unknown): CartData | null {
  if (!raw || typeof raw !== 'object') return null;
  const x = raw as Record<string, unknown>;
  if (!Array.isArray(x.items) || !x.items.every(isValidOrderItem)) return null;
  if (typeof x.discount !== 'number' || !Number.isFinite(x.discount) || x.discount < 0) return null;
  if (typeof x.note !== 'string') return null;
  if (typeof x.dirty !== 'boolean') return null;
  if (
    !isOptStr(x.orderId) ||
    !isOptStr(x.orderCode) ||
    !isOptStr(x.tableId) ||
    !isOptStr(x.tableName) ||
    !isOptStr(x.customerId) ||
    !isOptStr(x.customerName)
  ) {
    return null;
  }

  return {
    orderId: x.orderId,
    orderCode: x.orderCode,
    items: x.items,
    discount: x.discount,
    tableId: x.tableId,
    tableName: x.tableName,
    customerId: x.customerId,
    customerName: x.customerName,
    note: x.note,
    dirty: x.dirty,
  };
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      ...emptyCart(),

      add: (p, modifiers = [], qty = 1, note, override) =>
        set((s) => ({
          items: addOrderLine(s.items, {
            productId: p.id,
            name: override?.name ?? p.name,
            price: override?.price ?? p.price,
            cost: p.cost,
            qty,
            modifiers,
            note,
            ...(override?.level ? { level: override.level } : {}),
            ...(override?.trainerId ? { trainerId: override.trainerId } : {}),
          }),
          dirty: true,
        })),

      setQty: (itemId, qty) =>
        set((s) => ({
          items:
            qty <= 0 ? s.items.filter((i) => i.id !== itemId) : s.items.map((i) => (i.id === itemId ? { ...i, qty } : i)),
          dirty: true,
        })),

      setItemNote: (itemId, note) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === itemId ? { ...i, note: normalizeNote(note) || undefined } : i)),
          dirty: true,
        })),

      setItemTrainer: (itemId, trainerId) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === itemId ? { ...i, trainerId: trainerId || undefined } : i)),
          dirty: true,
        })),

      splitItemNote: (itemId, note) =>
        set((s) => {
          const items = splitLineWithNote(s.items, itemId, note);
          return items === s.items ? s : { items, dirty: true };
        }),

      setDiscount: (discount) => set({ discount, dirty: true }),
      setTable: (t) => set({ tableId: t?.id, tableName: t?.name, dirty: true }),
      setCustomer: (c) => set({ customerId: c?.id, customerName: c?.name, dirty: true }),
      setNote: (note) => set({ note, dirty: true }),

      load: (o) =>
        set({
          orderId: o.id,
          orderCode: o.code,
          items: o.items,
          discount: o.discount,
          tableId: o.tableId,
          tableName: o.tableName,
          customerId: o.customerId,
          customerName: o.customerName,
          note: o.note ?? '',
          dirty: false,
        }),

      markSaved: (o) => set({ orderId: o.id, orderCode: o.code, dirty: false }),
      clear: () => set(emptyCart()),
    }),
    {
      name: CART_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage<CartData>(() => safeStorage),
      partialize: (s) => ({
        orderId: s.orderId,
        orderCode: s.orderCode,
        items: s.items,
        discount: s.discount,
        tableId: s.tableId,
        tableName: s.tableName,
        customerId: s.customerId,
        customerName: s.customerName,
        note: s.note,
        dirty: s.dirty,
      }),
      migrate: (persistedState, version) => (version === 1 ? (sanitizeCartData(persistedState) ?? emptyCart()) : emptyCart()),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(sanitizeCartData(persistedState) ?? emptyCart()),
      }),
    },
  ),
);

export function cartDraft(s: CartState): OrderDraft {
  return {
    id: s.orderId,
    items: s.items,
    discount: s.discount,
    tableId: s.tableId,
    tableName: s.tableName,
    customerId: s.customerId,
    customerName: s.customerName,
    note: s.note.trim() || undefined,
  };
}

export const cartCount = (s: Pick<CartState, 'items'>) => s.items.reduce((n, i) => n + i.qty, 0);
