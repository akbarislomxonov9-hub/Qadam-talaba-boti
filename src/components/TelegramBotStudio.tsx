import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSearch,
  Link2,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  BOT_AVATAR_IMAGE,
  BOT_DESCRIPTION_BANNER_IMAGE,
  PREMIUM_STICKERS,
  STICKER_DIPLOMA_IMAGE,
  STICKER_HOMEWORK_IMAGE,
  STICKER_SCHEDULE_IMAGE,
  STICKER_SHIELD_IMAGE,
  STICKER_TROPHY_IMAGE,
  STICKER_WELCOME_IMAGE,
} from '../data/seedData';
import type {
  BotMessage,
  ButtonColorVariant,
  ExamItem,
  GradeItem,
  HomeworkItem,
  IncomingSenderInfo,
  LeaderboardEntry,
  ScheduleItem,
  SecurityScanReport,
  TelegramSessionUser,
} from '../types/qadam';
import { safePostJson } from '../lib/safeFetch';
import {
  analyzeFileOffline,
  analyzeUrlOffline,
  buildOfflineBotReply,
  enqueueOfflineAction,
} from '../lib/offlineSync';

interface BotProfileState {
  name: string;
  username: string;
  shortDescription: string;
  description: string;
  avatarPath: string;
  descriptionPicPath: string;
}

interface TelegramBotStudioProps {
  studentName: string;
  studentGroup: string;
  telegramSession: TelegramSessionUser | null;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentXp: number;
  currentGpa: number;
  messages: BotMessage[];
  onAppendMessage: (msg: BotMessage) => void;
  onNavigateToSection?: (sectionId: string) => void;
  onOpenAuthModal: (purpose: 'login' | 'link') => void;
  onSessionConnected?: (token: string, session: TelegramSessionUser) => void;
  telegramChatId: string;
  onChangeTelegramChatId: (chatId: string) => void;
}

const DEFAULT_PROFILE_STATE: BotProfileState = {
  name: 'Talaba | Xavfsizlik',
  username: '@QadamTalabaBot',
  shortDescription:
    'Talaba | Xavfsizlik — dars jadvali, vazifa, viktorina, talaba ovqat, Boyqush AI va 24/7 xavfsizlik boti.',
  description: [
    'Talaba | Xavfsizlik boti talabalik hayotingiz va akkauntingizni himoya qilib, tartibli boshqarishga yordam beradi:',
    '',
    '• Haftalik dars jadvali va auditoriya vaqtlari',
    '• Uyga vazifalar va imtihon kunlari bo‘yicha Telegram eslatmalari',
    '• Baholar va semestr GPA statistikasi',
    '• XP yig‘ish va peshqadamlar jadvalida bellashuv',
    '• Kiruvchi xabar, havola, QR kod va fayllar xavfsizligi',
    '• Web ilova nomi: open',
    '',
    'Boshlash uchun /start tugmasini bosing.',
  ].join('\n'),
  avatarPath: BOT_AVATAR_IMAGE,
  descriptionPicPath: BOT_DESCRIPTION_BANNER_IMAGE,
};

function getButtonColorClass(color?: ButtonColorVariant): string {
  switch (color) {
    case 'emerald':
      return 'liquid-btn-emerald';
    case 'violet':
      return 'liquid-btn-violet';
    case 'amber':
      return 'liquid-btn-amber';
    case 'rose':
      return 'liquid-btn-rose';
    case 'cyan':
      return 'liquid-btn-cyan';
    case 'azure':
    default:
      return 'liquid-glass-azure text-white';
  }
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function decodeQrFromImageFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(url);
        resolve(code?.data || null);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

const SecurityVerdictCard: React.FC<{ report: SecurityScanReport }> = ({ report }) => {
  const isDanger = report.verdict === 'dangerous';
  const isSuspicious = report.verdict === 'suspicious';
  const borderClass = isDanger
    ? 'border-rose-400/70 bg-rose-500/12 text-rose-900 dark:text-rose-100'
    : isSuspicious
    ? 'border-amber-400/70 bg-amber-500/12 text-amber-900 dark:text-amber-100'
    : 'border-emerald-400/60 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100';

  return (
    <div className={`rounded-2xl border p-3.5 space-y-2 text-xs ${borderClass}`}>
      {isDanger && (
        <div className="rounded-xl bg-rose-600 text-white px-3 py-1.5 font-bold tracking-tight flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>XAVFLI! OCHMANG VA YUKLAB OLMANG!</span>
        </div>
      )}
      {isSuspicious && (
        <div className="rounded-xl bg-amber-500 text-white px-3 py-1.5 font-bold tracking-tight flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>SHUBHALI! OCHISHDAN OLDIN TEKSHIRING!</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold">
          {isDanger ? (
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          ) : isSuspicious ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <span>{report.title}</span>
        </div>
        <span className="font-mono tabular-nums font-semibold shrink-0">
          {isDanger ? 'XAVFLI' : isSuspicious ? 'SHUBHALI' : 'XAVFSIZ'} · {report.score}/100
        </span>
      </div>
      <p className="opacity-90 leading-relaxed">{report.summary}</p>
      {report.extractedTarget && (
        <p className="font-mono text-[11px] break-all opacity-80">
          Manzil: {report.extractedTarget}
        </p>
      )}
      {report.detectedType && (
        <p className="font-mono text-[11px] opacity-80">
          Format: {report.detectedType}
          {report.sha256 ? ` · SHA-256: ${report.sha256.slice(0, 16)}...` : ''}
        </p>
      )}
      <ul className="space-y-1 opacity-90">
        {report.reasons.map((r, i) => (
          <li key={i}>• {r}</li>
        ))}
      </ul>
    </div>
  );
};

const StickerVisual: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="w-32 h-32 rounded-3xl liquid-glass flex flex-col items-center justify-center gap-2 text-blue-600 dark:text-blue-400">
        <Sparkles className="w-8 h-8" />
        <span className="text-xs font-medium">Premium Stiker</span>
      </div>
    );
  }
  return (
    <motion.div
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="w-36 h-36 rounded-3xl overflow-hidden liquid-glass p-1.5 shadow-lg"
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover rounded-2xl"
      />
    </motion.div>
  );
};

export const TelegramBotStudio: React.FC<TelegramBotStudioProps> = ({
  studentName,
  studentGroup,
  telegramSession,
  schedules,
  homeworks,
  exams,
  grades,
  leaderboard,
  currentXp,
  currentGpa,
  messages,
  onAppendMessage,
  onNavigateToSection,
  onOpenAuthModal,
  onSessionConnected,
  telegramChatId,
  onChangeTelegramChatId,
}) => {
  const [botView, setBotView] = useState<'chat' | 'security' | 'admin' | 'intro' | 'profile'>('chat');
  const [commandInput, setCommandInput] = useState('');
  const [botStatus, setBotStatus] = useState<{
    liveConnected: boolean;
    botUsername: string | null;
    hasDefaultChatId: boolean;
    appUrl?: string;
    isPrivateDevUrl?: boolean;
    activeSessionsCount?: number;
    monitoredMessagesCount?: number;
    offlineReady?: boolean;
  }>({ liveConnected: false, botUsername: null, hasDefaultChatId: false });

  // Admin IDs & Mandatory Channels state
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [mandatoryChannels, setMandatoryChannels] = useState<
    Array<{ id: string; username?: string; title: string; inviteLink: string; addedAt: string }>
  >([]);
  const [newAdminId, setNewAdminId] = useState('');
  const [newChannelRef, setNewChannelRef] = useState('');
  const [newChannelTitle, setNewChannelTitle] = useState('');
  const [newChannelInvite, setNewChannelInvite] = useState('');
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);
  const [adminSaving, setAdminSaving] = useState(false);

  const [profile, setProfile] = useState<BotProfileState>(DEFAULT_PROFILE_STATE);
  const [editName, setEditName] = useState(DEFAULT_PROFILE_STATE.name);
  const [editBio, setEditBio] = useState(DEFAULT_PROFILE_STATE.shortDescription);
  const [editDescription, setEditDescription] = useState(DEFAULT_PROFILE_STATE.description);
  const [editMiniAppUrl, setEditMiniAppUrl] = useState('');
  const [syncingProfile, setSyncingProfile] = useState(false);
  const [sendingBanner, setSendingBanner] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [botLang, setBotLang] = useState<string>('uz');
  const BOT_LANGUAGE_OPTIONS = [
    { code: 'uz', flag: '🇺🇿', label: 'O‘zbekcha' },
    { code: 'ru', flag: '🇷🇺', label: 'Русский' },
    { code: 'en', flag: '🇬🇧', label: 'English' },
    { code: 'tr', flag: '🇹🇷', label: 'Türkçe' },
    { code: 'kk', flag: '🇰🇿', label: 'Қазақша' },
    { code: 'ky', flag: '🇰🇬', label: 'Кыргызча' },
    { code: 'tg', flag: '🇹🇯', label: 'Тоҷикӣ' },
    { code: 'ar', flag: '🇸🇦', label: 'العربية' },
    { code: 'de', flag: '🇩🇪', label: 'Deutsch' },
    { code: 'ko', flag: '🇰🇷', label: '한국어' },
  ] as const;
  const [avatarError, setAvatarError] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [loading, setLoading] = useState(false);

  // Security & Incoming Sender Guard state
  const [linkInput, setLinkInput] = useState('');
  const [latestReport, setLatestReport] = useState<SecurityScanReport | null>(null);
  const [scanning, setScanning] = useState(false);

  const [senderName, setSenderName] = useState('Dilshod Tursunov');
  const [senderId, setSenderId] = useState('594820114');
  const [senderUsername, setSenderUsername] = useState('@dilshod_t');
  const [senderPhone, setSenderPhone] = useState('+998 90 555 12 34');
  const [senderContentType, setSenderContentType] = useState<IncomingSenderInfo['contentType']>('matn');
  const [senderText, setSenderText] = useState('Salom! Mana bu havolaga kiring: http://teleram-bonus.xyz/gift');
  const [simMediaFile, setSimMediaFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
  } | null>(null);

  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const fileScanInputRef = useRef<HTMLInputElement | null>(null);
  const simMediaInputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/bot/status')
      .then((r) => r.json())
      .then((d) => {
        setBotStatus(d);
        if (d?.appUrl) setEditMiniAppUrl(d.appUrl);
      })
      .catch(() => null);

    fetch('/api/bot/profile')
      .then((r) => r.json())
      .then((d) => {
        if (d?.profile) {
          setProfile(d.profile);
          setEditName(d.profile.name);
          setEditBio(d.profile.shortDescription);
          setEditDescription(d.profile.description);
        }
      })
      .catch(() => null);

    fetch('/api/bot/admin-channels')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.adminIds)) setAdminIds(d.adminIds);
        if (Array.isArray(d?.channels)) setMandatoryChannels(d.channels);
      })
      .catch(() => null);
  }, []);

  const handleAdminAction = async (body: Record<string, unknown>, successMsg: string) => {
    setAdminSaving(true);
    setAdminFeedback(null);
    try {
      const res = await safePostJson<{
        adminIds: string[];
        channels: Array<{ id: string; username?: string; title: string; inviteLink: string; addedAt: string }>;
      }>('/api/bot/admin-channels', body);
      if (!res.ok || !res.data) {
        setAdminFeedback(res.error || 'Saqlashda xatolik yuz berdi');
        return false;
      }
      setAdminIds(res.data.adminIds || []);
      setMandatoryChannels(res.data.channels || []);
      setAdminFeedback(successMsg);
      return true;
    } finally {
      setAdminSaving(false);
    }
  };

  useEffect(() => {
    if (botView === 'chat') {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, botView]);

  const nowTime = () =>
    new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });

  const sendToServerBotChat = async (text: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineMsg = buildOfflineBotReply({
        cmd: text,
        studentName,
        studentGroup,
        schedules,
        homeworks,
        exams,
        grades,
        leaderboard,
        currentGpa,
        currentXp,
      });
      onAppendMessage(offlineMsg);
      return;
    }
    setLoading(true);
    try {
      const res = await safePostJson<any>('/api/bot/message', {
        text,
        studentName,
        lang: botLang,
        chatId: telegramChatId.trim() || undefined,
        sessionChatKey: telegramSession?.id || 'studio_web_chat',
      });
      if (!res.ok || !res.data) {
        onAppendMessage(
          buildOfflineBotReply({
            cmd: text,
            studentName,
            studentGroup,
            schedules,
            homeworks,
            exams,
            grades,
            leaderboard,
            currentGpa,
            currentXp,
          })
        );
        return;
      }
      const data = res.data;
      if (data?.post) {
        onAppendMessage({
          id: data.post.id,
          sender: 'bot',
          command: data.post.command,
          title: data.post.title,
          text: data.post.text,
          stickerPath: data.post.stickerPath || STICKER_WELCOME_IMAGE,
          buttons: data.post.buttons,
          sentLive: data.post.sentLive,
          timestamp: nowTime(),
        });
      }
      if (data?.connectedSession && data?.connectedToken && onSessionConnected) {
        onSessionConnected(data.connectedToken, data.connectedSession);
      }
    } finally {
      setLoading(false);
    }
  };

  const sendCallbackToServerBot = async (callbackData: string) => {
    setBotView('chat');
    setLoading(true);
    try {
      const res = await safePostJson<any>('/api/bot/message', {
        callbackData,
        studentName,
        lang: botLang,
        chatId: telegramChatId.trim() || undefined,
        sessionChatKey: telegramSession?.id || 'studio_web_chat',
      });
      if (res.ok && res.data?.post) {
        if (res.data.lang) setBotLang(res.data.lang);
        onAppendMessage({
          id: res.data.post.id,
          sender: 'bot',
          command: res.data.post.command,
          title: res.data.post.title,
          text: res.data.post.text,
          stickerPath: res.data.post.stickerPath || STICKER_WELCOME_IMAGE,
          buttons: res.data.post.buttons,
          sentLive: res.data.post.sentLive,
          timestamp: nowTime(),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSelectLanguage = async (langCode: string) => {
    setBotLang(langCode);
    setBotView('chat');
    setLoading(true);
    try {
      const res = await safePostJson<any>('/api/bot/language', {
        lang: langCode,
        studentName,
        chatId: telegramChatId.trim() || undefined,
        sessionChatKey: telegramSession?.id || 'studio_web_chat',
      });
      if (res.ok && res.data?.post) {
        onAppendMessage({
          id: res.data.post.id,
          sender: 'bot',
          command: '/til',
          title: res.data.post.title,
          text: res.data.post.text,
          stickerPath: res.data.post.stickerPath || STICKER_WELCOME_IMAGE,
          buttons: res.data.post.buttons,
          sentLive: res.data.post.sentLive,
          timestamp: nowTime(),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const triggerCommand = async (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    setBotView('chat');

    onAppendMessage({
      id: `u_${Date.now()}`,
      sender: 'user',
      text: cmd,
      timestamp: nowTime(),
    });

    if (cmd.startsWith('/start')) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        onAppendMessage(
          buildOfflineBotReply({
            cmd: '/start',
            studentName,
            studentGroup,
            schedules,
            homeworks,
            exams,
            grades,
            leaderboard,
            currentGpa,
            currentXp,
          })
        );
        return;
      }
      setLoading(true);
      try {
        const res = await safePostJson<any>('/api/bot/start', {
          studentName,
          chatId: telegramChatId.trim() || undefined,
          sessionChatKey: telegramSession?.id || 'studio_web_chat',
        });
        if (res.ok && res.data?.post) {
          onAppendMessage({
            id: res.data.post.id,
            sender: 'bot',
            command: '/start',
            title: res.data.post.title,
            text: res.data.post.text,
            stickerPath: res.data.post.stickerPath || STICKER_WELCOME_IMAGE,
            buttons: res.data.post.buttons,
            sentLive: res.data.post.sentLive,
            timestamp: nowTime(),
          });
        } else {
          onAppendMessage(
            buildOfflineBotReply({
              cmd: '/start',
              studentName,
              studentGroup,
              schedules,
              homeworks,
              exams,
              grades,
              leaderboard,
              currentGpa,
              currentXp,
            })
          );
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    // If user typed a URL directly in chat, auto-scan it!
    if (/https?:\/\/|www\./i.test(cmd)) {
      await runLinkScan(cmd);
      return;
    }

    // Route real server bot commands, utility commands, phone numbers, codes, or 2FA passwords to server bot conversation!
    const isDirectBotFlow =
      cmd.startsWith('/til') ||
      cmd.startsWith('/language') ||
      cmd.startsWith('/ovqat') ||
      cmd.startsWith('/ruletka') ||
      cmd.startsWith('/uyqu') ||
      cmd.startsWith('/najot') ||
      cmd.startsWith('/kapsula') ||
      cmd.startsWith('/profil') ||
      cmd.startsWith('/stikerlar') ||
      cmd.startsWith('/boyqush') ||
      cmd.startsWith('/cancel') ||
      cmd.startsWith('/eslatma') ||
      cmd.startsWith('/fokus') ||
      cmd.startsWith('/test') ||
      cmd.startsWith('/tarjima') ||
      cmd.startsWith('/qisqartir') ||
      cmd.startsWith('/kalkulyator') ||
      cmd.startsWith('/gpa') ||
      cmd.startsWith('/nazorat') ||
      cmd.startsWith('/viktorina') ||
      cmd.startsWith('/oyin') ||
      cmd.startsWith('/flashcard') ||
      cmd.startsWith('/kunlik_reja') ||
      cmd.startsWith('/motivatsiya') ||
      cmd.startsWith('/id') ||
      cmd.startsWith('/admin') ||
      cmd.startsWith('/kanal') ||
      cmd.startsWith('/yordam') ||
      /^\+?\d[\d\s\-()]{4,}$/.test(cmd) ||
      messages.slice(-1)[0]?.command?.startsWith('/profil');

    if (isDirectBotFlow) {
      await sendToServerBotChat(cmd);
      return;
    }

    handleMenuCallback(
      cmd.includes('jadval')
        ? 'menu_schedule'
        : cmd.includes('vazifa')
        ? 'menu_homeworks'
        : cmd.includes('imtihon')
        ? 'menu_exams'
        : cmd.includes('baho')
        ? 'menu_grades'
        : cmd.includes('reyting')
        ? 'menu_leaderboard'
        : cmd.includes('xavfsiz')
        ? 'menu_security'
        : cmd.includes('nimaga')
        ? 'menu_why_link'
        : cmd.includes('profil')
        ? 'menu_profile_link'
        : 'menu_schedule'
    );
  };

  const handleMenuCallback = (callbackData: string) => {
    if (callbackData.startsWith('set_lang:')) {
      const picked = callbackData.slice('set_lang:'.length);
      void handleSelectLanguage(picked);
      return;
    }
    if (
      callbackData === 'menu_language' ||
      callbackData === 'menu_food' ||
      callbackData.startsWith('food_pick:') ||
      callbackData === 'menu_wheel' ||
      callbackData === 'menu_sleep' ||
      callbackData === 'menu_panic' ||
      callbackData.startsWith('quiz_cfg_') ||
      callbackData.startsWith('quiz_launch_here:') ||
      callbackData.startsWith('gquiz_')
    ) {
      void sendCallbackToServerBot(callbackData);
      return;
    }
    if (callbackData === 'menu_security') {
      setBotView('security');
      return;
    }
    if (callbackData === 'menu_admin' || callbackData === 'admin_list_channels') {
      setBotView('admin');
      return;
    }
    if (callbackData === 'menu_profile_link') {
      setBotView('chat');
      void sendToServerBotChat('/profil');
      return;
    }
    if (callbackData === 'link_cancel') {
      setBotView('chat');
      void sendToServerBotChat('/cancel');
      return;
    }
    if (callbackData === 'menu_stickers') {
      setBotView('chat');
      void sendToServerBotChat('/stikerlar');
      return;
    }
    if (callbackData === 'menu_owl') {
      setBotView('chat');
      void sendToServerBotChat('/boyqush');
      return;
    }
    if (callbackData === 'menu_quiz') {
      setBotView('chat');
      void sendToServerBotChat('/viktorina');
      return;
    }
    if (callbackData.startsWith('quiz_ans:')) {
      const [, , picked] = callbackData.split(':');
      setBotView('chat');
      onAppendMessage({
        id: `quiz_local_${Date.now()}`,
        sender: 'bot',
        command: '/viktorina',
        title: 'Viktorina javobi qabul qilindi',
        text: `${['A', 'B', 'C', 'D'][Number(picked)] || 'Tanlangan'} variant tanlandi! Telegram bot chatida javob va +20 XP darhol hisoblanadi. Yana savol olish uchun /viktorina yuboring.`,
        stickerPath: STICKER_TROPHY_IMAGE,
        buttons: [[{ text: '🔄 Yangi viktorina savoli', callbackData: 'menu_quiz', color: 'violet' }]],
        timestamp: nowTime(),
      });
      return;
    }
    if (callbackData === 'menu_game') {
      setBotView('chat');
      void sendToServerBotChat('/oyin');
      return;
    }
    if (callbackData.startsWith('game_ans:')) {
      const [, correctRaw, pickedRaw] = callbackData.split(':');
      const ok = correctRaw === pickedRaw;
      setBotView('chat');
      onAppendMessage({
        id: `game_local_${Date.now()}`,
        sender: 'bot',
        command: '/oyin',
        title: ok ? '⚡ To‘g‘ri! (+15 XP)' : '🔁 Yana urinib ko‘ring!',
        text: ok ? `Zo‘r! ${correctRaw} to‘g‘ri javob.` : `To‘g‘ri javob: ${correctRaw}.`,
        stickerPath: STICKER_TROPHY_IMAGE,
        buttons: [[{ text: '🎲 Yangi misol', callbackData: 'menu_game', color: 'amber' }]],
        timestamp: nowTime(),
      });
      return;
    }
    if (callbackData === 'menu_flashcard' || callbackData === 'flash_next') {
      setBotView('chat');
      void sendToServerBotChat('/flashcard');
      return;
    }
    if (callbackData.startsWith('flash_reveal:')) {
      setBotView('chat');
      onAppendMessage({
        id: `flash_rev_${Date.now()}`,
        sender: 'bot',
        command: '/flashcard',
        title: 'Fleshkarta javobi ochildi',
        text: 'Yangi fleshkarta ochish uchun «Keyingi karta» tugmasini bosing.',
        stickerPath: STICKER_DIPLOMA_IMAGE,
        buttons: [[{ text: '➡️ Keyingi karta', callbackData: 'menu_flashcard', color: 'cyan' }]],
        timestamp: nowTime(),
      });
      return;
    }
    if (callbackData === 'menu_motivation') {
      setBotView('chat');
      void sendToServerBotChat('/motivatsiya');
      return;
    }
    if (callbackData === 'menu_guard_status') {
      setBotView('chat');
      void sendToServerBotChat('/nazorat_holati');
      return;
    }
    if (callbackData === 'start_focus_25') {
      setBotView('chat');
      void sendToServerBotChat('/fokus 25');
      return;
    }
    if (callbackData === 'start_focus_50') {
      setBotView('chat');
      void sendToServerBotChat('/fokus 50');
      return;
    }
    if (callbackData.startsWith('send_sticker:')) {
      const key = callbackData.slice('send_sticker:'.length);
      const found = PREMIUM_STICKERS.find((s) => s.key === key);
      if (found) {
        const body = {
          stickerKey: found.key,
          chatId: telegramChatId.trim() || undefined,
        };
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueOfflineAction({
            endpoint: '/api/bot/send-sticker',
            body,
            label: `Stiker: ${found.label}`,
          });
          onAppendMessage({
            id: `st_${Date.now()}_${found.key}`,
            sender: 'bot',
            title: `Premium Stiker · ${found.label}`,
            text: `${found.label} stikeri oflayn oynada ochildi (internet ulanganda Telegramga yuboriladi).`,
            stickerPath: found.src,
            sentLive: false,
            timestamp: nowTime(),
          });
          return;
        }
        void fetch('/api/bot/send-sticker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then((r) => r.json())
          .then((d) => {
            onAppendMessage({
              id: `st_${Date.now()}_${found.key}`,
              sender: 'bot',
              title: `Premium Stiker · ${found.label}`,
              text: `${found.label} stikeri yuborildi.`,
              stickerPath: found.src,
              sentLive: Boolean(d?.sentLive),
              timestamp: nowTime(),
            });
          })
          .catch(() => {
            enqueueOfflineAction({
              endpoint: '/api/bot/send-sticker',
              body,
              label: `Stiker: ${found.label}`,
            });
            onAppendMessage({
              id: `st_${Date.now()}_${found.key}`,
              sender: 'bot',
              title: `Premium Stiker · ${found.label}`,
              text: `${found.label} stikeri oflayn saqlandi.`,
              stickerPath: found.src,
              sentLive: false,
              timestamp: nowTime(),
            });
          });
      }
      return;
    }
    if (callbackData === 'menu_why_link') {
      setBotView('chat');
      onAppendMessage({
        id: `why_link_${Date.now()}`,
        sender: 'bot',
        command: '/nimaga_ulash',
        title: 'Profil Ulash Nimaga Kerak?',
        text: [
          'Telegram profilingizni ulash sizga quyidagi avtomatik imkoniyatlarni beradi:',
          '',
          '1. Avtomatik Xavfsizlik Nazorati — sizga kimdandir xabar, rasm, video, fayl yoki QR kod kelsa, o‘zingiz tekshirib o‘tirmasdan bot avtomatik ko‘radi va xavf darajasini tahlil qiladi.',
          '2. Yuboruvchi Shaxsini Aniqlash — kelgan xabar egasining ismi, Telegram ID raqami, @username’i va telefon raqami (ochiq bo‘lsa) botga darhol chiqariladi.',
          '3. Zararli Link va Fayl Himoyasi — fishing havolalar, soxta domenlar, QR kodlar va .apk/.exe niqoblangan fayllar darhol ushlanadi.',
          '4. Tayyor API sozlamasi — barcha API kalitlar bot egasi tomonidan bir marta ulangan; siz faqat telefon raqam, Telegram kod va agar yoqilgan bo‘lsa 2-bosqichli parolni kiritasiz.',
        ].join('\n'),
        stickerPath: STICKER_SHIELD_IMAGE,
        buttons: [
          [
            { text: '🔗 Hoziroq profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
            { text: '🛡️ Xavfsizlik paneli', callbackData: 'menu_security', color: 'rose' },
          ],
        ],
        timestamp: nowTime(),
      });
      return;
    }

    if (callbackData === 'menu_schedule') {
      const preview = schedules
        .slice(0, 4)
        .map((s) => `• ${s.dayOfWeek} ${s.startTime} — ${s.subject} (${s.room})`)
        .join('\n');
      onAppendMessage({
        id: `b_${Date.now()}`,
        sender: 'bot',
        title: `Dars Jadvali · ${studentGroup}`,
        text: preview || 'Hozircha darslar kiritilmagan.',
        stickerPath: STICKER_SCHEDULE_IMAGE,
        buttons: [
          [
            { text: 'Uyga vazifalar', callbackData: 'menu_homeworks', color: 'emerald' },
            { text: 'Imtihonlar', callbackData: 'menu_exams', color: 'amber' },
          ],
          [{ text: 'Dars jadvalini ochish', webAppUrl: '/#jadval-bolimi', color: 'azure' }],
        ],
        timestamp: nowTime(),
      });
      return;
    }

    if (callbackData === 'menu_homeworks') {
      const pending = homeworks.filter((h) => h.status === 'pending');
      const lines = pending
        .slice(0, 4)
        .map((h) => `• ${h.subject}: ${h.title} (muddat: ${h.dueDate})`)
        .join('\n');
      onAppendMessage({
        id: `b_${Date.now()}`,
        sender: 'bot',
        title: `Faol Uyga Vazifalar (${pending.length} ta)`,
        text: lines || 'Barcha uyga vazifalar bajarilgan! Ajoyib natija.',
        stickerPath: STICKER_HOMEWORK_IMAGE,
        buttons: [
          [
            { text: 'Dars jadvali', callbackData: 'menu_schedule', color: 'azure' },
            { text: 'Peshqadamlar', callbackData: 'menu_leaderboard', color: 'violet' },
          ],
          [{ text: 'Vazifalar bo‘limiga o‘tish', webAppUrl: '/#vazifalar-bolimi', color: 'cyan' }],
        ],
        timestamp: nowTime(),
      });
      return;
    }

    if (callbackData === 'menu_exams') {
      const lines = exams
        .slice(0, 4)
        .map((e) => `• ${e.subject} — ${e.examDate} ${e.examTime} (${e.room}, ${e.format})`)
        .join('\n');
      onAppendMessage({
        id: `b_${Date.now()}`,
        sender: 'bot',
        title: 'Yaqinlashayotgan Imtihonlar',
        text: lines || 'Imtihon kunlari kiritilmagan.',
        stickerPath: STICKER_TROPHY_IMAGE,
        buttons: [
          [
            { text: 'Baholarim', callbackData: 'menu_grades', color: 'cyan' },
            { text: 'Uyga vazifalar', callbackData: 'menu_homeworks', color: 'emerald' },
          ],
          [{ text: 'Imtihonlarni ko‘rish', webAppUrl: '/#vazifalar-bolimi', color: 'azure' }],
        ],
        timestamp: nowTime(),
      });
      return;
    }

    if (callbackData === 'menu_grades') {
      const lines = grades
        .slice(0, 4)
        .map((g) => `• ${g.subject}: ${g.score}/${g.maxScore} (${g.assessmentType})`)
        .join('\n');
      onAppendMessage({
        id: `b_${Date.now()}`,
        sender: 'bot',
        title: `Baholar va GPA (${currentGpa.toFixed(2)})`,
        text: lines || 'Baholar hali kiritilmagan.',
        stickerPath: STICKER_DIPLOMA_IMAGE,
        buttons: [
          [
            { text: 'Peshqadamlar', callbackData: 'menu_leaderboard', color: 'violet' },
            { text: 'Dars jadvali', callbackData: 'menu_schedule', color: 'azure' },
          ],
          [{ text: 'Baholarga o‘tish', webAppUrl: '/#reyting', color: 'emerald' }],
        ],
        timestamp: nowTime(),
      });
      return;
    }

    const top3 = [...leaderboard]
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 3)
      .map((item, i) => `${i + 1}. ${item.displayName} (${item.groupName}) — ${item.xp} XP`)
      .join('\n');

    onAppendMessage({
      id: `b_${Date.now()}`,
      sender: 'bot',
      title: 'Peshqadamlar Jadvali',
      text: `${top3}\n\nSizning natijangiz: ${currentXp} XP · GPA ${currentGpa.toFixed(2)}`,
      stickerPath: STICKER_TROPHY_IMAGE,
      buttons: [
        [
          { text: 'Xavfsizlik / QR / Link', callbackData: 'menu_security', color: 'rose' },
          { text: 'Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
        ],
        [{ text: 'Reytingni ko‘rish', webAppUrl: '/#reyting', color: 'azure' }],
      ],
      timestamp: nowTime(),
    });
  };

  const runLinkScan = async (urlToScan: string) => {
    if (!urlToScan.trim()) return;
    setScanning(true);
    try {
      let report = null;
      if (typeof navigator === 'undefined' || navigator.onLine) {
        try {
          const res = await fetch('/api/security/scan-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: urlToScan }),
          });
          const data = await res.json();
          report = data?.report || null;
        } catch {
          report = null;
        }
      }
      if (!report) report = analyzeUrlOffline(urlToScan, 'link');
      setLatestReport(report);
      onAppendMessage({
        id: `sec_link_${Date.now()}`,
        sender: 'bot',
        command: '/scan_link',
        title: 'Havola Xavfsizligi Tekshiruvi',
        text: `Tekshirilgan manzil: ${urlToScan}`,
        securityReport: report,
        timestamp: nowTime(),
      });
    } finally {
      setScanning(false);
    }
  };

  const runQrPayloadScan = async (payload: string, sourceLabel = 'QR kod') => {
    setScanning(true);
    try {
      let report = null;
      if (typeof navigator === 'undefined' || navigator.onLine) {
        try {
          const res = await fetch('/api/security/scan-qr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ payload }),
          });
          const data = await res.json();
          report = data?.report || null;
        } catch {
          report = null;
        }
      }
      if (!report) report = analyzeUrlOffline(payload, 'qr');
      setLatestReport(report);
      onAppendMessage({
        id: `sec_qr_${Date.now()}`,
        sender: 'bot',
        command: '/scan_qr',
        title: `${sourceLabel} O‘qildi va Tekshirildi`,
        text: `QR ichidagi matn: ${payload}`,
        securityReport: report,
        timestamp: nowTime(),
      });
    } finally {
      setScanning(false);
    }
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setLatestReport({
          kind: 'qr',
          verdict: 'suspicious',
          score: 30,
          title: 'Rasmda QR kod aniqlanmadi',
          summary: 'Rasm aniq emas yoki unda QR kod mavjud emas. Oddiy rasm sifatida fayl tekshiruvidan foydalaning.',
          reasons: ['QR matritsasi topilmadi'],
        });
        return;
      }
      await runQrPayloadScan(decoded, `QR (${file.name})`);
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  const handleFileSecurityUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    try {
      const sliceBuf = await file.slice(0, 32).arrayBuffer();
      const headerHex = Array.from(new Uint8Array(sliceBuf))
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join('');
      const fullBuf = file.size <= 10 * 1024 * 1024 ? await file.arrayBuffer() : sliceBuf;
      const sha256 = await computeSha256Hex(fullBuf);

      let report = null;
      if (typeof navigator === 'undefined' || navigator.onLine) {
        try {
          const res = await fetch('/api/security/scan-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              headerHex,
              sha256,
            }),
          });
          const data = await res.json();
          report = data?.report || null;
        } catch {
          report = null;
        }
      }
      if (!report) {
        report = analyzeFileOffline(file.name, file.type || 'application/octet-stream', file.size);
      }

      // If it's an image, also check if it carries a hidden QR code!
      let qrFound: string | null = null;
      if (file.type.startsWith('image/')) {
        qrFound = await decodeQrFromImageFile(file);
      }

      if (report) {
        setLatestReport(report);
        onAppendMessage({
          id: `sec_file_${Date.now()}`,
          sender: 'bot',
          command: '/scan_file',
          title: 'Fayl / Rasm Xavfsizlik Tekshiruvi',
          text: `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB) tekshirildi.${
            qrFound ? `\nRasmda QR kod topildi: ${qrFound}` : ''
          }`,
          securityReport: report,
          timestamp: nowTime(),
        });
      }

      if (qrFound) {
        await runQrPayloadScan(qrFound, `Rasm ichidagi QR (${file.name})`);
      }
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  const handleSimMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4_000_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSimMediaFile({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataUrl: reader.result,
        });
        if (file.type.startsWith('image/')) setSenderContentType('rasm');
        else if (file.type.startsWith('video/')) setSenderContentType('video');
        else if (file.type.startsWith('audio/')) setSenderContentType('audio');
        else setSenderContentType('fayl');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSimulateIncomingGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanning(true);
    try {
      const fileHint =
        simMediaFile?.fileName ||
        (senderContentType === 'rasm'
          ? 'rasm.jpg'
          : senderContentType === 'video'
          ? 'video.mp4'
          : senderContentType === 'audio'
          ? 'ovoz.ogg'
          : senderContentType === 'fayl'
          ? 'jadval_update.apk'
          : undefined);
      const headerHexHint =
        senderContentType === 'fayl' ? '504B0304' : senderContentType === 'rasm' ? 'FFD8FF' : '';

      const res = await safePostJson<any>('/api/bot/incoming-guard', {
        fullName: senderName,
        telegramId: senderId,
        username: senderUsername,
        phone: senderPhone,
        contentType: senderContentType,
        previewText: senderText,
        fileName: fileHint,
        mimeType: simMediaFile?.mimeType,
        sizeBytes: simMediaFile?.sizeBytes,
        headerHex: headerHexHint,
        qrPayload: senderContentType === 'qr' ? senderText : undefined,
        mediaDataUrl: simMediaFile?.dataUrl,
        chatId: telegramChatId.trim() || undefined,
      });
      if (res.ok && res.data?.post) {
        const data = res.data;
        if (data.report) setLatestReport(data.report);
        onAppendMessage({
          id: data.post.id,
          sender: 'bot',
          command: '/security_guard',
          title: data.post.title,
          text: data.post.text,
          stickerPath: undefined,
          mediaPreview: data.mediaPreview,
          buttons: data.post.buttons,
          securityReport: data.report || undefined,
          senderGuard: data.senderGuard,
          sentLive: data.post.sentLive,
          timestamp: nowTime(),
        });
        setSimMediaFile(null);
        setBotView('chat');
      } else {
        const offlineRep =
          senderContentType === 'qr' && senderText
            ? analyzeUrlOffline(senderText, 'qr')
            : fileHint && (senderContentType === 'fayl' || senderContentType === 'rasm' || senderContentType === 'video' || senderContentType === 'audio')
            ? analyzeFileOffline(fileHint, simMediaFile?.mimeType || '', simMediaFile?.sizeBytes || 0)
            : analyzeUrlOffline(senderText || 'https://qadam.uz', 'link');
        setLatestReport(offlineRep);
        onAppendMessage({
          id: `sec_off_${Date.now()}`,
          sender: 'bot',
          command: '/security_guard',
          title:
            offlineRep.verdict === 'dangerous'
              ? `🚨 XAVFLI ${senderContentType.toUpperCase()} — OCHMANG!`
              : `🔔 Yangi ${senderContentType} (Oflayn tahlil)`,
          text: `${
            offlineRep.verdict === 'dangerous'
              ? '⛔ DIQQAT: XAVFLI! OCHMANG VA YUKLAB OLMANG!'
              : offlineRep.summary
          }\n\n👤 Yuboruvchi: ${senderName}\n🆔 Telegram ID: ${senderId}\n💬 Matn: ${senderText}`,
          stickerPath: undefined,
          mediaPreview: simMediaFile
            ? {
                kind:
                  senderContentType === 'rasm' || senderContentType === 'qr'
                    ? 'photo'
                    : senderContentType === 'video'
                    ? 'video'
                    : senderContentType === 'audio'
                    ? 'audio'
                    : 'document',
                fileName: simMediaFile.fileName,
                mimeType: simMediaFile.mimeType,
                dataUrl: simMediaFile.dataUrl,
              }
            : undefined,
          securityReport: offlineRep,
          senderGuard: {
            fullName: senderName,
            telegramId: senderId,
            username: senderUsername,
            phone: senderPhone,
            contentType: senderContentType,
            previewText: senderText,
            fileName: fileHint,
          },
          sentLive: false,
          timestamp: nowTime(),
        });
        setSimMediaFile(null);
        setBotView('chat');
      }
    } finally {
      setScanning(false);
    }
  };

  const handleSyncProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncingProfile(true);
    setSyncMessage(null);
    try {
      const res = await safePostJson<any>('/api/bot/sync-profile', {
        name: editName,
        shortDescription: editBio,
        description: editDescription,
        miniAppUrl: editMiniAppUrl.trim() || undefined,
      });
      if (!res.ok || !res.data) {
        setSyncMessage(res.error || 'Profilni saqlashda xatolik yuz berdi.');
        return;
      }
      const data = res.data;
      if (data?.status) {
        setBotStatus(data.status);
        if (data.status.appUrl) setEditMiniAppUrl(data.status.appUrl);
      }
      if (data?.profile) {
        setProfile(data.profile);
        setSyncMessage(
          data.syncedLive
            ? 'Bot nomi, Bio, Description va Mini App havolasi jonli Telegramga yuborildi.'
            : 'Bot profili va Mini App havolasi saqlandi (jonli Telegram uchun TELEGRAM_BOT_TOKEN kiriting).'
        );
      }
    } finally {
      setSyncingProfile(false);
    }
  };

  const copyValue = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const downloadImage = (src: string, filename: string) => {
    const a = document.createElement('a');
    a.href = src;
    a.download = filename;
    a.click();
  };

  const handleSendDescriptionPicToTelegram = async () => {
    setSendingBanner(true);
    setSyncMessage(null);
    try {
      const res = await fetch('/api/bot/send-description-pic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      const data = await res.json();
      setSyncMessage(
        data?.sentLive
          ? 'Description Picture Telegram bot chatiga yuborildi — @BotFather ga joylashtirishingiz mumkin!'
          : 'Rasm tayyor (Telegram Chat ID kiriting yoki Yuklab olish tugmasini bosing).'
      );
      onAppendMessage({
        id: `banner_ui_${Date.now()}`,
        sender: 'bot',
        command: '/banner',
        title: 'Bot Description Picture (16:9)',
        text: '@QadamTalabaBot kirish banneri tayyorlandi va Telegramga yuborildi.',
        stickerPath: profile.descriptionPicPath || BOT_DESCRIPTION_BANNER_IMAGE,
        sentLive: Boolean(data?.sentLive),
        timestamp: nowTime(),
      });
    } finally {
      setSendingBanner(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Telegram Bot Window */}
      <div className="lg:col-span-8 liquid-glass rounded-3xl overflow-hidden flex flex-col h-[700px]">
        {/* Bot Header with Bot Pic + Mode Switcher */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full overflow-hidden liquid-glass-azure flex items-center justify-center text-white shrink-0 border border-white/60 dark:border-white/15 animate-soft-breath">
              {!avatarError ? (
                <img
                  src={profile.avatarPath || BOT_AVATAR_IMAGE}
                  alt="Qadam Bot profil rasmi"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Bot className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {profile.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {botStatus.botUsername ? `@${botStatus.botUsername}` : profile.username} ·{' '}
                {botStatus.liveConnected ? 'Jonli Telegram ulangan' : 'Bot & Xavfsizlik muhiti'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 liquid-glass-subtle rounded-2xl overflow-x-auto">
            {(
              [
                ['chat', 'Chat', 'azure'],
                ['security', 'Xavfsizlik', 'rose'],
                ['admin', 'Admin & Kanallar', 'amber'],
                ['intro', 'Kirish', 'violet'],
                ['profile', 'Profil & Bio', 'emerald'],
              ] as const
            ).map(([key, label, color]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBotView(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer liquid-transition ${
                  botView === key
                    ? getButtonColorClass(color)
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* VIEW 1: Chat Stream (/start, 10 Languages, Quiz, Food, Stickers, Sender Guard) */}
        {botView === 'chat' && (
          <>
            {/* Compact 10-Language Quick Switcher */}
            <div className="px-4 py-2 border-b border-slate-200/50 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto bg-white/35 dark:bg-slate-900/35">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0 mr-1">
                Til (10):
              </span>
              {BOT_LANGUAGE_OPTIONS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => void handleSelectLanguage(l.code)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    botLang === l.code
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white/75 dark:bg-slate-800/75 text-slate-700 dark:text-slate-200 hover:bg-white'
                  }`}
                >
                  {l.flag} {l.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.map((msg) => {
                const mediaSrc = msg.mediaPreview?.mediaUrl || msg.mediaPreview?.dataUrl || '';
                return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  } space-y-2`}
                >
                  {msg.sender === 'bot' && msg.mediaPreview && (
                    <div className="max-w-xs sm:max-w-sm rounded-3xl overflow-hidden liquid-glass p-2 shadow-lg space-y-2">
                      {msg.mediaPreview.kind === 'photo' && mediaSrc && (
                        <img
                          src={mediaSrc}
                          alt={msg.mediaPreview.fileName || 'Kelgan rasm'}
                          className="w-full max-h-72 object-cover rounded-2xl"
                        />
                      )}
                      {msg.mediaPreview.kind === 'video' && mediaSrc && (
                        <video
                          src={mediaSrc}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full max-h-64 rounded-2xl bg-black"
                        />
                      )}
                      {msg.mediaPreview.kind === 'audio' && mediaSrc && (
                        <div className="p-2 space-y-1.5">
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                            🎵 {msg.mediaPreview.fileName || 'Audio / Ovozli xabar'}
                          </div>
                          <audio src={mediaSrc} controls preload="metadata" className="w-64 sm:w-72" />
                        </div>
                      )}
                      {msg.mediaPreview.kind === 'document' && (
                        <div className="px-3 py-2 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-2 text-xs text-slate-800 dark:text-slate-100">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileSearch className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span className="font-mono truncate">
                              {msg.mediaPreview.fileName || 'Biriktirilgan fayl'}
                            </span>
                          </div>
                          {mediaSrc && (
                            <a
                              href={mediaSrc}
                              download={msg.mediaPreview.fileName || 'fayl'}
                              className="text-blue-600 dark:text-blue-400 font-semibold shrink-0 hover:underline"
                            >
                              Yuklash
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.sender === 'bot' && !msg.mediaPreview && msg.stickerPath && (
                    msg.command === '/banner' ? (
                      <div className="w-full max-w-sm aspect-video rounded-3xl overflow-hidden liquid-glass p-1.5 shadow-lg">
                        <img
                          src={msg.stickerPath}
                          alt="Qadam Bot Description Picture"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-2xl"
                        />
                      </div>
                    ) : (
                      <StickerVisual
                        src={msg.stickerPath}
                        alt="Qadam Telegram Premium Stikeri"
                      />
                    )
                  )}

                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-3xl px-4 py-3 text-sm space-y-2.5 ${
                      msg.sender === 'user'
                        ? 'liquid-glass-azure text-white'
                        : 'liquid-glass-subtle text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {msg.title && (
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                        <span>{msg.title}</span>
                        {msg.sentLive && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Telegramga yuborildi
                          </span>
                        )}
                      </div>
                    )}
                    <p className="whitespace-pre-line leading-relaxed text-[13px] sm:text-sm">
                      {msg.text}
                    </p>
                    {msg.securityReport && <SecurityVerdictCard report={msg.securityReport} />}
                    <div
                      className={`text-[11px] font-mono tabular-nums text-right ${
                        msg.sender === 'user'
                          ? 'text-blue-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>

                  {msg.sender === 'bot' && msg.buttons && msg.buttons.length > 0 && (
                    <div className="w-full max-w-[90%] sm:max-w-[80%] space-y-1.5">
                      {msg.buttons.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {row.map((btn, bIdx) => (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() => {
                                if (btn.webAppUrl) {
                                  const anchor = btn.webAppUrl.includes('#')
                                    ? btn.webAppUrl.split('#')[1]
                                    : 'jadval-bolimi';
                                  onNavigateToSection?.(anchor);
                                } else {
                                  handleMenuCallback(btn.callbackData || 'menu_schedule');
                                }
                              }}
                              className={`pro-btn liquid-transition min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${getButtonColorClass(
                                btn.color || (btn.webAppUrl ? 'azure' : 'cyan')
                              )} ${row.length === 1 ? 'sm:col-span-2' : ''}`}
                            >
                              {btn.webAppUrl && <Sparkles className="w-3.5 h-3.5" />}
                              <span className="truncate">{btn.text}</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
                );
              })}
              <div ref={feedEndRef} />
            </div>

            <div className="p-3 sm:p-4 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    ['/start', 'azure'],
                    ['/til', 'cyan'],
                    ['/viktorina', 'violet'],
                    ['/ovqat', 'amber'],
                    ['/ruletka', 'emerald'],
                    ['/uyqu', 'cyan'],
                    ['/najot', 'rose'],
                    ['/kapsula 10 Olgga', 'violet'],
                    ['/oyin', 'amber'],
                    ['/flashcard', 'cyan'],
                    ['/kunlik_reja', 'emerald'],
                    ['/motivatsiya', 'rose'],
                    ['/profil', 'emerald'],
                    ['/boyqush', 'cyan'],
                    ['/stikerlar', 'violet'],
                    ['/admin', 'amber'],
                    ['/xavfsizlik', 'rose'],
                    ['/yordam', 'azure'],
                  ] as const
                ).map(([cmd, color]) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => void triggerCommand(cmd)}
                    className={`pro-btn px-3 py-1.5 rounded-xl text-xs font-mono font-semibold whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer liquid-transition ${getButtonColorClass(
                      color
                    )}`}
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = commandInput;
                  setCommandInput('');
                  void triggerCommand(val);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="/start, buyruq yoki tekshirish uchun link yozing..."
                  className="flex-1 px-4 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="pro-btn liquid-glass-azure min-h-[44px] px-4 rounded-2xl text-white inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Yuborish
                </button>
              </form>
            </div>
          </>
        )}

        {/* VIEW 2: Security Suite (Sender Guard, Link Scanner, QR Reader, File/Image Inspector) */}
        {botView === 'security' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {latestReport && <SecurityVerdictCard report={latestReport} />}

            {/* 1. Link Scanner */}
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Havola (Link) Xavfsizligini Tekshirish
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://... yoki shubhali link kiriting"
                  className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-2xl liquid-glass text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => void runLinkScan(linkInput)}
                  className="liquid-btn-rose px-4 py-2.5 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer"
                >
                  Tekshirish
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const sample = 'https://hemis.uz/student/login';
                    setLinkInput(sample);
                    void runLinkScan(sample);
                  }}
                  className="liquid-btn-emerald px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                >
                  Xavfsiz link sinash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const sample = 'http://teleram-bonus.xyz/premium-free.apk';
                    setLinkInput(sample);
                    void runLinkScan(sample);
                  }}
                  className="liquid-btn-amber px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                >
                  Xavfli fishing link sinash
                </button>
              </div>
            </div>

            {/* 2. QR Code Reader + File/Image Inspector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  QR Kod O‘quvchi va Tekshiruv
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  QR kod rasmini yuklang — bot uni o‘qib, ichidagi havola xavfli yoki xavfsiz ekanini aytadi.
                </p>
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleQrFileUpload(e)}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => qrInputRef.current?.click()}
                    className="liquid-btn-violet inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    QR Rasm yuklash
                  </button>
                  <button
                    type="button"
                    onClick={() => void runQrPayloadScan('http://payme-bonus.tk/claim', 'Namuna QR')}
                    className="liquid-btn-amber px-3 py-2 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer"
                  >
                    QR namuna sinash
                  </button>
                </div>
              </div>

              <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <FileSearch className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  Fayl va Rasm Tekshiruvi
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Faylning haqiqiy bayt imzosi, SHA-256 xeshi va yashirin kengaytmasini tekshiradi.
                </p>
                <input
                  ref={fileScanInputRef}
                  type="file"
                  onChange={(e) => void handleFileSecurityUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => fileScanInputRef.current?.click()}
                  className="liquid-btn-cyan inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Fayl yoki Rasm tekshirish
                </button>
              </div>
            </div>

            {/* 3. Incoming Message Sender Identity Monitor */}
            <form
              onSubmit={(e) => void handleSimulateIncomingGuard(e)}
              className="liquid-glass-subtle rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {telegramSession?.userbotConnected
                  ? 'Avtomatik Kiruvchi Xabar Nazorati Faol'
                  : 'Kiruvchi Xabar Nazorati (Profil ulanganda avtomatik ishlaydi)'}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {telegramSession?.userbotConnected
                  ? 'Sizning Telegram akkauntingiz ulangan: kimdandir xabar, rasm, video, fayl yoki QR kod kelsa, o‘zingiz tekshirmasdan turib bot avtomatik ravishda Chat bo‘limiga va Telegramingizga ogohlantirish yuboradi.'
                  : 'Profilingizni telefon raqam + Telegram kodi (+ 2FA) bilan ulang — shunda sizga kelgan har qanday xabarni bot avtomatik kuzatadi. Shuningdek, quyida qo‘lda sinovdan o‘tkazish ham mumkin.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Yuboruvchi ismi"
                  className="px-3 py-2 rounded-xl liquid-glass text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={senderId}
                  onChange={(e) => setSenderId(e.target.value)}
                  placeholder="Telegram ID"
                  className="px-3 py-2 rounded-xl liquid-glass text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={senderUsername}
                  onChange={(e) => setSenderUsername(e.target.value)}
                  placeholder="@username"
                  className="px-3 py-2 rounded-xl liquid-glass text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="Telefon raqami"
                  className="px-3 py-2 rounded-xl liquid-glass text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={senderContentType}
                  onChange={(e) =>
                    setSenderContentType(e.target.value as IncomingSenderInfo['contentType'])
                  }
                  className="px-3 py-2 rounded-xl liquid-glass text-xs text-slate-900 dark:text-white"
                >
                  <option value="matn" className="bg-white dark:bg-slate-900">Matn / Havola</option>
                  <option value="rasm" className="bg-white dark:bg-slate-900">Rasm</option>
                  <option value="video" className="bg-white dark:bg-slate-900">Video</option>
                  <option value="audio" className="bg-white dark:bg-slate-900">Audio / Ovozli xabar</option>
                  <option value="fayl" className="bg-white dark:bg-slate-900">Fayl (.apk)</option>
                  <option value="qr" className="bg-white dark:bg-slate-900">QR kod</option>
                </select>
                <input
                  type="text"
                  value={senderText}
                  onChange={(e) => setSenderText(e.target.value)}
                  placeholder="Xabar matni, havola yoki QR tarkibi"
                  className="sm:col-span-2 px-3 py-2 rounded-xl liquid-glass text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={simMediaInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,.pdf,.zip,.apk,.docx"
                  onChange={handleSimMediaSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => simMediaInputRef.current?.click()}
                  className="pro-btn liquid-glass px-3.5 py-2 rounded-2xl text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 min-h-[42px] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {simMediaFile ? `Biriktirildi: ${simMediaFile.fileName}` : 'Haqiqiy rasm/video/audio biriktirish'}
                </button>
                <button
                  type="submit"
                  disabled={scanning}
                  className="pro-btn liquid-btn-emerald px-4 py-2.5 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer"
                >
                  Kelgan xabarni botda ko‘rsatish va tekshirish
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 2.5: Admin & Mandatory Channel Subscriptions */}
        {botView === 'admin' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    👑 Admin Telegram ID Boshqaruvi
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Botda <span className="font-mono">/id</span> buyrug‘ini yozib raqamli ID ingizni oling va bu yerga qo‘shing. Adminlar majburiy kanallarni botdan ham (<span className="font-mono">/kanal_qosh</span>) boshqaradi.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newAdminId}
                  onChange={(e) => setNewAdminId(e.target.value)}
                  placeholder="Admin Telegram ID (masalan: 123456789)"
                  className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-2xl liquid-glass text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  disabled={adminSaving || !newAdminId.trim()}
                  onClick={async () => {
                    const ok = await handleAdminAction(
                      { action: 'add_admin', adminId: newAdminId.trim() },
                      'Admin ID muvaffaqiyatli qo‘shildi!'
                    );
                    if (ok) setNewAdminId('');
                  }}
                  className="liquid-btn-amber px-4 py-2.5 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer disabled:opacity-50"
                >
                  Admin qo‘shish
                </button>
              </div>
              {adminIds.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {adminIds.map((id) => (
                    <div
                      key={id}
                      className="liquid-glass rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs font-mono text-slate-800 dark:text-slate-100"
                    >
                      <span>👑 {id}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAdminAction({ action: 'remove_admin', adminId: id }, 'Admin o‘chirildi')
                        }
                        className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hozircha admin ID kiritilmagan.
                </p>
              )}
            </div>

            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  📢 Majburiy Obuna Kanallari
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Bu yerga kanal qo‘shilsa, oddiy foydalanuvchilar botdan foydalanish uchun avval kanallarga a’zo bo‘lishi shart bo‘ladi (botni kanalga admin qilishni unutmang).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newChannelRef}
                  onChange={(e) => setNewChannelRef(e.target.value)}
                  placeholder="@kanal_nomi yoki -100..."
                  className="px-3 py-2.5 rounded-2xl liquid-glass text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newChannelTitle}
                  onChange={(e) => setNewChannelTitle(e.target.value)}
                  placeholder="Kanal nomi (ixtiyoriy)"
                  className="px-3 py-2.5 rounded-2xl liquid-glass text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newChannelInvite}
                  onChange={(e) => setNewChannelInvite(e.target.value)}
                  placeholder="https://t.me/... (ixtiyoriy)"
                  className="px-3 py-2.5 rounded-2xl liquid-glass text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                {adminFeedback ? (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {adminFeedback}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Botda ham: /kanal_qosh @kanal · /kanal_ochir @kanal
                  </span>
                )}
                <button
                  type="button"
                  disabled={adminSaving || !newChannelRef.trim()}
                  onClick={async () => {
                    const ok = await handleAdminAction(
                      {
                        action: 'add_channel',
                        channelRef: newChannelRef.trim(),
                        title: newChannelTitle.trim() || undefined,
                        inviteLink: newChannelInvite.trim() || undefined,
                      },
                      'Majburiy kanal saqlandi!'
                    );
                    if (ok) {
                      setNewChannelRef('');
                      setNewChannelTitle('');
                      setNewChannelInvite('');
                    }
                  }}
                  className="liquid-btn-emerald px-4 py-2.5 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer disabled:opacity-50"
                >
                  Kanal qo‘shish
                </button>
              </div>

              <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                {mandatoryChannels.length === 0 ? (
                  <p className="py-3 text-xs text-slate-500 dark:text-slate-400">
                    Hozircha majburiy kanal yo‘q — bot barcha uchun ochiq.
                  </p>
                ) : (
                  mandatoryChannels.map((ch) => (
                    <div key={ch.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {ch.title}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ch.username || ch.id} · {ch.inviteLink}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAdminAction(
                            { action: 'remove_channel', channelRef: ch.id },
                            'Kanal o‘chirildi'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 font-semibold cursor-pointer shrink-0"
                      >
                        O‘chirish
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: Telegram Pre-Start Intro Screen (Description Pic + Bot Description) */}
        {botView === 'intro' && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col items-center justify-center">
            <div className="w-full max-w-md liquid-glass-subtle rounded-3xl overflow-hidden shadow-xl">
              <div className="aspect-video w-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                {!bannerError ? (
                  <img
                    src={profile.descriptionPicPath || BOT_DESCRIPTION_BANNER_IMAGE}
                    alt="Telegram Bot Description Picture banner"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-sky-200 to-blue-400" />
                )}
              </div>
              <div className="p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Bu bot nima qila oladi?
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                  {profile.description}
                </p>
                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => void triggerCommand('/start')}
                    className="liquid-glass-azure flex-1 py-3 rounded-2xl text-xs font-semibold text-white uppercase tracking-wide min-h-[44px] cursor-pointer"
                  >
                    Boshlash (/start)
                  </button>
                  <button
                    type="button"
                    disabled={sendingBanner}
                    onClick={() => void handleSendDescriptionPicToTelegram()}
                    className="liquid-btn-emerald inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-semibold min-h-[44px] cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingBanner ? 'Yuborilmoqda...' : 'Telegramga yuborish'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: Full Bot Profile Editor (Bot Name, Bio, Description, Bot Pic, Description Pic) */}
        {botView === 'profile' && (
          <form onSubmit={(e) => void handleSyncProfile(e)} className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center gap-3.5">
                <img
                  src={profile.avatarPath || BOT_AVATAR_IMAGE}
                  alt="Bot Pic"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-white/60"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Bot Pic (Avatar 1:1)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    @BotFather → /setuserpic
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadImage(profile.avatarPath || BOT_AVATAR_IMAGE, 'qadam-bot-pic.jpg')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Yuklab olish
                  </button>
                </div>
              </div>

              <div className="liquid-glass-subtle rounded-2xl p-3.5 flex items-center gap-3.5">
                <img
                  src={profile.descriptionPicPath || BOT_DESCRIPTION_BANNER_IMAGE}
                  alt="Bot Description Picture"
                  referrerPolicy="no-referrer"
                  className="w-24 h-16 rounded-2xl object-cover shrink-0 border border-white/60"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Description Pic (16:9)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    @BotFather → Edit Description Picture
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        downloadImage(
                          profile.descriptionPicPath || BOT_DESCRIPTION_BANNER_IMAGE,
                          'qadam-description-pic.jpg'
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Yuklab olish
                    </button>
                    <button
                      type="button"
                      disabled={sendingBanner}
                      onClick={() => void handleSendDescriptionPicToTelegram()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingBanner ? 'Yuborilmoqda...' : 'Telegramga yuborish'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bot Nomi (Name)
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue('name', editName)}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {copiedField === 'name' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedField === 'name' ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
              <input
                type="text"
                maxLength={64}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bot Bio / About (Short Description · {editBio.length}/120)
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue('bio', editBio)}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {copiedField === 'bio' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedField === 'bio' ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
              <textarea
                rows={2}
                maxLength={120}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bot Description (“What can this bot do?” · {editDescription.length}/512)
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue('desc', editDescription)}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {copiedField === 'desc' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedField === 'desc' ? 'Nusxalandi' : 'Nusxalash'}
                </button>
              </div>
              <textarea
                rows={4}
                maxLength={512}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Mini App Havolasi (Public HTTPS URL)
                </span>
              </div>
              <input
                type="url"
                value={editMiniAppUrl}
                onChange={(e) => setEditMiniAppUrl(e.target.value)}
                placeholder="https://sizning-domeningiz.uz"
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            {botStatus.isPrivateDevUrl && (
              <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
                Hozirgi <span className="font-mono">ais-dev-* / ais-pre-*</span> havolasi faqat yopiq test muhiti uchun — Telegram ichidan Google kirish oynasi va AI Studio belgisiz birdan ochilishi uchun yuqoridagi <strong>Deploy</strong> tugmasi orqali Cloud Run’ga chiqaring yoki ommaviy HTTPS havolani kiriting.
              </div>
            )}

            {syncMessage && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {syncMessage}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={syncingProfile}
                className="liquid-btn-emerald inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold min-h-[44px] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncingProfile ? 'animate-spin' : ''}`} />
                {syncingProfile ? 'Saqlanmoqda...' : 'Bio va Description’ni Botga saqlash'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Right 4 Cols: Profile Link Card, Bot Bio, Mini App & Stickers */}
      <div className="lg:col-span-4 space-y-5">
        {/* Profilni Ulash Card */}
        <div className="liquid-glass rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Profilni ulash
            </h3>
            <span
              className={`text-xs font-semibold ${
                telegramSession?.profileLinked
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {telegramSession?.profileLinked ? 'Ulangan' : 'Ulanmagan'}
            </span>
          </div>

          {telegramSession ? (
            <div className="liquid-glass-subtle rounded-2xl p-3.5 space-y-1.5 text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                {telegramSession.displayName} ({telegramSession.username})
              </p>
              <p className="font-mono text-slate-600 dark:text-slate-300">
                ID: {telegramSession.telegramId || '—'}
                {telegramSession.phone ? ` · ${telegramSession.phone}` : ''}
              </p>
              <div className="pt-1 flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                <span>24/7 Offline Himoya</span>
                <span className="font-mono">
                  {botStatus.offlineReady ? 'Faol' : 'Tayyor'} · {botStatus.activeSessionsCount ?? 0} profil · {botStatus.monitoredMessagesCount ?? 0} tekshiruv
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Telegram profilingizni 6 yoki 8 xonali kod bilan ulang — saytdan chiqib ketsangiz ham 24/7 offline rejimda kelgan xabarlar bitta aniq bildirishnoma bilan himoyalanadi.
              </p>
              {botStatus.offlineReady && (
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                  Server 24/7 himoyada · {botStatus.activeSessionsCount ?? 0} ta faol profil
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenAuthModal('link')}
              className="liquid-btn-emerald py-2.5 px-3 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer"
            >
              {telegramSession?.userbotConnected ? 'Qayta ulash' : 'Profilni ulash'}
            </button>
            <button
              type="button"
              onClick={() => handleMenuCallback('menu_why_link')}
              className="liquid-btn-violet py-2.5 px-3 rounded-2xl text-xs font-semibold min-h-[42px] cursor-pointer"
            >
              Nimaga kerak?
            </button>
          </div>
        </div>

        {/* Animated Bot Modes & Chat ID (Replaces removed Bot App modal button) */}
        <div className="liquid-glass rounded-3xl p-5 space-y-4 overflow-hidden relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <motion.img
                animate={{ y: [0, -4, 0], rotate: [0, 2, -2, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                src={profile.avatarPath || BOT_AVATAR_IMAGE}
                alt="Qadam Bot Avatari"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-white/60 shadow-md"
              />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {profile.name}
                </h3>
                <p className="text-xs font-mono text-blue-600 dark:text-blue-400 truncate">
                  {profile.username} · 24/7 Tezkor
                </p>
              </div>
            </div>
            <motion.span
              animate={{ scale: [1, 1.25, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"
            />
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Telegram Chat ID (ixtiyoriy)
            </span>
            <input
              type="text"
              value={telegramChatId}
              onChange={(e) => onChangeTelegramChatId(e.target.value)}
              placeholder="Masalan: 123456789"
              className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['/viktorina', '🧠 Viktorina', 'violet'],
                ['/oyin', '🎮 Aql charxi', 'amber'],
                ['/flashcard', '🃏 Fleshkarta', 'cyan'],
                ['/motivatsiya', '🔥 Motivatsiya', 'rose'],
              ] as const
            ).map(([cmd, label, color], idx) => (
              <motion.button
                key={cmd}
                type="button"
                animate={{ y: [0, idx % 2 === 0 ? -3 : 3, 0] }}
                transition={{ duration: 3.2 + idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => void triggerCommand(cmd)}
                className={`${getButtonColorClass(color)} py-2.5 px-3 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer`}
              >
                {label}
              </motion.button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setBotView('admin')}
            className="liquid-glass-subtle w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[42px] cursor-pointer hover:bg-white/80 dark:hover:bg-slate-800/70"
          >
            👑 Admin &amp; Majburiy Kanallar ({mandatoryChannels.length})
          </button>
        </div>

        {/* Premium Stickers Showcase (15 Stickers) */}
        <div className="liquid-glass rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Premium Stikerlar To‘plami
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {PREMIUM_STICKERS.length} ta stiker
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {PREMIUM_STICKERS.map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => {
                  setBotView('chat');
                  void fetch('/api/bot/send-sticker', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      stickerKey: st.key,
                      chatId: telegramChatId.trim() || undefined,
                    }),
                  })
                    .then((r) => r.json())
                    .then((d) => {
                      onAppendMessage({
                        id: `st_${Date.now()}_${st.key}`,
                        sender: 'bot',
                        title: `Premium Stiker · ${st.label}`,
                        text: `${st.label} stikeri Telegram bot chatiga yuborildi.`,
                        stickerPath: st.src,
                        sentLive: Boolean(d?.sentLive),
                        timestamp: nowTime(),
                      });
                    })
                    .catch(() => null);
                }}
                title={`${st.label} stikerini yuborish`}
                className="group relative rounded-2xl overflow-hidden border border-white/60 dark:border-white/10 cursor-pointer liquid-transition hover:scale-[1.03]"
              >
                <img
                  src={st.src}
                  alt={st.label}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-slate-950/65 text-[10px] font-medium text-white py-0.5 px-1 truncate">
                  {st.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
