import { useEffect, useState } from 'react';
import { kitchenSend } from '../../cloud/kitchenLink';
import { useSettings, useWaitingOrders } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { markServed, orderNumber } from '../../domain/serving';
import { toast, toastError } from '../../ui/dialogs';
import { Empty } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';

function fmtWaiting(from: number, now: number): { text: string; overdue: boolean } {
  const mins = Math.floor(Math.max(0, now - from) / 60_000);
  const overdue = mins > 15;
  if (mins < 1) return { text: 'Vừa xong', overdue };
  if (mins < 60) return { text: `${mins} phút`, overdue };
  const h = Math.floor(mins / 60);
  const m = String(mins % 60).padStart(2, '0');
  return { text: `${h} giờ ${m}`, overdue };
}

/** Màn "Đang làm": liệt kê các số chưa giao để bếp/quầy bấm Đã giao. */
export function WaitingModal({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const orders = useWaitingOrders();
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const done = async (o: Order) => {
    if (busyId === o.id) return;
    setBusyId(o.id);
    try {
      await markServed(o.id);
      if (settings.kitchenScreen) {
        try {
          kitchenSend({ t: 'served', orderId: o.id });
        } catch {
          // Bỏ qua lỗi mạng khi gửi lên màn hình bếp
        }
      }
      toast(`Đã giao số ${orderNumber(o)}`, 'ok', {
        label: 'Hoàn tác',
        run: async () => {
          await markServed(o.id, false);
        },
      });
    } catch (e) {
      toastError(e);
    } finally {
      setBusyId((cur) => (cur === o.id ? null : cur));
    }
  };

  return (
    <Modal title="Đang làm" onClose={onClose} wide>
      {orders !== undefined && orders.length === 0 && <Empty>Không có số nào đang chờ</Empty>}
      {orders && orders.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {orders.map((o) => {
            const { text, overdue } = fmtWaiting(o.paidAt ?? o.createdAt, now);
            const summary = o.items.map((i) => `${i.qty} ${i.name}`).join(', ');
            return (
              <div key={o.id} className="card flex min-w-0 flex-col p-3">
                <div className="text-[2.5rem] leading-none font-semibold text-stone-900 tabular-nums">
                  {orderNumber(o)}
                </div>
                <p className="mt-2 line-clamp-2 flex-1 text-sm text-stone-600">{summary}</p>
                <div className={`mt-2 text-xs ${overdue ? 'font-medium text-amber-700' : 'text-stone-500'}`}>
                  {text}
                </div>
                <button
                  type="button"
                  className="btn-primary mt-3 w-full"
                  disabled={busyId === o.id}
                  onClick={() => void done(o)}
                >
                  Đã giao
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
