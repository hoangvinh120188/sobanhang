import type { EntityTable } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext } from 'react';
import { mergeReorderedIds } from '../domain/reorder';
import { db, type Order, type Settings } from './schema';

export const SettingsContext = createContext<Settings | null>(null);

/** Cài đặt của tiệm; chỉ dùng bên trong phần app đã qua bước thiết lập. */
export function useSettings(): Settings {
  const s = useContext(SettingsContext);
  if (!s) throw new Error('Chưa có cài đặt');
  return s;
}

export async function saveSettings(patch: Partial<Settings>) {
  await db.settings.update('main', patch);
}

const alive = <T extends { deletedAt?: number }>(rows: T[]) => rows.filter((r) => !r.deletedAt);

export function useProducts() {
  return useLiveQuery(async () =>
    alive(await db.products.toArray()).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi')),
  );
}

export function useCategories() {
  return useLiveQuery(async () => alive(await db.categories.orderBy('sortOrder').toArray()));
}

async function reorderSortedTable<T extends { id: string; name: string; sortOrder: number; deletedAt?: number }>(
  table: EntityTable<T, 'id'>,
  orderedIds: string[],
  applyUpdate: (id: string, sortOrder: number, updatedAt: number) => Promise<number>,
): Promise<void> {
  if (orderedIds.length === 0) return;
  const now = Date.now();
  await db.transaction('rw', table, async () => {
    const rows = alive(await table.toArray()).sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const nextIds = mergeReorderedIds(
      rows.map((r) => r.id),
      orderedIds,
    );
    for (let i = 0; i < nextIds.length; i++) {
      const row = byId.get(nextIds[i]);
      if (row && row.sortOrder !== i) {
        await applyUpdate(row.id, i, now);
      }
    }
  });
}

/** Lưu thứ tự mới của hàng hóa / gói hội viên vào Dexie. */
export async function reorderProducts(orderedIds: string[]): Promise<void> {
  return reorderSortedTable(db.products, orderedIds, (id, sortOrder, updatedAt) =>
    db.products.update(id, { sortOrder, updatedAt }),
  );
}

/** Lưu thứ tự mới của danh mục vào Dexie. */
export async function reorderCategories(orderedIds: string[]): Promise<void> {
  return reorderSortedTable(db.categories, orderedIds, (id, sortOrder, updatedAt) =>
    db.categories.update(id, { sortOrder, updatedAt }),
  );
}

export function useModifierGroups() {
  return useLiveQuery(async () => alive(await db.modifierGroups.toArray()));
}

export function useDiningTables() {
  return useLiveQuery(async () => alive(await db.diningTables.orderBy('sortOrder').toArray()));
}

export function useCustomers() {
  return useLiveQuery(async () =>
    alive(await db.customers.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  );
}

export function useMemberships() {
  return useLiveQuery(async () => alive(await db.memberships.toArray()));
}

export function useCustomerMemberships(customerId: string | undefined) {
  return useLiveQuery(
    async () =>
      customerId
        ? alive(await db.memberships.where('customerId').equals(customerId).toArray()).sort(
            (a, b) => b.createdAt - a.createdAt,
          )
        : [],
    [customerId],
  );
}

export function useDayCheckIns(day: string) {
  return useLiveQuery(
    async () => alive(await db.checkIns.where('dayKey').equals(day).toArray()).sort((a, b) => b.at - a.at),
    [day],
  );
}

export function useCustomerCheckIns(customerId: string | undefined) {
  return useLiveQuery(
    async () =>
      customerId
        ? alive(await db.checkIns.where('customerId').equals(customerId).toArray()).sort((a, b) => b.at - a.at)
        : [],
    [customerId],
  );
}

export function useTrainers() {
  return useLiveQuery(async () =>
    alive(await db.trainers.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  );
}

export async function addMemberLevel(rawName: string): Promise<void> {
  const name = rawName.trim();
  if (!name) throw new Error('Chưa nhập tên cấp độ');
  if (name.length > 30) throw new Error('Tên cấp độ tối đa 30 ký tự');
  await db.transaction('rw', db.settings, async () => {
    const s = await db.settings.get('main');
    if (!s) return;
    const levels = s.memberLevels ?? [];
    if (levels.some((l) => l.toLowerCase() === name.toLowerCase())) {
      throw new Error('Cấp độ này đã có rồi');
    }
    await db.settings.update('main', { memberLevels: [...levels, name] });
  });
}

export async function renameMemberLevel(oldName: string, rawNewName: string): Promise<void> {
  const newName = rawNewName.trim();
  if (!newName) throw new Error('Tên cấp độ không được để trống');
  if (newName.length > 30) throw new Error('Tên cấp độ tối đa 30 ký tự');
  if (newName === oldName) return;
  const now = Date.now();
  await db.transaction('rw', [db.settings, db.products, db.customers], async () => {
    const s = await db.settings.get('main');
    if (!s) return;
    const levels = s.memberLevels ?? [];
    if (levels.some((l) => l !== oldName && l.toLowerCase() === newName.toLowerCase())) {
      throw new Error('Cấp độ này đã có rồi');
    }
    const nextLevels = levels.map((l) => (l === oldName ? newName : l));
    await db.settings.update('main', { memberLevels: nextLevels });

    const products = await db.products.toArray();
    for (const p of products) {
      if (!p.plan?.levelPrices || !Object.hasOwn(p.plan.levelPrices, oldName)) continue;
      const nextPrices = { ...p.plan.levelPrices };
      const val = nextPrices[oldName];
      delete nextPrices[oldName];
      nextPrices[newName] = val;
      await db.products.update(p.id, { plan: { ...p.plan, levelPrices: nextPrices }, updatedAt: now });
    }

    const customers = await db.customers.toArray();
    for (const c of customers) {
      if (c.level === oldName) {
        await db.customers.update(c.id, { level: newName, updatedAt: now });
      }
    }
  });
}

export async function removeMemberLevel(name: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', [db.settings, db.products, db.customers], async () => {
    const s = await db.settings.get('main');
    if (!s) return;
    const nextLevels = (s.memberLevels ?? []).filter((l) => l !== name);
    await db.settings.update('main', { memberLevels: nextLevels });

    const products = await db.products.toArray();
    for (const p of products) {
      if (!p.plan?.levelPrices || !Object.hasOwn(p.plan.levelPrices, name)) continue;
      const nextPrices = { ...p.plan.levelPrices };
      delete nextPrices[name];
      const nextPlan = { ...p.plan };
      if (Object.keys(nextPrices).length > 0) nextPlan.levelPrices = nextPrices;
      else delete nextPlan.levelPrices;
      await db.products.update(p.id, { plan: nextPlan, updatedAt: now });
    }

    const customers = await db.customers.toArray();
    for (const c of customers) {
      if (c.level === name) {
        await db.customers.update(c.id, { level: undefined, updatedAt: now });
      }
    }
  });
}

export function useOpenOrders() {
  return useLiveQuery(async () =>
    (await db.orders.where('status').equals('open').toArray()).sort((a, b) => a.createdAt - b.createdAt),
  );
}

const DAY_MS = 24 * 3600 * 1000;

/** Đơn bán theo số đã thu tiền trong 24 giờ qua và đang chờ làm, cũ nhất trước. */
export async function listWaitingOrders(now = Date.now()): Promise<Order[]> {
  const rows = await db.orders.where('paidAt').aboveOrEqual(now - DAY_MS).toArray();
  return rows
    .filter((o) => o.status === 'paid' && o.serving === 'waiting')
    .sort((a, b) => (a.paidAt ?? 0) - (b.paidAt ?? 0) || a.createdAt - b.createdAt || a.code.localeCompare(b.code));
}

export function useWaitingOrders() {
  return useLiveQuery(() => listWaitingOrders());
}
