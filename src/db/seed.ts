import { stamp, uid } from '../domain/util';
import {
  db,
  type BusinessType,
  type Category,
  type DiningTable,
  type ModifierGroup,
  type Product,
  type ProductPlan,
  type Trainer,
} from './schema';

export const DEFAULT_GYM_LEVELS = ['Thường', 'Sinh viên', 'VIP'] as const;

const roundThousand = (n: number) => Math.round(n / 1_000) * 1_000;

function gymLevelPrices(base: number): Record<string, number> {
  return {
    Thường: base,
    'Sinh viên': roundThousand(base * 0.85),
    VIP: roundThousand(base * 1.3),
  };
}

type GymPlanSpec = [name: string, price: number, months: number, sessions?: number, pt?: boolean];

const GYM_PLANS: GymPlanSpec[] = [
  ['Gói 1 tháng', 300_000, 1],
  ['Gói 3 tháng', 800_000, 3],
  ['Gói 6 tháng', 1_500_000, 6],
  ['Gói 12 tháng', 2_800_000, 12],
  ['Gói 12 buổi trong 2 tháng', 250_000, 2, 12],
  ['Gói PT 12 buổi', 2_400_000, 2, 12, true],
];

const GYM_TRAINERS: [name: string, sessionFee: number][] = [
  ['Thầy Hùng', 100_000],
  ['Cô Mai', 120_000],
];

const GYM_DAY_PASS: { name: string; price: number; plan: ProductPlan } = {
  name: 'Vé tập 1 ngày',
  price: 30_000,
  plan: {
    months: 0,
    days: 1,
    levelPrices: { Thường: 30_000, 'Sinh viên': 25_000, VIP: 40_000 },
  },
};

type SeedProduct = [name: string, price: number, cost: number, unit?: string, stock?: number];

const GYM_DRINKS: SeedProduct[] = [
  ['Nước suối', 10_000, 5_000, 'chai', 24],
  ['Nước điện giải', 15_000, 8_000, 'chai', 24],
  ['Whey 1 lần', 25_000, 15_000, 'lần', 20],
];

const GYM_EQUIPMENT: SeedProduct[] = [
  ['Găng tay tập', 120_000, 70_000, 'đôi', 12],
  ['Đai lưng', 250_000, 150_000, 'cái', 10],
  ['Khăn tập', 40_000, 20_000, 'cái', 20],
  ['Bình nước', 60_000, 35_000, 'cái', 15],
];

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

const BACKFILL_KEY = 'sbh.sampleImagesBackfilled';

/**
 * Tiệm tạo trước khi có ảnh mẫu: gắn ảnh cho món trùng tên món mẫu mà chưa có ảnh. Chạy một lần mỗi máy.
 * Không đụng món chủ tiệm đã tự đặt ảnh hoặc đã đổi tên.
 */
export async function backfillSampleImages(): Promise<void> {
  try {
    if (localStorage.getItem(BACKFILL_KEY)) return;
  } catch {
    return;
  }
  const targets = (await db.products.toArray()).filter((p) => !p.image && !p.deletedAt && SAMPLE_IMAGES[p.name]);
  const images = await Promise.all(targets.map((p) => loadSampleImage(p.name)));
  // Có món cần ảnh mà tải không được (mất mạng): để lần sau thử lại
  if (images.some((img) => !img)) return;
  const now = Date.now();
  await db.transaction('rw', db.products, async () => {
    for (let i = 0; i < targets.length; i++) {
      const current = await db.products.get(targets[i].id);
      if (current && !current.image) await db.products.update(current.id, { image: images[i], updatedAt: now });
    }
  });
  try {
    localStorage.setItem(BACKFILL_KEY, '1');
  } catch {
    /* bỏ qua */
  }
}

/** Thêm dữ liệu mẫu theo loại hình để chủ tiệm dùng thử ngay. */
export async function seedSampleData(type: BusinessType): Promise<void> {
  const retail = type === 'retail';
  const groups: ModifierGroup[] =
    retail || type === 'gym'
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

  if (type === 'gym') {
    const planCat: Category = { ...stamp(), name: 'Gói tập', sortOrder: 0 };
    const drinkCat: Category = { ...stamp(), name: 'Đồ uống', sortOrder: 1 };
    const equipCat: Category = { ...stamp(), name: 'Dụng cụ', sortOrder: 2 };
    categories.push(planCat, drinkCat, equipCat);

    GYM_PLANS.forEach(([name, price, months, sessions, pt], pi) => {
      const plan: ProductPlan = {
        months,
        ...(sessions !== undefined ? { sessions } : {}),
        ...(pt ? { pt: true } : {}),
        levelPrices: gymLevelPrices(price),
      };
      products.push({
        ...stamp(),
        name,
        categoryId: planCat.id,
        price,
        cost: 0,
        unit: 'gói',
        trackStock: false,
        stock: 0,
        lowStock: 0,
        sortOrder: pi,
        modifierGroupIds: [],
        plan,
      });
    });

    products.push({
      ...stamp(),
      name: GYM_DAY_PASS.name,
      categoryId: planCat.id,
      price: GYM_DAY_PASS.price,
      cost: 0,
      unit: 'vé',
      trackStock: false,
      stock: 0,
      lowStock: 0,
      sortOrder: GYM_PLANS.length,
      modifierGroupIds: [],
      plan: { ...GYM_DAY_PASS.plan, levelPrices: { ...GYM_DAY_PASS.plan.levelPrices } },
    });

    GYM_DRINKS.forEach(([name, price, cost, unit, stock], pi) => {
      products.push({
        ...stamp(),
        name,
        categoryId: drinkCat.id,
        price,
        cost,
        unit: unit ?? 'chai',
        trackStock: true,
        stock: stock ?? 0,
        lowStock: 5,
        sortOrder: 100 + pi,
        modifierGroupIds: [],
      });
    });

    GYM_EQUIPMENT.forEach(([name, price, cost, unit, stock], pi) => {
      products.push({
        ...stamp(),
        name,
        categoryId: equipCat.id,
        price,
        cost,
        unit: unit ?? 'cái',
        trackStock: true,
        stock: stock ?? 0,
        lowStock: 5,
        sortOrder: 200 + pi,
        modifierGroupIds: [],
      });
    });
  } else {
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
  }

  // Tải ảnh trước, ngoài transaction (fetch trong transaction Dexie sẽ làm hỏng transaction)
  const images = await Promise.all(products.map((p) => loadSampleImage(p.name)));
  products.forEach((p, i) => {
    if (images[i]) p.image = images[i];
  });

  const tables: DiningTable[] =
    type === 'cafe' ? Array.from({ length: 8 }, (_, i) => ({ ...stamp(), name: `Bàn ${i + 1}`, sortOrder: i })) : [];
  const trainers: Trainer[] =
    type === 'gym'
      ? GYM_TRAINERS.map(([name, sessionFee]) => ({
          ...stamp(),
          name,
          phone: '',
          sessionFee,
          active: true,
        }))
      : [];

  await db.transaction(
    'rw',
    [db.categories, db.products, db.modifierGroups, db.diningTables, db.trainers],
    async () => {
      await db.modifierGroups.bulkAdd(groups);
      await db.categories.bulkAdd(categories);
      await db.products.bulkAdd(products);
      await db.diningTables.bulkAdd(tables);
      if (trainers.length > 0) await db.trainers.bulkAdd(trainers);
    },
  );
}
