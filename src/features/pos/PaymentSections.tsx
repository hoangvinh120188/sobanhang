import { Link } from 'react-router-dom';
import type { PaymentMethod, Settings } from '../../db/schema';
import { cashSuggestions, vnd } from '../../domain/money';
import { PAYMENT_LABELS } from '../../domain/order';
import { sanitizeMemo } from '../../domain/vietqr';
import { MoneyInput } from '../../ui/inputs';

/** Các nút chọn hình thức thanh toán (Tiền mặt / Chuyển khoản / Ghi nợ). */
export function PaymentMethodTabs({
  methods,
  method,
  onChange,
}: {
  methods: PaymentMethod[];
  method: PaymentMethod;
  onChange: (m: PaymentMethod) => void;
}) {
  return (
    <div className="flex gap-2">
      {methods.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={method === m}
          className={`chip min-h-12 flex-1 justify-center ${method === m ? 'chip-on' : ''}`}
          onClick={() => onChange(m)}
        >
          {PAYMENT_LABELS[m]}
        </button>
      ))}
    </div>
  );
}

/** Phần nhập tiền khách đưa và tính tiền thối. */
export function CashPaymentSection({
  total,
  received,
  onChange,
}: {
  total: number;
  received: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="mt-4">
      <span className="label">Khách đưa</span>
      <div className="mb-2 flex flex-wrap gap-2">
        {cashSuggestions(total).map((n) => (
          <button
            key={n}
            type="button"
            className={`chip tabular-nums ${received === n ? 'chip-on' : ''}`}
            onClick={() => onChange(n)}
          >
            {vnd(n)}
          </button>
        ))}
      </div>
      <MoneyInput value={received} onChange={onChange} placeholder="Nhập số khác" className="text-xl" />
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
  );
}

/** Phần hiển thị mã VietQR chuyển khoản hoặc hướng dẫn cài tài khoản ngân hàng. */
export function TransferPaymentSection({
  qr,
  orderCode,
  settings,
}: {
  qr: string;
  orderCode?: string;
  settings: Pick<Settings, 'bank'>;
}) {
  return (
    <div className="mt-4 text-center">
      {qr ? (
        <>
          <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-64 max-w-full rounded-xl" />
          <div className="mt-2 font-medium text-stone-900">{settings.bank.accountName}</div>
          <div className="text-sm text-stone-600">
            STK {settings.bank.accountNo} · Nội dung: {sanitizeMemo(`DH ${orderCode ?? ''}`)}
          </div>
          <p className="mt-2 text-sm text-stone-500">Xem điện thoại báo có tiền về rồi mới bấm xác nhận.</p>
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
  );
}
