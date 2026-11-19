import { describe, expect, it } from 'vitest';
import { MODULE_PRESETS } from '../db/schema';
import { navItems } from './navItems';

describe('navItems', () => {
  it('tắt sổ nợ → nút thứ ba là Báo cáo', () => {
    const items = navItems({ ...MODULE_PRESETS.cart, debt: false });
    expect(items).toHaveLength(4);
    expect(items.map((i) => i.to)).toEqual(['/', '/orders', '/reports', '/more']);
    expect(items[2]).toEqual({ to: '/reports', label: 'Báo cáo', icon: 'chart' });
  });

  it('bật sổ nợ → nút thứ ba là Sổ nợ', () => {
    const items = navItems({ ...MODULE_PRESETS.retail, debt: true });
    expect(items).toHaveLength(4);
    expect(items.map((i) => i.to)).toEqual(['/', '/orders', '/customers', '/more']);
    expect(items[2]).toEqual({ to: '/customers', label: 'Sổ nợ', icon: 'users' });
  });

  it('phòng gym → nút đầu tiên là Lễ tân (/le-tan) và vẫn giữ Bán hàng, Đơn hàng, Hội viên, Thêm', () => {
    const items = navItems(MODULE_PRESETS.gym, 'gym');
    expect(items.map((i) => i.to)).toEqual(['/le-tan', '/', '/orders', '/customers', '/more']);
    expect(items[0]).toEqual({ to: '/le-tan', label: 'Lễ tân', icon: 'check' });
    expect(items[3]).toEqual({ to: '/customers', label: 'Hội viên', icon: 'users' });
  });
});
