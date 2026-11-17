import { useState } from 'react';
import { useDiningTables, useOpenOrders } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { vnd } from '../../domain/money';
import { saveOpenOrder, unitPrice } from '../../domain/order';
import { mergeOrders, moveOrderToTable, splitOrder } from '../../domain/table';
import { fmtTime } from '../../domain/util';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Stepper } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { groupTablesByArea } from '../settings/TablesPage';
import { cartDraft, useCart } from './cartStore';

type Mode = 'menu' | 'move' | 'merge' | 'split';

const TITLES: Record<Mode, string> = {
  menu: 'Thao tác bàn',
  move: 'Chuyển bàn',
  merge: 'Gộp bàn',
  split: 'Tách hóa đơn',
};

/** Chuyển bàn, gộp bàn, tách hóa đơn cho đơn đang mở trong giỏ. */
export function TableActions({ onClose, onPay }: { onClose: () => void; onPay: () => void }) {
  const cart = useCart();
  const tables = useDiningTables() ?? [];
  const openOrders = useOpenOrders() ?? [];

  const [mode, setMode] = useState<Mode>('menu');
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [picks, setPicks] = useState<Record<string, number>>({});

  const persistCart = async (): Promise<Order> => {
    const saved = await saveOpenOrder(cartDraft(useCart.getState()));
    useCart.getState().load(saved);
    return saved;
  };

  const runAction = async (fn: (saved: Order) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      const saved = await persistCart();
      await fn(saved);
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  const busyTableIds = new Set(openOrders.map((o) => o.tableId).filter((id): id is string => !!id));
  const freeTables = tables.filter((t) => t.id !== cart.tableId && !busyTableIds.has(t.id));
  const freeGroups = groupTablesByArea(freeTables);

  const otherOrders = openOrders.filter((o) => o.id !== cart.orderId);
  const toggleMergeId = (id: string) =>
    setSelectedIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const splitTotal = cart.items.reduce((s, it) => s + unitPrice(it) * (picks[it.id] ?? 0), 0);
  const hasAnyPick = cart.items.some((it) => (picks[it.id] ?? 0) > 0);

  const handleMove = (table: { id: string; name: string }) =>
    runAction(async (saved) => {
      const moved = await moveOrderToTable(saved.id, table);
      useCart.getState().load(moved);
      toast(`Đã chuyển sang ${table.name}`);
      onClose();
    });

  const handleMerge = () =>
    runAction(async (saved) => {
      const merged = await mergeOrders(saved.id, selectedIds);
      useCart.getState().load(merged);
      toast(`Đã gộp ${selectedIds.length} đơn`);
      onClose();
    });

  const handleSplit = () =>
    runAction(async (saved) => {
      const pickList = saved.items
        .map((it) => ({ itemId: it.id, qty: picks[it.id] ?? 0 }))
        .filter((p) => p.qty > 0);
      const { rest, part } = await splitOrder(saved.id, pickList);
      useCart.getState().load(part);
      toast(`Phần còn lại vẫn ở ${rest.tableName ?? 'Mang đi'}`);
      onClose();
      onPay();
    });

  const footer =
    mode === 'merge' ? (
      <button
        type="button"
        className="btn-primary btn-lg w-full"
        disabled={selectedIds.length === 0 || busy}
        onClick={handleMerge}
      >
        Gộp vào đơn này
      </button>
    ) : mode === 'split' ? (
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-stone-600">Tiền phần tách</span>
          <span className="text-2xl font-semibold text-stone-900 tabular-nums">{vnd(splitTotal)}</span>
        </div>
        <button type="button" className="btn-primary btn-lg w-full" disabled={!hasAnyPick || busy} onClick={handleSplit}>
          Tách ra và thu tiền
        </button>
      </div>
    ) : undefined;

  return (
    <Modal
      title={mode === 'menu' && cart.tableName ? `${TITLES.menu} · ${cart.tableName}` : TITLES[mode]}
      onClose={onClose}
      footer={footer}
      wide={mode === 'move'}
    >
      {mode === 'menu' && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="btn-secondary min-h-16 w-full justify-between px-4 py-3 text-left"
            onClick={() => setMode('move')}
          >
            <span>
              <span className="block text-base font-medium text-stone-900">Chuyển bàn</span>
              <span className="block text-sm font-normal text-stone-500">Chuyển đơn sang bàn trống khác</span>
            </span>
            <Icon name="right" size={20} className="shrink-0 text-stone-500" />
          </button>
          <button
            type="button"
            className="btn-secondary min-h-16 w-full justify-between px-4 py-3 text-left"
            onClick={() => setMode('merge')}
          >
            <span>
              <span className="block text-base font-medium text-stone-900">Gộp bàn</span>
              <span className="block text-sm font-normal text-stone-500">Gộp các đơn mở khác vào đơn này</span>
            </span>
            <Icon name="right" size={20} className="shrink-0 text-stone-500" />
          </button>
          <button
            type="button"
            className="btn-secondary min-h-16 w-full justify-between px-4 py-3 text-left"
            onClick={() => setMode('split')}
          >
            <span>
              <span className="block text-base font-medium text-stone-900">Tách hóa đơn</span>
              <span className="block text-sm font-normal text-stone-500">Tách một phần món để tính tiền riêng</span>
            </span>
            <Icon name="right" size={20} className="shrink-0 text-stone-500" />
          </button>
        </div>
      )}

      {mode !== 'menu' && (
        <button type="button" className="btn-ghost mb-3 px-3" disabled={busy} onClick={() => setMode('menu')}>
          <Icon name="back" size={18} /> Quay lại
        </button>
      )}

      {mode === 'move' &&
        (freeTables.length === 0 ? (
          <Empty>Không còn bàn trống</Empty>
        ) : (
          freeGroups.map((g) => (
            <div key={g.area || '__none'} className="mb-3 last:mb-0">
              {g.label && <div className="label">{g.label}</div>}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {g.tables.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleMove({ id: t.id, name: t.name })}
                    className="flex min-h-16 flex-col items-center justify-center rounded-2xl border-2 border-stone-200 bg-white p-3 text-center text-lg font-semibold text-stone-900 tabular-nums transition-[transform,background-color] duration-150 hover:border-stone-900 hover:bg-stone-50 active:scale-[0.98]"
                  >
                    <span className="w-full leading-tight break-words">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))
        ))}

      {mode === 'merge' &&
        (otherOrders.length === 0 ? (
          <Empty>Không có đơn mở nào khác để gộp.</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {otherOrders.map((o) => {
              const checked = selectedIds.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  disabled={busy}
                  onClick={() => toggleMergeId(o.id)}
                  className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left transition-colors duration-150 ${checked ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-white'}`}
                  >
                    {checked && <Icon name="check" size={16} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-stone-900">
                      {o.tableName ?? 'Mang đi'} · {o.code}
                    </span>
                    <span className="block truncate text-sm text-stone-500">
                      {fmtTime(o.createdAt)} · {o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium text-stone-900 tabular-nums">{vnd(o.total)}</span>
                </button>
              );
            })}
          </div>
        ))}

      {mode === 'split' && (
        <div className="divide-y divide-stone-100">
          {cart.items.map((it) => {
            const pickedQty = picks[it.id] ?? 0;
            return (
              <div key={it.id} className="flex min-h-14 items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-stone-900">{it.name}</div>
                  {it.modifiers.length > 0 && (
                    <div className="text-sm text-stone-500">{it.modifiers.map((m) => m.name).join(', ')}</div>
                  )}
                  {it.note && <div className="text-sm text-amber-700">“{it.note}”</div>}
                  <div className="text-sm text-stone-600 tabular-nums">
                    {vnd(unitPrice(it))} × {it.qty}
                  </div>
                </div>
                <Stepper
                  value={pickedQty}
                  onChange={(n) =>
                    setPicks((p) => ({
                      ...p,
                      [it.id]: Math.min(it.qty, Math.max(0, n)),
                    }))
                  }
                />
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
