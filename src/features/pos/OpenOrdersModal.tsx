import { useEffect, useState } from 'react';
import { useDiningTables, useOpenOrders, useSettings } from '../../db/hooks';
import type { Order } from '../../db/schema';
import { vnd } from '../../domain/money';
import { fmtTime } from '../../domain/util';
import { confirmDialog } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { groupTablesByArea } from '../settings/TablesPage';
import { useCart } from './cartStore';

function fmtElapsed(from: number, now: number): string {
  const mins = Math.floor(Math.max(0, now - from) / 60_000);
  if (mins < 1) return 'vừa vào';
  if (mins < 60) return `${mins} phút`;
  return `${Math.floor(mins / 60)} giờ ${String(mins % 60).padStart(2, '0')}`;
}

function OrderRow({ order: o, title, onClick }: { order: Order; title?: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="card flex min-h-16 items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-stone-900">
          {title ?? `${o.code}${o.customerName ? ` · ${o.customerName}` : ''}`}
        </span>
        <span className="block truncate text-sm text-stone-500">
          {fmtTime(o.createdAt)} · {o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
        </span>
      </span>
      <span className="font-medium text-stone-900 tabular-nums">{vnd(o.total)}</span>
    </button>
  );
}

/** Danh sách bàn và đơn chờ; bấm để mở lại đơn và bán tiếp. */
export function OpenOrdersModal({ onClose, onOpened }: { onClose: () => void; onOpened: () => void }) {
  const settings = useSettings();
  const tables = useDiningTables() ?? [];
  const orders = useOpenOrders() ?? [];
  const cart = useCart();
  const [now, setNow] = useState(() => Date.now());
  const [pickedTableId, setPickedTableId] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  /** Giỏ đang có thay đổi chưa lưu thì hỏi trước khi thay bằng đơn khác. */
  const canReplace = async () =>
    cart.items.length === 0 ||
    !cart.dirty ||
    (await confirmDialog({
      title: 'Bỏ thay đổi chưa lưu?',
      message: cart.orderId
        ? 'Đơn đang mở có món vừa thêm hoặc sửa chưa lưu. Muốn giữ thì bấm "Lưu đơn" trước.'
        : 'Đơn hiện tại chưa lưu. Muốn giữ thì bấm "Lưu đơn" trước.',
      okText: 'Bỏ',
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

  const byTable = new Map<string, Order[]>();
  for (const o of orders) {
    if (!o.tableId) continue;
    const list = byTable.get(o.tableId);
    if (list) list.push(o);
    else byTable.set(o.tableId, [o]);
  }
  const loose = orders.filter((o) => !o.tableId || !tables.some((t) => t.id === o.tableId));
  const groups = groupTablesByArea(tables);

  const pickedTable = pickedTableId ? tables.find((t) => t.id === pickedTableId) : undefined;
  const pickedOrders = pickedTable ? (byTable.get(pickedTable.id) ?? []) : [];
  const showTableOrders = !!pickedTable && pickedOrders.length > 0;

  return (
    <Modal title={showTableOrders ? pickedTable.name : 'Bàn & đơn chờ'} onClose={onClose} wide>
      {showTableOrders ? (
        <div className="flex flex-col gap-3">
          <button type="button" className="btn-ghost self-start px-3" onClick={() => setPickedTableId(null)}>
            <Icon name="back" size={18} /> Tất cả bàn
          </button>
          {pickedOrders.map((o) => (
            <OrderRow key={o.id} order={o} onClick={() => open(o)} />
          ))}
        </div>
      ) : (
        <>
          {settings.modules.tables &&
            tables.length > 0 &&
            groups.map((g) => (
              <div key={g.area || '__none'} className="mb-4">
                {g.label && <div className="label">{g.label}</div>}
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {g.tables.map((t) => {
                    const list = byTable.get(t.id) ?? [];
                    const busy = list.length > 0;
                    const total = list.reduce((s, o) => s + o.total, 0);
                    const earliest = busy ? Math.min(...list.map((o) => o.createdAt)) : 0;
                    return (
                      <button
                        key={t.id}
                        onClick={() => {
                          if (!busy) startAtTable(t);
                          else if (list.length === 1) open(list[0]);
                          else setPickedTableId(t.id);
                        }}
                        className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-white p-3 text-center transition-[transform,background-color] duration-150 hover:bg-stone-50 active:scale-[0.98] ${busy ? 'border-stone-900' : 'border-stone-200'}`}
                      >
                        <span className="w-full text-lg leading-tight font-semibold break-words text-stone-900 tabular-nums">
                          {t.name}
                        </span>
                        {busy ? (
                          <>
                            <span className="text-sm font-medium text-stone-900 tabular-nums">{vnd(total)}</span>
                            <span className="text-xs text-stone-600">{fmtElapsed(earliest, now)}</span>
                            {list.length > 1 && (
                              <span className="text-xs font-medium text-brand-700">{list.length} đơn</span>
                            )}
                          </>
                        ) : (
                          <span className="text-sm text-stone-500">Trống</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

          {loose.length > 0 && (
            <div className="flex flex-col gap-3">
              {settings.modules.tables && <div className="label">Đơn mang đi đang chờ</div>}
              {loose.map((o) => (
                <OrderRow
                  key={o.id}
                  order={o}
                  title={`${o.tableName ?? o.customerName ?? 'Mang đi'} · ${o.code}`}
                  onClick={() => open(o)}
                />
              ))}
            </div>
          )}

          {orders.length === 0 && !(settings.modules.tables && tables.length > 0) && (
            <Empty>Không có đơn nào đang chờ.</Empty>
          )}
        </>
      )}
    </Modal>
  );
}
