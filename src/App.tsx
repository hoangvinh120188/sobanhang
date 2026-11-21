import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { AdminPage } from './cloud/AdminPage';
import { useCloud } from './cloud/api';
import { AccountPage } from './features/auth/AccountPage';
import { entryStage } from './features/auth/gate';
import { LoginPage } from './features/auth/LoginPage';
import { getLastActive, shouldLock, touchActive, usePin } from './features/auth/pin';
import { PinLock } from './features/auth/PinLock';
import { PinSetupPage } from './features/auth/PinSetupPage';
import { SettingsContext } from './db/hooks';
import { db, type Settings } from './db/schema';
import { backfillSampleImages } from './db/seed';
import { CustomersPage } from './features/customers/CustomersPage';
import { FrontDeskPage } from './features/frontdesk/FrontDeskPage';
import { HandoverPage } from './features/handover/HandoverPage';
import { InventoryPage } from './features/inventory/InventoryPage';
import { KitchenJoinPage } from './features/kitchen/KitchenJoinPage';
import { KitchenPage } from './features/kitchen/KitchenPage';
import { useKitchenDevice } from './features/kitchen/kitchenDevice';
import { PurchasePage } from './features/inventory/PurchasePage';
import { InstallPage } from './features/public/InstallPage';
import { LandingPage } from './features/public/LandingPage';
import { PolicyPage } from './features/public/PolicyPage';
import { isInstalled } from './features/settings/install';
import { Onboarding } from './features/onboarding/Onboarding';
import { OrdersPage } from './features/orders/OrdersPage';
import { PosPage } from './features/pos/PosPage';
import { ProductsPage } from './features/products/ProductsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { BackupPage } from './features/settings/BackupPage';
import { CashPage } from './features/settings/CashPage';
import { DisplayPage } from './features/settings/DisplayPage';
import { MorePage } from './features/settings/MorePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TablesPage } from './features/settings/TablesPage';
import { ShiftPage } from './features/shift/ShiftPage';
import { TrainersPage } from './features/trainers/TrainersPage';
import { DialogHost } from './ui/dialogs';
import { Shell } from './ui/Layout';

const PUBLIC_PATHS = new Set(['/gioi-thieu', '/huong-dan-cai', '/chinh-sach', '/lam-mon/vao']);
const TOUCH_THROTTLE_MS = 15_000;

/** Thanh báo khi có phiên bản mới đã tải xong, chờ người dùng bấm cập nhật. */
function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="fixed inset-x-3 bottom-20 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-stone-900 p-3 pl-4 text-white shadow-xl">
      <span className="flex-1 text-sm font-medium">Có bản mới của ứng dụng.</span>
      <button className="btn bg-white text-stone-900" onClick={() => updateServiceWorker(true)}>
        Cập nhật
      </button>
    </div>
  );
}

function AuthenticatedApp({ settings, publicRoutes }: { settings: Settings; publicRoutes: ReactNode }) {
  const location = useLocation();
  const sellFree = usePin((s) => s.sellFree);
  const [locked, setLocked] = useState(() => shouldLock(getLastActive(), Date.now()));
  const lastTouchRef = useRef(0);

  useEffect(() => {
    backfillSampleImages().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (locked) return;
    const now = Date.now();
    lastTouchRef.current = now;
    touchActive(now);
  }, [locked]);

  useEffect(() => {
    const onInteract = () => {
      // Đang mở app trên quầy thì không khóa, chỉ khóa khi mở lại app sau 5 phút (xem onVisibility).
      if (locked) return;
      const now = Date.now();
      if (now - lastTouchRef.current >= TOUCH_THROTTLE_MS) {
        lastTouchRef.current = now;
        touchActive(now);
      }
    };

    const onVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        if (!locked) {
          lastTouchRef.current = now;
          touchActive(now);
        }
      } else if (shouldLock(getLastActive(), now)) {
        setLocked(true);
      }
    };

    window.addEventListener('pointerdown', onInteract, { passive: true });
    window.addEventListener('keydown', onInteract);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('keydown', onInteract);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [locked]);

  const unlock = () => {
    const now = Date.now();
    lastTouchRef.current = now;
    touchActive(now);
    setLocked(false);
  };

  const guard = (el: ReactNode) =>
    locked && sellFree ? <PinLock shopName={settings.shopName} fullScreen={false} onUnlock={unlock} /> : el;

  const isPublic = PUBLIC_PATHS.has(location.pathname);
  const showFullLock = locked && !sellFree && !isPublic;

  return (
    <SettingsContext.Provider value={settings}>
      <Routes>
        {publicRoutes}
        <Route path="dang-nhap" element={<Navigate to="/" replace />} />
        <Route element={<Shell />}>
          <Route index element={settings.businessType === 'gym' ? <Navigate to="/le-tan" replace /> : <PosPage />} />
          <Route path="ban-hang" element={<PosPage />} />
          <Route
            path="le-tan"
            element={settings.businessType === 'gym' ? <FrontDeskPage /> : <Navigate to="/" replace />}
          />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="products" element={guard(<ProductsPage />)} />
          <Route path="reports" element={guard(<ReportsPage />)} />
          <Route path="more" element={<MorePage />} />
          <Route path="inventory" element={guard(<InventoryPage />)} />
          <Route path="purchase" element={guard(<PurchasePage />)} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="hoi-vien" element={<CustomersPage />} />
          <Route
            path="pt"
            element={settings.businessType === 'gym' ? guard(<TrainersPage />) : <Navigate to="/" replace />}
          />
          <Route path="tables" element={<TablesPage />} />
          <Route path="cash" element={guard(<CashPage />)} />
          <Route path="ca" element={guard(<ShiftPage />)} />
          <Route
            path="chot-so"
            element={settings.businessType === 'gym' ? guard(<HandoverPage />) : <Navigate to="/" replace />}
          />
          <Route path="backup" element={guard(<BackupPage />)} />
          <Route path="tai-khoan" element={guard(<AccountPage />)} />
          <Route path="hien-thi" element={guard(<DisplayPage />)} />
          <Route path="settings" element={guard(<SettingsPage />)} />
          <Route path="admin" element={guard(<AdminPage />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      {showFullLock && <PinLock shopName={settings.shopName} fullScreen onUnlock={unlock} />}
    </SettingsContext.Provider>
  );
}

export function App() {
  // undefined: đang đọc; null: máy mới chưa thiết lập
  const signedIn = useCloud((s) => s.signedIn);
  const pinExists = usePin((s) => s.hasPin);
  const kitchenDevice = useKitchenDevice((s) => s.device);
  const settings = useLiveQuery(async () => (await db.settings.get('main')) ?? null);

  useEffect(() => {
    // Xin trình duyệt giữ dữ liệu lâu dài, không tự dọn khi máy đầy
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  if (settings === undefined) return null;

  const onboarded = !!settings?.onboarded;
  const stage = entryStage({ signedIn, hasPin: pinExists, onboarded, kitchen: !!kitchenDevice });

  const publicRoutes = (
    <>
      <Route path="gioi-thieu" element={<LandingPage onboarded={onboarded} />} />
      <Route path="huong-dan-cai" element={<InstallPage onboarded={onboarded} />} />
      <Route path="chinh-sach" element={<PolicyPage onboarded={onboarded} />} />
      <Route path="lam-mon/vao" element={<KitchenJoinPage onboarded={onboarded} />} />
    </>
  );

  return (
    <>
      <HashRouter>
        {stage === 'app' && settings ? (
          <AuthenticatedApp settings={settings} publicRoutes={publicRoutes} />
        ) : stage === 'kitchen' ? (
          <Routes>
            <Route path="lam-mon/vao" element={<KitchenJoinPage onboarded={onboarded} />} />
            <Route path="lam-mon" element={<KitchenPage />} />
            <Route path="*" element={<Navigate to="/lam-mon" replace />} />
          </Routes>
        ) : stage === 'login' ? (
          <Routes>
            {publicRoutes}
            <Route path="dang-nhap" element={<LoginPage onboarded={onboarded} />} />
            <Route path="/" element={<Navigate to={isInstalled() ? '/dang-nhap' : '/gioi-thieu'} replace />} />
            <Route path="*" element={<Navigate to="/dang-nhap" replace />} />
          </Routes>
        ) : stage === 'pin-setup' ? (
          <Routes>
            {publicRoutes}
            <Route path="dang-nhap" element={<Navigate to="/dat-pin" replace />} />
            <Route
              path="/"
              element={
                isInstalled() || onboarded ? (
                  <PinSetupPage mode="create" onDone={() => undefined} />
                ) : (
                  <Navigate to="/gioi-thieu" replace />
                )
              }
            />
            <Route path="dat-pin" element={<PinSetupPage mode="create" onDone={() => undefined} />} />
            <Route path="*" element={<Navigate to="/dat-pin" replace />} />
          </Routes>
        ) : (
          <Routes>
            {publicRoutes}
            {/* Vừa đăng nhập xong: vào thẳng bước thiết lập tiệm, kể cả khi mở bằng trình duyệt chưa cài app */}
            <Route path="dang-nhap" element={<Navigate to="/bat-dau" replace />} />
            <Route path="dat-pin" element={<Navigate to="/bat-dau" replace />} />
            <Route path="/" element={isInstalled() ? <Onboarding /> : <Navigate to="/gioi-thieu" replace />} />
            <Route path="bat-dau" element={<Onboarding />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </HashRouter>
      <UpdateBanner />
      <DialogHost />
    </>
  );
}
