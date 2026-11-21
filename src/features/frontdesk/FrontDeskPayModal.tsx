import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { useSettings, useTrainers } from '../../db/hooks';
import type { Customer, Membership, Order, OrderItem, PaymentMethod, Product } from '../../db/schema';
import { calcPlanEndDay, fmtDay, isDayPlan, planPrice, renewalStart } from '../../domain/membership';
import { vnd } from '../../domain/money';
import { calcTotals, nextCode, payOrder } from '../../domain/order';
import { dayKey, uid } from '../../domain/util';
import { orderQrPayload } from '../../printing/receipt';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner, useNeedsShiftForGym } from '../../ui/NeedShiftBanner';
import { CashPaymentSection, PaymentMethodTabs, TransferPaymentSection } from '../pos/PaymentSections';
import { buildPlanOrderItem, pickDefaultLevel } from './frontdesk';

/** Màn thu tiền gọn ngay tại quầy Lễ tân (dùng chung payOrder, VietQR và mẫu thu tiền hiện có). */
export function FrontDeskPayModal({
  mode,
  customer,
  products,
  memberships,
  onClose,
  onPaid,
}: {
  mode: 'day' | 'plan';
  customer: Customer;
  products: Product[];
  memberships: readonly Membership[];
  onClose: () => void;
  onPaid: (order: Order) => void;
}) {
  const settings = useSettings();
  const trainers = useTrainers() ?? [];
  const activeTrainers = useMemo(() => trainers.filter((t) => t.active), [trainers]);
  const memberLevels = settings.memberLevels ?? [];
  const [productId, setProductId] = useState(() => products[0]?.id ?? '');
  const [level, setLevel] = useState<string | undefined>(() => pickDefaultLevel(customer, memberLevels));
  const [trainerId, setTrainerId] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [received, setReceived] = useState(0);
  const [qr, setQr] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [busy, setBusy] = useState(false);
  const needsShift = useNeedsShiftForGym();
  const blockedByShift = needsShift && method !== 'debt';

  const selectedProduct = products.find((p) => p.id === productId) ?? products[0];
  const today = dayKey(Date.now());
  const draftItem = useMemo<OrderItem | null>(() => {
    if (!selectedProduct) return null;
    return {
      id: uid(),
      ...buildPlanOrderItem(selectedProduct, level, trainerId),
    };
  }, [selectedProduct, level, trainerId]);

  const total = draftItem ? calcTotals([draftItem], 0).total : 0;
  const methods: PaymentMethod[] = settings.modules.debt ? ['cash', 'transfer', 'debt'] : ['cash', 'transfer'];

  useEffect(() => {
    if (method !== 'transfer' || total <= 0) {
      setQr('');
      setPreviewCode('');
      return;
    }
    let alive = true;
    (async () => {
      try {
        const { code } = await nextCode(Date.now());
        const payload = orderQrPayload({ total, code }, settings);
        const url = payload ? await QRCode.toDataURL(payload, { width: 560, margin: 1 }) : '';
        if (alive) {
          setPreviewCode(code);
          setQr(url);
        }
      } catch (e) {
        if (alive) toastError(e);
      }
    })();
    return () => {
      alive = false;
    };
  }, [method, total, settings]);

  if (!selectedProduct || !draftItem) return null;

  const plan = selectedProduct.plan;
  const previewStart = plan ? renewalStart(memberships, plan, today) : today;
  const previewEnd = plan ? calcPlanEndDay(previewStart, plan, 1) : today;

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const order = await payOrder(
        {
          items: [draftItem],
          discount: 0,
          customerId: customer.id,
          customerName: customer.name,
        },
        {
          method,
          cashReceived: method === 'cash' && received >= total ? received : undefined,
        },
      );
      toast(mode === 'day' ? 'Đã thu vé ngày' : 'Đã thu tiền gói tập');
      onPaid(order);
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={mode === 'day' ? `Thu vé ngày · ${customer.name}` : `Đóng tiền gói · ${customer.name}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <NeedShiftBanner show={blockedByShift} />
          <button
            type="button"
            className="btn-primary btn-lg w-full tabular-nums"
            disabled={busy || blockedByShift}
            onClick={confirm}
          >
            {method === 'debt' ? `Ghi nợ · ${vnd(total)}` : `Đã thu · ${vnd(total)}`}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {products.length > 1 || mode === 'plan' ? (
          <div>
            <span className="label">{mode === 'day' ? 'Chọn vé ngày' : 'Chọn gói tập'}</span>
            <div className="flex flex-col gap-2">
              {products.map((p) => {
                const active = p.id === selectedProduct.id;
                const price = planPrice(p, level);
                const sub =
                  p.plan && isDayPlan(p.plan)
                    ? `${p.plan.days} ngày`
                    : p.plan
                      ? `${p.plan.sessions !== undefined ? `${p.plan.sessions} buổi · ` : ''}${p.plan.months} tháng${p.plan.pt ? ' · Gói PT' : ''}`
                      : '';
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setProductId(p.id)}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-3 py-2 text-left transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white hover:bg-stone-50'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-medium text-stone-900">
                        <span className="truncate">{p.name}</span>
                        {active && <Icon name="check" size={16} className="shrink-0 text-brand-700" />}
                      </span>
                      {sub && <span className="block text-xs text-stone-500">{sub}</span>}
                    </span>
                    <span className="shrink-0 font-semibold text-stone-900 tabular-nums">{vnd(price)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5">
            <div className="font-medium text-stone-900">{selectedProduct.name}</div>
            <div className="text-xs text-stone-600 tabular-nums">Hiệu lực hôm nay ({fmtDay(today)})</div>
          </div>
        )}

        {memberLevels.length > 0 && (
          <div>
            <span className="label">Cấp độ</span>
            <div className="flex flex-wrap gap-2">
              {memberLevels.map((lvl) => {
                const active = level === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLevel(lvl)}
                    className={`chip min-h-11 max-w-full tabular-nums ${active ? 'chip-on' : ''}`}
                  >
                    <span className="truncate">{lvl}</span>
                    <span className="ml-1.5 font-semibold">· {vnd(planPrice(selectedProduct, lvl))}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {plan?.pt && (
          <div>
            <span className="label">PT phụ trách</span>
            {activeTrainers.length === 0 ? (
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
                {activeTrainers.map((t) => (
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

        {plan && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2.5 text-sm tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-600">Ngày bắt đầu</span>
              <span className="font-semibold text-stone-900">{fmtDay(previewStart)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-stone-600">Ngày kết thúc</span>
              <span className="font-semibold text-brand-800">{fmtDay(previewEnd)}</span>
            </div>
          </div>
        )}

        <div className="border-t border-stone-100 pt-3 text-center">
          <div className="text-sm text-stone-500">Số tiền thu</div>
          <div className="text-4xl leading-tight font-semibold text-brand-700 tabular-nums">{vnd(total)}</div>
        </div>

        <PaymentMethodTabs methods={methods} method={method} onChange={setMethod} />

        {method === 'cash' && <CashPaymentSection total={total} received={received} onChange={setReceived} />}

        {method === 'transfer' && <TransferPaymentSection qr={qr} orderCode={previewCode} settings={settings} />}

        {method === 'debt' && (
          <p className="text-sm text-stone-600 tabular-nums">
            Đang nợ {vnd(customer.debt)} → sau đơn này:{' '}
            <span className="font-medium text-stone-900">{vnd(customer.debt + total)}</span>
          </p>
        )}
      </div>
    </Modal>
  );
}
