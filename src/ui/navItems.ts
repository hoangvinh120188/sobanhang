import type { Modules } from '../db/schema';
import type { IconName } from './Icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

/** Danh sách 4 nút trên thanh điều hướng dưới (trên máy tính nằm bên trái). */
export function navItems(modules: Modules): NavItem[] {
  return [
    { to: '/', label: 'Bán hàng', icon: 'cart' },
    { to: '/orders', label: 'Đơn hàng', icon: 'receipt' },
    modules.debt
      ? { to: '/customers', label: 'Sổ nợ', icon: 'users' }
      : { to: '/reports', label: 'Báo cáo', icon: 'chart' },
    { to: '/more', label: 'Thêm', icon: 'menu' },
  ];
}
