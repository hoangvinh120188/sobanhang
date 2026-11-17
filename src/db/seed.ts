import { stamp, uid } from '../domain/util';
import { db, type BusinessType, type Category, type DiningTable, type ModifierGroup, type Product } from './schema';

type SeedProduct = [name: string, price: number, cost: number, unit?: string, stock?: number];

const F_AND_B: Record<string, SeedProduct[]> = {
  'Cà phê': [
    ['Cà phê đen', 15_000, 5_000],
    ['Cà phê sữa', 18_000, 7_000],
    ['Bạc xỉu', 22_000, 9_000],
  ],
  'Trà & nước': [
    ['Trà đào', 25_000, 10_000],
    ['Trà tắc', 15_000, 5_000],
    ['Nước suối', 10_000, 5_000, 'chai'],
  ],
  'Bánh mì': [
    ['Bánh mì thịt', 25_000, 13_000, 'ổ'],
    ['Bánh mì trứng', 20_000, 10_000, 'ổ'],
    ['Bánh mì chả', 22_000, 11_000, 'ổ'],
  ],
};

const RETAIL: Record<string, SeedProduct[]> = {
  'Đồ điện': [
    ['Bóng đèn LED 9W', 35_000, 22_000, 'cái', 40],
    ['Ổ cắm 3 lỗ', 65_000, 45_000, 'cái', 15],
    ['Dây điện đôi 2x1.5', 12_000, 8_000, 'mét', 200],
  ],
  'Đồ nước': [
    ['Vòi nước nhựa', 25_000, 15_000, 'cái', 20],
    ['Ống PVC phi 21', 18_000, 12_000, 'mét', 100],
    ['Băng tan', 5_000, 2_500, 'cuộn', 50],
  ],
  'Gia dụng': [
    ['Chổi quét nhà', 40_000, 28_000, 'cái', 12],
    ['Nước rửa chén 750ml', 32_000, 25_000, 'chai', 24],
  ],
};

/** Ảnh mẫu trong public/mau (320px). Món chưa có ảnh thì để trống. */
const SAMPLE_IMAGES: Record<string, string> = {
  'Cà phê đen': 'ca-phe-den',
  'Cà phê sữa': 'ca-phe-sua',
  'Bạc xỉu': 'bac-xiu',
  'Trà đào': 'tra-dao',
  'Trà tắc': 'tra-tac',
  'Nước suối': 'nuoc-suoi',
  'Bánh mì thịt': 'banh-mi-thit',
  'Bánh mì trứng': 'banh-mi-trung',
  'Bánh mì chả': 'banh-mi-cha',
  'Bóng đèn LED 9W': 'bong-den-led',
  'Ổ cắm 3 lỗ': 'o-cam',
};

/** Tải ảnh mẫu về dạng data URL để lưu cùng sản phẩm (dùng được khi mất mạng, có trong file sao lưu). */
async function loadSampleImage(name: string): Promise<string | undefined> {
  const slug = SAMPLE_IMAGES[name];
  if (!slug || typeof FileReader === 'undefined') return undefined;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}mau/${slug}.jpg`);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/** Thêm dữ liệu mẫu theo loại hình để chủ tiệm dùng thử ngay. */
export async function seedSampleData(type: BusinessType): Promise<void> {
  const retail = type === 'retail';
  const groups: ModifierGroup[] = retail
    ? []
    : [
        {
          ...stamp(),
          name: 'Size',
          multi: false,
          options: [
            { id: uid(), name: 'Vừa', price: 0 },
            { id: uid(), name: 'Lớn', price: 5_000 },
          ],
        },
        {
          ...stamp(),
          name: 'Thêm',
          multi: true,
          options: [
            { id: uid(), name: 'Thêm trứng', price: 5_000 },
            { id: uid(), name: 'Thêm chả', price: 7_000 },
          ],
        },
      ];

  const categories: Category[] = [];
  const products: Product[] = [];
  Object.entries(retail ? RETAIL : F_AND_B).forEach(([catName, items], ci) => {
    const cat: Category = { ...stamp(), name: catName, sortOrder: ci };
    categories.push(cat);
    items.forEach(([name, price, cost, unit, stock], pi) => {
      const groupIds = retail ? [] : catName === 'Bánh mì' ? [groups[1].id] : unit ? [] : [groups[0].id];
      products.push({
        ...stamp(),
        name,
        categoryId: cat.id,
        price,
        cost,
        unit: unit ?? 'ly',
        trackStock: retail,
        stock: stock ?? 0,
        lowStock: retail ? 5 : 0,
        sortOrder: ci * 100 + pi,
        modifierGroupIds: groupIds,
      });
    });
  });

  // Tải ảnh trước, ngoài transaction (fetch trong transaction Dexie sẽ làm hỏng transaction)
  const images = await Promise.all(products.map((p) => loadSampleImage(p.name)));
  products.forEach((p, i) => {
    if (images[i]) p.image = images[i];
  });

  const tables: DiningTable[] =
    type === 'cafe' ? Array.from({ length: 8 }, (_, i) => ({ ...stamp(), name: `Bàn ${i + 1}`, sortOrder: i })) : [];

  await db.transaction('rw', db.categories, db.products, db.modifierGroups, db.diningTables, async () => {
    await db.modifierGroups.bulkAdd(groups);
    await db.categories.bulkAdd(categories);
    await db.products.bulkAdd(products);
    await db.diningTables.bulkAdd(tables);
  });
}
