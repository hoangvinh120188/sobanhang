import { describe, expect, it } from 'vitest';
import { hasQuickNote, toggleQuickNote } from '../features/pos/NoteModal';
import { defaultSettings, quickNotesOf, ShopDB } from './schema';

const EXPECTED_FOOD_DEFAULTS = ['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi'];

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
