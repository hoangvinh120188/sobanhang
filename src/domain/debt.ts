import { db } from '../db/schema';
import { assertShiftOpenForGym } from './shiftGuard';
import { stamp } from './util';

/**
 * Ghi một dòng sổ nợ và cập nhật số nợ của khách. Phải gọi trong transaction
 * có customers + debtEntries. amount dương = nợ thêm, âm = trả nợ.
 */
export async function addDebtEntry(
  customerId: string,
  amount: number,
  opts: { orderId?: string; note?: string; at?: number } = {},
): Promise<void> {
  const customer = await db.customers.get(customerId);
  if (!customer) throw new Error('Không tìm thấy khách hàng');
  const at = opts.at ?? Date.now();
  await db.debtEntries.add({
    ...stamp(at),
    customerId,
    amount,
    orderId: opts.orderId,
    note: opts.note ?? '',
    at,
  });
  await db.customers.update(customerId, { debt: customer.debt + amount, updatedAt: at });
}

/** Khách trả nợ. */
export async function collectDebt(customerId: string, amount: number, note = 'Thu nợ'): Promise<void> {
  if (amount <= 0) throw new Error('Số tiền thu phải lớn hơn 0');
  await db.transaction('rw', [db.customers, db.debtEntries, db.settings, db.shifts], async () => {
    await assertShiftOpenForGym();
    await addDebtEntry(customerId, -amount, { note });
  });
}
