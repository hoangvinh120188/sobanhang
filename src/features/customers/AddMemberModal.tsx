import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProducts, useSettings, useTrainers } from '../../db/hooks';
import { db, type Customer, type Order, type PaymentMethod, type Product } from '../../db/schema';
import { calcPlanEndDay, fmtDay, isDayPlan, planPrice } from '../../domain/membership';
import { vnd } from '../../domain/money';
import { calcTotals, nextCode, payOrder } from '../../domain/order';
import { dayKey, uid } from '../../domain/util';
import { orderQrPayload } from '../../printing/receipt';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Field } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner, useNeedsShiftForGym } from '../../ui/NeedShiftBanner';
import { buildPlanOrderItem } from '../frontdesk/frontdesk';
import { CashPaymentSection, PaymentMethodTabs, TransferPaymentSection } from '../pos/PaymentSections';
import { createCustomer } from './CustomerPicker';

function planSummaryText(p: Product): string {
  if (!p.plan) return '';
  if (isDayPlan(p.plan)) return `${p.plan.days} ngày`;
  const parts: string[] = [];
  if (p.plan.sessions !== undefined) parts.push(`${p.plan.sessions} buổi`);
  parts.push(`${p.plan.months} tháng`);
  if (p.plan.pt) parts.push('Gói PT');
  return parts.join(' · ');
}

/** Thêm hội viên mới, có thể chọn luôn gói hội viên kèm ngày bắt đầu & kết thúc và thu tiền ngay. */
export function AddMemberModal({
  initialQuery = '',
  onCreated,
  onClose,
}: {
  initialQuery?: string;
  onCreated: (customer: Customer, order?: Order) => void;
  onClose: () => void;
}) {
  const settings = useSettings();
  const navigate = useNavigate();
  const products = useProducts() ?? [];
  const trainers = useTrainers() ?? [];
  const activeTrainers = useMemo(() => trainers.filter((t) => t.active), [trainers]);
  const planProducts = useMemo(() => products.filter((p) => !!p.plan), [products]);
  const levels = settings.memberLevels ?? [];
  const today = dayKey(Date.now());

  const looksLikePhone = /^\d{8,11}$/.test(initialQuery.replace(/\s+/g, ''));
  const [name, setName] = useState(looksLikePhone ? '' : initialQuery);
  const [phone, setPhone] = useState(looksLikePhone ? initialQuery.replace(/\s+/g, '') : '');
  const [level, setLevel] = useState(levels[0] ?? '');
  const [birthday, setBirthday] = useState('');
  const [planId, setPlanId] = useState('');
  const [startDay, setStartDay] = useState(today);
  const [trainerId, setTrainerId] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [received, setReceived] = useState(0);
  const [qr, setQr] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedProduct = useMemo(
    () => (planId ? planProducts.find((p) => p.id === planId) : undefined),
    [planId, planProducts],
  );
  const selectedPlan = selectedProduct?.plan;

  const validStartDay = /^\d{4}-\d{2}-\d{2}$/.test(startDay) ? startDay : today;
  const endDay = selectedPlan ? calcPlanEndDay(validStartDay, selectedPlan, 1) : '';

  const draftItem = useMemo(() => {
    if (!selectedProduct) return null;
    return {
      id: uid(),
      ...buildPlanOrderItem(selectedProduct, level || undefined, trainerId),
    };
  }, [selectedProduct, level, trainerId]);

  const total = draftItem ? calcTotals([draftItem], 0).total : 0;
  const methods: PaymentMethod[] = settings.modules.debt ? ['cash', 'transfer', 'debt'] : ['cash', 'transfer'];
  const needsShift = useNeedsShiftForGym();
  const blockedByShift = needsShift && !!selectedProduct && method !== 'debt';

  useEffect(() => {
    if (!selectedProduct || method !== 'transfer' || total <= 0) {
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
  }, [selectedProduct, method, total, settings]);

  const save = async () => {
    if (!name.trim()) return toast('Chưa nhập tên hội viên', 'error');
    if (busy) return;
    setBusy(true);
    let created: Customer | undefined;
    try {
      created = await createCustomer(name, phone, {
        level: level || undefined,
        birthday: birthday || undefined,
      });

      if (selectedProduct && draftItem) {
        const order = await payOrder(
          {
            items: [draftItem],
            discount: 0,
            customerId: created.id,
            customerName: created.name,
          },
          {
            method,
            cashReceived: method === 'cash' && received >= total ? received : undefined,
          },
          { startDay: validStartDay },
        );
        toast(`Đã thêm ${created.name} · ${selectedProduct.name}`);
        onCreated(created, order);
      } else {
        toast(`Đã thêm hội viên ${created.name}`);
        onCreated(created);
      }
    } catch (e) {
      if (created) {
        await db.customers.delete(created.id).catch(() => undefined);
      }
      toastError(e);
      setBusy(false);
    }
  };

  const submitLabel = selectedProduct
    ? method === 'debt'
      ? `Lưu & ghi nợ · ${vnd(total)}`
      : `Lưu & thu · ${vnd(total)}`
    : 'Lưu';

  return (
    <Modal
      title="Thêm hội viên"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <NeedShiftBanner show={blockedByShift} />
          <button
            type="button"
            className="btn-primary btn-lg w-full tabular-nums"
            disabled={busy || blockedByShift}
            onClick={() => void save()}
          >
            {submitLabel}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <Field label="Tên hội viên">
            <input
              className="input"
              autoFocus={!looksLikePhone}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Số điện thoại (không bắt buộc)">
            <input
              className="input"
              inputMode="tel"
              autoFocus={looksLikePhone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <div className={levels.length > 0 ? 'grid grid-cols-2 gap-3' : ''}>
            {levels.length > 0 && (
              <Field label="Cấp độ">
                <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
                  <option value="">Không có</option>
                  {levels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Ngày sinh (tuỳ chọn)">
              <input
                type="date"
                className="input"
                max={today}
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
              />
            </Field>
          </div>
        </div>

        <div className="border-t border-stone-200 pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="label mb-0">Gói hội viên</span>
            {planProducts.length > 0 && selectedProduct && (
              <button
                type="button"
                className="text-xs font-medium text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline"
                onClick={() => setPlanId('')}
              >
                Bỏ chọn gói
              </button>
            )}
          </div>

          {planProducts.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-600">
              <p>Chưa có gói hội viên nào.</p>
              <button
                type="button"
                className="btn-secondary mt-2 min-h-11 w-full text-sm"
                onClick={() => {
                  onClose();
                  navigate('/products?tab=plans');
                }}
              >
                <Icon name="plus" size={18} />
                <span>Tạo gói hội viên</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-pressed={planId === ''}
                onClick={() => setPlanId('')}
                className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm transition-colors duration-150 ${
                  planId === ''
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="font-medium">Chưa chọn gói (chỉ tạo hồ sơ)</span>
                {planId === '' && <Icon name="check" size={16} className="shrink-0" />}
              </button>

              {planProducts.map((p) => {
                const active = p.id === planId;
                const price = planPrice(p, level || undefined);
                const sub = planSummaryText(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPlanId(p.id)}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-3 py-2 text-left transition-colors duration-150 ${
                      active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white hover:bg-stone-50'
                    }`}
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
          )}
        </div>

        {selectedProduct && selectedPlan && (
          <div className="flex flex-col gap-4 border-t border-stone-200 pt-4">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ngày bắt đầu">
                  <input
                    type="date"
                    className="input bg-white"
                    value={validStartDay}
                    onChange={(e) => e.target.value && setStartDay(e.target.value)}
                  />
                </Field>
                <div>
                  <span className="label">Ngày kết thúc</span>
                  <div className="flex min-h-12 items-center rounded-xl border border-brand-200 bg-white px-3 text-base font-semibold text-brand-800 tabular-nums">
                    {fmtDay(endDay)}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs font-medium text-brand-800 tabular-nums">
                Hiệu lực: {fmtDay(validStartDay)} → {fmtDay(endDay)}
                {selectedPlan.sessions !== undefined ? ` · ${selectedPlan.sessions} buổi` : ''}
              </p>
            </div>

            {selectedPlan.pt && (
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

            <div>
              <span className="label">Thanh toán</span>
              <PaymentMethodTabs methods={methods} method={method} onChange={setMethod} />
            </div>

            {method === 'cash' && <CashPaymentSection total={total} received={received} onChange={setReceived} />}

            {method === 'transfer' && <TransferPaymentSection qr={qr} orderCode={previewCode} settings={settings} />}

            {method === 'debt' && (
              <p className="text-sm text-stone-600 tabular-nums">
                Ghi nợ cho hội viên mới: <span className="font-medium text-stone-900">{vnd(total)}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
