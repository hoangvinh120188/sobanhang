import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { kitchenSend } from '../../cloud/kitchenLink';
import { useProducts, useSettings } from '../../db/hooks';
import { db, type Order, type PaymentMethod } from '../../db/schema';
import { buildTicket } from '../../domain/kitchenFeed';
import { cashSuggestions, vnd } from '../../domain/money';
import { calcTotals, PAYMENT_LABELS, payOrder, saveOpenOrder } from '../../domain/order';
import { kitchenLines } from '../../domain/table';
import { sanitizeMemo } from '../../domain/vietqr';
import { orderQrPayload } from '../../printing/receipt';
import { toast, toastError } from '../../ui/dialogs';
import { MoneyInput } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { CustomerPicker } from '../customers/CustomerPicker';
import { cartDraft, useCart } from './cartStore';

export function PayModal({ onClose, onPaid }: { onClose: () => void; onPaid: (o: Order) => void }) {
  const settings = useSettings();
  const products = useProducts() ?? [];
  const cart = useCart();
  const { total } = calcTotals(cart.items, cart.discount);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [received, setReceived] = useState(0);
  const [qr, setQr] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const isGym = settings.businessType === 'gym';
  const hasPlan = cart.items.some((it) => !!products.find((p) => p.id === it.productId)?.plan);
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
      const needsMember = prods.some((p) => !!p?.plan);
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
          <button className="btn-primary btn-lg w-full" disabled={busy} onClick={confirm}>
            {confirmText}
          </button>
        }
      >
        <div className="text-center">
          <div className="text-sm text-stone-500">Khách cần trả</div>
          <div className="text-[2.5rem] leading-tight font-semibold text-brand-700 tabular-nums">{vnd(total)}</div>
        </div>

        <div className="mt-4 flex gap-2">
          {methods.map((m) => (
            <button
              key={m}
              aria-pressed={method === m}
              className={`chip min-h-12 flex-1 justify-center ${method === m ? 'chip-on' : ''}`}
              onClick={() => setMethod(m)}
            >
              {PAYMENT_LABELS[m]}
            </button>
          ))}
        </div>

        {method === 'cash' && (
          <div className="mt-4">
            <span className="label">Khách đưa</span>
            <div className="mb-2 flex flex-wrap gap-2">
              {cashSuggestions(total).map((n) => (
                <button
                  key={n}
                  className={`chip tabular-nums ${received === n ? 'chip-on' : ''}`}
                  onClick={() => setReceived(n)}
                >
                  {vnd(n)}
                </button>
              ))}
            </div>
            <MoneyInput value={received} onChange={setReceived} placeholder="Nhập số khác" className="text-xl" />
            {received > total && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-amber-100 px-4 py-3 text-amber-900">
                <span className="font-medium">Tiền thối lại</span>
                <span className="text-2xl font-medium tabular-nums">{vnd(received - total)}</span>
              </div>
            )}
            {received > 0 && received < total && (
              <p className="mt-2 text-sm text-red-600">Còn thiếu {vnd(total - received)}</p>
            )}
          </div>
        )}

        {method === 'transfer' && (
          <div className="mt-4 text-center">
            {qr ? (
              <>
                <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-64 max-w-full rounded-xl" />
                <div className="mt-2 font-medium text-stone-900">{settings.bank.accountName}</div>
                <div className="text-sm text-stone-600">
                  STK {settings.bank.accountNo} · Nội dung: {sanitizeMemo(`DH ${orderCode}`)}
                </div>
                <p className="mt-2 text-sm text-stone-500">
                  Xem điện thoại báo có tiền về rồi mới bấm xác nhận.
                </p>
              </>
            ) : (
              <div className="rounded-xl bg-stone-100 p-4 text-stone-600">
                Chưa cài tài khoản ngân hàng nên chưa hiện mã QR.{' '}
                <Link to="/settings" className="font-medium text-brand-700 underline">
                  Cài ngay
                </Link>
                <br />
                Bạn vẫn có thể bấm xác nhận khi khách đã chuyển khoản.
              </div>
            )}
          </div>
        )}

        {(hasPlan || method === 'debt') && (
          <div className="mt-4">
            <span className="label">{isGym || hasPlan ? 'Hội viên' : 'Khách ghi nợ'}</span>
            <button className="btn-secondary w-full justify-between" onClick={() => setPicking(true)}>
              <span>{cart.customerName ?? (isGym || hasPlan ? 'Chọn hội viên' : 'Chọn khách hàng')}</span>
              <span className="text-sm text-stone-500">{cart.customerName ? 'Đổi' : 'Chọn'}</span>
            </button>
            {method === 'debt' && customer && (
              <p className="mt-2 text-sm text-stone-600">
                Đang nợ {vnd(customer.debt)} → sau đơn này:{' '}
                <span className="font-medium text-stone-900 tabular-nums">{vnd(customer.debt + total)}</span>
              </p>
            )}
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
