import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, type CashEntry } from '../../db/schema';
import { vnd } from '../../domain/money';
import { fmtDateTime, stamp } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

export function CashPage() {
  const entries = useLiveQuery(async () =>
    (await db.cashEntries.orderBy('at').reverse().limit(100).toArray()).filter((e) => !e.deletedAt),
  );
  const [type, setType] = useState<CashEntry['type']>('out');
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');

  const add = async () => {
    if (amount <= 0) return toast('Chưa nhập số tiền', 'error');
    const at = Date.now();
    await db.cashEntries.add({ ...stamp(at), type, amount, note: note.trim(), at });
    setAmount(0);
    setNote('');
    toast('Đã ghi');
  };

  const remove = async (e: CashEntry) => {
    if (!(await confirmDialog({ title: 'Xóa khoản này?', okText: 'Xóa', danger: true }))) return;
    await db.cashEntries.update(e.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    const name = e.note || `${e.type === 'out' ? 'Chi' : 'Thu'} ${vnd(e.amount)}`;
    toast(`Đã xóa “${name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.cashEntries.update(e.id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
  };

  return (
    <Page title="Thu chi khác" back="/more">
      <div className="card flex flex-col gap-3 p-4">
        <div className="flex gap-2">
          {(['out', 'in'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={type === t}
              className={`chip min-h-11 flex-1 justify-center ${type === t ? 'chip-on' : ''}`}
              onClick={() => setType(t)}
            >
              {t === 'out' ? 'Chi tiền' : 'Thu tiền'}
            </button>
          ))}
        </div>
        <Field label="Số tiền">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Nội dung">
          <input
            className="input"
            placeholder={type === 'out' ? 'Tiền điện, mua đá, mặt bằng...' : 'Thu khác ngoài bán hàng'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <button className="btn-primary" onClick={add}>
          Ghi lại
        </button>
      </div>

      <h2 className="mt-6 mb-3 px-1 font-medium text-stone-900">Gần đây</h2>
      {entries?.length === 0 && <Empty>Chưa có khoản thu chi nào.</Empty>}
      <div className="card divide-y divide-stone-100">
        {entries?.map((e) => (
          <div key={e.id} className="flex min-h-14 items-center gap-2 py-2 pr-2 pl-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-stone-900">{e.note || (e.type === 'out' ? 'Chi' : 'Thu')}</span>
              <span className="block text-sm text-stone-500">{fmtDateTime(e.at)}</span>
            </span>
            <span className={`font-medium tabular-nums ${e.type === 'out' ? 'text-red-600' : 'text-stone-900'}`}>
              {e.type === 'out' ? '-' : '+'}
              {vnd(e.amount)}
            </span>
            <button className="btn-icon" onClick={() => remove(e)} aria-label="Xóa">
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
      </div>
    </Page>
  );
}
