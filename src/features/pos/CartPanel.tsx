import { useState } from 'react';
import { kitchenSend } from '../../cloud/kitchenLink';
import { useCategories, useDiningTables, useProducts, useSettings, useTrainers } from '../../db/hooks';
import { quickNotesForCategory, type Order } from '../../db/schema';
import { buildTicket } from '../../domain/kitchenFeed';
import { vnd } from '../../domain/money';
import { calcTotals, saveOpenOrder } from '../../domain/order';
import { sendToKitchen, type KitchenLine } from '../../domain/table';
import { renderKitchenTicket } from '../../printing/kitchen';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, MoneyInput } from '../../ui/inputs';
import { CustomerPicker } from '../customers/CustomerPicker';
import { CartLine, changeCartLineQty } from './CartLine';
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
  const trainers = useTrainers() ?? [];
  const trainerNameById = new Map(trainers.map((t) => [t.id, t.name]));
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
      if (settings.kitchenScreen) {
        try {
          const msg = buildTicket(order, lines);
          if (msg) kitchenSend(msg);
        } catch {
          // Không để lỗi gửi màn hình bếp làm hỏng thao tác báo bếp
        }
      }
      if (settings.kitchenTicket) {
        setKitchenPrint({ order, lines });
      } else {
        toast('Đã gửi bếp');
        cart.clear();
        onSaved?.();
      }
    } catch (e) {
      toastError(e);
    }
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

      {(settings.modules.tables || settings.modules.debt || settings.businessType === 'gym') && (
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
          {(settings.modules.debt || settings.businessType === 'gym') && (
            <button className="btn-secondary min-w-28 flex-1 justify-start px-3" onClick={() => setPicking(true)}>
              <Icon name="users" size={18} className="shrink-0" />
              <span className="truncate">
                {cart.customerName ?? (settings.businessType === 'gym' ? 'Chọn hội viên' : 'Khách lẻ')}
              </span>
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
        {cart.items.map((it) => {
          const tName = it.trainerId ? trainerNameById.get(it.trainerId) : undefined;
          return (
            <CartLine
              key={it.id}
              item={it}
              extraText={tName ? `PT ${tName}` : undefined}
              onChangeQty={(n) => void changeCartLineQty(it, n, !!(settings.kitchenTicket || settings.kitchenScreen), cart.setQty)}
              onEditNote={() => setNoteFor(it.id)}
            />
          );
        })}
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
          {(settings.kitchenTicket || settings.kitchenScreen) && !empty && !(settings.modules.callNumber && !cart.tableId) && (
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
