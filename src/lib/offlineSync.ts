import {
  BOT_AVATAR_IMAGE,
  BOT_DESCRIPTION_BANNER_IMAGE,
  HERO_GLASS_IMAGE,
  PREMIUM_STICKERS,
  STICKER_HOMEWORK_IMAGE,
  STICKER_OWL_GENIUS_IMAGE,
  STICKER_SHIELD_IMAGE,
  STICKER_TROPHY_IMAGE,
  STICKER_WELCOME_IMAGE,
} from '../data/seedData';
import type {
  BotMessage,
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
  SecurityScanReport,
} from '../types/qadam';

export interface OfflineOutboxAction {
  id: string;
  endpoint: '/api/bot/send-homework' | '/api/bot/send-exam' | '/api/bot/send-sticker' | '/api/bot/reminder';
  body: Record<string, unknown>;
  createdAt: string;
  label: string;
}

const OUTBOX_STORAGE_KEY = 'qadam_offline_outbox_v1';
const OFFLINE_CACHE_NAME = 'qadam-offline-shell-v1';

export function readOfflineOutbox(): OfflineOutboxAction[] {
  try {
    const raw = localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getOfflineOutboxCount(): number {
  return readOfflineOutbox().length;
}

export function enqueueOfflineAction(action: Omit<OfflineOutboxAction, 'id' | 'createdAt'>): void {
  try {
    const current = readOfflineOutbox();
    const next: OfflineOutboxAction[] = [
      ...current.slice(-24),
      {
        ...action,
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      },
    ];
    localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('qadam:outbox-changed', { detail: { count: next.length } }));
  } catch {
    // Ignore quota errors
  }
}

export async function flushOfflineOutbox(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, remaining: getOfflineOutboxCount() };
  }
  const queue = readOfflineOutbox();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: OfflineOutboxAction[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(item.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.body),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        synced += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  try {
    localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(remaining));
    window.dispatchEvent(
      new CustomEvent('qadam:outbox-changed', { detail: { count: remaining.length } })
    );
  } catch {
    // Ignore storage error
  }

  return { synced, remaining: remaining.length };
}

export async function warmOfflineCache(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  const urls = Array.from(
    new Set([
      '/',
      '/manifest.webmanifest',
      '/icon.svg',
      '/apple-touch-icon.png',
      '/splash-icon.png',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/pwa-maskable-512x512.png',
      HERO_GLASS_IMAGE,
      BOT_AVATAR_IMAGE,
      BOT_DESCRIPTION_BANNER_IMAGE,
      ...PREMIUM_STICKERS.map((s) => s.src),
    ])
  );

  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    let cachedCount = 0;
    await Promise.all(
      urls.map(async (url) => {
        try {
          const existing = await cache.match(url);
          if (existing) {
            cachedCount += 1;
            return;
          }
          const res = await fetch(url, { cache: 'no-cache' });
          if (res.ok) {
            await cache.put(url, res);
            cachedCount += 1;
          }
        } catch {
          // Ignore individual asset failures offline
        }
      })
    );
    try {
      localStorage.setItem('qadam_pwa_offline_ready', '1');
      localStorage.setItem('qadam_pwa_cached_assets', String(cachedCount));
    } catch {
      // Ignore storage error
    }
    window.dispatchEvent(new CustomEvent('qadam:pwa-offline-ready'));
    return cachedCount;
  } catch {
    return 0;
  }
}

export function analyzeUrlOffline(
  rawUrl: string,
  source: 'link' | 'qr' = 'link'
): SecurityScanReport {
  const input = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  const reasons: string[] = [];
  let score = 0;
  let host = input;

  try {
    const parsed = new URL(normalized);
    host = parsed.hostname.toLowerCase();
    if (parsed.protocol === 'http:') {
      score += 25;
      reasons.push('Shifrlanmagan HTTP ulanish (HTTPS emas)');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      score += 45;
      reasons.push('Domen nomi o‘rniga to‘g‘ridan-to‘g‘ri IP manzil ishlatilgan');
    }
    if (/\.(xyz|top|click|gq|tk|ml|cf|work|zip|mov)$/i.test(host)) {
      score += 30;
      reasons.push('Yuqori xavfli domen zonasi (.xyz / .top / .tk)');
    }
    if (/(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy)/i.test(host)) {
      score += 25;
      reasons.push('Qisqartirilgan havola — asl manzil yashirilgan');
    }
    if (/(login|verify|bonus|prize|sovrin|yutuq|telegram-gift|nitro|free)/i.test(normalized)) {
      score += 35;
      reasons.push('Fishingga xos so‘zlar (login / bonus / sovrin) aniqlandi');
    }
    if (/\.(apk|exe|bat|cmd|scr|msi|vbs)$/i.test(parsed.pathname)) {
      score += 60;
      reasons.push('Havola to‘g‘ridan-to‘g‘ri bajariluvchi/o‘rnatuvchi faylga olib boradi');
    }
  } catch {
    score += 40;
    reasons.push('Noto‘g‘ri yoki chalg‘ituvchi URL tuzilishi');
  }

  if (reasons.length === 0) {
    reasons.push('Oflayn tekshiruvda xavfli belgi aniqlanmadi');
  }

  const verdict: SecurityScanReport['verdict'] =
    score >= 60 ? 'dangerous' : score >= 25 ? 'suspicious' : 'safe';

  return {
    kind: source,
    verdict,
    score: Math.min(100, score),
    title:
      verdict === 'dangerous'
        ? `${source === 'qr' ? 'QR kod' : 'Havola'} XAVFLI! (${host})`
        : verdict === 'suspicious'
        ? `${source === 'qr' ? 'QR kod' : 'Havola'} shubhali (${host})`
        : `${source === 'qr' ? 'QR kod' : 'Havola'} xavfsiz (${host})`,
    summary:
      verdict === 'dangerous'
        ? '⛔ DIQQAT: XAVFLI! Ochmang, parol yoki kod kiritmang!'
        : verdict === 'suspicious'
        ? '⚠️ SHUBHALI! Ochishdan oldin manzilni tekshiring.'
        : '✅ Oflayn tekshiruvda xavfsiz deb baholandi.',
    reasons,
    extractedTarget: input,
  };
}

export function analyzeFileOffline(fileName: string, mimeType = '', sizeBytes = 0): SecurityScanReport {
  const lower = fileName.toLowerCase();
  const reasons: string[] = [];
  let score = 0;

  if (/\.(exe|bat|cmd|scr|vbs|js|jse|msi|apk|ps1|sh)$/i.test(lower)) {
    score += 80;
    reasons.push(`Xavfli bajariluvchi fayl kengaytmasi (${lower.split('.').pop()})`);
  }
  if (/\.(pdf|jpg|png|docx|xlsx)\.(exe|apk|bat|scr|js)$/i.test(lower)) {
    score += 90;
    reasons.push('Ikki qavatli niqoblangan fayl kengaytmasi aniqlandi');
  }
  if (/\.(zip|rar|7z|iso)$/i.test(lower)) {
    score += 30;
    reasons.push('Arxiv/obraz fayli — ichida yashirin skriptlar bo‘lishi mumkin');
  }
  if (reasons.length === 0) {
    reasons.push('Oflayn tekshiruvda zararli kengaytma topilmadi');
  }

  const verdict: SecurityScanReport['verdict'] =
    score >= 60 ? 'dangerous' : score >= 25 ? 'suspicious' : 'safe';

  return {
    kind: 'file',
    verdict,
    score: Math.min(100, score),
    title:
      verdict === 'dangerous'
        ? `Fayl XAVFLI: ${fileName}`
        : verdict === 'suspicious'
        ? `Fayl shubhali: ${fileName}`
        : `Fayl xavfsiz: ${fileName}`,
    summary:
      verdict === 'dangerous'
        ? '⛔ DIQQAT: XAVFLI! Yuklab olmang va ochmang!'
        : verdict === 'suspicious'
        ? '⚠️ SHUBHALI! Ochishdan oldin manbani tekshiring.'
        : '✅ Oflayn tekshiruvdan muvaffaqiyatli o‘tdi.',
    reasons,
    detectedType: mimeType || `${Math.round(sizeBytes / 1024)} KB`,
  };
}

export function buildOfflineBotReply(params: {
  cmd: string;
  studentName: string;
  studentGroup: string;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentGpa: number;
  currentXp: number;
}): BotMessage {
  const {
    cmd,
    studentName,
    studentGroup,
    schedules,
    homeworks,
    exams,
    grades,
    currentGpa,
    currentXp,
  } = params;
  const lower = cmd.toLowerCase().trim();
  const timestamp = new Date().toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (lower.startsWith('/start')) {
    return {
      id: `off_start_${Date.now()}`,
      sender: 'bot',
      command: '/start',
      title: `Salom, ${studentName}! (Oflayn rejim faol)`,
      text: [
        'Hozir internet ulanmagan, lekin Qadam Bot va barcha bo‘limlar telefoningiz / kompyuteringiz xotirasida to‘liq ishlamoqda.',
        `• Guruh: ${studentGroup} · GPA: ${currentGpa.toFixed(2)} · XP: ${currentXp}`,
        `• Saqlangan darslar: ${schedules.length} ta · Vazifalar: ${homeworks.length} ta · Imtihonlar: ${exams.length} ta`,
      ].join('\n'),
      stickerPath: STICKER_WELCOME_IMAGE,
      buttons: [
        [
          { text: '📅 Dars jadvali', callbackData: 'menu_schedule', color: 'azure' },
          { text: '📚 Uyga vazifalar', callbackData: 'menu_homeworks', color: 'emerald' },
        ],
        [
          { text: '📝 Imtihon kunlari', callbackData: 'menu_exams', color: 'amber' },
          { text: '📊 Baholarim', callbackData: 'menu_grades', color: 'violet' },
        ],
        [
          { text: '🛡️ Xavfsizlik / QR', callbackData: 'menu_security', color: 'rose' },
          { text: '🎨 15 ta Stiker', callbackData: 'menu_stickers', color: 'cyan' },
        ],
      ],
      timestamp,
    };
  }

  if (lower.startsWith('/stikerlar')) {
    return {
      id: `off_st_${Date.now()}`,
      sender: 'bot',
      command: '/stikerlar',
      title: '15 ta Premium Stiker (Oflayn keshlangan)',
      text: 'Internet bo‘lmasa ham barcha 15 ta premium stiker telefoningiz keshidan darhol ochiladi. Keraklisini bosing:',
      stickerPath: STICKER_WELCOME_IMAGE,
      buttons: [
        [
          { text: '🦉 Salom', callbackData: 'send_sticker:welcome', color: 'azure' },
          { text: '🧠 Boyqush AI', callbackData: 'send_sticker:owl_genius', color: 'violet' },
          { text: '🚀 Vazifa', callbackData: 'send_sticker:homework', color: 'emerald' },
        ],
        [
          { text: '🏆 G‘alaba', callbackData: 'send_sticker:trophy', color: 'amber' },
          { text: '🛡️ Qalqon', callbackData: 'send_sticker:shield', color: 'rose' },
          { text: '⏰ Soat', callbackData: 'send_sticker:schedule', color: 'cyan' },
        ],
      ],
      timestamp,
    };
  }

  if (lower.startsWith('/boyqush')) {
    const pendingCount = homeworks.filter((h) => h.status !== 'completed').length;
    return {
      id: `off_owl_${Date.now()}`,
      sender: 'bot',
      command: '/boyqush',
      title: 'Yordamchi Boyqush (Oflayn tahlil)',
      text: [
        `Salom, ${studentName}! Oflayn rejimda ham sizning ${schedules.length} ta darsingiz, ${pendingCount} ta faol vazifangiz va ${grades.length} ta bahoyingiz saqlangan.`,
        `Hozirgi GPA: ${currentGpa.toFixed(2)} · XP: ${currentXp}.`,
        'Maslahat: Avval muddati yaqin vazifani bajaring va Pro vositalardagi 25 daqiqalik Fokus taymerni yoqing!',
      ].join('\n'),
      stickerPath: STICKER_OWL_GENIUS_IMAGE,
      timestamp,
    };
  }

  if (lower.startsWith('/profil')) {
    return {
      id: `off_prof_${Date.now()}`,
      sender: 'bot',
      command: '/profil',
      title: 'Profil ulash uchun internet kerak',
      text: 'Telegram MTProto tarmog‘idan tasdiqlash kodi kelishi uchun internet ulanishi zarur. Dars jadvali, vazifa, baholar va xavfsizlik tekshiruvi esa hoziroq oflayn ishlaydi!',
      stickerPath: STICKER_SHIELD_IMAGE,
      timestamp,
    };
  }

  if (lower.startsWith('/gpa') || lower.startsWith('/kalkulyator')) {
    return {
      id: `off_gpa_${Date.now()}`,
      sender: 'bot',
      command: '/gpa',
      title: `Joriy GPA: ${currentGpa.toFixed(2)}`,
      text: `Sizda ${grades.length} ta baho kiritilgan va ${currentXp} XP ball yig‘ilgan. Pro vositalar bo‘limida GPA maqsad kalkulyatoridan oflayn foydalanishingiz mumkin.`,
      stickerPath: STICKER_TROPHY_IMAGE,
      timestamp,
    };
  }

  return {
    id: `off_gen_${Date.now()}`,
    sender: 'bot',
    command: cmd,
    title: 'Oflayn Bot Yordamchisi',
    text: `Buyruq qabul qilindi (${cmd}). Oflayn rejimda dars jadvali, vazifalar, baholar, 15 ta stiker va xavfsizlik tekshiruvi to‘liq ishlaydi. Internet ulanganda xabarlar Telegram serveri bilan avtomatik sinxronlanadi.`,
    stickerPath: STICKER_HOMEWORK_IMAGE,
    buttons: [
      [
        { text: '📅 Dars jadvali', callbackData: 'menu_schedule', color: 'azure' },
        { text: '📚 Vazifalar', callbackData: 'menu_homeworks', color: 'emerald' },
      ],
    ],
    timestamp,
  };
}
