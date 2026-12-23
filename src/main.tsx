import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const APP_BUILD_KEY = 'anara_app_build_v59';

// Disable iOS Safari pinch-to-zoom without blocking native 1-finger compositor scrolling
if (typeof window !== 'undefined') {
  const preventGesture = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
}

// Register Service Worker with aggressive auto-update so installed Android & iPhone PWAs ALWAYS get the newest UI!
if ('serviceWorker' in navigator) {
  let reloading = false;
  const triggerCleanReload = () => {
    if (reloading) return;
    try {
      if (sessionStorage.getItem('anara_reloaded_for') === APP_BUILD_KEY) return;
      sessionStorage.setItem('anara_reloaded_for', APP_BUILD_KEY);
    } catch {
      // ignore storage errors
    }
    reloading = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', triggerCleanReload);
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'ANARA_SW_UPDATED') {
      triggerCleanReload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        // Check for a fresh SW immediately on open & whenever user reopens installed PWA from Home Screen
        reg.update().catch(() => {});
        const checkUpdate = () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        };
        document.addEventListener('visibilitychange', checkUpdate);
        window.addEventListener('focus', checkUpdate);
      })
      .catch(() => {
        // Ignore SW registration failure in dev environments
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
