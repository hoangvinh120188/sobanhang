import { useState } from 'react';
import { useDiningTables, useOpenOrders } from '../../db/hooks';
import { db } from '../../db/schema';
import { stamp } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

export function TablesPage() {
  const tables = useDiningTables() ?? [];
  const openOrders = useOpenOrders() ?? [];
  const [name, setName] = useState('');

  const add = async () => {
    const n = name.trim() || `Bàn ${tables.length + 1}`;
    await db.diningTables.add({ ...stamp(), name: n, sortOrder: Date.now() });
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
      <div className="card flex gap-2 p-3">
        <input
          className="input"
          placeholder={`Tên bàn (để trống = Bàn ${tables.length + 1})`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button className="btn-primary shrink-0" onClick={add}>
          <Icon name="plus" size={20} /> Thêm
        </button>
      </div>
      {tables.length === 0 && <Empty>Chưa có bàn nào.</Empty>}
      <div className="card mt-3 divide-y divide-stone-100">
        {tables.map((t) => (
          <div key={t.id} className="flex items-center gap-2 py-1 pr-1 pl-3">
            <input
              className="input border-transparent font-semibold"
              aria-label="Tên bàn"
              defaultValue={t.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== t.name) db.diningTables.update(t.id, { name: v, updatedAt: Date.now() });
              }}
            />
            <button className="btn-icon text-red-600" onClick={() => remove(t.id, t.name)} aria-label={`Xóa ${t.name}`}>
              <Icon name="trash" size={20} />
            </button>
          </div>
        ))}
      </div>
    </Page>
  );
}
