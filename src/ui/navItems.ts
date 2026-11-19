import type { BusinessType, Modules } from '../db/schema';
import type { IconName } from './Icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

/** Danh sách nút trên thanh điều hướng dưới (trên máy tính nằm bên trái). */
export function navItems(modules: Modules, businessType?: BusinessType): NavItem[] {
  if (businessType === 'gym') {
    return [
      { to: '/le-tan', label: 'Lễ tân', icon: 'check' },
      { to: '/', label: 'Bán hàng', icon: 'cart' },
      { to: '/orders', label: 'Đơn hàng', icon: 'receipt' },
      { to: '/customers', label: 'Hội viên', icon: 'users' },
      { to: '/more', label: 'Thêm', icon: 'menu' },
    ];
  }
  return [
    { to: '/', label: 'Bán hàng', icon: 'cart' },
    { to: '/orders', label: 'Đơn hàng', icon: 'receipt' },
    modules.debt
      ? { to: '/customers', label: 'Sổ nợ', icon: 'users' }
      : { to: '/reports', label: 'Báo cáo', icon: 'chart' },
    { to: '/more', label: 'Thêm', icon: 'menu' },
  ];
}
