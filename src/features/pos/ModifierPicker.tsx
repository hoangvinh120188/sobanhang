import { useState } from 'react';
import { useSettings } from '../../db/hooks';
import type { ModifierGroup, OrderItem, Product } from '../../db/schema';
import { vnd } from '../../domain/money';
import { lineTotal } from '../../domain/order';
import { Stepper } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { CartLine, changeCartLineQty } from './CartLine';
import { useCart } from './cartStore';
import { hasQuickNote, toggleQuickNote } from './NoteModal';

/** Chọn size / topping và ghi chú để thêm một hoặc nhiều ly vào đơn. */
export function ModifierPicker({
  product,
  groups,
  quickNotes = [],
  onClose,
}: {
  product: Product;
  groups: ModifierGroup[];
  quickNotes?: string[];
  onClose: () => void;
}) {
  const settings = useSettings();
  const cart = useCart();

  // Nhóm chọn-một mặc định lấy lựa chọn đầu tiên
  const [picked, setPicked] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(groups.map((g) => [g.id, !g.multi && g.options[0] ? [g.options[0].id] : []])),
  );
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [hasCartAction, setHasCartAction] = useState(false);

  const toggle = (g: ModifierGroup, optionId: string) =>
    setPicked((p) => {
      const cur = p[g.id] ?? [];
      if (!g.multi) return { ...p, [g.id]: [optionId] };
      return { ...p, [g.id]: cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId] };
    });

  const modifiers = groups.flatMap((g) =>
    g.options.filter((o) => picked[g.id]?.includes(o.id)).map((o) => ({ name: o.name, price: o.price })),
  );
  const price = (product.price + modifiers.reduce((s, m) => s + m.price, 0)) * qty;

  const productLines = cart.items.filter((it) => it.productId === product.id);
  const selectedCount = productLines.reduce((s, it) => s + it.qty, 0);
  const selectedTotal = productLines.reduce((s, it) => s + lineTotal(it), 0);

  const addCurrent = () => {
    cart.add(product, modifiers, qty, note.trim());
    setNote('');
    setQty(1);
    setHasCartAction(true);
  };

  const handleLineQty = async (item: OrderItem, nextQty: number) => {
    await changeCartLineQty(item, nextQty, settings.kitchenTicket, (id, next) => {
      cart.setQty(id, next);
      setHasCartAction(true);
    });
  };

  const done = () => {
    if (!hasCartAction) {
      cart.add(product, modifiers, qty, note.trim());
    }
    onClose();
  };

  return (
    <Modal
      title={product.name}
      onClose={onClose}
      footer={
        <button type="button" className="btn-primary btn-lg w-full tabular-nums" onClick={done}>
          {/* Chưa thêm lần nào: nút lớn thêm 1 lần rồi đóng (như cũ), ghi rõ để khỏi tưởng chỉ đóng hộp */}
          {hasCartAction ? `Xong · ${selectedCount} ly · ${vnd(selectedTotal)}` : `Thêm · ${vnd(price)}`}
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <div key={g.id}>
            <div className="label">
              {g.name} {g.multi && <span className="font-normal">(chọn nhiều)</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => {
                const on = picked[g.id]?.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={on}
                    className={`chip min-h-11 ${on ? 'chip-on' : ''}`}
                    onClick={() => toggle(g, o.id)}
                  >
                    {o.name}
                    {o.price > 0 && <span className="ml-1 opacity-80">+{vnd(o.price)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div>
          <div className="label">Ghi chú</div>
          {quickNotes.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {quickNotes.map((q) => {
                const on = hasQuickNote(note, q);
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={on}
                    className={`chip min-h-11 ${on ? 'chip-on' : ''}`}
                    onClick={() => setNote((cur) => toggleQuickNote(cur, q))}
                  >
                    {q}
                  </button>
                );
              })}
            </div>
          )}
          <input
            className="input"
            placeholder="Ghi chú khác"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCurrent();
              }
            }}
          />
        </div>
        <div className="flex items-center gap-3">
          <Stepper value={qty} onChange={setQty} min={1} />
          <button type="button" className="btn-secondary min-w-0 flex-1 px-3 tabular-nums" onClick={addCurrent}>
            Thêm, chọn tiếp
          </button>
        </div>
        {productLines.length > 0 && (
          <div className="border-t border-stone-200 pt-4">
            <div className="label tabular-nums">Đã chọn · {selectedCount} ly</div>
            <div>
              {productLines.map((it) => (
                <CartLine key={it.id} item={it} hideName onChangeQty={(n) => void handleLineQty(it, n)} />
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
