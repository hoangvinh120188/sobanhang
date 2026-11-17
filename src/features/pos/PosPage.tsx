import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCategories, useModifierGroups, useOpenOrders, useProducts, useSettings, useWaitingOrders } from '../../db/hooks';
import { db, type Order, type Product } from '../../db/schema';
import { fmt, vnd } from '../../domain/money';
import { calcTotals } from '../../domain/order';
import { canDo } from '../../domain/orderState';
import { orderNumber } from '../../domain/serving';
import { matches } from '../../domain/util';
import { toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, SearchBox } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { BarcodeScanner, scannerSupported } from './BarcodeScanner';
import { CartPanel } from './CartPanel';
import { cartCount, useCart } from './cartStore';
import { FirstGuide, isGuideDone } from './FirstGuide';
import { ModifierPicker } from './ModifierPicker';
import { OpenOrdersModal } from './OpenOrdersModal';
import { PayModal } from './PayModal';
import { ReceiptModal } from './ReceiptModal';
import { WaitingModal } from './WaitingModal';

export function PosPage() {
  const settings = useSettings();
  const products = useProducts();
  const categories = useCategories() ?? [];
  const groups = useModifierGroups() ?? [];
  const openOrders = useOpenOrders() ?? [];
  const waitingOrders = useWaitingOrders() ?? [];
  const cart = useCart();

  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState<Product | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  const [showWaiting, setShowWaiting] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [showGuide, setShowGuide] = useState(() => !isGuideDone());

  // Kiểm tra 1 lần khi vào trang: nếu giỏ giữ từ trước là đơn chờ đã đóng/xóa thì dọn về giỏ trống.
  useEffect(() => {
    const orderId = useCart.getState().orderId;
    if (!orderId) return;
    let cancelled = false;
    db.orders
      .get(orderId)
      .then((order) => {
        if (cancelled || useCart.getState().orderId !== orderId) return;
        if (!order || order.deletedAt || !canDo(order, 'edit')) {
          useCart.getState().clear();
          toast('Đơn đang mở trước đó đã đóng');
        } else if (!useCart.getState().dirty) {
          // Chưa sửa gì: lấy bản mới nhất của đơn chờ (có thể đã đổi ở chỗ khác)
          useCart.getState().load(order);
        }
      })
      .catch(() => {
        // Bỏ qua lỗi đọc DB tạm thời khi kiểm tra đơn chờ
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const qtyByProduct = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of cart.items) m.set(i.productId, (m.get(i.productId) ?? 0) + i.qty);
    return m;
  }, [cart.items]);

  const visible = (products ?? []).filter(
    (p) => (cat === 'all' || p.categoryId === cat) && (!q || matches(`${p.name} ${p.barcode ?? ''}`, q)),
  );

  const groupsOf = (p: Product) =>
    settings.modules.modifiers ? groups.filter((g) => p.modifierGroupIds.includes(g.id) && g.options.length > 0) : [];

  const tap = (p: Product) => {
    if (groupsOf(p).length > 0) setPicking(p);
    else cart.add(p);
  };

  const addByBarcode = useCallback(
    (code: string) => {
      const p = (products ?? []).find((x) => x.barcode && x.barcode === code.trim());
      if (p) {
        useCart.getState().add(p);
        toast(`Đã thêm ${p.name}`);
      } else {
        toast(`Không có hàng với mã ${code}`, 'error');
      }
      setScanning(false);
    },
    [products],
  );

  // Đầu quét dạng bàn phím: gõ mã rồi Enter
  const onSearchEnter = () => {
    const code = q.trim();
    if (!code) return;
    const p = (products ?? []).find((x) => x.barcode === code);
    if (p) {
      cart.add(p);
      setQ('');
    } else if (visible.length === 1) {
      tap(visible[0]);
      setQ('');
    }
  };

  const totals = calcTotals(cart.items, cart.discount);
  const count = cartCount(cart);
  const openCount = openOrders.length;
  const waitingCount = waitingOrders.length;
  const showWaitingBtn = !!settings.modules.callNumber;
  const showOpenBtn = !settings.modules.callNumber || settings.modules.tables;

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-stone-200 bg-white px-4 pt-3">
          <div className="flex items-center gap-2">
            <SearchBox value={q} onChange={setQ} placeholder="Tìm món" onEnter={onSearchEnter} />
            {settings.modules.barcode && scannerSupported() && (
              <button className="btn-icon bg-stone-100" onClick={() => setScanning(true)} aria-label="Quét mã vạch">
                <Icon name="scan" />
              </button>
            )}
            {showOpenBtn && (
              <button
                className="btn-secondary relative shrink-0 px-3"
                onClick={() => setShowOpen(true)}
                aria-label={settings.modules.tables ? 'Bàn' : 'Đơn chờ'}
              >
                <Icon name={settings.modules.tables ? 'table' : 'clock'} size={20} />
                <span className="hidden sm:inline">{settings.modules.tables ? 'Bàn' : 'Đơn chờ'}</span>
                {openCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-medium text-white tabular-nums">
                    {openCount}
                  </span>
                )}
              </button>
            )}
            {showWaitingBtn && (
              <button
                className="btn-secondary relative shrink-0 px-3"
                onClick={() => setShowWaiting(true)}
                aria-label="Đang làm"
              >
                <Icon name="clock" size={20} />
                <span className="hidden sm:inline">Đang làm</span>
                {waitingCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-900 px-1 text-xs font-medium text-white tabular-nums">
                    {waitingCount}
                  </span>
                )}
              </button>
            )}
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-3">
            <button className={`chip ${cat === 'all' ? 'chip-on' : ''}`} onClick={() => setCat('all')}>
              Tất cả
            </button>
            {categories.map((c) => (
              <button key={c.id} className={`chip ${cat === c.id ? 'chip-on' : ''}`} onClick={() => setCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {products && products.length === 0 && (
            <Empty>
              Chưa có món nào để bán.
              <br />
              <Link to="/products" className="btn-primary mt-4">
                Thêm món đầu tiên
              </Link>
            </Empty>
          )}
          {products && products.length > 0 && visible.length === 0 && <Empty>Không tìm thấy món phù hợp.</Empty>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]">
            {visible.map((p) => {
              const inCart = qtyByProduct.get(p.id) ?? 0;
              const out = p.trackStock && p.stock <= 0;
              return (
                <button
                  key={p.id}
                  onClick={() => tap(p)}
                  className={`card relative flex min-h-28 flex-col text-left transition-[transform,background-color] duration-150 hover:bg-stone-50 active:scale-[0.98] ${inCart ? 'border-2 border-stone-900' : ''}`}
                >
                  {p.image && <img src={p.image} alt="" className="h-20 w-full rounded-t-2xl object-cover" />}
                  <span className="flex flex-1 flex-col p-3">
                    <span
                      className={`line-clamp-2 flex-1 leading-tight font-medium text-stone-900`}
                    >
                      {p.name}
                    </span>
                    <span className="mt-1 flex items-baseline justify-between gap-1">
                      <span className="font-medium text-stone-900 tabular-nums">{vnd(p.price)}</span>
                      {p.trackStock && (
                        <span className={`text-xs tabular-nums ${out ? 'font-medium text-red-600' : 'text-stone-500'}`}>
                          {out ? 'Hết' : `Còn ${fmt(p.stock)}`}
                        </span>
                      )}
                    </span>
                  </span>
                  {inCart > 0 && (
                    <span className="absolute -top-2 -right-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-stone-900 ring-2 ring-white px-2 text-sm font-medium text-white tabular-nums">
                      {inCart}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Điện thoại: thanh tóm tắt đơn ở đáy */}
        {count > 0 && (
          <div className="bottom-bar lg:hidden">
            <button className="btn-primary btn-lg w-full justify-between" onClick={() => setShowCart(true)}>
              <span className="flex items-center gap-2">
                <Icon name="cart" /> {count} món
              </span>
              <span className="font-semibold tabular-nums">{vnd(totals.total)}</span>
            </button>
          </div>
        )}
      </div>

      {/* Màn hình rộng: đơn hàng nằm cố định bên phải */}
      <aside className="hidden w-96 shrink-0 border-l border-stone-200 bg-white lg:block">
        <CartPanel onPay={() => setShowPay(true)} />
      </aside>

      {showCart && (
        <Modal
          title={cart.orderCode ? `Đơn ${cart.orderCode}` : 'Đơn mới'}
          hideHeader
          flush
          onClose={() => setShowCart(false)}
        >
          <div className="flex h-[80dvh] max-h-full min-h-0 flex-col">
            <CartPanel
              onClose={() => setShowCart(false)}
              onPay={() => {
                setShowCart(false);
                setShowPay(true);
              }}
              onSaved={() => setShowCart(false)}
            />
          </div>
        </Modal>
      )}
      {picking && (
        <ModifierPicker
          product={picking}
          groups={groupsOf(picking)}
          onClose={() => setPicking(null)}
          onAdd={(mods, qty) => {
            cart.add(picking, mods, qty);
            setPicking(null);
          }}
        />
      )}
      {showOpen && (
        <OpenOrdersModal
          onClose={() => setShowOpen(false)}
          onOpened={() => {
            setShowOpen(false);
            // Màn hình rộng đã có đơn hàng bên phải, không cần mở thêm
            setShowCart(window.matchMedia('(max-width: 1023px)').matches);
          }}
        />
      )}
      {showWaiting && <WaitingModal onClose={() => setShowWaiting(false)} />}
      {showPay && (
        <PayModal
          onClose={() => setShowPay(false)}
          onPaid={(o) => {
            setShowPay(false);
            setReceipt(o);
          }}
        />
      )}
      {scanning && <BarcodeScanner onDetect={addByBarcode} onClose={() => setScanning(false)} />}
      {receipt && (
        <ReceiptModal
          order={receipt}
          title={receipt.serving ? `Số ${orderNumber(receipt)}` : 'Đã thanh toán'}
          autoPrint={settings.autoPrint ?? 'off'}
          onClose={() => setReceipt(null)}
        />
      )}
      {showGuide && <FirstGuide onDone={() => setShowGuide(false)} />}
    </div>
  );
}
