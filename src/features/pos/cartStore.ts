import { create } from 'zustand';
import type { Order, OrderItem, Product } from '../../db/schema';
import type { OrderDraft } from '../../domain/order';
import { uid } from '../../domain/util';

interface CartState {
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

  add: (p: Product, modifiers?: OrderItem['modifiers'], qty?: number) => void;
  setQty: (itemId: string, qty: number) => void;
  setItemNote: (itemId: string, note: string) => void;
  setDiscount: (n: number) => void;
  setTable: (t?: { id: string; name: string }) => void;
  setCustomer: (c?: { id: string; name: string }) => void;
  setNote: (s: string) => void;
  /** Mở lại một đơn chờ để bán tiếp */
  load: (o: Order) => void;
  markSaved: (o: Order) => void;
  clear: () => void;
}

const EMPTY = {
  orderId: undefined,
  orderCode: undefined,
  items: [] as OrderItem[],
  discount: 0,
  tableId: undefined,
  tableName: undefined,
  customerId: undefined,
  customerName: undefined,
  note: '',
};

const sameModifiers = (a: OrderItem['modifiers'], b: OrderItem['modifiers']) =>
  a.length === b.length && a.every((m, i) => m.name === b[i].name && m.price === b[i].price);

export const useCart = create<CartState>((set) => ({
  ...EMPTY,

  add: (p, modifiers = [], qty = 1) =>
    set((s) => {
      const same = s.items.find((i) => i.productId === p.id && !i.note && sameModifiers(i.modifiers, modifiers));
      if (same) {
        return { items: s.items.map((i) => (i === same ? { ...i, qty: i.qty + qty } : i)) };
      }
      const item: OrderItem = {
        id: uid(),
        productId: p.id,
        name: p.name,
        price: p.price,
        cost: p.cost,
        qty,
        modifiers,
      };
      return { items: [...s.items, item] };
    }),

  setQty: (itemId, qty) =>
    set((s) => ({
      items: qty <= 0 ? s.items.filter((i) => i.id !== itemId) : s.items.map((i) => (i.id === itemId ? { ...i, qty } : i)),
    })),

  setItemNote: (itemId, note) =>
    set((s) => ({ items: s.items.map((i) => (i.id === itemId ? { ...i, note: note || undefined } : i)) })),

  setDiscount: (discount) => set({ discount }),
  setTable: (t) => set({ tableId: t?.id, tableName: t?.name }),
  setCustomer: (c) => set({ customerId: c?.id, customerName: c?.name }),
  setNote: (note) => set({ note }),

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
    }),

  markSaved: (o) => set({ orderId: o.id, orderCode: o.code }),
  clear: () => set({ ...EMPTY }),
}));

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
