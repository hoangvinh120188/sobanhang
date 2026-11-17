import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useCustomers } from '../../db/hooks';
import { db } from '../../db/schema';
import { collectDebt } from '../../domain/debt';
import { vnd } from '../../domain/money';
import { fmtDateTime, matches } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { createCustomer } from './CustomerPicker';

export function CustomersPage() {
  const customers = useCustomers();
  const [q, setQ] = useState('');
  const [debtOnly, setDebtOnly] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const all = customers ?? [];
  const list = all.filter((c) => matches(`${c.name} ${c.phone}`, q) && (!debtOnly || c.debt > 0));
  const totalDebt = all.reduce((s, c) => s + Math.max(0, c.debt), 0);

  return (
    <Page
      title="Khách hàng & nợ"
      back="/more"
      actions={
        <button className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap" onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Thêm
        </button>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Tìm tên hoặc số điện thoại" />
          <div className="flex items-center gap-2">
            <button className={`chip ${debtOnly ? 'chip-on' : ''}`} onClick={() => setDebtOnly(!debtOnly)}>
              Đang nợ
            </button>
            <span className="ml-auto text-sm text-stone-600">
              Tổng khách nợ: <span className="font-medium text-red-600 tabular-nums">{vnd(totalDebt)}</span>
            </span>
          </div>
        </div>
      }
    >
      {customers && all.length === 0 && <Empty>Chưa có khách hàng nào.</Empty>}
      {all.length > 0 && list.length === 0 && <Empty>Không tìm thấy.</Empty>}
      <div className="card divide-y divide-stone-100">
        {list.map((c) => (
          <button
            key={c.id}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
            onClick={() => setViewing(c.id)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-stone-900">{c.name}</span>
              {c.phone && <span className="block text-sm text-stone-500">{c.phone}</span>}
            </span>
            {c.debt !== 0 && (
              <span className={`font-medium tabular-nums ${c.debt > 0 ? 'text-red-600' : 'text-stone-700'}`}>
                {c.debt > 0 ? vnd(c.debt) : `Dư ${vnd(-c.debt)}`}
              </span>
            )}
          </button>
        ))}
      </div>
      {adding && <CustomerForm onClose={() => setAdding(false)} />}
      {viewing && <CustomerDetail customerId={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function CustomerForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const save = async () => {
    if (!name.trim()) return toast('Chưa nhập tên', 'error');
    await createCustomer(name, phone);
    onClose();
  };
  return (
    <Modal
      title="Thêm khách hàng"
      onClose={onClose}
      footer={
        <button className="btn-primary w-full" onClick={save}>
          Lưu
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Tên khách">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Số điện thoại (không bắt buộc)">
          <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function CustomerDetail({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const customer = useLiveQuery(() => db.customers.get(customerId), [customerId]);
  const entries = useLiveQuery(
    async () => (await db.debtEntries.where('customerId').equals(customerId).toArray()).sort((a, b) => b.at - a.at),
    [customerId],
  );
  const [amount, setAmount] = useState(0);
  if (!customer) return null;

  const collect = async () => {
    try {
      await collectDebt(customer.id, amount);
      toast(`Đã thu ${vnd(amount)}`);
      setAmount(0);
    } catch (e) {
      toastError(e);
    }
  };

  const remove = async () => {
    if (customer.debt !== 0) return toast('Khách còn nợ, chưa xóa được', 'error');
    if (!(await confirmDialog({ title: `Xóa khách “${customer.name}”?`, okText: 'Xóa', danger: true }))) return;
    await db.customers.update(customer.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    toast(`Đã xóa “${customer.name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.customers.update(customer.id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
    onClose();
  };

  const patch = (p: { name?: string; phone?: string }) => db.customers.update(customer.id, { ...p, updatedAt: Date.now() });

  return (
    <Modal title={customer.name} onClose={onClose}>
      <div className={`rounded-2xl p-4 text-center ${customer.debt > 0 ? 'bg-red-50' : 'bg-stone-100'}`}>
        <div className="text-sm text-stone-500">{customer.debt < 0 ? 'Khách trả dư' : 'Đang nợ'}</div>
        <div className={`text-3xl font-semibold tabular-nums ${customer.debt > 0 ? 'text-red-600' : ''}`}>
          {vnd(Math.abs(customer.debt))}
        </div>
      </div>

      {customer.debt > 0 && (
        <div className="mt-4">
          <span className="label">Thu nợ</span>
          <div className="flex gap-2">
            <MoneyInput value={amount} onChange={setAmount} placeholder="Số tiền khách trả" />
            <button className="btn-secondary shrink-0" onClick={() => setAmount(customer.debt)}>
              Trả hết
            </button>
          </div>
          <button className="btn-primary mt-2 w-full" disabled={amount <= 0} onClick={collect}>
            Xác nhận đã thu {amount > 0 ? vnd(amount) : ''}
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Field label="Tên">
          <input className="input" defaultValue={customer.name} onBlur={(e) => e.target.value.trim() && patch({ name: e.target.value.trim() })} />
        </Field>
        <Field label="Số điện thoại">
          <input className="input" inputMode="tel" defaultValue={customer.phone} onBlur={(e) => patch({ phone: e.target.value.trim() })} />
        </Field>
      </div>

      <div className="label mt-6">Sổ nợ</div>
      {entries?.length === 0 && <p className="text-sm text-stone-500">Chưa có ghi nợ nào.</p>}
      <div className="divide-y divide-stone-100">
        {entries?.map((e) => (
          <div key={e.id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-stone-900">{e.note || (e.amount > 0 ? 'Ghi nợ' : 'Trả nợ')}</span>
              <span className="block text-stone-500">{fmtDateTime(e.at)}</span>
            </span>
            <span className={`font-medium tabular-nums ${e.amount > 0 ? 'text-red-600' : 'text-stone-900'}`}>
              {e.amount > 0 ? '+' : '-'}
              {vnd(Math.abs(e.amount))}
            </span>
          </div>
        ))}
      </div>

      <button className="btn-secondary mt-6 w-full text-red-600" onClick={remove}>
        Xóa khách hàng
      </button>
    </Modal>
  );
}
