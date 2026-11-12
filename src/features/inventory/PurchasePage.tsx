import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useProducts } from '../../db/hooks';
import { db, type PurchaseItem } from '../../db/schema';
import { vnd } from '../../domain/money';
import { createPurchase } from '../../domain/stock';
import { fmtDateTime, matches } from '../../domain/util';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';

export function PurchasePage() {
  const products = (useProducts() ?? []).filter((p) => p.trackStock);
  const recent = useLiveQuery(async () => (await db.purchases.orderBy('at').reverse().limit(20).toArray()));
  const [supplier, setSupplier] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const total = items.reduce((s, i) => s + i.qty * i.cost, 0);
  const suppliers = [...new Set((recent ?? []).map((p) => p.supplierName).filter(Boolean))];
  const patch = (i: number, p: Partial<PurchaseItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const save = async () => {
    setBusy(true);
    try {
      await createPurchase({ supplierName: supplier, items });
      toast('Đã nhập hàng vào kho');
      setItems([]);
      setSupplier('');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Nhập hàng" back="/inventory">
      <div className="card flex flex-col gap-3 p-4">
        <Field label="Nhà cung cấp (không bắt buộc)">
          <input className="input" list="suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <datalist id="suppliers">
            {suppliers.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        {items.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-[1fr_5rem_7rem_2.75rem] gap-2 text-sm font-medium text-stone-500">
              <span>Hàng</span>
              <span className="text-right">Số lượng</span>
              <span className="text-right">Giá nhập</span>
              <span />
            </div>
            {items.map((it, i) => (
              <div key={it.productId} className="grid grid-cols-[1fr_5rem_7rem_2.75rem] items-center gap-2">
                <span className="min-w-0 truncate font-semibold">{it.name}</span>
                <MoneyInput value={it.qty} onChange={(n) => patch(i, { qty: n })} />
                <MoneyInput value={it.cost} onChange={(n) => patch(i, { cost: n })} />
                <button className="btn-icon" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Bỏ">
                  <Icon name="x" size={18} />
                </button>
              </div>
            ))}
          </div>
        )}

        <button className="btn-outline" onClick={() => setPicking(true)}>
          <Icon name="plus" size={20} /> Chọn hàng cần nhập
        </button>

        <div className="flex items-center justify-between border-t border-stone-200 pt-3">
          <span className="text-stone-600">Tổng tiền nhập</span>
          <span className="text-xl font-semibold tabular-nums">{vnd(total)}</span>
        </div>
        <button className="btn-primary min-h-12" disabled={busy || !items.some((i) => i.qty > 0)} onClick={save}>
          Lưu phiếu nhập
        </button>
      </div>

      <h2 className="mt-6 mb-2 px-1 font-semibold">Phiếu nhập gần đây</h2>
      {recent?.length === 0 && <Empty>Chưa có phiếu nhập nào.</Empty>}
      <div className="flex flex-col gap-2">
        {recent?.map((p) => (
          <div key={p.id} className="card px-4 py-3">
            <div className="flex justify-between gap-3">
              <span className="font-semibold">{p.supplierName || 'Nhập hàng'}</span>
              <span className="font-semibold tabular-nums">{vnd(p.total)}</span>
            </div>
            <div className="text-sm text-stone-500">{fmtDateTime(p.at)}</div>
            <div className="mt-1 text-sm text-stone-600">{p.items.map((i) => `${i.qty} ${i.name}`).join(', ')}</div>
          </div>
        ))}
      </div>

      {picking && (
        <Modal title="Chọn hàng" onClose={() => setPicking(false)}>
          <SearchBox value={q} onChange={setQ} />
          <div className="mt-2 flex flex-col">
            {products.length === 0 && <Empty>Chưa có hàng nào bật theo dõi tồn kho.</Empty>}
            {products
              .filter((p) => matches(p.name, q))
              .map((p) => {
                const added = items.some((i) => i.productId === p.id);
                return (
                  <button
                    key={p.id}
                    disabled={added}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-stone-100 disabled:opacity-40"
                    onClick={() => {
                      setItems([...items, { productId: p.id, name: p.name, qty: 1, cost: p.cost }]);
                      setPicking(false);
                      setQ('');
                    }}
                  >
                    <span className="flex-1 font-medium">{p.name}</span>
                    <span className="text-sm text-stone-500">{added ? 'Đã chọn' : `Tồn ${p.stock}`}</span>
                  </button>
                );
              })}
          </div>
        </Modal>
      )}
    </Page>
  );
}
