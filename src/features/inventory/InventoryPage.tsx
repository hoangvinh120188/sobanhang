import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../db/hooks';
import { db, type Product, type StockMoveType } from '../../db/schema';
import { fmt, vnd } from '../../domain/money';
import { adjustStock } from '../../domain/stock';
import { fmtDateTime, matches } from '../../domain/util';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';

const MOVE_LABELS: Record<StockMoveType, string> = {
  purchase: 'Nhập hàng',
  sale: 'Bán',
  cancel: 'Huỷ đơn',
  adjust: 'Kiểm kê',
};

const isLow = (p: Product) => p.stock <= p.lowStock;

export function InventoryPage() {
  const products = useProducts();
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);

  const tracked = (products ?? []).filter((p) => p.trackStock);
  const list = tracked.filter((p) => matches(p.name, q) && (!lowOnly || isLow(p)));
  const lowCount = tracked.filter(isLow).length;
  const value = tracked.reduce((s, p) => s + Math.max(0, p.stock) * p.cost, 0);

  return (
    <Page
      title="Tồn kho"
      back="/more"
      actions={
        <Link to="/purchase" className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap">
          <Icon name="truck" size={20} /> Nhập hàng
        </Link>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Tìm hàng" />
          <div className="flex items-center gap-2">
            <button className={`chip ${lowOnly ? 'chip-on' : ''}`} onClick={() => setLowOnly(!lowOnly)}>
              Sắp hết ({lowCount})
            </button>
            <span className="ml-auto text-sm text-stone-600">
              Giá trị kho: <span className="font-medium text-stone-900 tabular-nums">{vnd(value)}</span>
            </span>
          </div>
        </div>
      }
    >
      {products && tracked.length === 0 && (
        <Empty>
          Chưa có hàng nào đang theo dõi tồn kho.
          <br />
          Vào Hàng hóa, mở một món và bật “Theo dõi tồn kho”.
        </Empty>
      )}
      {tracked.length > 0 && list.length === 0 && <Empty>Không có hàng phù hợp.</Empty>}
      <div className="card divide-y divide-stone-100">
        {list.map((p) => (
          <button
            key={p.id}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
            onClick={() => setViewing(p.id)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-stone-900">{p.name}</span>
              <span className="block text-sm text-stone-500">Giá vốn {vnd(p.cost)}</span>
            </span>
            <span className={`text-right font-medium tabular-nums ${isLow(p) ? 'text-red-600' : 'text-stone-900'}`}>
              {fmt(p.stock)} <span className="text-sm font-normal">{p.unit}</span>
              {isLow(p) && <span className="block text-xs font-medium">Sắp hết</span>}
            </span>
          </button>
        ))}
      </div>
      {viewing && <StockDetail productId={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function StockDetail({ productId, onClose }: { productId: string; onClose: () => void }) {
  const product = useLiveQuery(() => db.products.get(productId), [productId]);
  const moves = useLiveQuery(
    async () => (await db.stockMovements.where('productId').equals(productId).toArray()).sort((a, b) => b.at - a.at).slice(0, 50),
    [productId],
  );
  const [actual, setActual] = useState<number | null>(null);
  if (!product) return null;

  const save = async () => {
    if (actual === null) return;
    try {
      await adjustStock(product.id, actual);
      toast('Đã cập nhật tồn kho');
      setActual(null);
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Modal title={product.name} onClose={onClose}>
      <div className="rounded-2xl bg-stone-100 p-4 text-center">
        <div className="text-sm text-stone-500">Tồn hiện tại</div>
        <div className="text-3xl font-semibold tabular-nums">
          {fmt(product.stock)} <span className="text-base font-normal">{product.unit}</span>
        </div>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <div className="flex-1">
          <Field label="Kiểm kê: số đếm thực tế">
            <MoneyInput value={actual ?? 0} onChange={setActual} placeholder="Nhập số đếm được" />
          </Field>
        </div>
        <button className="btn-primary" disabled={actual === null || actual === product.stock} onClick={save}>
          Cập nhật
        </button>
      </div>

      <div className="label mt-6">Lịch sử gần đây</div>
      {moves?.length === 0 && <p className="text-sm text-stone-500">Chưa có biến động.</p>}
      <div className="divide-y divide-stone-100">
        {moves?.map((m) => (
          <div key={m.id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-stone-900">{m.note || MOVE_LABELS[m.type]}</span>
              <span className="block text-stone-500">{fmtDateTime(m.at)}</span>
            </span>
            <span className={`font-medium tabular-nums ${m.qty < 0 ? 'text-red-600' : 'text-stone-900'}`}>
              {m.qty > 0 ? '+' : ''}
              {fmt(m.qty)}
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}
