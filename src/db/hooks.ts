import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext } from 'react';
import { db, type Settings } from './schema';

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

export function useOpenOrders() {
  return useLiveQuery(async () =>
    (await db.orders.where('status').equals('open').toArray()).sort((a, b) => a.createdAt - b.createdAt),
  );
}
