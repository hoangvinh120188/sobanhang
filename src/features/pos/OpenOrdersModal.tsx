import { useDiningTables, useOpenOrders, useSettings } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { vnd } from '../../domain/money';
import { fmtTime } from '../../domain/util';
import { confirmDialog } from '../../ui/dialogs';
import { Empty } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { useCart } from './cartStore';

/** Danh sách bàn và đơn chờ; bấm để mở lại đơn và bán tiếp. */
export function OpenOrdersModal({ onClose, onOpened }: { onClose: () => void; onOpened: () => void }) {
  const settings = useSettings();
  const tables = useDiningTables() ?? [];
  const orders = useOpenOrders() ?? [];
  const cart = useCart();

  /** Giỏ đang có món chưa lưu thì hỏi trước khi thay bằng đơn khác. */
  const canReplace = async () =>
    cart.items.length === 0 ||
    !!cart.orderId ||
    (await confirmDialog({
      title: 'Bỏ đơn đang bấm dở?',
      message: 'Đơn hiện tại chưa lưu. Muốn giữ thì bấm "Lưu đơn" trước.',
      okText: 'Bỏ đơn',
      danger: true,
    }));

  const open = async (o: Order) => {
    if (!(await canReplace())) return;
    cart.load(o);
    onOpened();
  };

  const startAtTable = async (t: { id: string; name: string }) => {
    if (cart.items.length > 0 && !cart.orderId) {
      cart.setTable(t); // gán bàn cho đơn đang bấm dở
    } else {
      cart.clear();
      cart.setTable(t);
    }
    onClose();
  };

  const byTable = new Map(orders.filter((o) => o.tableId).map((o) => [o.tableId!, o]));
  const loose = orders.filter((o) => !o.tableId || !tables.some((t) => t.id === o.tableId));

  return (
    <Modal title="Bàn & đơn chờ" onClose={onClose} wide>
      {settings.modules.tables && tables.length > 0 && (
        <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {tables.map((t) => {
            const o = byTable.get(t.id);
            return (
              <button
                key={t.id}
                onClick={() => (o ? open(o) : startAtTable(t))}
                className={`flex min-h-20 flex-col items-center justify-center rounded-2xl border-2 p-2 ${o ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
              >
                <span className="font-semibold">{t.name}</span>
                {o ? (
                  <span className="text-sm font-semibold text-stone-900 tabular-nums">{vnd(o.total)}</span>
                ) : (
                  <span className="text-sm text-stone-400">Trống</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {loose.length > 0 && (
        <div className="flex flex-col gap-2">
          {settings.modules.tables && <div className="label">Đơn mang đi đang chờ</div>}
          {loose.map((o) => (
            <button key={o.id} onClick={() => open(o)} className="card flex min-h-16 items-center gap-3 px-4 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {o.tableName ?? o.customerName ?? 'Mang đi'} · {o.code}
                </span>
                <span className="block truncate text-sm text-stone-500">
                  {fmtTime(o.createdAt)} · {o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{vnd(o.total)}</span>
            </button>
          ))}
        </div>
      )}

      {orders.length === 0 && !(settings.modules.tables && tables.length > 0) && (
        <Empty>Không có đơn nào đang chờ.</Empty>
      )}
    </Modal>
  );
}
