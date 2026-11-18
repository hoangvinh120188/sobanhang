import { describe, expect, it } from 'vitest';
import type { OrderItem } from '../db/schema';
import { addOrderLine, calcTotals, sameLine, splitLineWithNote } from './order';

const mkItem = (over: Partial<OrderItem> = {}): OrderItem => ({
  id: 'line-1',
  productId: 'p-1',
  name: 'Cà phê sữa',
  price: 25_000,
  cost: 10_000,
  qty: 1,
  modifiers: [{ name: 'Vừa', price: 5_000 }],
  ...over,
});

describe('sameLine', () => {
  it('khớp khi cùng món, cùng modifier, ghi chú chỉ khác khoảng trắng và hoa thường', () => {
    const a = mkItem({ note: 'Ít đá' });
    const b = mkItem({ id: 'line-2', note: '  ít đá  ' });
    expect(sameLine(a, b)).toBe(true);
  });

  it('coi ghi chú rỗng, toàn khoảng trắng và undefined là giống nhau', () => {
    expect(sameLine(mkItem({ note: undefined }), mkItem({ note: '' }))).toBe(true);
    expect(sameLine(mkItem({ note: '' }), mkItem({ note: '   ' }))).toBe(true);
  });

  it('khác món, khác modifier hoặc khác ghi chú thì trả về false', () => {
    expect(sameLine(mkItem({ note: 'Ít đá' }), mkItem({ note: 'Không đá' }))).toBe(false);
    expect(sameLine(mkItem({ productId: 'p-1' }), mkItem({ productId: 'p-2' }))).toBe(false);
    expect(
      sameLine(
        mkItem({ modifiers: [{ name: 'Vừa', price: 5_000 }] }),
        mkItem({ modifiers: [{ name: 'Lớn', price: 10_000 }] }),
      ),
    ).toBe(false);
  });
});

describe('addOrderLine', () => {
  it('cùng món cùng size khác ghi chú tạo 2 dòng riêng; thêm lại ghi chú cũ thì cộng dồn', () => {
    let seq = 0;
    const nextId = () => `id-${++seq}`;
    const base = {
      productId: 'p-1',
      name: 'Cà phê sữa',
      price: 25_000,
      cost: 10_000,
      qty: 1,
      modifiers: [{ name: 'Vừa', price: 5_000 }],
    };

    let items = addOrderLine([], { ...base, note: 'Ít đá' }, nextId);
    items = addOrderLine(items, { ...base, note: 'Không đá' }, nextId);
    expect(items).toHaveLength(2);
    expect(items.map((i) => [i.qty, i.note])).toEqual([
      [1, 'Ít đá'],
      [1, 'Không đá'],
    ]);

    items = addOrderLine(items, { ...base, note: '  ít đá ' }, nextId);
    expect(items).toHaveLength(2);
    expect(items[0].qty).toBe(2);
    expect(items[0].note).toBe('Ít đá');
    expect(items[1].qty).toBe(1);
  });

  it('chuẩn hóa ghi chú toàn khoảng trắng thành undefined và gộp vào dòng không ghi chú', () => {
    let items = addOrderLine([], mkItem({ note: '   ' }), () => 'id-1');
    expect(items[0].note).toBeUndefined();

    items = addOrderLine(items, mkItem({ note: undefined, qty: 2 }), () => 'id-2');
    expect(items).toHaveLength(1);
    expect(items[0].qty).toBe(3);
  });
});

describe('splitLineWithNote', () => {
  it('tách 1 ly từ dòng 2 ly giữ tổng tiền và tạo id mới', () => {
    const start = [mkItem({ id: 'line-1', qty: 2, note: 'Ít đá' })];
    const next = splitLineWithNote(start, 'line-1', 'Không đá', () => 'line-2');

    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({ id: 'line-1', qty: 1, note: 'Ít đá', sentQty: 0 });
    expect(next[1]).toMatchObject({ id: 'line-2', qty: 1, note: 'Không đá', sentQty: 0 });
    expect(calcTotals(next, 0)).toEqual(calcTotals(start, 0));
  });

  it('giữ đúng sentQty khi tách dòng đã báo bếp một phần hoặc toàn bộ', () => {
    const fullSent = [mkItem({ id: 'a', qty: 2, sentQty: 2, note: 'Ít đá' })];
    const r1 = splitLineWithNote(fullSent, 'a', 'Không đá', () => 'b');
    expect(r1[0].qty).toBe(1);
    expect(r1[0].sentQty).toBe(1);
    expect(r1[1].qty).toBe(1);
    expect(r1[1].sentQty).toBe(1);

    const partial3Sent2 = [mkItem({ id: 'a', qty: 3, sentQty: 2, note: 'Ít đá' })];
    const r2 = splitLineWithNote(partial3Sent2, 'a', 'Không đá', () => 'b');
    expect(r2[0].qty).toBe(2);
    expect(r2[0].sentQty).toBe(2);
    expect(r2[1].qty).toBe(1);
    expect(r2[1].sentQty).toBe(0);

    const partial3Sent1 = [mkItem({ id: 'a', qty: 3, sentQty: 1, note: 'Ít đá' })];
    const r3 = splitLineWithNote(partial3Sent1, 'a', 'Không đá', () => 'b');
    expect(r3[0].qty).toBe(2);
    expect(r3[0].sentQty).toBe(1);
    expect(r3[1].qty).toBe(1);
    expect(r3[1].sentQty).toBe(0);
  });

  it('sau khi tách, trùng dòng khác chưa báo bếp thì gộp; đã báo bếp thì để riêng', () => {
    const withUnsent = [
      mkItem({ id: 'a', qty: 2, note: 'Ít đá' }),
      mkItem({ id: 'b', qty: 1, note: 'Không đá' }),
    ];
    const merged = splitLineWithNote(withUnsent, 'a', '  không đá ', () => 'new-id');
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ id: 'a', qty: 1, note: 'Ít đá' });
    expect(merged[1]).toMatchObject({ id: 'b', qty: 2, note: 'Không đá' });

    const withSent = [
      mkItem({ id: 'a', qty: 2, note: 'Ít đá' }),
      mkItem({ id: 'b', qty: 1, sentQty: 1, note: 'Không đá' }),
    ];
    const separate = splitLineWithNote(withSent, 'a', 'Không đá', () => 'new-id');
    expect(separate).toHaveLength(3);
    expect(separate.map((i) => [i.id, i.qty, i.note, i.sentQty ?? 0])).toEqual([
      ['a', 1, 'Ít đá', 0],
      ['new-id', 1, 'Không đá', 0],
      ['b', 1, 'Không đá', 1],
    ]);
  });

  it('không tách khi ghi chú không đổi hoặc không tìm thấy id', () => {
    const start = [mkItem({ id: 'a', qty: 2, note: 'Ít đá' })];
    expect(splitLineWithNote(start, 'a', ' ít đá ')).toBe(start);
    expect(splitLineWithNote(start, 'khong-co', 'Không đá')).toBe(start);
  });
});
