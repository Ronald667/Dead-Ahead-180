import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

let hadController =
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  Boolean(navigator.serviceWorker.controller);

let updatePrompted = false;

const dispatchUpdateAvailable = (action: (reloadPage?: boolean) => Promise<void>) => {
  if (updatePrompted) return;
  updatePrompted = true;
  window.dispatchEvent(new CustomEvent('pwa-update-available', {detail: {updateSW: action}}));
};

const updateSW = registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('pwa-offline-ready'));
  },
  onNeedRefresh() {
    dispatchUpdateAvailable(updateSW);
  },
  onRegisteredSW(swUrl, registration) {
    if (!registration) return;

    let lastCheck = 0;
    const CHECK_COOLDOWN_MS = 15_000;
    const POLL_INTERVAL_MS = 5 * 60 * 1000;

    const checkForUpdate = async () => {
      if (!navigator.onLine || registration.installing) return;
      const now = Date.now();
      if (now - lastCheck < CHECK_COOLDOWN_MS) return;
      lastCheck = now;

      try {
        const resp = await fetch(swUrl, {
          cache: 'no-store',
        });
        if (resp.status === 200) {
          await registration.update();
        }
      } catch {
        // Offline or transient network error — keep using cached app
      }
    };

    void checkForUpdate();
    window.setInterval(() => void checkForUpdate(), POLL_INTERVAL_MS);
    window.addEventListener('online', () => void checkForUpdate());
    window.addEventListener('focus', () => void checkForUpdate());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    });
  },
});

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      dispatchUpdateAvailable(async () => {
        window.location.reload();
      });
    } else {
      hadController = true;
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
