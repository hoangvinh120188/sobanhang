import { useState } from 'react';
import { useCategories, useDiningTables, useProducts, useSettings } from '../../db/hooks';
import { quickNotesForCategory, type Order, type OrderItem } from '../../db/schema';
import { vnd } from '../../domain/money';
import { calcTotals, lineTotal, saveOpenOrder } from '../../domain/order';
import { sendToKitchen, type KitchenLine } from '../../domain/table';
import { renderKitchenTicket } from '../../printing/kitchen';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, MoneyInput, Stepper } from '../../ui/inputs';
import { CustomerPicker } from '../customers/CustomerPicker';
import { cartDraft, useCart } from './cartStore';
import { NoteModal } from './NoteModal';
import { PrintModal } from './PrintModal';
import { TableActions } from './TableActions';

/** Nội dung đơn đang bán: món, bàn, khách, giảm giá, nút lưu và thanh toán. */
export function CartPanel({ onPay, onSaved, onClose }: { onPay: () => void; onSaved?: () => void; onClose?: () => void }) {
  const settings = useSettings();
  const cart = useCart();
  const tables = useDiningTables() ?? [];
  const products = useProducts() ?? [];
  const categories = useCategories() ?? [];
  const [picking, setPicking] = useState(false);
  const [showTableActions, setShowTableActions] = useState(false);
  const [kitchenPrint, setKitchenPrint] = useState<{ order: Order; lines: KitchenLine[] } | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const noteItem = noteFor ? cart.items.find((i) => i.id === noteFor) : undefined;
  const noteProduct = noteItem ? products.find((p) => p.id === noteItem.productId) : undefined;
  const noteCategory = noteProduct?.categoryId ? categories.find((c) => c.id === noteProduct.categoryId) : undefined;
  const quickNotes = noteItem ? quickNotesForCategory(noteCategory, settings) : [];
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

  const sendKitchen = async () => {
    try {
      const { order, lines } = await sendToKitchen(cartDraft(cart));
      cart.load(order);
      if (lines.length === 0) {
        toast('Không có món mới cần báo bếp');
        return;
      }
      setKitchenPrint({ order, lines });
    } catch (e) {
      toastError(e);
    }
  };

  const changeQty = async (it: OrderItem, nextQty: number) => {
    const sent = it.sentQty ?? 0;
    if (settings.kitchenTicket && nextQty < it.qty && nextQty < sent) {
      const ok = await confirmDialog({
        title: 'Món này đã báo bếp. Vẫn bớt?',
        danger: true,
      });
      if (!ok) return;
    }
    cart.setQty(it.id, nextQty);
  };

  const discard = async () => {
    if (cart.orderId && !cart.dirty) {
      cart.clear();
      return;
    }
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
      <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-stone-200 py-2 pr-2 pl-4">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-stone-900">
          {cart.orderCode ? `Đơn ${cart.orderCode}` : 'Đơn mới'}
        </h2>
        {!empty && (
          <button className="btn-icon" onClick={discard} aria-label="Bỏ đơn">
            <Icon name="trash" size={20} />
          </button>
        )}
        {onClose && (
          <button className="btn-icon" onClick={onClose} aria-label="Đóng">
            <Icon name="x" />
          </button>
        )}
      </div>

      {(settings.modules.tables || settings.modules.debt) && (
        <div className="flex shrink-0 flex-wrap gap-2 px-4 pt-3">
          {settings.modules.tables && (
            <select
              className="input min-w-28 flex-1"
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
            <button className="btn-secondary min-w-28 flex-1 justify-start px-3" onClick={() => setPicking(true)}>
              <Icon name="users" size={18} className="shrink-0" />
              <span className="truncate">{cart.customerName ?? 'Khách lẻ'}</span>
            </button>
          )}
          {settings.modules.tables && !empty && (
            <button
              type="button"
              className={`btn-secondary px-3 whitespace-nowrap ${settings.modules.debt ? 'w-full' : 'shrink-0'}`}
              onClick={() => setShowTableActions(true)}
            >
              <Icon name="table" size={18} />
              <span>Chuyển · Gộp · Tách</span>
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {empty && <Empty>Chưa có món nào. Bấm vào món để thêm.</Empty>}
        {cart.items.map((it) => (
          <div key={it.id} className="min-h-14 border-b border-stone-100 py-2">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{it.name}</span>
                {it.modifiers.length > 0 && (
                  <span className="block text-sm text-stone-500">{it.modifiers.map((m) => m.name).join(', ')}</span>
                )}
                <span className="block text-sm font-medium text-stone-600 tabular-nums">{vnd(lineTotal(it))}</span>
              </div>
              <Stepper value={it.qty} onChange={(n) => void changeQty(it, n)} />
            </div>
            <button
              type="button"
              className={`btn-ghost -ml-2 h-11 min-h-11 max-w-full justify-start px-2 text-sm ${it.note ? 'text-amber-700 hover:text-amber-800' : 'text-stone-600'}`}
              onClick={() => setNoteFor(it.id)}
            >
              <Icon name="edit" size={16} className="shrink-0" />
              <span className="min-w-0 truncate">{it.note || 'Ghi chú'}</span>
            </button>
          </div>
        ))}
        {!empty && (
          <label className="flex items-center gap-3 py-3">
            <span className="flex-1 text-stone-600">Giảm giá</span>
            <MoneyInput value={cart.discount} onChange={cart.setDiscount} className="max-w-36" />
          </label>
        )}
      </div>

      <div className="bottom-bar">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <span className="text-stone-600">Tổng cộng</span>
          <span className="text-[2rem] leading-tight font-semibold text-stone-900 tabular-nums">
            {vnd(totals.total)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="btn-secondary shrink-0 px-3 text-sm whitespace-nowrap sm:text-base"
            disabled={empty}
            onClick={save}
          >
            Lưu đơn
          </button>
          {settings.kitchenTicket && !empty && !(settings.modules.callNumber && !cart.tableId) && (
            <button
              className="btn-secondary shrink-0 px-3 text-sm whitespace-nowrap sm:text-base"
              onClick={sendKitchen}
            >
              Báo bếp
            </button>
          )}
          <button className="btn-primary btn-lg min-w-0 flex-1 px-3 whitespace-nowrap" disabled={empty} onClick={onPay}>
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
      {showTableActions && <TableActions onClose={() => setShowTableActions(false)} onPay={onPay} />}
      {noteItem && (
        <NoteModal
          itemName={noteItem.name}
          qty={noteItem.qty}
          initialNote={noteItem.note ?? ''}
          quickNotes={quickNotes}
          onSave={(note) => cart.setItemNote(noteItem.id, note)}
          onSplit={(note) => cart.splitItemNote(noteItem.id, note)}
          onClose={() => setNoteFor(null)}
        />
      )}
      {kitchenPrint && (
        <PrintModal
          title={`Phiếu bếp · ${kitchenPrint.order.tableName ?? 'Mang đi'}`}
          render={() => renderKitchenTicket(kitchenPrint.order, kitchenPrint.lines, settings)}
          filename={`phieu-bep-${kitchenPrint.order.code}.png`}
          autoPrint={settings.autoPrint ?? 'off'}
          onClose={() => {
            setKitchenPrint(null);
            cart.clear();
            onSaved?.();
          }}
        />
      )}
    </div>
  );
}
