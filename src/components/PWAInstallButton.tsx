import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'default' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500/15 font-semibold text-sky-300 transition-colors hover:bg-sky-500/25 hover:text-sky-200 focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0 ${
          variant === 'compact' ? 'h-10 px-3.5 text-xs' : 'h-10 px-4 text-xs'
        }`}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-800 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
              <h3 className="font-display text-lg font-bold text-white">
                Install on iPhone or iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong className="text-white">Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 flex h-10 w-full items-center justify-center rounded-xl bg-amber-400 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateHandler, setUpdateHandler] = useState<(() => void) | null>(null);

  useEffect(() => {
    let timer: number | undefined;

    const handleOfflineReady = () => {
      setOfflineReady(true);
      timer = window.setTimeout(() => setOfflineReady(false), 4000);
    };

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<{ updateSW?: (reloadPage?: boolean) => Promise<void> }>;
      if (custom.detail?.updateSW) {
        const fn = custom.detail.updateSW;
        setUpdateHandler(() => () => {
          void fn(true);
        });
      }
    };

    window.addEventListener('pwa-offline-ready', handleOfflineReady);
    window.addEventListener('pwa-update-available', handleUpdate);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('pwa-offline-ready', handleOfflineReady);
      window.removeEventListener('pwa-update-available', handleUpdate);
    };
  }, []);

  if (updateHandler) {
    return (
      <div
        role="status"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-lg border border-sky-700/60 bg-slate-900/95 px-3.5 py-2 text-xs font-medium text-sky-200 shadow-lg"
      >
        <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>New version ready</span>
        <button
          type="button"
          onClick={updateHandler}
          className="rounded bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400"
        >
          Update
        </button>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-lg border border-amber-700/60 bg-slate-900/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offline · Playing from local cache</span>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div
        role="status"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-lg border border-emerald-700/60 bg-slate-900/95 px-3.5 py-2 text-xs font-medium text-emerald-300 shadow-lg"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Ready to play offline</span>
      </div>
    );
  }

  return null;
};
