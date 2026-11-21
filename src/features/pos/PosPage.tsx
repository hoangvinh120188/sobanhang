import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { startKitchenLink, useKitchenLink } from '../../cloud/kitchenLink';
import { useCategories, useModifierGroups, useOpenOrders, useProducts, useSettings, useTrainers, useWaitingOrders } from '../../db/hooks';
import {
  db,
  quickNotesForCategory,
  type BusinessType,
  type Membership,
  type Order,
  type Product,
} from '../../db/schema';
import { gymMemberSummary } from '../../domain/membership';
import { fmt, vnd } from '../../domain/money';
import { calcTotals } from '../../domain/order';
import { canDo } from '../../domain/orderState';
import { summarize } from '../../domain/report';
import { orderNumber } from '../../domain/serving';
import { dayKey, matches, startOfDay } from '../../domain/util';
import { CATEGORY_COLORS, categoryColor } from '../../ui/categoryColor';
import { toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, SearchBox } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner } from '../../ui/NeedShiftBanner';
import { BarcodeScanner, scannerSupported } from './BarcodeScanner';
import { CartPanel } from './CartPanel';
import { cartCount, useCart } from './cartStore';
import { FirstGuide, isGuideDone } from './FirstGuide';
import { LevelPicker } from './LevelPicker';
import { ModifierPicker } from './ModifierPicker';
import { OpenOrdersModal } from './OpenOrdersModal';
import { PayModal } from './PayModal';
import { ReceiptModal } from './ReceiptModal';
import { WaitingModal } from './WaitingModal';

type PosViewMode = 'grid' | 'list';

function readPosView(type: BusinessType): PosViewMode {
  const fallback: PosViewMode = type === 'retail' ? 'list' : 'grid';
  try {
    const saved = localStorage.getItem(`sbh.posView.${type}`);
    return saved === 'list' || saved === 'grid' ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function PosPage() {
  const settings = useSettings();
  const products = useProducts();
  const categories = useCategories() ?? [];
  // Tô theo thứ tự nhóm để các nhóm cạnh nhau không trùng màu (tối đa 8 nhóm mới lặp lại)
  const colorOf = (id: string | undefined) => {
    const i = categories.findIndex((c) => c.id === id);
    return i < 0 ? categoryColor(undefined) : CATEGORY_COLORS[i % CATEGORY_COLORS.length];
  };
  const groups = useModifierGroups() ?? [];
  const openOrders = useOpenOrders() ?? [];
  const waitingOrders = useWaitingOrders() ?? [];
  const kitchenStatus = useKitchenLink((s) => s.status);
  const cart = useCart();

  useEffect(() => {
    if (settings.kitchenScreen && useKitchenLink.getState().status === 'off') {
      void startKitchenLink();
    }
  }, [settings.kitchenScreen]);

  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState<Product | null>(null);
  const [pickingPlan, setPickingPlan] = useState<Product | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  const [showWaiting, setShowWaiting] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [showGuide, setShowGuide] = useState(() => !isGuideDone());
  const [viewMode, setViewMode] = useState<PosViewMode>(() => readPosView(settings.businessType));

  useEffect(() => {
    setViewMode(readPosView(settings.businessType));
  }, [settings.businessType]);

  const toggleViewMode = () => {
    const next: PosViewMode = viewMode === 'list' ? 'grid' : 'list';
    setViewMode(next);
    try {
      localStorage.setItem(`sbh.posView.${settings.businessType}`, next);
    } catch {
      // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
    }
  };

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

  const memberLevels = settings.businessType === 'gym' ? (settings.memberLevels ?? []) : [];
  const trainers = useTrainers() ?? [];
  const activeTrainers = useMemo(() => trainers.filter((t) => t.active), [trainers]);

  const currentMember = useLiveQuery(
    async () => (cart.customerId ? ((await db.customers.get(cart.customerId)) ?? null) : null),
    [cart.customerId],
  );

  const expiringCount =
    useLiveQuery(async () => {
      if (settings.businessType !== 'gym') return 0;
      const [customers, memberships] = await Promise.all([db.customers.toArray(), db.memberships.toArray()]);
      const todayKey = dayKey(Date.now());
      const byCustomer = new Map<string, Membership[]>();
      for (const m of memberships) {
        if (m.deletedAt) continue;
        const list = byCustomer.get(m.customerId);
        if (list) list.push(m);
        else byCustomer.set(m.customerId, [m]);
      }
      let n = 0;
      for (const c of customers) {
        if (c.deletedAt) continue;
        const summary = gymMemberSummary(byCustomer.get(c.id) ?? [], todayKey);
        if (summary.status === 'expiring' && summary.current?.days === undefined) n++;
      }
      return n;
    }, [settings.businessType]) ?? 0;

  const tap = (p: Product) => {
    if (p.plan && (memberLevels.length > 0 || p.plan.pt)) setPickingPlan(p);
    else if (groupsOf(p).length > 0) setPicking(p);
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
      tap(p);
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
  const showOpenBtn = !!settings.modules.tables || openCount > 0;
  const searchPlaceholder =
    settings.businessType === 'retail'
      ? 'Tìm hàng hoặc mã vạch'
      : settings.businessType === 'gym'
        ? 'Tìm gói, nước, dụng cụ'
        : 'Tìm món';
  const itemUnit = settings.businessType === 'retail' ? 'mặt hàng' : 'món';
  const today = useLiveQuery(async () => {
    const from = startOfDay(Date.now());
    const rows = await db.orders.where('paidAt').aboveOrEqual(from).toArray();
    return summarize(rows.filter((o) => o.status === 'paid'));
  }, []);

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-stone-200 bg-white px-4 pt-3">
          <div className="flex items-center gap-2">
            <SearchBox value={q} onChange={setQ} placeholder={searchPlaceholder} onEnter={onSearchEnter} />
            {settings.modules.barcode && scannerSupported() && (
              <button
                type="button"
                className="btn-secondary shrink-0 px-3"
                onClick={() => setScanning(true)}
                aria-label="Quét mã vạch"
              >
                <Icon name="scan" size={20} />
                <span>Quét</span>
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
          {settings.kitchenScreen && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate font-medium text-stone-500">{settings.shopName}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-stone-700">
                <span
                  aria-hidden
                  className={`h-2 w-2 rounded-full ${kitchenStatus === 'online' ? 'bg-emerald-600' : 'bg-stone-400'}`}
                />
                <span>{kitchenStatus === 'online' ? 'Bếp' : 'Bếp mất nối'}</span>
              </span>
            </div>
          )}
          <Link
            to="/reports"
            className="mt-2 flex min-h-10 items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-1.5 transition-colors duration-150 hover:bg-stone-100"
          >
            <span className="min-w-0 truncate text-sm text-stone-600">
              <span className="font-medium text-stone-900">Hôm nay</span>
              {today && today.orderCount > 0 && <span className="tabular-nums"> · {fmt(today.orderCount)} đơn</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {today && today.orderCount > 0 ? (
                <span className="text-base font-semibold text-brand-700 tabular-nums">{vnd(today.revenue)}</span>
              ) : today ? (
                <span className="text-sm text-stone-600">Chưa bán đơn nào</span>
              ) : null}
              <Icon name="right" size={16} className="text-stone-500" />
            </span>
          </Link>
          {settings.businessType === 'gym' && expiringCount > 0 && (
            <Link
              to="/customers?filter=expiring"
              className="mt-2 flex min-h-11 items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 transition-colors duration-150 hover:bg-amber-100"
            >
              <span className="truncate tabular-nums">{expiringCount} hội viên sắp hết hạn</span>
              <Icon name="right" size={16} className="shrink-0 text-amber-700" />
            </Link>
          )}
          <div className="flex items-center gap-2 py-2.5">
            <div className="no-scrollbar -ml-4 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-1 pl-4">
              <button className={`chip min-h-11 ${cat === 'all' ? 'chip-on' : ''}`} onClick={() => setCat('all')}>
                Tất cả
              </button>
              {categories.map((c) => {
                const active = cat === c.id;
                const color = colorOf(c.id);
                return (
                  <button
                    key={c.id}
                    className={`chip min-h-11 ${active ? 'chip-on' : `border-transparent ${color.bg} ${color.text}`}`}
                    onClick={() => setCat(c.id)}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn-secondary min-h-11 shrink-0 px-3 text-sm"
              onClick={toggleViewMode}
              aria-label={viewMode === 'list' ? 'Chuyển sang dạng ô vuông' : 'Chuyển sang dạng danh sách'}
            >
              <Icon name={viewMode === 'list' ? 'box' : 'menu'} size={18} />
              <span>{viewMode === 'list' ? 'Ô vuông' : 'Danh sách'}</span>
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <NeedShiftBanner className="mb-3" />
          {products && products.length === 0 && (
            <Empty>
              Chưa có {itemUnit} nào để bán.
              <br />
              <Link to="/products" className="btn-primary mt-4">
                Thêm {itemUnit} đầu tiên
              </Link>
            </Empty>
          )}
          {products && products.length > 0 && visible.length === 0 && (
            <Empty>Không tìm thấy {itemUnit} phù hợp.</Empty>
          )}
          {visible.length > 0 && viewMode === 'list' && (
            <div className="card divide-y divide-stone-100 overflow-hidden">
              {visible.map((p) => {
                const inCart = qtyByProduct.get(p.id) ?? 0;
                const out = p.trackStock && p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => tap(p)}
                    className={`flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors duration-150 hover:bg-stone-50 active:bg-stone-100 ${
                      inCart ? 'bg-brand-50/60' : ''
                    }`}
                  >
                    {p.image && (
                      <img
                        src={p.image}
                        alt=""
                        className={`h-10 w-10 shrink-0 rounded-xl object-cover ${out ? 'opacity-50' : ''}`}
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-sm leading-snug font-medium text-stone-900 sm:text-base">
                        {p.name}
                      </span>
                      {p.trackStock && (
                        <span
                          className={`mt-0.5 block text-xs tabular-nums ${out ? 'font-medium text-red-600' : 'text-stone-500'}`}
                        >
                          {out ? 'Hết' : `Còn ${fmt(p.stock)}`}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold text-stone-900 tabular-nums sm:text-base">
                        {vnd(p.price)}
                      </span>
                      {inCart > 0 && (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-medium text-white tabular-nums">
                          {inCart}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {visible.length > 0 && viewMode === 'grid' && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]">
              {visible.map((p) => {
                const inCart = qtyByProduct.get(p.id) ?? 0;
                const out = p.trackStock && p.stock <= 0;
                const color = colorOf(p.categoryId);
                const initial = [...p.name.trim()][0]?.toUpperCase() ?? '?';
                return (
                  <button
                    key={p.id}
                    onClick={() => tap(p)}
                    className={`card relative flex min-w-0 flex-col text-left transition-[transform,background-color] duration-150 hover:bg-stone-50 active:scale-[0.98] ${inCart ? 'border-brand-600 ring-2 ring-brand-600' : ''}`}
                  >
                    {p.image ? (
                      <img
                        src={p.image}
                        alt=""
                        className={`aspect-square w-full shrink-0 rounded-t-2xl object-cover ${out ? 'opacity-50' : ''}`}
                      />
                    ) : (
                      <span
                        aria-hidden
                        className={`flex aspect-square w-full shrink-0 items-center justify-center rounded-t-2xl text-[2rem] leading-none font-semibold ${color.bg} ${color.text} ${out ? 'opacity-50' : ''}`}
                      >
                        {initial}
                      </span>
                    )}
                    <span className="flex flex-1 flex-col p-2.5 sm:p-3">
                      <span className="line-clamp-2 flex-1 text-sm leading-tight font-medium text-stone-900 sm:text-base">
                        {p.name}
                      </span>
                      <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-1 gap-y-0.5">
                        <span className="text-sm font-medium text-stone-900 tabular-nums sm:text-base">
                          {vnd(p.price)}
                        </span>
                        {p.trackStock && (
                          <span className={`text-xs tabular-nums ${out ? 'font-medium text-red-600' : 'text-stone-500'}`}>
                            {out ? 'Hết' : `Còn ${fmt(p.stock)}`}
                          </span>
                        )}
                      </span>
                    </span>
                    {inCart > 0 && (
                      <span className="absolute -top-2 -right-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-600 px-2 text-sm font-medium text-white ring-2 ring-white tabular-nums">
                        {inCart}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Điện thoại: thanh tóm tắt đơn ở đáy */}
        {count > 0 && (
          <div className="bottom-bar lg:hidden">
            <button className="btn-primary btn-lg w-full justify-between" onClick={() => setShowCart(true)}>
              <span className="flex items-center gap-2">
                <Icon name="cart" /> {count} {itemUnit}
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
      {pickingPlan && (
        <LevelPicker
          product={pickingPlan}
          levels={memberLevels}
          trainers={activeTrainers}
          memberName={currentMember?.name}
          memberLevel={currentMember?.level}
          onClose={() => setPickingPlan(null)}
        />
      )}
      {picking && (
        <ModifierPicker
          product={picking}
          groups={groupsOf(picking)}
          quickNotes={quickNotesForCategory(
            picking.categoryId ? categories.find((c) => c.id === picking.categoryId) : undefined,
            settings,
          )}
          onClose={() => setPicking(null)}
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
