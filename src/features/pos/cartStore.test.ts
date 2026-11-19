import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order, Product } from '../../db/schema';
import { calcTotals } from '../../domain/order';
import { stamp } from '../../domain/util';
import { CART_STORAGE_KEY, sanitizeCartData, useCart } from './cartStore';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const makeProduct = (over: Partial<Product> = {}): Product => ({
  ...stamp(1_000),
  name: 'Cà phê sữa',
  price: 25_000,
  cost: 10_000,
  unit: 'ly',
  trackStock: false,
  stock: 0,
  lowStock: 0,
  sortOrder: 0,
  modifierGroupIds: [],
  ...over,
});

const makeOrder = (over: Partial<Order> = {}): Order => ({
  ...stamp(2_000),
  code: '1711-001',
  dayKey: '2026-11-17',
  status: 'open',
  items: [
    {
      id: 'item-1',
      productId: 'prod-1',
      name: 'Bánh mì',
      price: 20_000,
      cost: 8_000,
      qty: 1,
      modifiers: [],
    },
  ],
  subtotal: 20_000,
  discount: 0,
  total: 20_000,
  ...over,
});

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
  useCart.getState().clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cartStore dirty', () => {
  it('khởi tạo là không dirty', () => {
    expect(useCart.getState().dirty).toBe(false);
  });

  it('add đánh dấu dirty', () => {
    useCart.getState().add(makeProduct());
    expect(useCart.getState().dirty).toBe(true);
  });

  it('load xoá dirty; load rồi setQty đánh dấu dirty lại', () => {
    const order = makeOrder();
    useCart.getState().add(makeProduct());
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().load(order);
    expect(useCart.getState().dirty).toBe(false);
    expect(useCart.getState().orderId).toBe(order.id);

    useCart.getState().setQty('item-1', 3);
    expect(useCart.getState().dirty).toBe(true);
  });

  it('markSaved và clear đặt dirty về false', () => {
    const p = makeProduct();
    useCart.getState().add(p);
    expect(useCart.getState().dirty).toBe(true);

    const saved = makeOrder();
    useCart.getState().markSaved(saved);
    expect(useCart.getState().dirty).toBe(false);
    expect(useCart.getState().orderId).toBe(saved.id);
    expect(useCart.getState().orderCode).toBe(saved.code);

    useCart.getState().setDiscount(5_000);
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().clear();
    expect(useCart.getState().dirty).toBe(false);
    expect(useCart.getState().items).toEqual([]);
  });

  it('các thao tác sửa thông tin đơn đều đánh dấu dirty', () => {
    const order = makeOrder();

    useCart.getState().load(order);
    useCart.getState().setItemNote('item-1', 'Ít đá');
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().load(order);
    useCart.getState().setDiscount(2_000);
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().load(order);
    useCart.getState().setTable({ id: 't1', name: 'Bàn 1' });
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().load(order);
    useCart.getState().setCustomer({ id: 'c1', name: 'Khách A' });
    expect(useCart.getState().dirty).toBe(true);

    useCart.getState().load(order);
    useCart.getState().setNote('Mang đi');
    expect(useCart.getState().dirty).toBe(true);
  });
});

describe('cartStore persist', () => {
  it('thêm món ghi vào localStorage sbh.cart và khôi phục lại được', async () => {
    useCart.getState().add(makeProduct({ name: 'Bánh mì thịt', price: 25_000 }));
    useCart.getState().setDiscount(5_000);
    useCart.getState().setNote('Ít ớt');

    const raw = localStorage.getItem(CART_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.version).toBe(1);
    expect(parsed.state.items).toHaveLength(1);
    expect(parsed.state.items[0].name).toBe('Bánh mì thịt');
    expect(parsed.state.discount).toBe(5_000);
    expect(parsed.state.note).toBe('Ít ớt');
    expect(parsed.state.dirty).toBe(true);
    expect(parsed.state.add).toBeUndefined();

    // Giả lập tải lại trang: xóa trạng thái trên RAM rồi nạp lại từ localStorage
    useCart.getState().clear();
    localStorage.setItem(CART_STORAGE_KEY, raw!);
    await useCart.persist.rehydrate();

    const state = useCart.getState();
    expect(state.items).toHaveLength(1);
    expect(state.items[0].name).toBe('Bánh mì thịt');
    expect(state.discount).toBe(5_000);
    expect(state.note).toBe('Ít ớt');
    expect(state.dirty).toBe(true);
  });

  it('clear() ghi giỏ trống xuống localStorage', () => {
    useCart.getState().add(makeProduct());
    useCart.getState().clear();

    const raw = localStorage.getItem(CART_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.state.items).toEqual([]);
    expect(parsed.state.discount).toBe(0);
    expect(parsed.state.note).toBe('');
    expect(parsed.state.dirty).toBe(false);
    expect(parsed.state.orderId).toBeUndefined();
  });

  it('dữ liệu hỏng trong sbh.cart không làm vỡ store', async () => {
    useCart.getState().add(makeProduct());
    localStorage.setItem(CART_STORAGE_KEY, '{hỏng');
    await useCart.persist.rehydrate();
    expect(useCart.getState().items).toEqual([]);
    expect(useCart.getState().dirty).toBe(false);

    useCart.getState().add(makeProduct());
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ state: { items: 'không phải mảng', discount: 0, note: '', dirty: false }, version: 1 }),
    );
    await useCart.persist.rehydrate();
    expect(useCart.getState().items).toEqual([]);

    useCart.getState().add(makeProduct());
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ state: { items: [{ id: '1' }], discount: 0, note: '', dirty: false }, version: 1 }),
    );
    await useCart.persist.rehydrate();
    expect(useCart.getState().items).toEqual([]);

    useCart.getState().add(makeProduct());
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ state: { items: [], discount: 0, note: '', dirty: false }, version: 99 }),
    );
    await useCart.persist.rehydrate();
    expect(useCart.getState().items).toEqual([]);
  });

  it('localStorage ném lỗi (chế độ riêng tư) thì store vẫn chạy bình thường', async () => {
    const brokenStorage: Storage = {
      length: 0,
      clear: () => {
        throw new Error('SecurityError');
      },
      getItem: () => {
        throw new Error('SecurityError');
      },
      key: () => null,
      removeItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    };
    vi.stubGlobal('localStorage', brokenStorage);

    await expect(useCart.persist.rehydrate()).resolves.toBeUndefined();
    useCart.getState().add(makeProduct());
    expect(useCart.getState().items).toHaveLength(1);
    useCart.getState().clear();
    expect(useCart.getState().items).toEqual([]);
  });
});

describe('sanitizeCartData', () => {
  it('chấp nhận dữ liệu giỏ hợp lệ và bỏ qua dữ liệu sai kiểu', () => {
    const valid = sanitizeCartData({
      orderId: 'o1',
      orderCode: '1711-001',
      items: [
        {
          id: 'i1',
          productId: 'p1',
          name: 'Cà phê',
          price: 20_000,
          cost: 8_000,
          qty: 2,
          modifiers: [{ name: 'Ít đá', price: 0 }],
        },
      ],
      discount: 0,
      note: '',
      dirty: true,
    });
    expect(valid).not.toBeNull();
    expect(valid?.items).toHaveLength(1);

    expect(sanitizeCartData(null)).toBeNull();
    expect(sanitizeCartData({ items: 'bad', discount: 0, note: '', dirty: false })).toBeNull();
    expect(sanitizeCartData({ items: [], discount: -1, note: '', dirty: false })).toBeNull();
    expect(sanitizeCartData({ items: [], discount: 0, note: 123, dirty: false })).toBeNull();
  });
});

describe('cartStore gộp và tách theo ghi chú', () => {
  it('cùng món cùng size khác ghi chú thành 2 dòng; thêm lại ghi chú cũ thì cộng dồn', () => {
    const p = makeProduct();
    const sizeVua = [{ name: 'Vừa', price: 5_000 }];

    useCart.getState().add(p, sizeVua, 1, 'Ít đá');
    useCart.getState().add(p, sizeVua, 1, 'Không đá');
    expect(useCart.getState().items).toHaveLength(2);
    expect(useCart.getState().items.map((i) => [i.qty, i.note])).toEqual([
      [1, 'Ít đá'],
      [1, 'Không đá'],
    ]);

    useCart.getState().add(p, sizeVua, 1, '  ít đá ');
    expect(useCart.getState().items).toHaveLength(2);
    expect(useCart.getState().items[0].qty).toBe(2);
    expect(useCart.getState().items[1].qty).toBe(1);
  });

  it('add không ghi chú hoặc toàn khoảng trắng chỉ gộp vào dòng không ghi chú', () => {
    const p = makeProduct();
    useCart.getState().add(p, [], 1, 'Ít đá');
    useCart.getState().add(p, [], 1, '   ');
    useCart.getState().add(p, [], 1);

    const items = useCart.getState().items;
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ qty: 1, note: 'Ít đá' });
    expect(items[1]).toMatchObject({ qty: 2, note: undefined });
  });

  it('splitItemNote tách 1 ly giữ nguyên tổng tiền, sentQty và đánh dấu dirty', () => {
    const order = makeOrder({
      items: [
        {
          id: 'item-1',
          productId: 'prod-1',
          name: 'Cà phê sữa',
          price: 25_000,
          cost: 10_000,
          qty: 2,
          modifiers: [{ name: 'Vừa', price: 5_000 }],
          note: 'Ít đá',
          sentQty: 2,
        },
      ],
      subtotal: 60_000,
      total: 60_000,
    });
    useCart.getState().load(order);
    expect(useCart.getState().dirty).toBe(false);

    useCart.getState().splitItemNote('item-1', 'Không đá');
    const state = useCart.getState();
    expect(state.dirty).toBe(true);
    expect(state.items).toHaveLength(2);
    expect(state.items[0]).toMatchObject({ id: 'item-1', qty: 1, note: 'Ít đá', sentQty: 1 });
    expect(state.items[1]).toMatchObject({ qty: 1, note: 'Không đá', sentQty: 1 });
    expect(state.items[1].id).not.toBe('item-1');
    expect(calcTotals(state.items, state.discount).total).toBe(60_000);
  });

  it('giữ trainerId khi sanitize và cập nhật qua setItemTrainer', () => {
    const valid = sanitizeCartData({
      items: [
        {
          id: 'i1',
          productId: 'p1',
          name: 'Gói PT 12 buổi',
          price: 2_400_000,
          cost: 0,
          qty: 1,
          modifiers: [],
          trainerId: 'pt-1',
        },
      ],
      discount: 0,
      note: '',
      dirty: true,
    });
    expect(valid?.items[0].trainerId).toBe('pt-1');

    const bad = sanitizeCartData({
      items: [
        {
          id: 'i1',
          productId: 'p1',
          name: 'Gói PT 12 buổi',
          price: 2_400_000,
          cost: 0,
          qty: 1,
          modifiers: [],
          trainerId: 123,
        },
      ],
      discount: 0,
      note: '',
      dirty: true,
    });
    expect(bad).toBeNull();

    const p = makeProduct({ name: 'Gói PT 12 buổi', price: 2_400_000, plan: { months: 2, sessions: 12, pt: true } });
    useCart.getState().add(p, [], 1, undefined, { trainerId: 'pt-1' });
    const itemId = useCart.getState().items[0].id;
    expect(useCart.getState().items[0].trainerId).toBe('pt-1');

    useCart.getState().setItemTrainer(itemId, 'pt-2');
    expect(useCart.getState().items[0].trainerId).toBe('pt-2');
    useCart.getState().setItemTrainer(itemId, undefined);
    expect(useCart.getState().items[0].trainerId).toBeUndefined();
  });
});
