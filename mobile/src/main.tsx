import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App.tsx';

// Register PWA Service Worker for offline access
const updateSW = registerSW({
  onNeedRefresh() {
    console.log('New Prepper Vault PWA version available. Refreshing...');
    updateSW(true);
  },
  onOfflineReady() {
    console.log('Prepper Vault PWA is ready to work offline!');
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
