import { db, type Purchase, type PurchaseItem, type StockMoveType } from '../db/schema';
import { stamp } from './util';

/**
 * Ghi một biến động kho và cập nhật số tồn. Phải gọi bên trong transaction
 * có products + stockMovements. Bỏ qua sản phẩm không theo dõi tồn kho.
 */
export async function moveStock(
  productId: string,
  qty: number,
  type: StockMoveType,
  opts: { refId?: string; note?: string; at?: number } = {},
): Promise<void> {
  if (qty === 0) return;
  const product = await db.products.get(productId);
  if (!product || !product.trackStock) return;
  const at = opts.at ?? Date.now();
  await db.stockMovements.add({
    ...stamp(at),
    productId,
    type,
    qty,
    refId: opts.refId,
    note: opts.note ?? '',
    at,
  });
  await db.products.update(productId, { stock: product.stock + qty, updatedAt: at });
}

/** Nhập hàng: cộng tồn và tính lại giá vốn bình quân. */
export async function createPurchase(input: {
  supplierName: string;
  items: PurchaseItem[];
  note?: string;
}): Promise<Purchase> {
  const items = input.items.filter((i) => i.qty > 0);
  if (items.length === 0) throw new Error('Phiếu nhập chưa có hàng');
  const at = Date.now();
  const purchase: Purchase = {
    ...stamp(at),
    supplierName: input.supplierName.trim(),
    items,
    total: items.reduce((s, i) => s + i.qty * i.cost, 0),
    note: input.note ?? '',
    at,
  };
  await db.transaction('rw', db.purchases, db.products, db.stockMovements, async () => {
    await db.purchases.add(purchase);
    for (const it of items) {
      const p = await db.products.get(it.productId);
      if (!p) continue;
      // Giá vốn bình quân gia quyền; nếu tồn đang <= 0 thì lấy giá nhập mới.
      const cost =
        p.trackStock && p.stock > 0
          ? Math.round((p.stock * p.cost + it.qty * it.cost) / (p.stock + it.qty))
          : it.cost;
      await db.products.update(p.id, { cost, updatedAt: at });
      await moveStock(p.id, it.qty, 'purchase', { refId: purchase.id, at });
    }
  });
  return purchase;
}

/** Kiểm kê: đặt lại số tồn thực tế, ghi phần chênh lệch vào sổ kho. */
export async function adjustStock(productId: string, actualQty: number, note = 'Kiểm kê'): Promise<void> {
  await db.transaction('rw', db.products, db.stockMovements, async () => {
    const p = await db.products.get(productId);
    if (!p) return;
    await moveStock(productId, actualQty - p.stock, 'adjust', { note });
  });
}
