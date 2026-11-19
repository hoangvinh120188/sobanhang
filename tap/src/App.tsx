import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { DialogHost } from '../../src/ui/dialogs';
import { OnboardingFlow } from './components/OnboardingFlow';
import { Shell } from './components/Shell';
import { ensureTapInitialized } from './db';
import { useTapSettings } from './hooks/useTapData';
import { BackupPage } from './pages/BackupPage';
import { BodyPage } from './pages/BodyPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HistoryPage } from './pages/HistoryPage';
import { MorePage } from './pages/MorePage';
import { ProgramsPage } from './pages/ProgramsPage';
import { ReceiveProgramPage } from './pages/ReceiveProgramPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkoutDetailPage } from './pages/WorkoutDetailPage';
import { WorkoutPage } from './pages/WorkoutPage';

function TapUpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="fixed inset-x-3 bottom-20 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-stone-900 p-3 pl-4 text-white shadow-xl">
      <span className="flex-1 text-sm font-medium">Có bản mới của Sổ Tập.</span>
      <button
        type="button"
        className="btn bg-white text-stone-900"
        onClick={() => updateServiceWorker(true)}
      >
        Cập nhật
      </button>
    </div>
  );
}

function TapRouter() {
  const settings = useTapSettings();
  const location = useLocation();

  if (!settings) return null;

  // Luôn cho phép mở thẳng link nhận giáo trình dù người dùng chưa qua màn mở lần đầu
  if (location.pathname === '/nhan') {
    return (
      <Routes>
        <Route path="nhan" element={<ReceiveProgramPage />} />
      </Routes>
    );
  }

  if (!settings.onboarded) {
    return <OnboardingFlow />;
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<WorkoutPage />} />
        <Route path="lich-su" element={<HistoryPage />} />
        <Route path="lich-su/:id" element={<WorkoutDetailPage />} />
        <Route path="co-the" element={<BodyPage />} />
        <Route path="them" element={<MorePage />} />
        <Route path="giao-trinh" element={<ProgramsPage />} />
        <Route path="bai-tap" element={<ExercisesPage />} />
        <Route path="cai-dat" element={<SettingsPage />} />
        <Route path="sao-luu" element={<BackupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    ensureTapInitialized().then(() => setReady(true));
  }, []);

  if (!ready) return null;

  return (
    <>
      <HashRouter>
        <TapRouter />
      </HashRouter>
      <TapUpdateBanner />
      <DialogHost />
    </>
  );
}
