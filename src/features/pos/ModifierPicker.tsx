import { useState } from 'react';
import type { ModifierGroup, OrderItem, Product } from '../../db/schema';
import { vnd } from '../../domain/money';
import { Stepper } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';

/** Chọn size / topping trước khi thêm món vào đơn. */
export function ModifierPicker({
  product,
  groups,
  onAdd,
  onClose,
}: {
  product: Product;
  groups: ModifierGroup[];
  onAdd: (modifiers: OrderItem['modifiers'], qty: number) => void;
  onClose: () => void;
}) {
  // Nhóm chọn-một mặc định lấy lựa chọn đầu tiên
  const [picked, setPicked] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(groups.map((g) => [g.id, !g.multi && g.options[0] ? [g.options[0].id] : []])),
  );
  const [qty, setQty] = useState(1);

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

  return (
    <Modal
      title={product.name}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <Stepper value={qty} onChange={setQty} min={1} />
          <button className="btn-primary btn-lg min-w-0 flex-1 tabular-nums" onClick={() => onAdd(modifiers, qty)}>
            Thêm · {vnd(price)}
          </button>
        </div>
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
      </div>
    </Modal>
  );
}
