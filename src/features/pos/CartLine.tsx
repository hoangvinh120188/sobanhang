import type { OrderItem } from '../../db/schema';
import { vnd } from '../../domain/money';
import { lineTotal } from '../../domain/order';
import { confirmDialog } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Stepper } from '../../ui/inputs';

/** Hỏi xác nhận nếu giảm số lượng xuống dưới số đã báo bếp, rồi cập nhật giỏ. */
export async function changeCartLineQty(
  item: OrderItem,
  nextQty: number,
  kitchenTicket: boolean | undefined,
  setQty: (itemId: string, qty: number) => void,
) {
  const sent = item.sentQty ?? 0;
  if (kitchenTicket && nextQty < item.qty && nextQty < sent) {
    const ok = await confirmDialog({
      title: 'Món này đã báo bếp. Vẫn bớt?',
      danger: true,
    });
    if (!ok) return;
  }
  setQty(item.id, nextQty);
}

/** Một dòng món trong giỏ hàng (dùng ở đơn hàng và hộp chọn nhiều ly). */
export function CartLine({
  item,
  hideName = false,
  extraText,
  onChangeQty,
  onEditNote,
}: {
  item: OrderItem;
  hideName?: boolean;
  extraText?: string;
  onChangeQty: (nextQty: number) => void;
  onEditNote?: () => void;
}) {
  const modsText = item.modifiers.map((m) => m.name).join(', ');
  const primaryText = hideName ? modsText || item.name : item.name;
  const secondaryText = hideName ? undefined : [modsText, extraText].filter(Boolean).join(' · ') || undefined;

  return (
    <div className="min-h-14 border-b border-stone-100 py-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <span className="block font-medium text-stone-900">{primaryText}</span>
          {secondaryText && <span className="block text-sm text-stone-500">{secondaryText}</span>}
          <span className="block text-sm font-medium text-stone-600 tabular-nums">{vnd(lineTotal(item))}</span>
        </div>
        <Stepper value={item.qty} onChange={onChangeQty} />
      </div>
      {onEditNote ? (
        <button
          type="button"
          className={`btn-ghost -ml-2 h-11 min-h-11 max-w-full justify-start px-2 text-sm ${item.note ? 'text-amber-700 hover:text-amber-800' : 'text-stone-600'}`}
          onClick={onEditNote}
        >
          <Icon name="edit" size={16} className="shrink-0" />
          <span className="min-w-0 truncate">{item.note || 'Ghi chú'}</span>
        </button>
      ) : (
        item.note && <span className="mt-1 block text-sm break-words text-amber-700">{item.note}</span>
      )}
    </div>
  );
}
