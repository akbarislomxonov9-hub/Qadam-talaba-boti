import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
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
  const [isInIframe, setIsInIframe] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [defaultTab, setDefaultTab] = useState<DeviceTab>('phone');
  const [installParamRequested, setInstallParamRequested] = useState(false);

  useEffect(() => {
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const params = new URLSearchParams(window.location.search);
    setInstallParamRequested(params.get('install') === '1');

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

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

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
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
    isInIframe,
    isIOS,
    defaultTab,
    installParamRequested,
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
  const {
    isInstallable,
    isInstalled,
    isInIframe,
    isIOS,
    defaultTab,
    installParamRequested,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>(defaultTab);
  const [autoBannerDismissed, setAutoBannerDismissed] = useState(false);

  useEffect(() => {
    setDeviceTab(defaultTab);
  }, [defaultTab]);

  // If already running as an installed native PWA app
  if (isInstalled) {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-400/40 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Ilova o‘rnatilgan</span>
      </span>
    );
  }

  const standaloneInstallUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?install=1` : '/?install=1';

  return (
    <>
      {/* 1. Native OS / Chromium App Install Prompt Ready */}
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className={`pro-btn liquid-glass-azure inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 min-h-[36px]' : 'px-4 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{compact ? 'O‘rnatish' : 'Ilovani o‘rnatish'}</span>
        </button>
      ) : isInIframe ? (
        /* 2. Inside iframe preview: browsers forbid beforeinstallprompt inside iframes — hand off directly via real anchor link to top-level PWA */
        <a
          href={standaloneInstallUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void warmOfflineCache()}
          className={`pro-btn liquid-glass-azure inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 min-h-[36px]' : 'px-4 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{compact ? 'Ilova' : 'Ilovani o‘rnatish'}</span>
          <ExternalLink className="w-3 h-3 opacity-85" />
        </a>
      ) : (
        /* 3. Top-level browser where beforeinstallprompt isn't active yet (iOS Safari, macOS Safari, Firefox, or Chrome menu install) */
        <button
          type="button"
          onClick={() => {
            void warmOfflineCache();
            setShowGuide(true);
          }}
          className={`pro-btn liquid-glass-azure inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 min-h-[36px]' : 'px-4 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{compact ? 'Ilova' : isIOS ? 'Telefonga o‘rnatish' : 'Ilovani o‘rnatish'}</span>
        </button>
      )}

      {/* Top-level instant App Install prompt banner when opened via ?install=1 */}
      {!compact && !isInIframe && installParamRequested && !autoBannerDismissed && (
        <div className="fixed top-20 inset-x-4 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto liquid-glass rounded-3xl px-4 py-3 shadow-2xl border border-blue-400/50 max-w-lg w-full flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                {isInstallable
                  ? 'open ilovasi o‘rnatishga tayyor!'
                  : 'open ilovasini qurilmangizga o‘rnating'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {isInstallable
                  ? 'Tugmani bosing — telefon, kompyuter yoki planshetga haqiqiy ilova sifatida o‘rnatiladi.'
                  : isIOS
                  ? 'Safari pastidagi Ulashish (Share) → Bosh ekranga qo‘shish tugmasini bosing.'
                  : 'Brauzer manzil satridagi O‘rnatish (⊕) belgisini bosing.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="pro-btn liquid-glass-azure px-4 py-2 rounded-2xl text-xs font-semibold text-white cursor-pointer"
                >
                  O‘rnatish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="pro-btn liquid-glass-azure px-3.5 py-2 rounded-2xl text-xs font-semibold text-white cursor-pointer"
                >
                  Ko‘rsatish
                </button>
              )}
              <button
                type="button"
                onClick={() => setAutoBannerDismissed(true)}
                className="min-h-[34px] min-w-[34px] rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="open ilovasini qurilmaga o‘rnatish"
        >
          <div className="liquid-glass rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  open ilovasini qurilmaga o‘rnatish
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Brauzer orqali alohida dastur (PWA) sifatida o‘rnating — ikonka bilan chiqadi va internetsiz ishlaydi.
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
                        : 'text-slate-700 dark:text-slate-300'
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
                <p>
                  <strong>Android (Chrome / Edge):</strong> Yuqori o‘ng burchakdagi <strong>⋮ → Ilovani o‘rnatish (Install app)</strong> ni bosing — telefonga ilova bo‘lib o‘rnatiladi.
                </p>
                <p>
                  <strong>iPhone (Safari):</strong> Pastdagi <strong>Ulashish (Share) → Bosh ekranga qo‘shish (Add to Home Screen)</strong> ni bosing.
                </p>
              </div>
            )}

            {deviceTab === 'desktop' && (
              <div className="liquid-glass-subtle rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5 leading-relaxed">
                <p>
                  <strong>Windows / macOS (Chrome / Edge):</strong> Manzil satri o‘ng burchagidagi <strong>O‘rnatish (⊕ / 📥)</strong> belgisini bosing — kompyuterga mustaqil dastur sifatida o‘rnatiladi.
                </p>
                <p>
                  <strong>macOS Safari:</strong> Yuqori menyudan <strong>File → Add to Dock</strong> ni tanlang.
                </p>
              </div>
            )}

            {deviceTab === 'tablet' && (
              <div className="liquid-glass-subtle rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5 leading-relaxed">
                <p>
                  <strong>iPad (Safari):</strong> Yuqori paneldagi <strong>Ulashish (Share) → Bosh ekranga qo‘shish</strong> ni bosing.
                </p>
                <p>
                  <strong>Android Planshet (Chrome):</strong> <strong>⋮ menyu → Ilovani o‘rnatish</strong> ni tanlang.
                </p>
              </div>
            )}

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
                <span>Hoziroq ilova sifatida o‘rnatish</span>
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
