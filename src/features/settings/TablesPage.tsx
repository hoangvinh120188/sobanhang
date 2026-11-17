import { useState } from 'react';
import { useDiningTables, useOpenOrders } from '../../db/hooks';
import { db, type DiningTable } from '../../db/schema';
import { stamp } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

export interface TableGroup {
  area: string;
  label: string | null;
  tables: DiningTable[];
}

/** Nhóm bàn theo khu vực, giữ thứ tự xuất hiện; bàn chưa xếp khu nằm cuối ("Khác" nếu đã có khu). */
export function groupTablesByArea(tables: DiningTable[]): TableGroup[] {
  const byArea = new Map<string, DiningTable[]>();
  const other: DiningTable[] = [];
  for (const t of tables) {
    const a = t.area?.trim() ?? '';
    if (!a) other.push(t);
    else {
      const list = byArea.get(a);
      if (list) list.push(t);
      else byArea.set(a, [t]);
    }
  }
  const groups: TableGroup[] = [...byArea.entries()].map(([area, list]) => ({
    area,
    label: area,
    tables: list,
  }));
  if (other.length > 0) {
    groups.push({ area: '', label: groups.length > 0 ? 'Khác' : null, tables: other });
  }
  return groups;
}

export function TablesPage() {
  const tables = useDiningTables() ?? [];
  const openOrders = useOpenOrders() ?? [];
  const [name, setName] = useState('');
  const [area, setArea] = useState('');

  const areas = [...new Set(tables.map((t) => t.area?.trim()).filter((a): a is string => !!a))];
  const groups = groupTablesByArea(tables);

  const add = async () => {
    const n = name.trim() || `Bàn ${tables.length + 1}`;
    const a = area.trim() || undefined;
    await db.diningTables.add({ ...stamp(), name: n, area: a, sortOrder: Date.now() });
    setName('');
  };

  const remove = async (id: string, tableName: string) => {
    if (openOrders.some((o) => o.tableId === id)) return toast('Bàn đang có đơn chưa thanh toán', 'error');
    if (!(await confirmDialog({ title: `Xóa “${tableName}”?`, okText: 'Xóa', danger: true }))) return;
    await db.diningTables.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    toast(`Đã xóa “${tableName}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.diningTables.update(id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
  };

  return (
    <Page title="Bàn" back="/more">
      <div className="card flex flex-col gap-2 p-4 sm:flex-row">
        <input
          className="input sm:flex-1"
          aria-label="Tên bàn"
          placeholder={`Tên bàn (để trống = Bàn ${tables.length + 1})`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <div className="flex gap-2 sm:flex-1">
          <input
            className="input min-w-0 flex-1"
            aria-label="Khu vực"
            list="table-areas"
            placeholder="Khu vực"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <button className="btn-primary shrink-0" onClick={add}>
            <Icon name="plus" size={20} /> Thêm
          </button>
        </div>
        <datalist id="table-areas">
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </div>

      {tables.length === 0 && <Empty>Chưa có bàn nào.</Empty>}

      {groups.map((g) => (
        <div key={g.area || '__none'} className="mt-6">
          {g.label && <div className="label px-1">{g.label}</div>}
          <div className="card divide-y divide-stone-100">
            {g.tables.map((t) => (
              <div key={t.id} className="flex min-h-14 items-start gap-2 py-2 pr-2 pl-4 sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <input
                    className="input min-w-0 flex-1 border-transparent font-medium text-stone-900"
                    aria-label="Tên bàn"
                    defaultValue={t.name}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (!v) {
                        e.target.value = t.name;
                        return;
                      }
                      if (v !== t.name) db.diningTables.update(t.id, { name: v, updatedAt: Date.now() });
                    }}
                  />
                  <input
                    className="input min-w-0 border-transparent text-sm text-stone-600 sm:w-40"
                    aria-label="Khu vực"
                    list="table-areas"
                    placeholder="Khu vực"
                    defaultValue={t.area ?? ''}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    onBlur={(e) => {
                      const v = e.target.value.trim() || undefined;
                      e.target.value = v ?? '';
                      if (v !== (t.area || undefined)) db.diningTables.update(t.id, { area: v, updatedAt: Date.now() });
                    }}
                  />
                </div>
                <button
                  className="btn-icon text-red-600"
                  onClick={() => remove(t.id, t.name)}
                  aria-label={`Xóa ${t.name}`}
                >
                  <Icon name="trash" size={20} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Page>
  );
}
