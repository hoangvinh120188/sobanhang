import { useSettings } from '../../db/hooks';
import type { Order } from '../../db/schema';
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

  return (
    <PrintModal
      title={title ?? `Hóa đơn ${order.code}`}
      render={() => renderReceipt(order, settings)}
      filename={`hoa-don-${order.code}.png`}
      autoPrint={autoPrint}
      onClose={onClose}
    />
  );
}
