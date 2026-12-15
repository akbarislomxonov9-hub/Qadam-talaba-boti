import React, { useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Link2,
  Lock,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { BotMessage, TelegramSessionUser } from '../types/qadam';
import { STICKER_SHIELD_IMAGE, STICKER_WELCOME_IMAGE } from '../data/seedData';

interface TelegramAuthModalProps {
  open: boolean;
  initialPurpose?: 'login' | 'link';
  initialUsername?: string;
  telegramChatId?: string;
  onClose: () => void;
  onAuthenticated: (token: string, session: TelegramSessionUser) => void;
  onAppendBotMessage: (msg: BotMessage) => void;
}

export const TelegramAuthModal: React.FC<TelegramAuthModalProps> = ({
  open,
  initialPurpose = 'login',
  initialUsername = '',
  telegramChatId = '',
  onClose,
  onAuthenticated,
  onAppendBotMessage,
}) => {
  const [authMethod, setAuthMethod] = useState<'username' | 'phone'>(
    initialPurpose === 'link' ? 'phone' : 'username'
  );
  const [showWhyHelp, setShowWhyHelp] = useState(false);

  // Phone + Telegram Code + 2FA state
  const [phoneStep, setPhoneStep] = useState<'phone' | 'code' | '2fa'>('phone');
  const [phoneInput, setPhoneInput] = useState('+998 ');
  const [challengeId, setChallengeId] = useState('');
  const [isCodeViaApp, setIsCodeViaApp] = useState(true);
  const [telegramCode, setTelegramCode] = useState('');
  const [twoFactorHint, setTwoFactorHint] = useState('');
  const [twoFactorPassword, setTwoFactorPassword] = useState('');

  // Shared student metadata
  const [displayName, setDisplayName] = useState('');
  const [groupName, setGroupName] = useState('KI-214');

  // Username instant + real Telegram bot 6/8 code flow state
  const [usernameStep, setUsernameStep] = useState<'request' | 'verify'>('request');
  const [username, setUsername] = useState(initialUsername || '@');
  const [codeLength, setCodeLength] = useState<6 | 8>(6);
  const [otpInput, setOtpInput] = useState('');
  const [botSentLive, setBotSentLive] = useState(false);
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);
  const [botHandle, setBotHandle] = useState('QadamTalabaBot');

  const [loading, setLoading] = useState(false);
  const [resendingPhone, setResendingPhone] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (!open || authMethod !== 'username' || usernameStep !== 'verify' || botSentLive) {
      return;
    }
    const timer = setInterval(() => {
      void fetch(
        `/api/auth/telegram/code-status?username=${encodeURIComponent(username)}&purpose=login`
      )
        .then((r) => r.json())
        .then((d) => {
          if (d?.deliveredToTelegram) {
            setBotSentLive(true);
            setDeepLinkUrl(null);
          }
        })
        .catch(() => null);
    }, 2000);
    return () => clearInterval(timer);
  }, [open, authMethod, usernameStep, botSentLive, username]);

  if (!open) return null;

  const nowTime = () =>
    new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });

  const handleInstantUsernameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/telegram/instant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          displayName: displayName.trim() || undefined,
          groupName: groupName.trim() || 'KI-214',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token || !data?.session) {
        setError(data?.error || '@username noto‘g‘ri');
        return;
      }
      onAuthenticated(data.token, data.session);
      onClose();
    } catch {
      setError('Server bilan aloqa o‘rnatilmadi');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/userbot/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneInput,
          displayName: displayName.trim() || undefined,
          groupName: groupName.trim() || 'KI-214',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.challengeId) {
        setError(data?.error || 'Telegramga kod yuborishda xatolik');
        return;
      }
      setChallengeId(data.challengeId);
      setPhoneInput(data.phone || phoneInput);
      setIsCodeViaApp(Boolean(data.isCodeViaApp));
      setPhoneStep('code');
    } catch {
      setError('Server bilan aloqa o‘rnatilmadi');
    } finally {
      setLoading(false);
    }
  };

  const handleResendPhoneCode = async () => {
    if (!challengeId) return;
    setError('');
    setResendingPhone(true);
    try {
      const res = await fetch('/api/userbot/resend-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Kodni qayta yuborishda xatolik');
        return;
      }
      setIsCodeViaApp(Boolean(data.isCodeViaApp));
    } catch {
      setError('Server bilan aloqa o‘rnatilmadi');
    } finally {
      setResendingPhone(false);
    }
  };

  const handleVerifyPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/userbot/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          code: telegramCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Kod noto‘g‘ri');
        return;
      }

      if (data.status === '2fa_required') {
        setTwoFactorHint(data.hint || '');
        setPhoneStep('2fa');
        return;
      }

      if (data.status === 'connected' && data.token && data.session) {
        onAppendBotMessage({
          id: `ub_connected_${Date.now()}`,
          sender: 'bot',
          command: '/profil',
          title: 'Telegram Profili Muvaffaqiyatli Ulandi',
          text: [
            `Foydalanuvchi: ${data.session.displayName} (${data.session.username})`,
            `Telefon: ${data.session.phone || phoneInput}`,
            '',
            'Avtomatik himoya yoqildi! Endi sizga kimdandir xabar, rasm, video, fayl, havola yoki QR kod kelsa, o‘zingiz tekshirmasdan turib bot avtomatik ravishda yuboruvchini (ism, ID, @username, telefon) va xavfsizlik xulosasini ko‘rsatadi.',
          ].join('\n'),
          stickerPath: STICKER_SHIELD_IMAGE,
          sentLive: true,
          timestamp: nowTime(),
        });
        onAuthenticated(data.token, data.session);
        onClose();
      }
    } catch {
      setError('Kodni tekshirishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/userbot/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          password: twoFactorPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token || !data?.session) {
        setError(data?.error || '2-bosqichli parol noto‘g‘ri');
        return;
      }

      onAppendBotMessage({
        id: `ub_2fa_connected_${Date.now()}`,
        sender: 'bot',
        command: '/profil',
        title: 'Profil 2FA bilan Ulandi va Avtomatik Himoya Faol',
        text: [
          `Foydalanuvchi: ${data.session.displayName} (${data.session.username})`,
          `Telefon: ${data.session.phone || phoneInput}`,
          '',
          'Endi keluvchi barcha xabarlar, rasmlar, videolar, QR kodlar va fayllar avtomatik nazoratga olindi.',
        ].join('\n'),
        stickerPath: STICKER_SHIELD_IMAGE,
        sentLive: true,
        timestamp: nowTime(),
      });
      onAuthenticated(data.token, data.session);
      onClose();
    } catch {
      setError('2-bosqichli parolni tekshirishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestUsernameOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/telegram/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          displayName: displayName.trim() || undefined,
          groupName: groupName.trim() || 'KI-214',
          codeLength,
          purpose: 'login',
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Kod yuborishda xatolik');
        return;
      }

      if (data?.botPost) {
        onAppendBotMessage({
          id: data.botPost.id,
          sender: 'bot',
          command: data.botPost.command,
          title: data.botPost.title,
          text: data.botPost.text,
          stickerPath: data.botPost.stickerPath || STICKER_WELCOME_IMAGE,
          buttons: data.botPost.buttons,
          sentLive: data.sentLive,
          timestamp: nowTime(),
        });
      }

      setBotSentLive(Boolean(data.sentLive));
      setDeepLinkUrl(typeof data.deepLinkUrl === 'string' ? data.deepLinkUrl : null);
      if (data.botUsername) setBotHandle(String(data.botUsername));
      setUsername(data.username || username);
      setUsernameStep('verify');
    } catch {
      setError('Server bilan aloqa o‘rnatilmadi');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUsernameOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/telegram/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          code: otpInput,
          purpose: 'login',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token || !data?.session) {
        setError(data?.error || 'Kod noto‘g‘ri');
        return;
      }
      onAuthenticated(data.token, data.session);
      onClose();
    } catch {
      setError('Tasdiqlashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="liquid-glass rounded-[32px] max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl liquid-btn-emerald flex items-center justify-center shrink-0">
              {authMethod === 'phone' ? (
                <Link2 className="w-5 h-5" />
              ) : (
                <KeyRound className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {authMethod === 'username'
                  ? 'Telegram @username va Bot kodi'
                  : 'Telefon raqamga Haqiqiy Telegram Kodi'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {authMethod === 'username'
                  ? '@QadamTalabaBot orqali Telegramingizga haqiqiy 6/8 xonali kod'
                  : 'Telegram rasmiy chatiga 5 xonali kod + 2FA parol bilan ulanish'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Auth Method Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 liquid-glass-subtle rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setAuthMethod('username');
              setError('');
            }}
            className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer liquid-transition ${
              authMethod === 'username'
                ? 'liquid-glass-azure text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            @username + Bot kodi
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('phone');
              setError('');
            }}
            className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer liquid-transition ${
              authMethod === 'phone'
                ? 'liquid-btn-emerald'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Telefon (Rasmiy kod)
          </button>
        </div>

        {/* Why link profile toggle */}
        <button
          type="button"
          onClick={() => setShowWhyHelp((v) => !v)}
          className="w-full liquid-btn-violet rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
          Profil ulash nimaga kerak?
        </button>

        {showWhyHelp && (
          <div className="liquid-glass-subtle rounded-2xl p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1.5 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-white">
              Profil ulanganda nimalar avtomatik ishlaydi:
            </p>
            <p>• Sizga kimdandir xabar, rasm, video, fayl yoki QR kod kelsa, bot avtomatik ko‘rib tahlil qiladi (o‘zingiz tekshirishingiz shart emas).</p>
            <p>• Yuboruvchining ismi, Telegram ID raqami, @username’i va telefon raqami (ochiq bo‘lsa) darhol bot xabarida chiqadi.</p>
            <p>• Xavfli havolalar, soxta domenlar va zararli fayllar aniqlansa darhol ogohlantirish yuboriladi.</p>
          </div>
        )}

        {/* METHOD 1: REAL PHONE -> TELEGRAM CODE -> 2FA PASSWORD */}
        {authMethod === 'phone' && (
          <>
            {phoneStep === 'phone' && (
              <form onSubmit={(e) => void handleSendPhoneCode(e)} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Telegram telefon raqamingiz
                  </span>
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Ismingiz (ixtiyoriy)
                    </span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Akbar"
                      className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Guruh
                    </span>
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="KI-214"
                      className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                </div>

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] rounded-2xl liquid-btn-emerald text-xs font-semibold cursor-pointer"
                >
                  {loading ? 'Telegramga kod yuborilmoqda...' : 'Telegramga kod yuborish'}
                </button>
              </form>
            )}

            {phoneStep === 'code' && (
              <form onSubmit={(e) => void handleVerifyPhoneCode(e)} className="space-y-3.5">
                <div className="liquid-glass-subtle rounded-2xl p-3.5 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    Kod {phoneInput} raqamiga yuborildi
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {isCodeViaApp
                      ? 'Telegram ilovangizdagi rasmiy “Telegram” chatiga kelgan 5 xonali kodni kiriting.'
                      : 'Telefon raqamingizga SMS orqali kelgan Telegram kodini kiriting.'}
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Telegramdan kelgan kod
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={8}
                    value={telegramCode}
                    onChange={(e) => setTelegramCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="12345"
                    className="w-full px-4 py-3 rounded-2xl liquid-glass-subtle text-center text-xl tracking-[0.28em] font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

                <button
                  type="button"
                  disabled={resendingPhone}
                  onClick={() => void handleResendPhoneCode()}
                  className="w-full min-h-[38px] rounded-2xl liquid-glass-subtle text-xs font-medium text-blue-700 dark:text-blue-300 cursor-pointer"
                >
                  {resendingPhone ? 'Qayta yuborilmoqda...' : 'Kod kelmadimi? Qayta yuborish (Telegram / SMS)'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneStep('phone');
                      setTelegramCode('');
                      setError('');
                    }}
                    className="px-4 min-h-[44px] rounded-2xl liquid-glass-subtle text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Orqaga
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-h-[44px] rounded-2xl liquid-btn-emerald text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {loading ? 'Tekshirilmoqda...' : 'Kodni tasdiqlash'}
                  </button>
                </div>
              </form>
            )}

            {phoneStep === '2fa' && (
              <form onSubmit={(e) => void handleVerifyTwoFactor(e)} className="space-y-3.5">
                <div className="liquid-glass-subtle rounded-2xl p-3.5 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                    <Lock className="w-4 h-4" />
                    2-bosqichli parol (2FA) yoqilgan
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    Akkauntingizda ikki bosqichli himoya o‘rnatilgan. Telegram bulutli parolingizni kiriting.
                  </p>
                  {twoFactorHint && (
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Eslatma (Hint): {twoFactorHint}
                    </p>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    2-bosqichli parol (2FA password)
                  </span>
                  <input
                    type="password"
                    required
                    value={twoFactorPassword}
                    onChange={(e) => setTwoFactorPassword(e.target.value)}
                    placeholder="Parolingizni kiriting"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </label>

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] rounded-2xl liquid-btn-amber text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {loading ? 'Tasdiqlanmoqda...' : '2-bosqichli parolni tasdiqlash'}
                </button>
              </form>
            )}
          </>
        )}

        {/* METHOD 2: REAL TELEGRAM BOT 6/8 CODE OR INSTANT @USERNAME ENTRY */}
        {authMethod === 'username' && (
          <>
            {usernameStep === 'request' ? (
              <form onSubmit={(e) => void handleRequestUsernameOtp(e)} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Telegram @username
                  </span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@talaba_uz"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Ismingiz (ixtiyoriy)
                    </span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Akbar"
                      className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Guruh
                    </span>
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="KI-214"
                      className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                    Telegram botga keladigan kod uzunligi
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCodeLength(6)}
                      className={`min-h-[42px] rounded-2xl text-xs font-semibold cursor-pointer liquid-transition ${
                        codeLength === 6
                          ? 'liquid-btn-violet'
                          : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      6 xonali kod
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeLength(8)}
                      className={`min-h-[42px] rounded-2xl text-xs font-semibold cursor-pointer liquid-transition ${
                        codeLength === 8
                          ? 'liquid-btn-amber'
                          : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      8 xonali kod
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] rounded-2xl liquid-glass-azure text-white text-xs font-semibold cursor-pointer"
                >
                  {loading
                    ? 'Telegramga yuborilmoqda...'
                    : `Telegramga haqiqiy ${codeLength} xonali kod yuborish`}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={(e) => void handleInstantUsernameLogin(e as unknown as React.FormEvent)}
                  className="w-full min-h-[40px] rounded-2xl liquid-glass-subtle text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Kodsiz darhol @username bilan hisob ochish
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleVerifyUsernameOtp(e)} className="space-y-4">
                <div className="liquid-glass-subtle rounded-2xl p-3.5 space-y-2.5 text-xs">
                  {botSentLive ? (
                    <>
                      <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        Haqiqiy {codeLength} xonali kod Telegramingizga yuborildi ({username})
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        Telegram ilovangizda <strong>@{botHandle}</strong> chatini ochib kelgan kodni kiriting.
                      </p>
                      <a
                        href={`https://t.me/${botHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[40px] rounded-2xl liquid-glass-azure text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        @{botHandle} chatini Telegramda ochish
                      </a>
                    </>
                  ) : deepLinkUrl ? (
                    <>
                      <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        Kodni haqiqiy Telegramga olish uchun Start bosing
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        @{botHandle} boti sizga kod yuborishi uchun quyidagi tugmani bosib Telegramda <strong>Start</strong> tugmasini bosing — kod darhol chatga keladi.
                      </p>
                      <a
                        href={deepLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[44px] rounded-2xl liquid-btn-emerald text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        Telegramda haqiqiy kodni olish (@{botHandle})
                      </a>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      Tasdiqlash kodini kiriting ({username})
                    </div>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Telegramdan kelgan {codeLength} xonali kodni kiriting
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={codeLength}
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder={codeLength === 8 ? '12345678' : '123456'}
                    className="w-full px-4 py-3 rounded-2xl liquid-glass-subtle text-center text-xl tracking-[0.28em] font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setUsernameStep('request');
                      setOtpInput('');
                      setDeepLinkUrl(null);
                      setBotSentLive(false);
                      setError('');
                    }}
                    className="px-4 min-h-[44px] rounded-2xl liquid-glass-subtle text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Orqaga
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-h-[44px] rounded-2xl liquid-btn-emerald text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {loading ? 'Tekshirilmoqda...' : 'Kodni tasdiqlash'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
