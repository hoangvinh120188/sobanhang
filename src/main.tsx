import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAutoCloudBackup } from './cloud/cloudBackup';
import { startKitchenLink } from './cloud/kitchenLink';
import { listenForInstall } from './features/settings/install';
import { applyDisplay, loadDisplay } from './ui/display';
import './index.css';

applyDisplay(loadDisplay());
listenForInstall();
startAutoCloudBackup();
void startKitchenLink();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
