import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { kitchenSend } from '../../cloud/kitchenLink';
import { useSettings } from '../../db/hooks';
import { db, type Order, type OrderStatus } from '../../db/schema';
import { getLockAt } from '../../domain/handover';
import { vnd } from '../../domain/money';
import { cancelOrder, lineTotal, PAYMENT_LABELS } from '../../domain/order';
import { orderPhase } from '../../domain/orderState';
import { dayKey, fmtDateTime, fmtTime } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Empty } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { useCart } from '../pos/cartStore';
import { ReceiptModal } from '../pos/ReceiptModal';

const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  paid: { label: 'Đã thanh toán', cls: 'bg-stone-100 text-stone-700' },
  open: { label: 'Đang chờ', cls: 'bg-amber-100 text-amber-900' },
  cancelled: { label: 'Đã huỷ', cls: 'bg-stone-200 text-stone-500' },
};

const statusLabel = (o: Order) =>
  orderPhase(o) === 'merged' ? 'Đã gộp vào đơn khác' : STATUS[o.status].label;

export function OrdersPage() {
  const [day, setDay] = useState(() => dayKey(Date.now()));
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [viewing, setViewing] = useState<string | null>(null);

  const orders = useLiveQuery(
    async () => (await db.orders.where('dayKey').equals(day).toArray()).sort((a, b) => b.createdAt - a.createdAt),
    [day],
  );
  const list = (orders ?? []).filter((o) => filter === 'all' || o.status === filter);
  const paidTotal = (orders ?? []).filter((o) => o.status === 'paid').reduce((s, o) => s + o.total, 0);

  return (
    <Page
      title="Đơn hàng"
      toolbar={
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="input w-auto flex-1"
              aria-label="Ngày"
              value={day}
              max={dayKey(Date.now())}
              onChange={(e) => e.target.value && setDay(e.target.value)}
            />
            <div className="text-right">
              <div className="text-xs text-stone-500">Đã thu trong ngày</div>
              <div className="font-medium text-stone-900 tabular-nums">{vnd(paidTotal)}</div>
            </div>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {(['all', 'paid', 'open', 'cancelled'] as const).map((s) => (
              <button key={s} className={`chip ${filter === s ? 'chip-on' : ''}`} onClick={() => setFilter(s)}>
                {s === 'all' ? 'Tất cả' : STATUS[s].label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {orders && list.length === 0 && <Empty>Không có đơn nào.</Empty>}
      <div className="flex flex-col gap-3">
        {list.map((o) => (
          <button
            key={o.id}
            className="card flex min-h-16 items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
            onClick={() => setViewing(o.id)}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="font-medium text-stone-900">{o.code}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[o.status].cls}`}>
                  {statusLabel(o)}
                </span>
              </span>
              <span className="block truncate text-sm text-stone-500">
                {fmtTime(o.paidAt ?? o.createdAt)}
                {o.tableName && ` · ${o.tableName}`}
                {o.customerName && ` · ${o.customerName}`}
                {o.paymentMethod && ` · ${PAYMENT_LABELS[o.paymentMethod]}`}
              </span>
            </span>
            <span className={`font-medium tabular-nums ${o.status === 'cancelled' ? 'text-stone-500 line-through' : 'text-stone-900'}`}>
              {vnd(o.total)}
            </span>
          </button>
        ))}
      </div>
      {viewing && <OrderDetail orderId={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function OrderDetail({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const settings = useSettings();
  const order = useLiveQuery(() => db.orders.get(orderId), [orderId]);
  const lockAt = useLiveQuery(() => getLockAt(), []) ?? 0;
  const [printing, setPrinting] = useState<Order | null>(null);
  const navigate = useNavigate();
  if (!order) return null;

  const isLocked = order.status === 'paid' && order.paidAt !== undefined && order.paidAt <= lockAt;

  const cancel = async () => {
    const ok = await confirmDialog({
      title: `Huỷ đơn ${order.code}?`,
      message:
        order.status === 'paid'
          ? 'Hàng sẽ được cộng lại vào kho, nợ (nếu có) được trừ lại. Không hoàn tác được.'
          : 'Đơn chờ này sẽ bị huỷ.',
      okText: 'Huỷ đơn',
      danger: true,
    });
    if (!ok) return;
    try {
      await cancelOrder(order.id);
      if (settings.kitchenScreen) {
        try {
          kitchenSend({ t: 'cancelOrder', orderId: order.id });
        } catch {
          // Bỏ qua lỗi mạng khi gửi lên màn hình bếp
        }
      }
      if (useCart.getState().orderId === order.id) useCart.getState().clear();
      toast('Đã huỷ đơn');
    } catch (e) {
      toastError(e);
    }
  };

  const reopen = async () => {
    const cart = useCart.getState();
    const posPath = settings.businessType === 'gym' ? '/ban-hang' : '/';
    // Đơn này đang mở sẵn ở màn bán: giữ nguyên các món vừa sửa
    if (cart.orderId === order.id) {
      navigate(posPath);
      return;
    }
    if (cart.items.length > 0 && cart.dirty) {
      const ok = await confirmDialog({
        title: 'Bỏ thay đổi chưa lưu?',
        message: 'Đơn đang bấm ở màn bán có món chưa lưu. Muốn giữ thì quay lại bấm "Lưu đơn" trước.',
        okText: 'Bỏ',
        danger: true,
      });
      if (!ok) return;
    }
    cart.load(order);
    navigate(posPath);
  };

  return (
    <>
      <Modal
        title={`Đơn ${order.code}`}
        onClose={onClose}
        footer={
          <div className="flex flex-wrap items-center gap-2">
            {order.status !== 'cancelled' && !isLocked && (
              <button className="btn-secondary text-red-600" onClick={cancel}>
                Huỷ đơn
              </button>
            )}
            {isLocked && <span className="px-2 text-xs text-stone-500">Đã chốt sổ</span>}
            {order.status === 'open' && (
              <button className="btn-primary flex-1" onClick={reopen}>
                Bán tiếp
              </button>
            )}
            <button className={order.status === 'open' ? 'btn-secondary' : 'btn-primary flex-1'} onClick={() => setPrinting(order)}>
              {order.status === 'open' ? 'Tạm tính' : 'Xem / in hóa đơn'}
            </button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[order.status].cls}`}>
            {statusLabel(order)}
          </span>
          <span>{fmtDateTime(order.paidAt ?? order.createdAt)}</span>
          {order.tableName && <span>{order.tableName}</span>}
          {order.customerName && <span>Khách: {order.customerName}</span>}
        </div>
        <div className="divide-y divide-stone-100">
          {order.items.map((it) => (
            <div key={it.id} className="flex gap-3 py-2">
              <span className="w-8 font-medium tabular-nums">{it.qty}×</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{it.name}</span>
                {it.modifiers.length > 0 && (
                  <span className="block text-sm text-stone-500">{it.modifiers.map((m) => m.name).join(', ')}</span>
                )}
                {it.note && <span className="block text-sm text-amber-700">“{it.note}”</span>}
              </span>
              <span className="tabular-nums">{vnd(lineTotal(it))}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 border-t border-stone-200 pt-3">
          {order.discount > 0 && (
            <div className="flex justify-between text-stone-600">
              <span>Giảm giá</span>
              <span className="tabular-nums">-{vnd(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-xl font-semibold">
            <span>Tổng cộng</span>
            <span className="tabular-nums">{vnd(order.total)}</span>
          </div>
          {order.paymentMethod && (
            <div className="mt-1 flex justify-between text-stone-600">
              <span>Thanh toán</span>
              <span>{PAYMENT_LABELS[order.paymentMethod]}</span>
            </div>
          )}
          {order.note && <p className="mt-2 text-sm text-stone-600">Ghi chú: {order.note}</p>}
        </div>
      </Modal>
      {printing && <ReceiptModal order={printing} onClose={() => setPrinting(null)} />}
    </>
  );
}
