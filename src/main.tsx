import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAutoCloudBackup } from './cloud/cloudBackup';
import { listenForInstall } from './features/settings/install';
import './index.css';

listenForInstall();
startAutoCloudBackup();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
