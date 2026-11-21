import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { kitchenSend } from '../../cloud/kitchenLink';
import { useProducts, useSettings, useTrainers } from '../../db/hooks';
import { db, type Order, type PaymentMethod } from '../../db/schema';
import { buildTicket } from '../../domain/kitchenFeed';
import { isDayPlan } from '../../domain/membership';
import { vnd } from '../../domain/money';
import { calcTotals, payOrder, saveOpenOrder } from '../../domain/order';
import { kitchenLines } from '../../domain/table';
import { orderQrPayload } from '../../printing/receipt';
import { toast, toastError } from '../../ui/dialogs';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner, useNeedsShiftForGym } from '../../ui/NeedShiftBanner';
import { CustomerPicker } from '../customers/CustomerPicker';
import { cartDraft, useCart } from './cartStore';
import { CashPaymentSection, PaymentMethodTabs, TransferPaymentSection } from './PaymentSections';

export function PayModal({ onClose, onPaid }: { onClose: () => void; onPaid: (o: Order) => void }) {
  const settings = useSettings();
  const products = useProducts() ?? [];
  const trainers = useTrainers() ?? [];
  const activeTrainers = trainers.filter((t) => t.active);
  const cart = useCart();
  const { total } = calcTotals(cart.items, cart.discount);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [received, setReceived] = useState(0);
  const [qr, setQr] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const isGym = settings.businessType === 'gym';
  const needsShift = useNeedsShiftForGym();
  const blockedByShift = needsShift && method !== 'debt';
  const hasPlan = cart.items.some((it) => !!products.find((p) => p.id === it.productId)?.plan);
  const ptItems = cart.items.filter((it) => !!products.find((p) => p.id === it.productId)?.plan?.pt);
  const needsMemberInCart = cart.items.some((it) => {
    const p = products.find((x) => x.id === it.productId);
    return !!p?.plan && !isDayPlan(p.plan);
  });
  const customer = useLiveQuery(
    async () => (cart.customerId ? ((await db.customers.get(cart.customerId)) ?? null) : null),
    [cart.customerId],
  );

  const methods: PaymentMethod[] = settings.modules.debt ? ['cash', 'transfer', 'debt'] : ['cash', 'transfer'];
  const orderCode = cart.orderCode;

  // Chuyển khoản cần mã đơn để ghi vào nội dung, nên lưu đơn thành đơn chờ trước khi hiện QR.
  useEffect(() => {
    if (method !== 'transfer' || total <= 0) return;
    let alive = true;
    (async () => {
      try {
        let code = orderCode;
        if (!code) {
          const saved = await saveOpenOrder(cartDraft(useCart.getState()));
          useCart.getState().markSaved(saved);
          code = saved.code;
        }
        const payload = orderQrPayload({ total, code }, settings);
        const url = payload ? await QRCode.toDataURL(payload, { width: 560, margin: 1 }) : '';
        if (alive) setQr(url);
      } catch (e) {
        toastError(e);
      }
    })();
    return () => {
      alive = false;
    };
  }, [method, total, orderCode, settings]);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const draft = cartDraft(useCart.getState());
      const prods = await db.products.bulkGet(draft.items.map((it) => it.productId));
      const needsMember = prods.some((p) => !!p?.plan && !isDayPlan(p.plan));
      if (needsMember && !draft.customerId) {
        toast('Chọn hội viên cho gói tập', 'error');
        setBusy(false);
        setPicking(true);
        return;
      }
      if (method === 'debt' && !draft.customerId) {
        setBusy(false);
        setPicking(true);
        return;
      }
      const prev =
        settings.kitchenScreen && draft.id
          ? await db.orders.get(draft.id).then((o) => o?.items ?? [], () => [])
          : [];
      const order = await payOrder(
        draft,
        {
          method,
          cashReceived: received >= total ? received : undefined,
        },
        { serving: !!settings.modules.callNumber && !draft.tableId },
      );
      if (settings.kitchenScreen) {
        try {
          const msg = buildTicket(order, kitchenLines(prev, order.items));
          if (msg) kitchenSend(msg);
        } catch {
          // Không để lỗi gửi màn hình bếp làm hỏng việc thanh toán
        }
      }
      cart.clear();
      onPaid(order);
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  const confirmText =
    method === 'cash'
      ? 'Đã nhận tiền mặt'
      : method === 'transfer'
        ? 'Đã nhận chuyển khoản'
        : isGym
          ? 'Ghi nợ cho hội viên'
          : 'Ghi nợ cho khách';

  return (
    <>
      <Modal
        title="Thanh toán"
        onClose={onClose}
        footer={
          <div className="flex flex-col gap-2">
            <NeedShiftBanner show={blockedByShift} />
            <button className="btn-primary btn-lg w-full" disabled={busy || blockedByShift} onClick={confirm}>
              {confirmText}
            </button>
          </div>
        }
      >
        <div className="text-center">
          <div className="text-sm text-stone-500">Khách cần trả</div>
          <div className="text-[2.5rem] leading-tight font-semibold text-brand-700 tabular-nums">{vnd(total)}</div>
        </div>

        <div className="mt-4">
          <PaymentMethodTabs methods={methods} method={method} onChange={setMethod} />
        </div>

        {method === 'cash' && <CashPaymentSection total={total} received={received} onChange={setReceived} />}

        {method === 'transfer' && <TransferPaymentSection qr={qr} orderCode={orderCode} settings={settings} />}

        {(hasPlan || method === 'debt') && (
          <div className="mt-4">
            <span className="label">{isGym || hasPlan ? 'Hội viên' : 'Khách ghi nợ'}</span>
            <button className="btn-secondary w-full justify-between" onClick={() => setPicking(true)}>
              <span className="min-w-0 truncate">
                {cart.customerName ??
                  (needsMemberInCart || method === 'debt'
                    ? isGym || hasPlan
                      ? 'Chọn hội viên'
                      : 'Chọn khách hàng'
                    : 'Khách vãng lai (hoặc chọn hội viên)')}
              </span>
              <span className="shrink-0 text-sm text-stone-500">{cart.customerName ? 'Đổi' : 'Chọn'}</span>
            </button>
            {method === 'debt' && customer && (
              <p className="mt-2 text-sm text-stone-600">
                Đang nợ {vnd(customer.debt)} → sau đơn này:{' '}
                <span className="font-medium text-stone-900 tabular-nums">{vnd(customer.debt + total)}</span>
              </p>
            )}
          </div>
        )}

        {ptItems.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {ptItems.map((it) => {
              const currentAssigned = it.trainerId ? trainers.find((t) => t.id === it.trainerId) : undefined;
              const options =
                currentAssigned && !currentAssigned.active ? [currentAssigned, ...activeTrainers] : activeTrainers;
              return (
                <label key={it.id} className="block">
                  <span className="label">
                    {ptItems.length > 1 ? `PT phụ trách (${it.name})` : 'PT phụ trách'}
                  </span>
                  <select
                    className="input"
                    value={it.trainerId ?? ''}
                    onChange={(e) => cart.setItemTrainer(it.id, e.target.value || undefined)}
                  >
                    <option value="">Chưa chọn</option>
                    {options.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {!t.active ? ' (đã nghỉ)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        )}
      </Modal>
      {picking && (
        <CustomerPicker
          onClose={() => setPicking(false)}
          onPick={(c) => {
            cart.setCustomer({ id: c.id, name: c.name });
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
