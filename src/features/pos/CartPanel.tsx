import { useState } from 'react';
import { useDiningTables, useSettings } from '../../db/hooks';
import { vnd } from '../../domain/money';
import { calcTotals, lineTotal, saveOpenOrder } from '../../domain/order';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, MoneyInput, Stepper } from '../../ui/inputs';
import { CustomerPicker } from '../customers/CustomerPicker';
import { cartDraft, useCart } from './cartStore';

/** Nội dung đơn đang bán: món, bàn, khách, giảm giá, nút lưu và thanh toán. */
export function CartPanel({ onPay, onSaved }: { onPay: () => void; onSaved?: () => void }) {
  const settings = useSettings();
  const cart = useCart();
  const tables = useDiningTables() ?? [];
  const [picking, setPicking] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const totals = calcTotals(cart.items, cart.discount);
  const empty = cart.items.length === 0;

  const save = async () => {
    try {
      const o = await saveOpenOrder(cartDraft(cart));
      cart.clear();
      toast(`Đã lưu đơn ${o.tableName ?? o.code}`);
      onSaved?.();
    } catch (e) {
      toastError(e);
    }
  };

  const discard = async () => {
    const ok = await confirmDialog({
      title: cart.orderId ? 'Đóng đơn này?' : 'Xóa hết món trong đơn?',
      message: cart.orderId ? 'Các thay đổi chưa lưu sẽ mất. Đơn chờ vẫn còn trong danh sách.' : undefined,
      okText: cart.orderId ? 'Đóng' : 'Xóa',
      danger: !cart.orderId,
    });
    if (ok) cart.clear();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 px-4 pt-3">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">
          {cart.orderCode ? `Đơn ${cart.orderCode}` : 'Đơn mới'}
        </h2>
        {!empty && (
          <button className="btn-icon" onClick={discard} aria-label="Bỏ đơn">
            <Icon name="trash" size={20} />
          </button>
        )}
      </div>

      {(settings.modules.tables || settings.modules.debt) && (
        <div className="flex gap-2 px-4 pt-2">
          {settings.modules.tables && (
            <select
              className="input min-w-0 flex-1"
              aria-label="Bàn"
              value={cart.tableId ?? ''}
              onChange={(e) => {
                const t = tables.find((x) => x.id === e.target.value);
                cart.setTable(t ? { id: t.id, name: t.name } : undefined);
              }}
            >
              <option value="">Mang đi</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {settings.modules.debt && (
            <button className="btn-outline min-w-0 flex-1 justify-start px-3" onClick={() => setPicking(true)}>
              <Icon name="users" size={18} className="shrink-0" />
              <span className="truncate">{cart.customerName ?? 'Khách lẻ'}</span>
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {empty && <Empty>Chưa có món nào. Bấm vào món để thêm.</Empty>}
        {cart.items.map((it) => (
          <div key={it.id} className="border-b border-stone-100 py-2">
            <div className="flex items-center gap-2">
              <button className="min-w-0 flex-1 text-left" onClick={() => setNoteFor(noteFor === it.id ? null : it.id)}>
                <span className="block font-semibold">{it.name}</span>
                {it.modifiers.length > 0 && (
                  <span className="block text-sm text-stone-500">{it.modifiers.map((m) => m.name).join(', ')}</span>
                )}
                {it.note && noteFor !== it.id && <span className="block text-sm text-amber-700">“{it.note}”</span>}
                <span className="block text-sm font-medium text-stone-700 tabular-nums">{vnd(lineTotal(it))}</span>
              </button>
              <Stepper value={it.qty} onChange={(n) => cart.setQty(it.id, n)} />
            </div>
            {noteFor === it.id && (
              <input
                className="input mt-2"
                autoFocus
                placeholder="Ghi chú: ít đá, không hành..."
                value={it.note ?? ''}
                onChange={(e) => cart.setItemNote(it.id, e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setNoteFor(null)}
              />
            )}
          </div>
        ))}
        {!empty && (
          <label className="flex items-center gap-3 py-3">
            <span className="flex-1 text-stone-600">Giảm giá</span>
            <MoneyInput value={cart.discount} onChange={cart.setDiscount} className="max-w-36" />
          </label>
        )}
      </div>

      <div className="pb-safe border-t border-stone-200 p-3">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <span className="text-stone-600">Tổng cộng</span>
          <span className="text-2xl font-semibold tabular-nums">{vnd(totals.total)}</span>
        </div>
        <div className="flex gap-2">
          <button className="btn-soft px-3" disabled={empty} onClick={save}>
            Lưu đơn
          </button>
          <button className="btn-primary min-h-14 flex-1 text-lg" disabled={empty} onClick={onPay}>
            Thanh toán
          </button>
        </div>
      </div>

      {picking && (
        <CustomerPicker
          onClose={() => setPicking(false)}
          onPick={(c) => {
            cart.setCustomer({ id: c.id, name: c.name });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
