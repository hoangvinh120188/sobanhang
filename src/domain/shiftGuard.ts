import { db, type CashEntry } from '../db/schema';
import { getOpenShift } from './shift';
import { stamp } from './util';

export const NEED_OPEN_SHIFT_ERROR = 'Chưa mở ca. Hãy mở ca rồi thu tiền.';

/**
 * Chặn thao tác làm thay đổi tiền két khi phòng gym chưa mở ca.
 * Gọi bên trong transaction có `db.settings` và `db.shifts`.
 */
export async function assertShiftOpenForGym(): Promise<void> {
  const settings = await db.settings.get('main');
  if (settings?.businessType !== 'gym') return;
  const open = await getOpenShift();
  if (!open) throw new Error(NEED_OPEN_SHIFT_ERROR);
}

export interface AddCashEntryInput {
  type: CashEntry['type'];
  amount: number;
  note?: string;
  category?: string;
  paidFrom?: 'drawer' | 'outside';
  at?: number;
}

/** Ghi khoản thu/chi khác; với phòng gym, khoản làm thay đổi két chỉ ghi được khi đang mở ca. */
export async function addCashEntry(input: AddCashEntryInput): Promise<CashEntry> {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Số tiền phải lớn hơn 0');
  }
  const affectsDrawer = input.type === 'in' || input.paidFrom !== 'outside';
  const at = input.at ?? Date.now();
  const cleanCategory = input.category?.trim();

  return db.transaction('rw', [db.cashEntries, db.settings, db.shifts], async () => {
    if (affectsDrawer) {
      await assertShiftOpenForGym();
    }
    const entry: CashEntry = {
      ...stamp(at),
      type: input.type,
      amount,
      note: (input.note ?? '').trim(),
      at,
      ...(input.type === 'out'
        ? {
            ...(cleanCategory ? { category: cleanCategory } : {}),
            paidFrom: input.paidFrom ?? 'drawer',
          }
        : {}),
    };
    await db.cashEntries.add(entry);
    return entry;
  });
}
