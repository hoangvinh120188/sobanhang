import Dexie, { type EntityTable } from 'dexie';
import { stripDiacritics } from '../domain/util';

export const SCHEMA_VERSION = 2;

export type BusinessType = 'cart' | 'cafe' | 'retail';

export interface Modules {
  tables: boolean;
  callNumber?: boolean;
  modifiers: boolean;
  stock: boolean;
  barcode: boolean;
  debt: boolean;
}

export interface BankInfo {
  bin: string;
  accountNo: string;
  accountName: string;
  reference?: string;
}

export interface Settings {
  id: 'main';
  onboarded: boolean;
  shopName: string;
  address: string;
  phone: string;
  logo?: string;
  receiptFooter: string;
  businessType: BusinessType;
  modules: Modules;
  bank: BankInfo;
  paperWidth: 58 | 80;
  lastBackupAt?: number;
  /** Tự in hóa đơn khi thu tiền. Không có = 'off' */
  autoPrint?: 'off' | 'bluetooth' | 'usb' | 'system';
  /** Bật nút "Báo bếp". Không có = false */
  kitchenTicket?: boolean;
  /** Bật màn hình làm món (gửi phiếu sang máy làm món). Không có = false */
  kitchenScreen?: boolean;
  /** Danh sách ghi chú nhanh cho từng món. Không có = mặc định theo loại hình */
  quickNotes?: string[];
}

/** Trường chung của mọi bản ghi; deletedAt = xóa mềm. */
export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface Category extends Base {
  name: string;
  sortOrder: number;
  /** Ghi chú nhanh riêng cho nhóm; không có = đoán theo tên nhóm hoặc dùng danh sách chung */
  quickNotes?: string[];
}

export interface Product extends Base {
  name: string;
  categoryId?: string;
  /** Giá bán, VND nguyên */
  price: number;
  /** Giá vốn, VND nguyên */
  cost: number;
  unit: string;
  barcode?: string;
  trackStock: boolean;
  stock: number;
  lowStock: number;
  image?: string;
  sortOrder: number;
  modifierGroupIds: string[];
}

export interface ModifierOption {
  id: string;
  name: string;
  price: number;
}

export interface ModifierGroup extends Base {
  name: string;
  /** true: chọn nhiều (topping); false: chọn một (size) */
  multi: boolean;
  options: ModifierOption[];
}

export interface DiningTable extends Base {
  name: string;
  sortOrder: number;
  /** Khu vực ("Trong nhà", "Sân"...). Trống = không có */
  area?: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  /** Tên, giá bán, giá vốn chụp lại tại thời điểm bán */
  name: string;
  price: number;
  cost: number;
  qty: number;
  modifiers: { name: string; price: number }[];
  note?: string;
  /** Số lượng đã báo bếp. Không có = 0 */
  sentQty?: number;
}

export type OrderStatus = 'open' | 'paid' | 'cancelled';
export type PaymentMethod = 'cash' | 'transfer' | 'debt';

export interface Order extends Base {
  code: string;
  dayKey: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  tableId?: string;
  tableName?: string;
  customerId?: string;
  customerName?: string;
  note?: string;
  paymentMethod?: PaymentMethod;
  cashReceived?: number;
  paidAt?: number;
  cancelledAt?: number;
  /** Id đơn nhận khi đơn này bị gộp đi */
  mergedInto?: string;
  /** Chỉ có ở đơn bán theo số: đang chờ làm hoặc đã giao */
  serving?: 'waiting' | 'done';
  servedAt?: number;
}

export interface Customer extends Base {
  name: string;
  phone: string;
  note: string;
  /** Số nợ hiện tại (cache của tổng debtEntries) */
  debt: number;
}

export interface DebtEntry extends Base {
  customerId: string;
  /** Dương: nợ thêm. Âm: trả nợ. */
  amount: number;
  orderId?: string;
  note: string;
  at: number;
}

export interface PurchaseItem {
  productId: string;
  name: string;
  qty: number;
  cost: number;
}

export interface Purchase extends Base {
  supplierName: string;
  items: PurchaseItem[];
  total: number;
  note: string;
  at: number;
}

export type StockMoveType = 'purchase' | 'sale' | 'cancel' | 'adjust';

export interface StockMovement extends Base {
  productId: string;
  type: StockMoveType;
  /** Có dấu: dương là nhập, âm là xuất */
  qty: number;
  refId?: string;
  note: string;
  at: number;
}

export interface CashEntry extends Base {
  type: 'in' | 'out';
  amount: number;
  note: string;
  at: number;
}

export interface ShiftSummary {
  cashSales: number;
  transferSales: number;
  debtCollected: number;
  cashIn: number;
  cashOut: number;
  /** Tiền trả lại khách khi huỷ đơn tiền mặt bán ở ca trước. Bản ghi cũ không có = 0 */
  cashRefunds?: number;
  expectedCash: number;
  orderCount: number;
}

export interface Shift extends Base {
  openedAt: number;
  openingCash: number;
  closedAt?: number;
  countedCash?: number;
  summary?: ShiftSummary;
  note?: string;
}

export class ShopDB extends Dexie {
  settings!: EntityTable<Settings, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  products!: EntityTable<Product, 'id'>;
  modifierGroups!: EntityTable<ModifierGroup, 'id'>;
  // Không đặt tên "tables": trùng thuộc tính có sẵn db.tables của Dexie.
  diningTables!: EntityTable<DiningTable, 'id'>;
  orders!: EntityTable<Order, 'id'>;
  customers!: EntityTable<Customer, 'id'>;
  debtEntries!: EntityTable<DebtEntry, 'id'>;
  purchases!: EntityTable<Purchase, 'id'>;
  stockMovements!: EntityTable<StockMovement, 'id'>;
  cashEntries!: EntityTable<CashEntry, 'id'>;
  shifts!: EntityTable<Shift, 'id'>;

  constructor(name = 'quanly-shop') {
    super(name);
    // Các trường không bắt buộc thêm sau (area, sentQty, mergedInto, autoPrint, kitchenTicket, kitchenScreen,
    // callNumber, serving, servedAt, Category.quickNotes) không nằm trong index nên không cần version mới; bản ghi cũ thiếu trường là hợp lệ.
    this.version(1).stores({
      settings: 'id',
      categories: 'id, sortOrder',
      products: 'id, categoryId, barcode',
      modifierGroups: 'id',
      diningTables: 'id, sortOrder',
      orders: 'id, status, dayKey, paidAt, createdAt, customerId, tableId',
      customers: 'id',
      debtEntries: 'id, customerId, orderId, at',
      purchases: 'id, at',
      stockMovements: 'id, productId, refId, at',
      cashEntries: 'id, at',
    });
    this.version(2).stores({
      shifts: 'id, openedAt, closedAt',
    });
  }
}

export const db = new ShopDB();

/** Tên các bảng dữ liệu, dùng cho sao lưu / khôi phục. */
export const TABLE_NAMES = [
  'settings',
  'categories',
  'products',
  'modifierGroups',
  'diningTables',
  'orders',
  'customers',
  'debtEntries',
  'purchases',
  'stockMovements',
  'cashEntries',
  'shifts',
] as const;

export const MODULE_PRESETS: Record<BusinessType, Modules> = {
  cart: { tables: false, callNumber: false, modifiers: true, stock: false, barcode: false, debt: false },
  cafe: { tables: false, callNumber: true, modifiers: true, stock: false, barcode: false, debt: false },
  retail: { tables: false, callNumber: false, modifiers: false, stock: true, barcode: true, debt: true },
};

export const BUSINESS_LABELS: Record<BusinessType, string> = {
  cart: 'Xe cafe / tiệm bánh mì',
  cafe: 'Quán cafe, quán ăn',
  retail: 'Tạp hóa, gia dụng, điện nước',
};

export function defaultSettings(): Settings {
  return {
    id: 'main',
    onboarded: false,
    shopName: '',
    address: '',
    phone: '',
    receiptFooter: 'Cảm ơn quý khách!',
    businessType: 'cart',
    modules: { ...MODULE_PRESETS.cart },
    bank: { bin: '', accountNo: '', accountName: '' },
    paperWidth: 58,
  };
}

const DEFAULT_QUICK_NOTES: Record<BusinessType, readonly string[]> = {
  cart: ['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi'],
  cafe: ['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi'],
  retail: [],
};

const DRINK_QUICK_NOTES: readonly string[] = ['Ít đá', 'Không đá', 'Đá riêng', 'Ít ngọt', 'Không đường', 'Mang đi'];
const FOOD_QUICK_NOTES: readonly string[] = ['Không hành', 'Không ớt', 'Không rau', 'Nhiều tương', 'Mang đi'];

const DRINK_KEYWORDS = ['ca phe', 'cafe', 'coffee', 'tra', 'nuoc', 'sinh to', 'nuoc ep', 'sua', 'da xay', 'soda'];
const FOOD_KEYWORDS = ['banh mi', 'com', 'bun', 'pho', 'mi', 'xoi', 'hu tieu', 'chao', 'banh'];

function hasKeyword(normalizedPadded: string, keywords: readonly string[]): boolean {
  return keywords.some((kw) => normalizedPadded.includes(` ${kw} `));
}

/** Danh sách ghi chú nhanh theo cài đặt hoặc mặc định của loại hình tiệm. */
export function quickNotesOf(s: Pick<Settings, 'quickNotes' | 'businessType'>): string[] {
  return s.quickNotes ?? [...DEFAULT_QUICK_NOTES[s.businessType]];
}

/** Danh sách ghi chú nhanh cho một nhóm món: ưu tiên tự đặt, rồi đoán theo tên nhóm, cuối cùng danh sách chung. */
export function quickNotesForCategory(
  category: Pick<Category, 'name' | 'quickNotes'> | undefined,
  settings: Pick<Settings, 'quickNotes' | 'businessType'>,
): string[] {
  if (!category) return quickNotesOf(settings);
  if (category.quickNotes !== undefined) return [...category.quickNotes];
  // Tiệm bán lẻ (điện nước, tạp hóa) có nhóm như "Đồ nước": không đoán theo tên, tránh hiện "Ít đá"
  if (settings.businessType === 'retail') return quickNotesOf(settings);
  const normalized = stripDiacritics(category.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (normalized) {
    const padded = ` ${normalized} `;
    if (hasKeyword(padded, DRINK_KEYWORDS)) return [...DRINK_QUICK_NOTES];
    if (hasKeyword(padded, FOOD_KEYWORDS)) return [...FOOD_QUICK_NOTES];
  }
  return quickNotesOf(settings);
}
