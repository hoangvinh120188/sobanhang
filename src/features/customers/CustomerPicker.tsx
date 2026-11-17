import { useState } from 'react';
import { useCustomers } from '../../db/hooks';
import { db, type Customer } from '../../db/schema';
import { vnd } from '../../domain/money';
import { matches, stamp } from '../../domain/util';
import { Empty, SearchBox } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';

export async function createCustomer(name: string, phone = ''): Promise<Customer> {
  const c: Customer = { ...stamp(), name: name.trim(), phone: phone.trim(), note: '', debt: 0 };
  await db.customers.add(c);
  return c;
}

/** Chọn khách có sẵn hoặc thêm nhanh khách mới theo tên đang gõ. */
export function CustomerPicker({ onPick, onClose }: { onPick: (c: Customer) => void; onClose: () => void }) {
  const customers = useCustomers() ?? [];
  const [q, setQ] = useState('');
  const list = customers.filter((c) => matches(`${c.name} ${c.phone}`, q));
  const canAdd = q.trim().length > 0 && !customers.some((c) => c.name.toLowerCase() === q.trim().toLowerCase());

  return (
    <Modal title="Chọn khách hàng" onClose={onClose}>
      <SearchBox value={q} onChange={setQ} placeholder="Tìm hoặc gõ tên khách mới" />
      <div className="mt-3 flex flex-col gap-1">
        {canAdd && (
          <button
            className="btn-secondary justify-start"
            onClick={async () => onPick(await createCustomer(q, /^\d{9,11}$/.test(q.trim()) ? q : ''))}
          >
            + Thêm khách “{q.trim()}”
          </button>
        )}
        {list.map((c) => (
          <button
            key={c.id}
            className="flex min-h-14 items-center gap-3 rounded-xl px-4 text-left transition-colors duration-150 hover:bg-stone-100"
            onClick={() => onPick(c)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-stone-900">{c.name}</span>
              {c.phone && <span className="block text-sm text-stone-500">{c.phone}</span>}
            </span>
            {c.debt > 0 && <span className="text-sm font-medium text-red-600 tabular-nums">Nợ {vnd(c.debt)}</span>}
          </button>
        ))}
        {list.length === 0 && !canAdd && <Empty>Chưa có khách nào. Gõ tên để thêm.</Empty>}
      </div>
    </Modal>
  );
}
