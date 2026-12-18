import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function markOfflineReady() {
  try {
    localStorage.setItem('qadam_pwa_offline_ready', '1');
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('qadam:pwa-offline-ready'));
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (reg.active || reg.installing || reg.waiting) {
          markOfflineReady();
        }
      })
      .catch(() => null);
  } else {
    registerSW({
      immediate: true,
      onOfflineReady: markOfflineReady,
      onNeedRefresh() {
        window.dispatchEvent(new CustomEvent('qadam:pwa-need-refresh'));
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
