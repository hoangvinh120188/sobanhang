import { useState } from 'react';
import type { Product } from '../../db/schema';
import { planPrice } from '../../domain/membership';
import { vnd } from '../../domain/money';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { useCart } from './cartStore';

/** Hộp chọn cấp độ khi bán gói tập của phòng gym có chia cấp. */
export function LevelPicker({
  product,
  levels,
  memberName,
  memberLevel,
  onClose,
}: {
  product: Product;
  levels: string[];
  memberName?: string;
  memberLevel?: string;
  onClose: () => void;
}) {
  const defaultLevel = memberLevel && levels.includes(memberLevel) ? memberLevel : levels[0];
  const [picked, setPicked] = useState(defaultLevel);
  const selectedPrice = planPrice(product, picked);

  const confirm = () => {
    useCart.getState().add(product, [], 1, undefined, {
      name: `${product.name} · ${picked}`,
      price: selectedPrice,
      level: picked,
    });
    onClose();
  };

  return (
    <Modal
      title={product.name}
      onClose={onClose}
      footer={
        <button type="button" className="btn-primary btn-lg w-full tabular-nums" onClick={confirm}>
          Thêm · {vnd(selectedPrice)}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        {product.plan && (
          <p className="text-sm text-stone-600">
            {product.plan.days && product.plan.days > 0
              ? `${product.plan.days} ngày`
              : `${product.plan.sessions !== undefined ? `${product.plan.sessions} buổi · ` : ''}${product.plan.months} tháng`}
          </p>
        )}
        <div className="flex flex-col gap-2">
          {levels.map((lvl) => {
            const active = picked === lvl;
            const price = planPrice(product, lvl);
            const isMemberLevel = memberLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={active}
                onClick={() => setPicked(lvl)}
                className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white hover:bg-stone-50'}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium text-stone-900">
                    <span className="truncate">{lvl}</span>
                    {active && <Icon name="check" size={18} className="shrink-0 text-brand-700" />}
                  </span>
                  {isMemberLevel && memberName && (
                    <span className="block truncate text-xs text-brand-700">Cấp của {memberName}</span>
                  )}
                </span>
                <span className="shrink-0 text-base font-semibold text-stone-900 tabular-nums">{vnd(price)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
