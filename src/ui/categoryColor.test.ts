import { describe, expect, it } from 'vitest';
import { CATEGORY_COLORS, STONE_CATEGORY_COLOR, categoryColor } from './categoryColor';

describe('categoryColor', () => {
  it('cùng id luôn trả về cùng một màu', () => {
    const ids = ['cat-cafe', 'cat-banh-mi', '0192a3b4-c5d6-7e8f-9a0b-1c2d3e4f5a6b', 'nhom-1'];
    for (const id of ids) {
      const first = categoryColor(id);
      expect(categoryColor(id)).toEqual(first);
      expect(categoryColor(id)).toEqual(first);
    }
  });

  it('id rỗng hoặc không có id trả về màu xám stone', () => {
    expect(categoryColor(undefined)).toEqual(STONE_CATEGORY_COLOR);
    expect(categoryColor('')).toEqual(STONE_CATEGORY_COLOR);
    expect(categoryColor('   ')).toEqual(STONE_CATEGORY_COLOR);
  });

  it('50 id ngẫu nhiên đều trả về màu nằm trong bảng 8 màu', () => {
    expect(CATEGORY_COLORS).toHaveLength(8);
    for (let i = 0; i < 50; i++) {
      const id = crypto.randomUUID();
      const color = categoryColor(id);
      expect(CATEGORY_COLORS).toContainEqual(color);
    }
  });
});
