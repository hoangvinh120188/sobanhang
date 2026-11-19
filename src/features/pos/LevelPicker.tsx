import { useState } from 'react';
import type { Product, Trainer } from '../../db/schema';
import { planPrice } from '../../domain/membership';
import { vnd } from '../../domain/money';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { useCart } from './cartStore';

/** Hộp chọn cấp độ và PT phụ trách (nếu là gói PT) khi bán gói tập. */
export function LevelPicker({
  product,
  levels,
  trainers = [],
  memberName,
  memberLevel,
  onClose,
}: {
  product: Product;
  levels: string[];
  trainers?: Trainer[];
  memberName?: string;
  memberLevel?: string;
  onClose: () => void;
}) {
  const hasLevels = levels.length > 0;
  const isPt = !!product.plan?.pt;
  const defaultLevel = hasLevels
    ? memberLevel && levels.includes(memberLevel)
      ? memberLevel
      : levels[0]
    : undefined;
  const [picked, setPicked] = useState<string | undefined>(defaultLevel);
  const [trainerId, setTrainerId] = useState('');
  const selectedPrice = planPrice(product, picked);

  const confirm = () => {
    useCart.getState().add(product, [], 1, undefined, {
      name: picked ? `${product.name} · ${picked}` : product.name,
      price: selectedPrice,
      ...(picked ? { level: picked } : {}),
      ...(isPt && trainerId ? { trainerId } : {}),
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
      <div className="flex flex-col gap-4">
        {product.plan && (
          <p className="text-sm text-stone-600">
            {product.plan.days && product.plan.days > 0
              ? `${product.plan.days} ngày`
              : `${product.plan.sessions !== undefined ? `${product.plan.sessions} buổi · ` : ''}${product.plan.months} tháng${isPt ? ' · Gói PT' : ''}`}
          </p>
        )}
        {hasLevels && (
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
        )}
        {isPt && (
          <div>
            <span className="label">PT phụ trách</span>
            {trainers.length === 0 ? (
              <p className="text-sm text-stone-500">Chưa có huấn luyện viên đang làm.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={trainerId === ''}
                  onClick={() => setTrainerId('')}
                  className={`chip min-h-11 ${trainerId === '' ? 'chip-on' : ''}`}
                >
                  Chưa chọn
                </button>
                {trainers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={trainerId === t.id}
                    onClick={() => setTrainerId(t.id)}
                    className={`chip min-h-11 ${trainerId === t.id ? 'chip-on' : ''}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
