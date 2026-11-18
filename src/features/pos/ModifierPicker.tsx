import { useState } from 'react';
import type { ModifierGroup, OrderItem, Product } from '../../db/schema';
import { vnd } from '../../domain/money';
import { Stepper } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { hasQuickNote, toggleQuickNote } from './NoteModal';

/** Chọn size / topping và ghi chú trước khi thêm món vào đơn. */
export function ModifierPicker({
  product,
  groups,
  quickNotes = [],
  onAdd,
  onClose,
}: {
  product: Product;
  groups: ModifierGroup[];
  quickNotes?: string[];
  onAdd: (modifiers: OrderItem['modifiers'], qty: number, note: string) => void;
  onClose: () => void;
}) {
  // Nhóm chọn-một mặc định lấy lựa chọn đầu tiên
  const [picked, setPicked] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(groups.map((g) => [g.id, !g.multi && g.options[0] ? [g.options[0].id] : []])),
  );
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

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
  const submit = () => onAdd(modifiers, qty, note.trim());

  return (
    <Modal
      title={product.name}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <Stepper value={qty} onChange={setQty} min={1} />
          <button type="button" className="btn-primary btn-lg min-w-0 flex-1 tabular-nums" onClick={submit}>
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
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
      </div>
    </Modal>
  );
}
