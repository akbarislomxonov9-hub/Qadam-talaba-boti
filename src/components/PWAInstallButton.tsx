import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDriveDownload,
  Laptop,
  RefreshCw,
  Smartphone,
  Tablet,
  WifiOff,
  X,
} from 'lucide-react';
import { getOfflineOutboxCount, warmOfflineCache } from '../lib/offlineSync';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type DeviceTab = 'phone' | 'desktop' | 'tablet';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [defaultTab, setDefaultTab] = useState<DeviceTab>('phone');
  const [offlineReady, setOfflineReady] = useState<boolean>(() => {
    try {
      return localStorage.getItem('qadam_pwa_offline_ready') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosMatch = /iphone|ipad|ipod/.test(ua);
    setIsIOS(iosMatch);

    if (/ipad|tablet/.test(ua) || (window.innerWidth >= 640 && window.innerWidth < 1024)) {
      setDefaultTab('tablet');
    } else if (window.innerWidth >= 1024 && !/android|iphone|mobile/.test(ua)) {
      setDefaultTab('desktop');
    } else {
      setDefaultTab('phone');
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const onOfflineReady = () => setOfflineReady(true);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('qadam:pwa-offline-ready', onOfflineReady);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('qadam:pwa-offline-ready', onOfflineReady);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      void warmOfflineCache();
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    defaultTab,
    offlineReady,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, defaultTab, offlineReady, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>(defaultTab);
  const [warming, setWarming] = useState(false);
  const [cachedCount, setCachedCount] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('qadam_pwa_cached_assets') || '0');
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    setDeviceTab(defaultTab);
  }, [defaultTab]);

  const handleWarmCache = async () => {
    setWarming(true);
    try {
      const count = await warmOfflineCache();
      setCachedCount(count);
    } finally {
      setWarming(false);
    }
  };

  if (isInstalled && compact) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className={`pro-btn liquid-glass-azure inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 min-h-[36px]' : 'px-4 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{compact ? 'Yuklash' : 'Ilovani yuklab olish'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`pro-btn liquid-glass-subtle inline-flex items-center gap-1.5 rounded-2xl text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/70 whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 min-h-[36px]' : 'px-3.5 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>
            {isInstalled
              ? 'Oflayn tayyor'
              : compact
              ? 'Ilova'
              : isIOS
              ? 'Telefonga yuklash'
              : 'Ilovani yuklash'}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Qadam ilovasini o‘rnatish va oflayn rejim"
        >
          <div className="liquid-glass rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Qadam ilovasini o‘rnatish
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Telefon, kompyuter va planshetga alohida ilova sifatida o‘rnating — internetsiz ham ishlaydi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Device selector tabs: Telefon / Kompyuter / Planshet */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl liquid-glass-subtle">
              {(
                [
                  ['phone', 'Telefon', Smartphone],
                  ['desktop', 'Kompyuter', Laptop],
                  ['tablet', 'Planshet', Tablet],
                ] as const
              ).map(([key, label, Icon]) => {
                const active = deviceTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDeviceTab(key)}
                    className={`min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer liquid-transition ${
                      active
                        ? 'liquid-glass-azure text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {deviceTab === 'phone' && (
              <div className="liquid-glass-subtle rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5 leading-relaxed">
                <div>
                  <strong className="text-slate-900 dark:text-white">Android (Chrome / Edge):</strong>{' '}
                  O‘ng yuqoridagi <strong>⋮ menyu → Ilovani o‘rnatish (Install app)</strong> tugmasini bosing.
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white">iPhone (Safari):</strong>{' '}
                  Pastki paneldan <strong>Ulashish (Share)</strong> belgisi → <strong>Bosh ekranga qo‘shish (Add to Home Screen)</strong> ni tanlang.
                </div>
              </div>
            )}

            {deviceTab === 'desktop' && (
              <div className="liquid-glass-subtle rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5 leading-relaxed">
                <div>
                  <strong className="text-slate-900 dark:text-white">Windows / macOS / Linux (Chrome / Edge):</strong>{' '}
                  Manzil satri o‘ng burchagidagi <strong>O‘rnatish (⊕ / 📥)</strong> belgisini yoki menyudan <strong>«Qadam» ilovasini o‘rnatish</strong> tugmasini bosing.
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white">macOS Safari:</strong>{' '}
                  Yuqori menyudan <strong>File → Add to Dock</strong> ni tanlang.
                </div>
              </div>
            )}

            {deviceTab === 'tablet' && (
              <div className="liquid-glass-subtle rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5 leading-relaxed">
                <div>
                  <strong className="text-slate-900 dark:text-white">iPadOS (Safari):</strong>{' '}
                  Yuqori paneldagi <strong>Ulashish (Share) → Bosh ekranga qo‘shish</strong> ni tanlang.
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white">Android Planshet (Chrome):</strong>{' '}
                  Manzil satridagi o‘rnatish tugmasi yoki <strong>⋮ → Ilovani o‘rnatish</strong> orqali o‘rnating.
                </div>
              </div>
            )}

            {/* Offline readiness & manual cache warm */}
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {offlineReady
                    ? `Oflayn rejim tayyor${cachedCount > 0 ? ` (${cachedCount} ta resurs keshlandi)` : ''}`
                    : 'Oflayn kesh tayyorlanmoqda'}
                </span>
                <button
                  type="button"
                  disabled={warming}
                  onClick={() => void handleWarmCache()}
                  className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  {warming ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <HardDriveDownload className="w-3 h-3" />
                  )}
                  <span>{warming ? 'Saqlanmoqda...' : 'Oflayn keshni yangilash'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Dars jadvali, vazifalar, imtihonlar, baholar, konspektlar, fleshkartalar, Fokus taymer, Boyqush va lokal bot internetsiz ham ishlaydi. Internet qaytishi bilan kutilayotgan amallar avtomatik sinxronlanadi.
              </p>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => {
                  void install();
                  setShowGuide(false);
                }}
                className="w-full py-2.5 rounded-2xl liquid-glass-azure text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Hoziroq yuklab olish va o‘rnatish</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-2xl liquid-glass-subtle text-slate-800 dark:text-slate-100 text-sm font-medium cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [queuedCount, setQueuedCount] = useState<number>(() => getOfflineOutboxCount());

  useEffect(() => {
    const onQueueChange = (e: Event) => {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      setQueuedCount(typeof detail?.count === 'number' ? detail.count : getOfflineOutboxCount());
    };
    window.addEventListener('qadam:outbox-changed', onQueueChange);
    return () => window.removeEventListener('qadam:outbox-changed', onQueueChange);
  }, []);

  if (isOnline && queuedCount === 0) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 liquid-glass px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-100 border border-amber-400/60 shadow-xl max-w-xs sm:max-w-md">
      <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>
        {!isOnline
          ? `Oflayn rejim — jadval, vazifa, baho va lokal bot ishlamoqda${
              queuedCount > 0 ? ` (${queuedCount} ta navbatda)` : ''
            }`
          : `${queuedCount} ta oflayn harakat Telegram bilan sinxronlanmoqda...`}
      </span>
    </div>
  );
};
