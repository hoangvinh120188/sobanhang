import { beforeEach, describe, expect, it } from 'vitest';
import { reorderCategories, reorderProducts } from '../db/hooks';
import { db, type Category, type Product } from '../db/schema';
import { mergeReorderedIds, moveItem } from './reorder';
import { stamp } from './util';

describe('moveItem', () => {
  it('di chuyển phần tử lên và xuống đúng vị trí, không làm đổi mảng gốc', () => {
    const origin = ['a', 'b', 'c', 'd'];
    expect(moveItem(origin, 2, 0)).toEqual(['c', 'a', 'b', 'd']);
    expect(moveItem(origin, 0, 3)).toEqual(['b', 'c', 'd', 'a']);
    expect(moveItem(origin, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
    expect(origin).toEqual(['a', 'b', 'c', 'd']);
  });

  it('giữ nguyên bản sao mới khi index trùng hoặc không hợp lệ', () => {
    const origin = ['a', 'b', 'c'];
    const same = moveItem(origin, 1, 1);
    expect(same).toEqual(origin);
    expect(same).not.toBe(origin);

    expect(moveItem(origin, -1, 1)).toEqual(origin);
    expect(moveItem(origin, 1, 3)).toEqual(origin);
    expect(moveItem(origin, 1.5, 0)).toEqual(origin);
    expect(moveItem([], 0, 0)).toEqual([]);
  });
});

describe('mergeReorderedIds', () => {
  it('sắp xếp lại toàn bộ danh sách khi tập con là toàn bộ ID', () => {
    expect(mergeReorderedIds(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
  });

  it('chỉ đổi chỗ tập con (ví dụ gói hội viên hoặc hàng hóa ở gym), giữ nguyên vị trí các mục khác', () => {
    const all = ['goi-1', 'nuoc-1', 'goi-2', 'banh-1', 'goi-3'];
    expect(mergeReorderedIds(all, ['goi-3', 'goi-1', 'goi-2'])).toEqual([
      'goi-3',
      'nuoc-1',
      'goi-1',
      'banh-1',
      'goi-2',
    ]);
    expect(mergeReorderedIds(all, ['banh-1', 'nuoc-1'])).toEqual([
      'goi-1',
      'banh-1',
      'goi-2',
      'nuoc-1',
      'goi-3',
    ]);
  });

  it('bỏ qua ID lạ hoặc trùng lặp và giữ nguyên khi tập con rỗng', () => {
    expect(mergeReorderedIds(['a', 'b', 'c'], [])).toEqual(['a', 'b', 'c']);
    expect(mergeReorderedIds(['a', 'b', 'c'], ['c', 'la', 'a', 'c'])).toEqual(['c', 'b', 'a']);
  });
});

describe('reorderProducts và reorderCategories', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  const mkProduct = (id: string, name: string, sortOrder: number, over: Partial<Product> = {}): Product => ({
    ...stamp(1000),
    id,
    name,
    price: 20_000,
    cost: 10_000,
    unit: 'cái',
    trackStock: false,
    stock: 0,
    lowStock: 0,
    sortOrder,
    modifierGroupIds: [],
    ...over,
  });

  const mkCategory = (id: string, name: string, sortOrder: number, over: Partial<Category> = {}): Category => ({
    ...stamp(1000),
    id,
    name,
    sortOrder,
    ...over,
  });

  it('reorderProducts cập nhật sortOrder = 0, 1, 2... và không làm xáo trộn tập con khác hay bản ghi đã xoá mềm', async () => {
    await db.products.bulkAdd([
      mkProduct('p-plan-1', 'Gói 1 tháng', 0, { plan: { months: 1 } }),
      mkProduct('p-item-1', 'Nước suối', 1),
      mkProduct('p-plan-2', 'Gói 3 tháng', 2, { plan: { months: 3 } }),
      mkProduct('p-item-2', 'Khăn tập', 3),
      mkProduct('p-deleted', 'Món đã xóa', 0, { deletedAt: 2000, updatedAt: 2000 }),
    ]);

    // Chỉ sắp xếp tập con gói hội viên
    await reorderProducts(['p-plan-2', 'p-plan-1']);

    const aliveSorted = (await db.products.toArray())
      .filter((p) => !p.deletedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'));
    expect(aliveSorted.map((p) => [p.id, p.sortOrder])).toEqual([
      ['p-plan-2', 0],
      ['p-item-1', 1],
      ['p-plan-1', 2],
      ['p-item-2', 3],
    ]);

    // Hàng hóa thường không đổi updatedAt nếu sortOrder không đổi
    expect((await db.products.get('p-item-1'))!.updatedAt).toBe(1000);
    expect((await db.products.get('p-item-2'))!.updatedAt).toBe(1000);
    // Gói đổi chỗ được cập nhật updatedAt
    expect((await db.products.get('p-plan-2'))!.updatedAt).toBeGreaterThan(1000);
    expect((await db.products.get('p-plan-1'))!.updatedAt).toBeGreaterThan(1000);
    // Bản ghi xoá mềm giữ nguyên
    const deleted = (await db.products.get('p-deleted'))!;
    expect(deleted.sortOrder).toBe(0);
    expect(deleted.deletedAt).toBe(2000);
    expect(deleted.updatedAt).toBe(2000);
  });

  it('reorderCategories cập nhật sortOrder đúng và bỏ qua danh mục đã xoá mềm', async () => {
    await db.categories.bulkAdd([
      mkCategory('c-1', 'Cà phê', 100),
      mkCategory('c-2', 'Trà sữa', 200),
      mkCategory('c-3', 'Bánh mì', 300),
      mkCategory('c-del', 'Đã xóa', 50, { deletedAt: 1500, updatedAt: 1500 }),
    ]);

    await reorderCategories(['c-3', 'c-1', 'c-2']);

    const ordered = (await db.categories.orderBy('sortOrder').toArray()).filter((c) => !c.deletedAt);
    expect(ordered.map((c) => [c.id, c.sortOrder])).toEqual([
      ['c-3', 0],
      ['c-1', 1],
      ['c-2', 2],
    ]);
    const deleted = (await db.categories.get('c-del'))!;
    expect(deleted.sortOrder).toBe(50);
    expect(deleted.updatedAt).toBe(1500);
  });
});
