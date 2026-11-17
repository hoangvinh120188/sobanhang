import { useSettings } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { orderNumber } from '../../domain/serving';
import { renderFullKitchenTicket } from '../../printing/kitchen';
import { renderReceipt } from '../../printing/receipt';
import { PrintModal, type AutoPrintMode } from './PrintModal';

/** Xem hóa đơn và in / chia sẻ. */
export function ReceiptModal({
  order,
  onClose,
  title,
  autoPrint,
}: {
  order: Order;
  onClose: () => void;
  title?: string;
  autoPrint?: AutoPrintMode;
}) {
  const settings = useSettings();

  const callBadge = order.serving ? (
    <div className="mb-3 flex justify-center rounded-2xl bg-stone-100 p-3">
      <div className="bill-edge w-full max-w-xs rounded-2xl border-2 border-stone-900 bg-white px-4 pt-4 pb-6 text-center">
        <div className="text-sm font-medium text-stone-500">Số</div>
        <div className="mt-1 text-5xl leading-none font-semibold text-stone-900 tabular-nums">
          {orderNumber(order)}
        </div>
        <div className="mt-2 text-sm text-stone-600">Đưa khách giữ số này</div>
      </div>
    </div>
  ) : undefined;

  const followUp =
    order.serving && settings.kitchenTicket
      ? { label: 'In phiếu bếp', render: () => renderFullKitchenTicket(order, settings) }
      : undefined;

  return (
    <PrintModal
      title={title ?? `Hóa đơn ${order.code}`}
      render={() => renderReceipt(order, settings)}
      filename={`hoa-don-${order.code}.png`}
      autoPrint={autoPrint}
      top={callBadge}
      followUp={followUp}
      onClose={onClose}
    />
  );
}
