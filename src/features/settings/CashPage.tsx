import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../db/hooks';
import { db, expenseCategoriesOf, type CashEntry } from '../../db/schema';
import { vnd } from '../../domain/money';
import { fmtDateTime, stamp } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

export function CashPage() {
  const settings = useSettings();
  const categories = useMemo(() => {
    const list = expenseCategoriesOf(settings);
    return list.length > 0 ? list : ['Khác'];
  }, [settings]);
  const defaultCategory = categories.includes('Khác') ? 'Khác' : categories[0];

  const entries = useLiveQuery(async () =>
    (await db.cashEntries.orderBy('at').reverse().limit(100).toArray()).filter((e) => !e.deletedAt),
  );
  const [type, setType] = useState<CashEntry['type']>('out');
  const [category, setCategory] = useState<string>(defaultCategory);
  const [paidFrom, setPaidFrom] = useState<'drawer' | 'outside'>('drawer');
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');

  const activeCategory = categories.includes(category) ? category : defaultCategory;

  const add = async () => {
    if (amount <= 0) return toast('Chưa nhập số tiền', 'error');
    const at = Date.now();
    await db.cashEntries.add({
      ...stamp(at),
      type,
      amount,
      note: note.trim(),
      at,
      ...(type === 'out' ? { category: activeCategory, paidFrom } : {}),
    });
    setAmount(0);
    setNote('');
    if (type === 'out') {
      setCategory(defaultCategory);
      setPaidFrom('drawer');
    }
    toast('Đã ghi');
  };

  const remove = async (e: CashEntry) => {
    if (!(await confirmDialog({ title: 'Xóa khoản này?', okText: 'Xóa', danger: true }))) return;
    await db.cashEntries.update(e.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    const name = e.note || (e.type === 'out' ? e.category?.trim() || `Chi ${vnd(e.amount)}` : `Thu ${vnd(e.amount)}`);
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
              type="button"
              aria-pressed={type === t}
              className={`chip min-h-11 flex-1 justify-center ${type === t ? 'chip-on' : ''}`}
              onClick={() => setType(t)}
            >
              {t === 'out' ? 'Chi tiền' : 'Thu tiền'}
            </button>
          ))}
        </div>

        {type === 'out' && (
          <>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="label mb-0">Loại chi</span>
                <Link to="/settings" className="inline-flex min-h-11 items-center px-2 text-xs font-medium text-brand-700">
                  Sửa loại
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={activeCategory === c}
                    className={`chip min-h-11 ${activeCategory === c ? 'chip-on' : ''}`}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="label">Nguồn tiền</span>
              <div className="flex gap-2">
                {(
                  [
                    { value: 'drawer', label: 'Lấy từ két' },
                    { value: 'outside', label: 'Chủ trả ngoài' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={paidFrom === opt.value}
                    className={`chip min-h-11 flex-1 justify-center ${paidFrom === opt.value ? 'chip-on' : ''}`}
                    onClick={() => setPaidFrom(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {paidFrom === 'outside' && (
                <span className="mt-1.5 block text-xs text-stone-500">
                  Không trừ vào tiền trong két khi chốt ca.
                </span>
              )}
            </div>
          </>
        )}

        <Field label="Số tiền">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Ghi chú">
          <input
            className="input"
            placeholder={type === 'out' ? 'Ví dụ: Tiền điện tháng 11, mua đá...' : 'Thu khác ngoài bán hàng'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <button type="button" className="btn-primary" onClick={add}>
          Ghi lại
        </button>
      </div>

      <h2 className="mt-6 mb-3 px-1 font-medium text-stone-900">Gần đây</h2>
      {entries?.length === 0 && <Empty>Chưa có khoản thu chi nào.</Empty>}
      <div className="card divide-y divide-stone-100">
        {entries?.map((e) => (
          <div key={e.id} className="flex min-h-14 items-center gap-2 py-2.5 pr-2 pl-4">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                {e.type === 'out' && (
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                    {e.category?.trim() || 'Khác'}
                  </span>
                )}
                {e.type === 'out' && e.paidFrom === 'outside' && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                    Chủ trả ngoài
                  </span>
                )}
                {(e.note || e.type === 'in') && (
                  <span className="truncate font-medium text-stone-900">{e.note || 'Thu tiền'}</span>
                )}
              </span>
              <span className="mt-0.5 block text-sm text-stone-500">{fmtDateTime(e.at)}</span>
            </span>
            <span className={`shrink-0 font-medium tabular-nums ${e.type === 'out' ? 'text-red-600' : 'text-stone-900'}`}>
              {e.type === 'out' ? '-' : '+'}
              {vnd(e.amount)}
            </span>
            <button type="button" className="btn-icon" onClick={() => remove(e)} aria-label="Xóa">
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
      </div>
    </Page>
  );
}
