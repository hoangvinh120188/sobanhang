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
});
