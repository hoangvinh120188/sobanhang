import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { AdminPage } from './cloud/AdminPage';
import { useCloud } from './cloud/api';
import { AccountPage } from './features/auth/AccountPage';
import { entryStage } from './features/auth/gate';
import { LoginPage } from './features/auth/LoginPage';
import { SettingsContext } from './db/hooks';
import { db } from './db/schema';
import { CustomersPage } from './features/customers/CustomersPage';
import { InventoryPage } from './features/inventory/InventoryPage';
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
import { DialogHost } from './ui/dialogs';
import { Shell } from './ui/Layout';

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

export function App() {
  // undefined: đang đọc; null: máy mới chưa thiết lập
  const signedIn = useCloud((s) => s.signedIn);
  const settings = useLiveQuery(async () => (await db.settings.get('main')) ?? null);

  useEffect(() => {
    // Xin trình duyệt giữ dữ liệu lâu dài, không tự dọn khi máy đầy
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  if (settings === undefined) return null;

  const onboarded = !!settings?.onboarded;
  const stage = entryStage({ signedIn, onboarded });

  const publicRoutes = (
    <>
      <Route path="gioi-thieu" element={<LandingPage onboarded={onboarded} />} />
      <Route path="huong-dan-cai" element={<InstallPage onboarded={onboarded} />} />
      <Route path="chinh-sach" element={<PolicyPage onboarded={onboarded} />} />
    </>
  );

  return (
    <>
      <HashRouter>
        {stage === 'app' && settings ? (
          <SettingsContext.Provider value={settings}>
            <Routes>
              {publicRoutes}
              <Route path="dang-nhap" element={<Navigate to="/" replace />} />
              <Route element={<Shell />}>
                <Route index element={<PosPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="more" element={<MorePage />} />
                <Route path="inventory" element={<InventoryPage />} />
                <Route path="purchase" element={<PurchasePage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="tables" element={<TablesPage />} />
                <Route path="cash" element={<CashPage />} />
                <Route path="backup" element={<BackupPage />} />
                <Route path="tai-khoan" element={<AccountPage />} />
                <Route path="hien-thi" element={<DisplayPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </SettingsContext.Provider>
        ) : stage === 'login' ? (
          <Routes>
            {publicRoutes}
            <Route path="dang-nhap" element={<LoginPage onboarded={onboarded} />} />
            <Route path="/" element={<Navigate to={isInstalled() ? '/dang-nhap' : '/gioi-thieu'} replace />} />
            <Route path="*" element={<Navigate to="/dang-nhap" replace />} />
          </Routes>
        ) : (
          <Routes>
            {publicRoutes}
            {/* Vừa đăng nhập xong: vào thẳng bước thiết lập tiệm, kể cả khi mở bằng trình duyệt chưa cài app */}
            <Route path="dang-nhap" element={<Navigate to="/bat-dau" replace />} />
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
