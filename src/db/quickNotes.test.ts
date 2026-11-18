import { describe, expect, it } from 'vitest';
import { hasQuickNote, toggleQuickNote } from '../features/pos/NoteModal';
import { defaultSettings, quickNotesForCategory, quickNotesOf, ShopDB, type Category, type Product } from './schema';

const EXPECTED_FOOD_DEFAULTS = ['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi'];
const EXPECTED_DRINK_NOTES = ['Ít đá', 'Không đá', 'Đá riêng', 'Ít ngọt', 'Không đường', 'Mang đi'];
const EXPECTED_EATING_NOTES = ['Không hành', 'Không ớt', 'Không rau', 'Nhiều tương', 'Mang đi'];

describe('quickNotesOf', () => {
  it('trả về mặc định cho loại hình cart và cafe khi chưa tùy chỉnh', () => {
    expect(quickNotesOf({ businessType: 'cart' })).toEqual(EXPECTED_FOOD_DEFAULTS);
    expect(quickNotesOf({ businessType: 'cafe' })).toEqual(EXPECTED_FOOD_DEFAULTS);
  });

  it('trả về mảng rỗng cho loại hình retail khi chưa tùy chỉnh', () => {
    expect(quickNotesOf({ businessType: 'retail' })).toEqual([]);
  });

  it('trả về bản sao mới của mảng mặc định để tránh sửa nhầm hằng số', () => {
    const a = quickNotesOf({ businessType: 'cart' });
    a.push('Thêm sữa');
    expect(quickNotesOf({ businessType: 'cart' })).toEqual(EXPECTED_FOOD_DEFAULTS);
  });

  it('ưu tiên danh sách quickNotes đã lưu kể cả mảng rỗng', () => {
    expect(quickNotesOf({ businessType: 'cafe', quickNotes: ['Ít bọt', 'Đá riêng'] })).toEqual(['Ít bọt', 'Đá riêng']);
    expect(quickNotesOf({ businessType: 'cafe', quickNotes: [] })).toEqual([]);
    expect(quickNotesOf({ businessType: 'retail', quickNotes: ['Gói quà'] })).toEqual(['Gói quà']);
  });
});

describe('hasQuickNote và toggleQuickNote', () => {
  it('kiểm tra đúng từng đoạn ghi chú phân cách bằng dấu phẩy', () => {
    expect(hasQuickNote('', 'Ít đá')).toBe(false);
    expect(hasQuickNote('Ít đá, Không đường', 'Ít đá')).toBe(true);
    expect(hasQuickNote('Ít đá, Không đường', 'ít đá')).toBe(true);
    expect(hasQuickNote('Ít đá nhiều sữa', 'Ít đá')).toBe(false);
  });

  it('thêm vào cuối bằng ", " và bỏ ra đúng khi bấm lại', () => {
    expect(toggleQuickNote('', 'Ít đá')).toBe('Ít đá');
    expect(toggleQuickNote('Ít đá', 'Không hành')).toBe('Ít đá, Không hành');
    expect(toggleQuickNote('Ít đá, Không hành', 'Ít đá')).toBe('Không hành');
    expect(toggleQuickNote('Không hành', 'Không hành')).toBe('');
    expect(toggleQuickNote('thêm tương, ', 'Không ớt')).toBe('thêm tương, Không ớt');
  });
});

describe('lưu và đặt lại quickNotes trong Dexie', () => {
  it('cập nhật và xóa quickNotes về undefined để dùng lại mặc định', async () => {
    const testDb = new ShopDB(`test-quick-notes-${Date.now()}`);
    await testDb.settings.put(defaultSettings());

    await testDb.settings.update('main', { quickNotes: ['Ít bọt'] });
    const saved = await testDb.settings.get('main');
    expect(saved?.quickNotes).toEqual(['Ít bọt']);
    expect(quickNotesOf(saved!)).toEqual(['Ít bọt']);

    await testDb.settings.update('main', { quickNotes: undefined });
    const reset = await testDb.settings.get('main');
    expect(reset?.quickNotes).toBeUndefined();
    expect(quickNotesOf(reset!)).toEqual(EXPECTED_FOOD_DEFAULTS);
    testDb.close();
  });
});

describe('quickNotesForCategory', () => {
  const cafeSettings = { businessType: 'cafe' as const };

  it('ưu tiên danh sách quickNotes riêng của nhóm kể cả mảng rỗng', () => {
    const custom = { name: 'Cà phê', quickNotes: ['Ít bọt', 'Đá riêng'] };
    const result = quickNotesForCategory(custom, cafeSettings);
    expect(result).toEqual(['Ít bọt', 'Đá riêng']);

    result.push('Thêm sữa');
    expect(custom.quickNotes).toEqual(['Ít bọt', 'Đá riêng']);

    expect(quickNotesForCategory({ name: 'Cà phê', quickNotes: [] }, cafeSettings)).toEqual([]);
  });

  it('đoán đồ uống khi nhóm chưa đặt quickNotes', () => {
    for (const name of [
      'Cà phê',
      'ca phe',
      'Cafe đá',
      'Coffee',
      'Trà & nước',
      'Sinh tố',
      'Nước ép',
      'Sữa chua',
      'Đá xay',
      'Soda',
    ]) {
      const notes = quickNotesForCategory({ name }, cafeSettings);
      expect(notes).toEqual(EXPECTED_DRINK_NOTES);
      expect(notes).not.toContain('Không hành');
    }

    const copy = quickNotesForCategory({ name: 'Cà phê' }, cafeSettings);
    copy.push('Thêm sữa');
    expect(quickNotesForCategory({ name: 'Cà phê' }, cafeSettings)).toEqual(EXPECTED_DRINK_NOTES);
  });

  it('đoán đồ ăn khi nhóm chưa đặt quickNotes', () => {
    for (const name of ['BÁNH MÌ', 'Bánh mì', 'Cơm tấm', 'Bún bò', 'Phở', 'Mì xào', 'Xôi', 'Hủ tiếu', 'Cháo', 'Bánh ngọt']) {
      const notes = quickNotesForCategory({ name }, cafeSettings);
      expect(notes).toEqual(EXPECTED_EATING_NOTES);
      expect(notes).not.toContain('Ít đá');
    }

    const copy = quickNotesForCategory({ name: 'BÁNH MÌ' }, cafeSettings);
    copy.push('Thêm pate');
    expect(quickNotesForCategory({ name: 'BÁNH MÌ' }, cafeSettings)).toEqual(EXPECTED_EATING_NOTES);
  });

  it('rơi về danh sách chung khi không có nhóm hoặc tên nhóm không khớp', () => {
    expect(quickNotesForCategory(undefined, cafeSettings)).toEqual(EXPECTED_FOOD_DEFAULTS);
    for (const name of ['Khác', 'Đồ ăn vặt', 'Combo', 'Tráng miệng', '']) {
      expect(quickNotesForCategory({ name }, cafeSettings)).toEqual(EXPECTED_FOOD_DEFAULTS);
    }

    const customGlobal = { businessType: 'cafe' as const, quickNotes: ['Gói kỹ'] };
    expect(quickNotesForCategory(undefined, customGlobal)).toEqual(['Gói kỹ']);
    expect(quickNotesForCategory({ name: 'Khác' }, customGlobal)).toEqual(['Gói kỹ']);
  });

  it('tiệm bán lẻ không đoán theo tên: nhóm "Đồ nước" không hiện ghi chú đồ uống', () => {
    expect(quickNotesForCategory({ name: 'Đồ nước' }, { businessType: 'retail' })).toEqual([]);
    expect(quickNotesForCategory({ name: 'Đồ nước' }, { businessType: 'retail', quickNotes: ['Gói kỹ'] })).toEqual([
      'Gói kỹ',
    ]);
    expect(quickNotesForCategory({ name: 'Đồ nước', quickNotes: ['Cắt sẵn'] }, { businessType: 'retail' })).toEqual([
      'Cắt sẵn',
    ]);
  });
});

describe('lưu và đặt lại Category.quickNotes trong Dexie', () => {
  it('tương thích bản ghi cũ không có quickNotes, đặt riêng rồi dùng mặc định lại', async () => {
    const testDb = new ShopDB(`test-cat-quick-notes-${Date.now()}`);
    const settings = { ...defaultSettings(), businessType: 'cafe' as const };
    await testDb.settings.put(settings);

    const now = Date.now();
    const catCafe: Category = { id: 'cat-cafe', name: 'Cà phê', sortOrder: 0, createdAt: now, updatedAt: now };
    const catBanhMi: Category = { id: 'cat-bm', name: 'Bánh mì', sortOrder: 1, createdAt: now, updatedAt: now };
    await testDb.categories.bulkAdd([catCafe, catBanhMi]);

    const prodCafe: Product = {
      id: 'p-cafe',
      name: 'Cà phê sữa',
      categoryId: 'cat-cafe',
      price: 18_000,
      cost: 7_000,
      unit: 'ly',
      trackStock: false,
      stock: 0,
      lowStock: 0,
      sortOrder: 0,
      modifierGroupIds: [],
      createdAt: now,
      updatedAt: now,
    };
    const prodBanhMi: Product = {
      id: 'p-bm',
      name: 'Bánh mì thịt',
      categoryId: 'cat-bm',
      price: 25_000,
      cost: 13_000,
      unit: 'ổ',
      trackStock: false,
      stock: 0,
      lowStock: 0,
      sortOrder: 1,
      modifierGroupIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await testDb.products.bulkAdd([prodCafe, prodBanhMi]);

    const cats = await testDb.categories.toArray();
    const prods = await testDb.products.toArray();
    const notesForProductId = (productId: string) => {
      const p = prods.find((x) => x.id === productId);
      const c = p?.categoryId ? cats.find((x) => x.id === p.categoryId) : undefined;
      return quickNotesForCategory(c, settings);
    };

    expect(notesForProductId('p-bm')).not.toContain('Ít đá');
    expect(notesForProductId('p-bm')).toEqual(EXPECTED_EATING_NOTES);
    expect(notesForProductId('p-cafe')).not.toContain('Không hành');
    expect(notesForProductId('p-cafe')).toEqual(EXPECTED_DRINK_NOTES);
    expect(notesForProductId('da-xoa')).toEqual(EXPECTED_FOOD_DEFAULTS);

    await testDb.categories.update('cat-cafe', { quickNotes: ['Ít sữa', 'Không đường'] });
    const updated = await testDb.categories.get('cat-cafe');
    expect(updated?.quickNotes).toEqual(['Ít sữa', 'Không đường']);
    expect(quickNotesForCategory(updated, settings)).toEqual(['Ít sữa', 'Không đường']);

    await testDb.categories.update('cat-cafe', { quickNotes: undefined });
    const reset = await testDb.categories.get('cat-cafe');
    expect(reset?.quickNotes).toBeUndefined();
    expect(quickNotesForCategory(reset, settings)).toEqual(EXPECTED_DRINK_NOTES);

    testDb.close();
  });
});
