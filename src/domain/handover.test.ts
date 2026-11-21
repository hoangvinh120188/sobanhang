import { beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, parseBackup, restoreBackup } from '../backup/backup';
import {
  db,
  defaultSettings,
  type CashEntry,
  type OrderItem,
  type Product,
  type Shift,
} from '../db/schema';
import {
  cancelLastHandover,
  closeHandover,
  deleteCashEntry,
  getLockAt,
  handoverCashOutDetails,
  listHandovers,
  previewHandover,
  restoreCashEntry,
  summarizeHandover,
} from './handover';
import { cancelOrder, payOrder, saveOpenOrder } from './order';
import { closeShift, openShift } from './shift';
import { stamp } from './util';

function makeShift(over: Partial<Shift> = {}): Shift {
  return {
    ...stamp(1_000),
    openedAt: 1_000,
    openingCash: 100_000,
    closedAt: 2_000,
    countedCash: 150_000,
    summary: {
      cashSales: 50_000,
      transferSales: 20_000,
      debtCollected: 10_000,
      cashIn: 5_000,
      cashOut: 15_000,
      cashRefunds: 0,
      expectedCash: 150_000,
      orderCount: 2,
    },
    ...over,
  };
}

function makeCash(over: Partial<CashEntry> = {}): CashEntry {
  return {
    ...stamp(1_500),
    type: 'out',
    amount: 50_000,
    note: 'Chi',
    at: 1_500,
    ...over,
  };
}

async function addProduct(over: Partial<Product> = {}): Promise<Product> {
  const p: Product = {
    ...stamp(),
    name: 'Nước suối',
    price: 20_000,
    cost: 10_000,
    unit: 'chai',
    trackStock: true,
    stock: 20,
    lowStock: 2,
    sortOrder: 0,
    modifierGroupIds: [],
    ...over,
  };
  await db.products.add(p);
  return p;
}

const item = (p: Product, qty: number): OrderItem => ({
  id: stamp().id,
  productId: p.id,
  name: p.name,
  price: p.price,
  cost: p.cost,
  qty,
  modifiers: [],
});

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('summarizeHandover', () => {
  it('cộng đúng nhiều ca, ca cũ thiếu cashRefunds, shiftDiff thừa/thiếu, outsidePaid trong (from, to] và bỏ xóa mềm', () => {
    const s1 = makeShift({
      id: 's1',
      openedAt: 1_000,
      closedAt: 2_000,
      countedCash: 220_000, // thừa +10k
      summary: {
        cashSales: 100_000,
        transferSales: 40_000,
        debtCollected: 20_000,
        cashIn: 10_000,
        cashOut: 20_000,
        // cố tình bỏ cashRefunds như bản ghi cũ
        expectedCash: 210_000,
        orderCount: 3,
      },
    });
    const s2 = makeShift({
      id: 's2',
      openedAt: 2_500,
      closedAt: 4_000,
      countedCash: 285_000, // thiếu -5k -> tổng shiftDiff = +5k
      summary: {
        cashSales: 80_000,
        transferSales: 60_000,
        debtCollected: 0,
        cashIn: 5_000,
        cashOut: 10_000,
        cashRefunds: 10_000,
        expectedCash: 290_000,
        orderCount: 4,
      },
    });
    const sDeleted = makeShift({
      id: 's-del',
      closedAt: 5_000,
      countedCash: 999_000,
      deletedAt: 5_100,
    });
    const sOpen = makeShift({
      id: 's-open',
      closedAt: undefined,
      countedCash: undefined,
    });

    const cashEntries: CashEntry[] = [
      makeCash({ amount: 100_000, paidFrom: 'outside', at: 1_000 }), // biên from -> loại vì (from, to]
      makeCash({ amount: 200_000, paidFrom: 'outside', at: 1_500 }), // hợp lệ
      makeCash({ amount: 300_000, paidFrom: 'outside', at: 4_000 }), // biên to -> hợp lệ
      makeCash({ amount: 400_000, paidFrom: 'outside', at: 4_001 }), // sau to -> loại
      makeCash({ amount: 50_000, paidFrom: 'drawer', at: 2_000 }), // lấy từ két -> loại
      makeCash({ amount: 50_000, paidFrom: undefined, at: 2_200 }), // bản ghi cũ (từ két) -> loại
      makeCash({ type: 'in', amount: 50_000, paidFrom: 'outside', at: 2_300 }), // loại in -> loại
      makeCash({ amount: 99_000, paidFrom: 'outside', at: 2_400, deletedAt: 2_500 }), // xóa mềm -> loại
    ];

    // Truyền s2 trước s1 để chắc chắn cashOnHand lấy theo closedAt lớn nhất
    const res = summarizeHandover([s2, sDeleted, sOpen, s1], cashEntries, { from: 1_000, to: 4_000 });
    expect(res.cashOnHand).toBe(285_000);
    expect(res.summary).toEqual({
      shiftCount: 2,
      cashSales: 180_000,
      transferSales: 100_000,
      debtCollected: 20_000,
      cashIn: 15_000,
      cashOut: 30_000,
      cashRefunds: 10_000,
      outsidePaid: 500_000,
      shiftDiff: 5_000,
      orderCount: 7,
    });
  });
});

describe('previewHandover & closeHandover', () => {
  it('báo lỗi khi đang có ca mở hoặc chưa có ca chốt mới', async () => {
    const empty = await previewHandover();
    expect(empty).toEqual({
      ok: false,
      code: 'no-shifts',
      reason: 'Chưa có ca nào chốt từ lần chốt sổ trước.',
    });

    const s1 = await openShift(100_000);
    await tick();
    await closeShift(s1.id, 100_000);
    await tick();

    // Có ca mới đang mở -> không chốt sổ được
    const open = await openShift(100_000);
    const blocked = await previewHandover();
    expect(blocked).toEqual({
      ok: false,
      code: 'open-shift',
      reason: 'Đang có ca chưa chốt. Hãy chốt ca trước rồi chốt sổ.',
    });
    await expect(closeHandover({ handedCash: 50_000 })).rejects.toThrow(
      'Đang có ca chưa chốt. Hãy chốt ca trước rồi chốt sổ.',
    );

    await tick();
    await closeShift(open.id, 120_000);
    await tick();
    const okPreview = await previewHandover();
    expect(okPreview.ok).toBe(true);
  });

  it('lần đầu gom mọi ca đã chốt; lần sau chỉ gom ca sau lần chốt trước và lấy cashOnHand ca muộn nhất', async () => {
    const s1 = await openShift(100_000);
    await tick();
    await db.cashEntries.add(
      makeCash({ amount: 300_000, paidFrom: 'outside', category: 'Tiền điện', at: Date.now() }),
    );
    await db.cashEntries.add(
      makeCash({ amount: 20_000, paidFrom: 'drawer', category: 'Mua đá', at: Date.now() }),
    );
    await tick();
    const closed1 = await closeShift(s1.id, 180_000);

    await tick();
    const s2 = await openShift(180_000);
    await tick();
    const closed2 = await closeShift(s2.id, 250_000);

    await tick();
    const p1 = await previewHandover();
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    expect(p1.fromAt).toBe(s1.openedAt);
    expect(p1.shiftIds).toEqual([closed1.id, closed2.id]);
    expect(p1.cashOnHand).toBe(250_000);
    expect(p1.summary.shiftCount).toBe(2);
    expect(p1.summary.outsidePaid).toBe(300_000);
    expect(p1.summary.cashOut).toBe(20_000);

    // Kiểm tra validate handedCash
    await expect(closeHandover({ handedCash: -10_000 })).rejects.toThrow();
    await expect(closeHandover({ handedCash: 250_001 })).rejects.toThrow();
    await expect(closeHandover({ handedCash: 100_000.5 })).rejects.toThrow();

    const h1 = await closeHandover({ handedCash: 200_000, staffName: '  An  ', note: '  Giao tiền tuần 1  ' });
    expect(h1.keptCash).toBe(50_000);
    expect(h1.shiftIds).toEqual([closed1.id, closed2.id]);
    expect(h1.staffName).toBe('An');
    expect(h1.note).toBe('Giao tiền tuần 1');
    expect(await getLockAt()).toBe(h1.closedAt);

    // Ngay sau chốt sổ chưa có ca mới
    const afterH1 = await previewHandover();
    expect(afterH1.ok).toBe(false);

    // Ca 3 mở và chốt sau h1 -> lần chốt sổ 2 chỉ gom ca 3
    await tick();
    const s3 = await openShift(50_000);
    await tick();
    await db.cashEntries.add(makeCash({ amount: 75_000, paidFrom: 'outside', at: Date.now() }));
    await tick();
    const closed3 = await closeShift(s3.id, 140_000);

    await tick();
    const p2 = await previewHandover();
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    expect(p2.fromAt).toBe(h1.closedAt);
    expect(p2.shiftIds).toEqual([closed3.id]);
    expect(p2.cashOnHand).toBe(140_000);
    expect(p2.summary.shiftCount).toBe(1);
    expect(p2.summary.outsidePaid).toBe(75_000);
    expect(p2.lastKeptCash).toBe(50_000);

    const detailsH1 = await handoverCashOutDetails(h1);
    expect(detailsH1.byCategory).toEqual([{ category: 'Mua đá', amount: 20_000 }]);
  });
});

describe('khóa sổ và cancelLastHandover', () => {
  it('chặn hủy đơn và xóa/hoàn tác khoản thu chi trước khi chốt; mở khóa sau khi cancelLastHandover', async () => {
    const prod = await addProduct({ price: 30_000, stock: 10 });
    const s1 = await openShift(100_000);
    await tick();

    const paidBefore = await payOrder({ items: [item(prod, 1)], discount: 0 }, { method: 'cash', cashReceived: 30_000 });
    const openBefore = await saveOpenOrder({ items: [item(prod, 1)], discount: 0 });
    const cashAt = Date.now();
    const cashBeforeId = await db.cashEntries.add({
      ...stamp(cashAt),
      type: 'out',
      amount: 10_000,
      note: 'Mua đá',
      category: 'Khác',
      paidFrom: 'drawer',
      at: cashAt,
    });
    const deletedBeforeId = await db.cashEntries.add({
      ...stamp(cashAt),
      type: 'out',
      amount: 15_000,
      note: 'Đã xóa trước chốt',
      at: cashAt,
      deletedAt: cashAt + 1,
    });

    await tick();
    await closeShift(s1.id, 120_000);
    await tick();
    const h1 = await closeHandover({ handedCash: 70_000 });

    // Sau h1: bán đơn mới và thêm khoản thu chi mới
    await tick();
    const paidAfter = await payOrder({ items: [item(prod, 1)], discount: 0 }, { method: 'cash', cashReceived: 30_000 });
    const cashAfterAt = Date.now();
    const cashAfterId = await db.cashEntries.add({
      ...stamp(cashAfterAt),
      type: 'in',
      amount: 50_000,
      note: 'Thu sau chốt',
      at: cashAfterAt,
    });

    // Đơn đã thanh toán trước khi chốt -> bị khóa
    await expect(cancelOrder(paidBefore.id)).rejects.toThrow('Đơn thuộc kỳ đã chốt sổ, không hủy được');
    expect((await db.orders.get(paidBefore.id))?.status).toBe('paid');
    expect((await db.products.get(prod.id))?.stock).toBe(8);

    // Đơn chờ trước khi chốt vẫn hủy được
    await cancelOrder(openBefore.id);
    expect((await db.orders.get(openBefore.id))?.status).toBe('cancelled');

    // Đơn sau khi chốt -> hủy được
    await cancelOrder(paidAfter.id);
    expect((await db.orders.get(paidAfter.id))?.status).toBe('cancelled');
    expect((await db.products.get(prod.id))?.stock).toBe(9);

    // Khoản thu chi trước khi chốt -> không xóa và không hoàn tác được
    await expect(deleteCashEntry(cashBeforeId)).rejects.toThrow('Khoản này thuộc kỳ đã chốt sổ, không sửa được');
    expect((await db.cashEntries.get(cashBeforeId))?.deletedAt).toBeUndefined();
    await expect(restoreCashEntry(deletedBeforeId)).rejects.toThrow('Khoản này thuộc kỳ đã chốt sổ, không sửa được');
    expect((await db.cashEntries.get(deletedBeforeId))?.deletedAt).toBeDefined();

    // Khoản thu chi sau khi chốt -> xóa và hoàn tác bình thường
    await deleteCashEntry(cashAfterId);
    expect((await db.cashEntries.get(cashAfterId))?.deletedAt).toBeDefined();
    await restoreCashEntry(cashAfterId);
    expect((await db.cashEntries.get(cashAfterId))?.deletedAt).toBeUndefined();

    // Hủy lần chốt sổ -> kỳ được mở khóa lại
    await cancelLastHandover(h1.id);
    expect(await getLockAt()).toBe(0);

    await cancelOrder(paidBefore.id);
    expect((await db.orders.get(paidBefore.id))?.status).toBe('cancelled');
    expect((await db.products.get(prod.id))?.stock).toBe(10);

    await deleteCashEntry(cashBeforeId);
    expect((await db.cashEntries.get(cashBeforeId))?.deletedAt).toBeDefined();
    await restoreCashEntry(deletedBeforeId);
    expect((await db.cashEntries.get(deletedBeforeId))?.deletedAt).toBeUndefined();
  });

  it('chỉ hủy được lần chốt sổ gần nhất và listHandovers trả mới nhất trước gồm cả bản đã hủy', async () => {
    const s1 = await openShift(100_000);
    await tick();
    await closeShift(s1.id, 100_000);
    await tick();
    const h1 = await closeHandover({ handedCash: 50_000 });

    await tick();
    const s2 = await openShift(50_000);
    await tick();
    await closeShift(s2.id, 80_000);
    await tick();
    const h2 = await closeHandover({ handedCash: 30_000 });

    await expect(cancelLastHandover(h1.id)).rejects.toThrow('Chỉ hủy được lần chốt sổ gần nhất');
    expect((await db.handovers.get(h1.id))?.deletedAt).toBeUndefined();

    await cancelLastHandover(h2.id);
    expect(await getLockAt()).toBe(h1.closedAt);

    // Đã hủy h2 thì giờ h1 là mới nhất -> hủy tiếp h1 được
    await cancelLastHandover(h1.id);
    expect(await getLockAt()).toBe(0);

    const list = await listHandovers();
    expect(list.map((x) => x.id)).toEqual([h2.id, h1.id]);
    expect(list.every((x) => x.deletedAt != null)).toBe(true);
  });
});

describe('sao lưu và khôi phục handovers', () => {
  it('khôi phục được file sao lưu bản 5 không có bảng handovers và giữ nguyên handovers ở bản mới', async () => {
    const s = await openShift(100_000);
    await tick();
    await closeShift(s.id, 150_000);
    await tick();
    const h = await closeHandover({ handedCash: 100_000, staffName: 'Bình' });
    expect(await db.handovers.count()).toBe(1);

    const exported = await exportBackup();
    expect(exported.schemaVersion).toBe(6);
    expect(exported.data.handovers).toHaveLength(1);

    // Khôi phục bản sao lưu cũ schemaVersion 5 (không có handovers)
    const legacyV5 = JSON.stringify({
      app: 'quanly-shop',
      schemaVersion: 5,
      exportedAt: 1_700_000_000_000,
      data: {
        settings: [{ ...defaultSettings(), shopName: 'Gym cũ', businessType: 'gym', onboarded: true }],
        categories: [],
        products: [],
        modifierGroups: [],
        diningTables: [],
        orders: [],
        customers: [],
        debtEntries: [],
        purchases: [],
        stockMovements: [],
        cashEntries: [],
        shifts: [],
        memberships: [],
        checkIns: [],
        trainers: [],
      },
    });

    await restoreBackup(parseBackup(legacyV5));
    expect(await db.handovers.count()).toBe(0);
    expect((await db.settings.get('main'))?.shopName).toBe('Gym cũ');

    // Khôi phục lại bản xuất có handovers
    await restoreBackup(parseBackup(JSON.stringify(exported)));
    const restored = await db.handovers.get(h.id);
    expect(restored?.handedCash).toBe(100_000);
    expect(restored?.keptCash).toBe(50_000);
    expect(restored?.staffName).toBe('Bình');
  });
});
