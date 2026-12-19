import fs from 'fs';
import path from 'path';
import { evaluateSafeMathExpression } from './owlAssistantService.ts';
import { extractAndScanLinks, inspectFileSecurity, type TelegramSessionProfile } from './securityService.ts';
import {
  BOT_LANGUAGES,
  getBotStrings,
  isValidBotLang,
  type BotLangCode,
} from './botI18n.ts';
import {
  buildQuizQuestionSet,
  formatQuizLeaderboardLines,
  getSortedQuizLeaderboard,
  REAL_QUIZ_BANK,
  type QuizQuestionDef,
  type QuizQuestionType,
  type QuizRoomState,
} from './quizService.ts';
import {
  parseScheduleDocument,
  type DayOfWeekUz,
  type ParsedHomeworkRow,
  type ParsedScheduleRow,
} from './scheduleImportService.ts';
import { buildSmallStickerPng } from './stickerUtil.ts';

const DAY_ORDER: DayOfWeekUz[] = [
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
];
const DAY_INDEX = new Map<DayOfWeekUz, number>(DAY_ORDER.map((d, i) => [d, i]));
const ALLOWED_AUTO_STICKER_COMMANDS = new Set(['/start', '/til', '/yutuq', '/bayram', '/banner']);
const STICKER_COOLDOWN_MS = 10 * 60 * 1000;
const DANGEROUS_FILE_EXTS = new Set([
  'apk',
  'exe',
  'msi',
  'bat',
  'cmd',
  'scr',
  'vbs',
  'ps1',
  'sh',
  'jar',
  'dll',
  'com',
  'pif',
  'lnk',
  'hta',
  'reg',
  'iso',
  'dmg',
  'js',
  'jse',
  'wsf',
]);
const SCHEDULE_TEXT_EXTS = new Set(['csv', 'txt', 'json', 'tsv']);
const SCHEDULE_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);

export type BotStickerKey =
  | 'welcome'
  | 'homework'
  | 'trophy'
  | 'shield'
  | 'schedule'
  | 'diploma'
  | 'owl_genius'
  | 'focus'
  | 'notes'
  | 'medal'
  | 'coffee'
  | 'streak'
  | 'idea'
  | 'key'
  | 'gift';

export type ButtonColorVariant =
  | 'azure'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'cyan';

export interface InlineButtonSpec {
  text: string;
  callbackData?: string;
  webAppUrl?: string;
  color?: ButtonColorVariant;
}

export interface BotPostPayload {
  id: string;
  command: string;
  title: string;
  text: string;
  sticker: BotStickerKey;
  stickerPath: string;
  buttons: InlineButtonSpec[][];
  sentLive: boolean;
  timestamp: string;
}

export interface BotProfileConfig {
  name: string;
  username: string;
  shortDescription: string; // Bot Bio / About (max 120 chars)
  description: string; // Empty chat "What can this bot do?" (max 512 chars)
  avatarPath: string; // Bot Pic (1:1)
  descriptionPicPath: string; // Description Picture (16:9 / 640x360)
}

export interface UserbotBotBridge {
  sendPhoneCode: (params: {
    phone: string;
    displayName?: string;
    groupName?: string;
  }) => Promise<{ challengeId: string; phone: string; isCodeViaApp: boolean }>;
  resendPhoneCode: (challengeId: string) => Promise<{
    challengeId: string;
    phone: string;
    isCodeViaApp: boolean;
  }>;
  verifyPhoneCode: (params: {
    challengeId: string;
    code: string;
  }) => Promise<
    | { status: '2fa_required'; challengeId: string; hint: string }
    | { status: 'connected'; token: string; session: TelegramSessionProfile }
  >;
  verifyTwoFactorPassword: (params: {
    challengeId: string;
    password: string;
  }) => Promise<{ status: 'connected'; token: string; session: TelegramSessionProfile }>;
}

const TOKEN_PATTERN = /^\d{6,14}:[A-Za-z0-9_-]{20,80}$/;
const CHAT_ID_PATTERN = /^-?\d{5,20}$/;

export const STICKER_PATHS: Record<BotStickerKey, string> = {
  welcome: '/src/assets/images/sticker_welcome_owl_1797325647498.jpg',
  homework: '/src/assets/images/sticker_homework_rocket_1797325648036.jpg',
  trophy: '/src/assets/images/sticker_trophy_crown_1797325647298.jpg',
  shield: '/src/assets/images/sticker_shield_guard_1797327761167.jpg',
  schedule: '/src/assets/images/sticker_schedule_clock_1797327761272.jpg',
  diploma: '/src/assets/images/sticker_diploma_star_1797327760159.jpg',
  owl_genius: '/src/assets/images/sticker_owl_genius_1797337444290.jpg',
  focus: '/src/assets/images/sticker_focus_crystal_1797337444318.jpg',
  notes: '/src/assets/images/sticker_notes_book_1797337443259.jpg',
  medal: '/src/assets/images/sticker_exam_medal_1797337448244.jpg',
  coffee: '/src/assets/images/sticker_coffee_break_1797337443724.jpg',
  streak: '/src/assets/images/sticker_streak_fire_1797337465858.jpg',
  idea: '/src/assets/images/sticker_brain_bulb_1797337465696.jpg',
  key: '/src/assets/images/sticker_campus_key_1797337465858.jpg',
  gift: '/src/assets/images/sticker_celebrate_gift_1797337466867.jpg',
};

export const PREMIUM_STICKER_LIST: Array<{ key: BotStickerKey; label: string; src: string }> = [
  { key: 'welcome', label: 'Salomlashish Boyqushi', src: STICKER_PATHS.welcome },
  { key: 'owl_genius', label: 'Yordamchi Boyqush', src: STICKER_PATHS.owl_genius },
  { key: 'homework', label: 'Vazifa Raketasi', src: STICKER_PATHS.homework },
  { key: 'trophy', label: 'G‘alaba Toji', src: STICKER_PATHS.trophy },
  { key: 'shield', label: 'Xavfsizlik Qalqoni', src: STICKER_PATHS.shield },
  { key: 'schedule', label: 'Dars Soati', src: STICKER_PATHS.schedule },
  { key: 'diploma', label: 'A’lochi Yulduzi', src: STICKER_PATHS.diploma },
  { key: 'focus', label: 'Fokus Qumsoati', src: STICKER_PATHS.focus },
  { key: 'notes', label: 'Konspekt Kitobi', src: STICKER_PATHS.notes },
  { key: 'medal', label: 'Imtihon Medali', src: STICKER_PATHS.medal },
  { key: 'coffee', label: 'Tanaffus Qahvasi', src: STICKER_PATHS.coffee },
  { key: 'streak', label: 'Kunlik Olov', src: STICKER_PATHS.streak },
  { key: 'idea', label: 'Yorqin G‘oya', src: STICKER_PATHS.idea },
  { key: 'key', label: 'Profil Kaliti (2FA)', src: STICKER_PATHS.key },
  { key: 'gift', label: 'Bayram Sovg‘asi', src: STICKER_PATHS.gift },
];

export const WHY_LINK_EXPLANATION_TEXT = [
  'Telegram profilingizni ulash sizga quyidagi avtomatik imkoniyatlarni beradi:',
  '',
  '1. Avtomatik Xavfsizlik Nazorati — sizga kimdandir xabar, rasm, video, fayl yoki QR kod kelsa, o‘zingiz tekshirib o‘tirmasdan bot darhol tahlil qiladi va xabar beradi.',
  '2. Yuboruvchi Shaxsini Ko‘rsatish — kelgan xabar egasining ismi, Telegram ID raqami, @username’i va telefon raqami (ochiq bo‘lsa) botga chiqariladi.',
  '3. Link va QR Himoyasi — fishing havolalar, soxta domenlar va .apk/.exe niqoblangan fayllar darhol aniqlanadi.',
  '4. Bot Ichida To‘liq Ulanish — telefon raqamingizni botga yuborasiz, Telegramdan kelgan kodni va 2-bosqichli parolni (agar bo‘lsa) yozasiz — tayyor!',
].join('\n');

export const DEFAULT_BOT_PROFILE: BotProfileConfig = {
  name: 'Talaba | Xavfsizlik',
  username: '@QadamTalabaBot',
  shortDescription:
    'Talaba | Xavfsizlik — dars jadvali, vazifa, viktorina, talaba ovqat, Boyqush AI va 24/7 xavfsizlik boti.',
  description: [
    'Talaba | Xavfsizlik boti talabalik hayotingiz va akkauntingizni himoya qilib, tartibli boshqarishga yordam beradi:',
    '',
    '• Haftalik dars jadvali va rasm/PDF import',
    '• Kanal/Guruh viktorinasi (dumaloq taymer va reyting)',
    '• Talaba Ovqat retseptlari va animatsiyali oshxona',
    '• 10 ta til, link/QR/fayl tekshiruvi va 24/7 xavfsizlik nazorati',
    '',
    'Boshlash uchun /start tugmasini bosing. Web ilova nomi: open.',
  ].join('\n'),
  avatarPath: '/src/assets/images/bot_profile_avatar_1797326519784.jpg',
  descriptionPicPath: '/src/assets/images/bot_description_pro_banner_1797337819521.jpg',
};

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

export function isValidChatId(chatId: unknown): chatId is string {
  return typeof chatId === 'string' && CHAT_ID_PATTERN.test(chatId.trim());
}

export function isValidTargetChat(chatId: unknown): chatId is string {
  if (typeof chatId !== 'string') return false;
  const clean = chatId.trim();
  return (
    CHAT_ID_PATTERN.test(clean) ||
    /^@[a-zA-Z0-9_]{4,64}$/.test(clean) ||
    /^https?:\/\/t\.me\/[a-zA-Z0-9_]{4,64}/i.test(clean)
  );
}

const APP_CONFIG_STORE_PATH = path.resolve(process.cwd(), '.qadam-app-config.json');

function loadSavedPublicUrl(): string | null {
  try {
    if (!fs.existsSync(APP_CONFIG_STORE_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(APP_CONFIG_STORE_PATH, 'utf8'));
    if (typeof raw?.publicAppUrl === 'string' && raw.publicAppUrl.startsWith('https://')) {
      return raw.publicAppUrl.replace(/\/+$/, '');
    }
  } catch {
    // ignore corrupt config
  }
  return null;
}

function savePublicUrl(url: string): void {
  try {
    fs.writeFileSync(
      APP_CONFIG_STORE_PATH,
      JSON.stringify({ publicAppUrl: url.replace(/\/+$/, '') }, null, 2),
      'utf8'
    );
  } catch {
    // ignore disk failure
  }
}

let customPublicAppUrl: string | null = loadSavedPublicUrl();

export function isPrivatePreviewUrl(rawUrl: string): boolean {
  const lower = String(rawUrl || '').trim().toLowerCase();
  if (!lower || !lower.startsWith('https://')) return true;
  return (
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1')
  );
}

function mapWebAppUrlToCallback(url: string, fallback = 'menu_schedule'): string {
  const lower = String(url || '').toLowerCase();
  if (lower.includes('#food')) return 'menu_food';
  if (lower.includes('#quiz')) return 'menu_quiz';
  if (lower.includes('#pro')) return 'menu_sleep';
  if (lower.includes('#grades') || lower.includes('reyting')) return 'menu_leaderboard';
  if (lower.includes('#tasks')) return 'menu_homeworks';
  return fallback;
}

function resolveTelegramInlineButton(
  btn: InlineButtonSpec,
  fallbackCallback = 'menu_schedule'
): Record<string, unknown> | null {
  // Mini App removed from bot per user request — user configures their own app in BotFather.
  if (btn.webAppUrl) {
    return null;
  }
  return {
    text: btn.text,
    callback_data: btn.callbackData || fallbackCallback,
  };
}

export function getAppUrl(hash?: string): string {
  const raw =
    customPublicAppUrl ||
    process.env.PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'http://localhost:3000';
  const base = raw.replace(/\/+$/, '');
  if (!hash) return base;
  const cleanHash = hash.startsWith('#') ? hash : `#${hash}`;
  return `${base}/${cleanHash}`;
}

export type OtpDeepLinkHandler = (
  startToken: string,
  info: { chatId: string; telegramId: string; username?: string; fullName: string }
) => Promise<void> | void;

export type BotOwlQuestionHandler = (
  question: string,
  info: { chatId: string; fullName: string }
) => Promise<{ reply: string; stickerKey: string }>;

export type BotGuardControlHandler = {
  getSummary: (telegramId?: string) => {
    totalActiveProfiles: number;
    isLinkedForChat: boolean;
    guardPaused: boolean;
    monitoredCount: number;
  };
  setPaused: (telegramId: string, paused: boolean) => boolean;
};

interface ScheduledReminderItem {
  id: string;
  chatId: string;
  title: string;
  text: string;
  sticker: BotStickerKey;
  triggerAt: number;
}

export interface MandatoryChannelItem {
  id: string;
  username?: string;
  title: string;
  inviteLink: string;
  addedAt: string;
}

interface AdminChannelsDiskState {
  adminIds: string[];
  channels: MandatoryChannelItem[];
}

interface InBotLinkConversationState {
  step: 'await_phone' | 'await_code' | 'await_2fa';
  challengeId?: string;
  phone?: string;
  updatedAt: number;
}

interface QuizQuestionItem {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  topic: string;
}

const QUIZ_BANK: QuizQuestionItem[] = [
  {
    topic: 'Informatika',
    question: 'Binary Search (ikkilik qidiruv) algoritmining o‘rtacha va eng yomon vaqt murakkabligi qanday?',
    options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
    correctIndex: 1,
  },
  {
    topic: 'Ona tili',
    question: 'Qaysi gapda ega va kesim moslashuvi to‘liq saqlangan?',
    options: [
      'Talabalar kutubxonada dars tayyorlashyapti.',
      'Kitoblar stol ustida yotibdi edi.',
      'Biz ertaga musobaqaga boraman.',
      'Sen va men do‘stlarimizdir.',
    ],
    correctIndex: 0,
  },
  {
    topic: 'Matematika',
    question: 'f(x) = 3x² + 4x - 5 funksiyaning birinchi tartibli hosilasi f\'(x) nechaga teng?',
    options: ['3x + 4', '6x + 4', '6x - 5', 'x³ + 2x²'],
    correctIndex: 1,
  },
  {
    topic: 'Kiberxavfsizlik',
    question: 'Fishing hujumidan himoyalanishning eng samarali birinchi qadami qaysi?',
    options: [
      'Noma’lum .apk faylni ochib ko‘rish',
      'Parolni do‘stlarga yuborish',
      'Domen manzili, HTTPS va yuboruvchi ID ni tekshirish',
      '2FA ni o‘chirib qo‘yish',
    ],
    correctIndex: 2,
  },
  {
    topic: 'Fizika',
    question: 'Xalqaro birliklar tizimida (SI) elektr kuchlanishning o‘lchov birligi nima?',
    options: ['Amper (A)', 'Volt (V)', 'Om (Ω)', 'Vatt (W)'],
    correctIndex: 1,
  },
  {
    topic: 'Ingliz tili',
    question: '"Consistent" so‘zining o‘zbekcha eng aniq tarjimasi qaysi?',
    options: ['Tasodifiy', 'Izchil / Barqaror', 'Shoshilinch', 'Murakkab'],
    correctIndex: 1,
  },
  {
    topic: 'Algoritmlar',
    question: 'FIFO (First-In, First-Out) tamoyili asosida ishlaydigan ma’lumotlar tuzilmasi qaysi?',
    options: ['Stack (Stek)', 'Queue (Navbat)', 'Binary Tree', 'Hash Set'],
    correctIndex: 1,
  },
];

const FLASHCARD_BANK: Array<{ subject: string; question: string; answer: string }> = [
  {
    subject: 'Ona tili',
    question: 'Sifatdosh nima va qaysi qo‘shimchalar bilan yasaladi?',
    answer: 'Fe’lning sifatga xoslangan shakli: -gan (-kan, -qan), -ydigan, -ar (-r), -uvchi (-ovchi).',
  },
  {
    subject: 'Algoritmlar',
    question: 'QuickSort va MergeSort algoritmlarining farqi nimada?',
    answer: 'MergeSort doimo O(n log n) kafolatlaydi va qo‘shimcha xotira ishlatadi; QuickSort esa joyida (in-place) tez ishlaydi.',
  },
  {
    subject: 'Kiberxavfsizlik',
    question: '2FA (Ikki bosqichli tasdiqlash) nima uchun kerak?',
    answer: 'Parol o‘g‘irlansa ham, ikkinchi tasdiqlovchi kod yoki bulutli parolsiz hisobga kirishni to‘xtatadi.',
  },
  {
    subject: 'Matematika',
    question: 'Pifagor teoremasi formulasi qanday yoziladi?',
    answer: 'To‘g‘ri burchakli uchburchakda gipotenuza kvadrati katetlar kvadratlari yig‘indisiga teng: c² = a² + b².',
  },
  {
    subject: 'Ingliz tili',
    question: 'Present Perfect zamoni qachon ishlatiladi?',
    answer: 'O‘tmishda boshlangan yoki yaqinda tugab, natijasi hozir ko‘rinib turgan harakatlar uchun (have/has + V3).',
  },
];

const MOTIVATION_QUOTES = [
  'Har kuni atigi 1% yaxshilanish yil oxirida sizni 37 barobar kuchliroq qiladi. Bugungi 25 daqiqa fokusni boshlang!',
  'Buyuk natijalar bir kechada emas, har kuni qoldirilmay bajarilgan kichik qadamlardan (Qadam) tug‘iladi.',
  'Bugun o‘rgangan 1 ta yangi mavzu ertangi imtihonda sizga eng katta ishonchni beradi.',
  'Charchaganingizda to‘xtamang — 5 daqiqa tanaffus qiling va davom eting. G‘alaba sabrli talabalarniki!',
];

export class TelegramBotService {
  private token: string | null = null;
  private defaultChatId: string | null = null;
  private botUsername: string | null = null;
  private botId: string | null = null;
  private pollingActive = false;
  private pollGeneration = 0;
  private lastPollTickAt = 0;
  private watchdogTimer: NodeJS.Timeout | null = null;
  private keepAliveTimer: NodeJS.Timeout | null = null;
  private reminderTimer: NodeJS.Timeout | null = null;
  private lastUpdateId = 0;
  private profile: BotProfileConfig = { ...DEFAULT_BOT_PROFILE };
  private usernameToChatId = new Map<string, string>();
  private linkStates = new Map<string, InBotLinkConversationState>();
  private chatQueues = new Map<string, Promise<void>>();
  private processedUpdateIds = new Set<number>();
  private cachedPhotoFileIds = new Map<BotStickerKey, string>();
  private lastStickerSentAt = new Map<string, number>();
  private chatSchedules = new Map<string, ParsedScheduleRow[]>();
  private chatHomeworks = new Map<string, ParsedHomeworkRow[]>();
  private quizScores = new Map<string, { score: number; streak: number }>();
  private userLanguages = new Map<string, BotLangCode>();
  private quizRooms = new Map<string, QuizRoomState>();
  private quizTimers = new Map<string, NodeJS.Timeout>();
  private quizDraftConfig = new Map<
    string,
    { questionType: QuizQuestionType; limit: number; seconds: number }
  >();
  private adminIds = new Set<string>();
  private mandatoryChannels: MandatoryChannelItem[] = [];
  private scheduledReminders: ScheduledReminderItem[] = [];
  private chatsStorePath = path.resolve(process.cwd(), '.qadam-tg-chats.json');
  private remindersStorePath = path.resolve(process.cwd(), '.qadam-reminders.json');
  private channelsStorePath = path.resolve(process.cwd(), '.qadam-channels.json');
  private stickerCachePath = path.resolve(process.cwd(), '.qadam-small-sticker-ids.json');
  private schedulesStorePath = path.resolve(process.cwd(), '.qadam-bot-schedules.json');
  private offsetStorePath = path.resolve(process.cwd(), '.qadam-poll-offset.json');
  private langsStorePath = path.resolve(process.cwd(), '.qadam-user-langs.json');
  private lastOffsetSavedAt = 0;
  private otpDeepLinkHandler: OtpDeepLinkHandler | null = null;
  private userbotBridge: UserbotBotBridge | null = null;
  private owlHandler: BotOwlQuestionHandler | null = null;
  private guardControl: BotGuardControlHandler | null = null;
  private onInBotConnected: ((session: TelegramSessionProfile, token: string, chatId: string) => void) | null = null;
  private onQuizRoomUpdated: ((room: QuizRoomState) => void) | null = null;

  constructor() {
    const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
    const envChatId = process.env.TELEGRAM_CHAT_ID?.trim() || '';
    if (TOKEN_PATTERN.test(envToken)) {
      this.token = envToken;
    }
    if (isValidChatId(envChatId)) {
      this.defaultChatId = envChatId;
      this.adminIds.add(envChatId);
    }
    const envAdmins = (process.env.ADMIN_TELEGRAM_ID || '').split(',');
    for (const raw of envAdmins) {
      if (isValidChatId(raw)) {
        this.adminIds.add(raw.trim());
      }
    }
    this.loadUsernameRegistry();
    this.loadRemindersFromDisk();
    this.loadAdminChannelsFromDisk();
    this.loadStickerFileIdsFromDisk();
    this.loadPollOffsetFromDisk();
    this.loadUserLanguagesFromDisk();
    this.loadSchedulesFromDisk();
  }

  private loadUserLanguagesFromDisk(): void {
    try {
      if (!fs.existsSync(this.langsStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.langsStorePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        for (const [cid, code] of Object.entries(raw)) {
          if (isValidBotLang(code)) {
            this.userLanguages.set(cid, code);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  private saveUserLanguagesToDisk(): void {
    try {
      fs.writeFileSync(
        this.langsStorePath,
        JSON.stringify(Object.fromEntries(this.userLanguages.entries()), null, 2),
        'utf8'
      );
    } catch {
      // ignore
    }
  }

  public getChatLanguage(chatId: string): BotLangCode {
    return this.userLanguages.get(chatId) || 'uz';
  }

  public hasSelectedLanguage(chatId: string): boolean {
    return this.userLanguages.has(chatId);
  }

  public setChatLanguage(chatId: string, lang: BotLangCode): void {
    if (!chatId || !isValidBotLang(lang)) return;
    this.userLanguages.set(chatId, lang);
    this.saveUserLanguagesToDisk();
  }

  public setQuizRoomListener(cb: (room: QuizRoomState) => void): void {
    this.onQuizRoomUpdated = cb;
  }

  private loadPollOffsetFromDisk(): void {
    try {
      if (!fs.existsSync(this.offsetStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.offsetStorePath, 'utf8'));
      if (typeof raw?.lastUpdateId === 'number' && raw.lastUpdateId > 0) {
        this.lastUpdateId = raw.lastUpdateId;
      }
    } catch {
      // ignore
    }
  }

  private savePollOffsetToDisk(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastOffsetSavedAt < 5000) return;
    this.lastOffsetSavedAt = now;
    const payload = JSON.stringify({ lastUpdateId: this.lastUpdateId });
    void fs.promises.writeFile(this.offsetStorePath, payload, 'utf8').catch(() => undefined);
  }

  public getBotUsername(): string | null {
    return this.botUsername;
  }

  public getBotId(): string | null {
    return this.botId;
  }

  public setGuardControl(handler: BotGuardControlHandler): void {
    this.guardControl = handler;
  }

  private loadStickerFileIdsFromDisk(): void {
    try {
      if (!fs.existsSync(this.stickerCachePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.stickerCachePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        for (const [k, v] of Object.entries(raw)) {
          if (k in STICKER_PATHS && typeof v === 'string' && v.trim()) {
            this.cachedPhotoFileIds.set(k as BotStickerKey, v.trim());
          }
        }
      }
    } catch {
      // ignore
    }
  }

  private saveStickerFileIdsToDisk(): void {
    try {
      fs.writeFileSync(
        this.stickerCachePath,
        JSON.stringify(Object.fromEntries(this.cachedPhotoFileIds.entries()), null, 2),
        'utf8'
      );
    } catch {
      // ignore
    }
  }

  private loadSchedulesFromDisk(): void {
    try {
      if (!fs.existsSync(this.schedulesStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.schedulesStorePath, 'utf8')) as {
        schedules?: Record<string, ParsedScheduleRow[]>;
        homeworks?: Record<string, ParsedHomeworkRow[]>;
      };
      if (raw?.schedules && typeof raw.schedules === 'object') {
        for (const [cid, rows] of Object.entries(raw.schedules)) {
          if (Array.isArray(rows)) this.chatSchedules.set(cid, rows);
        }
      }
      if (raw?.homeworks && typeof raw.homeworks === 'object') {
        for (const [cid, rows] of Object.entries(raw.homeworks)) {
          if (Array.isArray(rows)) this.chatHomeworks.set(cid, rows);
        }
      }
    } catch {
      // ignore
    }
  }

  private saveSchedulesToDisk(): void {
    try {
      fs.writeFileSync(
        this.schedulesStorePath,
        JSON.stringify(
          {
            schedules: Object.fromEntries(this.chatSchedules.entries()),
            homeworks: Object.fromEntries(this.chatHomeworks.entries()),
          },
          null,
          2
        ),
        'utf8'
      );
    } catch {
      // ignore
    }
  }

  public getWeeklySchedules(chatId?: string): {
    items: ParsedScheduleRow[];
    homeworks: ParsedHomeworkRow[];
  } {
    const key = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId || 'default';
    return {
      items: this.chatSchedules.get(key) || [],
      homeworks: this.chatHomeworks.get(key) || [],
    };
  }

  public clearWeeklySchedules(chatId?: string): void {
    const key = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId || 'default';
    this.chatSchedules.delete(key);
    this.chatHomeworks.delete(key);
    this.saveSchedulesToDisk();
  }

  private mergeWeeklySchedules(
    chatId: string,
    incoming: ParsedScheduleRow[],
    homeworks: ParsedHomeworkRow[] = []
  ): { total: number; added: number; skipped: number; items: ParsedScheduleRow[] } {
    const existing = this.chatSchedules.get(chatId) || [];
    const seen = new Set(
      existing.map((r) => `${r.dayOfWeek}|${r.startTime}|${r.subject.toLowerCase()}`)
    );
    const merged = [...existing];
    let added = 0;
    let skipped = 0;

    for (const row of incoming) {
      const sig = `${row.dayOfWeek}|${row.startTime}|${row.subject.toLowerCase()}`;
      if (seen.has(sig)) {
        skipped++;
      } else {
        seen.add(sig);
        merged.push(row);
        added++;
      }
    }

    merged.sort((a, b) => {
      const da = DAY_INDEX.get(a.dayOfWeek) ?? 99;
      const db = DAY_INDEX.get(b.dayOfWeek) ?? 99;
      if (da !== db) return da - db;
      return a.startTime.localeCompare(b.startTime);
    });

    this.chatSchedules.set(chatId, merged);
    if (homeworks.length > 0) {
      const prevHw = this.chatHomeworks.get(chatId) || [];
      const hwSeen = new Set(prevHw.map((h) => `${h.subject.toLowerCase()}|${h.title.toLowerCase()}`));
      const nextHw = [...prevHw];
      for (const h of homeworks) {
        const sig = `${h.subject.toLowerCase()}|${h.title.toLowerCase()}`;
        if (!hwSeen.has(sig)) {
          hwSeen.add(sig);
          nextHw.push(h);
        }
      }
      this.chatHomeworks.set(chatId, nextHw.slice(-150));
    }
    this.saveSchedulesToDisk();
    return { total: merged.length, added, skipped, items: merged };
  }

  private formatWeeklyScheduleChunks(
    items: ParsedScheduleRow[],
    header: string,
    homeworks: ParsedHomeworkRow[] = []
  ): string[] {
    const grouped = new Map<DayOfWeekUz, ParsedScheduleRow[]>();
    for (const day of DAY_ORDER) grouped.set(day, []);
    for (const row of items) {
      const list = grouped.get(row.dayOfWeek) || [];
      list.push(row);
      grouped.set(row.dayOfWeek, list);
    }

    const blocks: string[] = [header];
    for (const day of DAY_ORDER) {
      const rows = grouped.get(day) || [];
      if (rows.length === 0) continue;
      const lines = rows.map(
        (r, idx) =>
          `  ${idx + 1}. ${r.startTime}–${r.endTime} · ${r.subject}` +
          (r.room && r.room !== 'Auditoriya' ? ` (${r.room})` : '') +
          (r.teacher && r.teacher !== "O'qituvchi" ? ` — ${r.teacher}` : '')
      );
      blocks.push(`\n📅 ${day} (${rows.length} ta dars)\n${lines.join('\n')}`);
    }

    if (homeworks.length > 0) {
      const hwLines = homeworks
        .slice(0, 12)
        .map((h) => `  • ${h.subject}: ${h.title}`);
      blocks.push(`\n📝 Uyga vazifalar (${homeworks.length} ta)\n${hwLines.join('\n')}`);
    }

    const chunks: string[] = [];
    let current = '';
    for (const block of blocks) {
      if ((current + '\n' + block).length > 3600 && current) {
        chunks.push(current.trim());
        current = block.trim();
      } else {
        current = current ? `${current}\n${block}` : block;
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
  }

  private async downloadTelegramFile(
    fileId: string,
    maxBytes = 8 * 1024 * 1024
  ): Promise<{ buffer: Buffer; filePath: string } | null> {
    if (!this.token || !fileId) return null;
    try {
      const meta = (await this.callTelegram('getFile', { file_id: fileId }, 7000)) as {
        ok?: boolean;
        result?: { file_path?: string; file_size?: number };
      } | null;
      const remotePath = meta?.result?.file_path;
      const fileSize = Number(meta?.result?.file_size || 0);
      if (!meta?.ok || !remotePath || fileSize > maxBytes) return null;

      const fileRes = await fetch(`https://api.telegram.org/file/bot${this.token}/${remotePath}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!fileRes.ok) return null;
      const ab = await fileRes.arrayBuffer();
      if (ab.byteLength > maxBytes) return null;
      return { buffer: Buffer.from(ab), filePath: remotePath };
    } catch {
      return null;
    }
  }

  private loadAdminChannelsFromDisk(): void {
    try {
      if (!fs.existsSync(this.channelsStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.channelsStorePath, 'utf8')) as Partial<AdminChannelsDiskState>;
      if (Array.isArray(raw?.adminIds)) {
        for (const id of raw.adminIds) {
          if (isValidChatId(id)) this.adminIds.add(id.trim());
        }
      }
      if (Array.isArray(raw?.channels)) {
        this.mandatoryChannels = raw.channels.filter(
          (c) => c && typeof c.id === 'string' && typeof c.title === 'string' && typeof c.inviteLink === 'string'
        );
      }
    } catch {
      this.mandatoryChannels = [];
    }
  }

  private saveAdminChannelsToDisk(): void {
    try {
      const data: AdminChannelsDiskState = {
        adminIds: Array.from(this.adminIds),
        channels: this.mandatoryChannels,
      };
      fs.writeFileSync(this.channelsStorePath, JSON.stringify(data, null, 2), 'utf8');
    } catch {
      // ignore
    }
  }

  public isAdminUser(telegramId?: string): boolean {
    if (!telegramId) return false;
    return this.adminIds.has(telegramId.trim());
  }

  public getAdminChannelsState() {
    return {
      adminIds: Array.from(this.adminIds),
      channels: this.mandatoryChannels,
    };
  }

  public addAdminId(rawId: string): { ok: boolean; adminIds: string[]; error?: string } {
    const clean = typeof rawId === 'string' ? rawId.trim() : '';
    if (!isValidChatId(clean)) {
      return { ok: false, adminIds: Array.from(this.adminIds), error: 'Noto‘g‘ri Telegram ID (faqat raqamlar kiriting).' };
    }
    this.adminIds.add(clean);
    this.saveAdminChannelsToDisk();
    return { ok: true, adminIds: Array.from(this.adminIds) };
  }

  public removeAdminId(rawId: string): { adminIds: string[] } {
    const clean = typeof rawId === 'string' ? rawId.trim() : '';
    this.adminIds.delete(clean);
    this.saveAdminChannelsToDisk();
    return { adminIds: Array.from(this.adminIds) };
  }

  public async addMandatoryChannel(params: {
    channelRef: string;
    title?: string;
    inviteLink?: string;
  }): Promise<{ ok: boolean; channel?: MandatoryChannelItem; channels: MandatoryChannelItem[]; error?: string }> {
    const raw = sanitizeText(params.channelRef, 120);
    if (!raw) {
      return { ok: false, channels: this.mandatoryChannels, error: 'Kanal @username yoki ID sini kiriting.' };
    }

    let normalizedRef = raw
      .replace(/^https?:\/\/t\.me\//i, '@')
      .replace(/^t\.me\//i, '@')
      .replace(/\s+/g, '');

    if (!normalizedRef.startsWith('@') && !CHAT_ID_PATTERN.test(normalizedRef)) {
      normalizedRef = `@${normalizedRef.replace(/^@+/, '')}`;
    }

    let id = normalizedRef;
    let username = normalizedRef.startsWith('@') ? normalizedRef : undefined;
    let title = sanitizeText(params.title || '', 80) || normalizedRef;
    let inviteLink =
      typeof params.inviteLink === 'string' && /^https?:\/\//i.test(params.inviteLink.trim())
        ? params.inviteLink.trim()
        : username
        ? `https://t.me/${username.slice(1)}`
        : '';

    if (this.token) {
      try {
        const chatInfo = await this.callTelegram('getChat', { chat_id: normalizedRef }, 7000);
        if (chatInfo?.ok && chatInfo.result?.id) {
          id = String(chatInfo.result.id);
          if (chatInfo.result.username) {
            username = `@${String(chatInfo.result.username)}`;
            if (!inviteLink) inviteLink = `https://t.me/${String(chatInfo.result.username)}`;
          }
          if (chatInfo.result.title && !params.title) {
            title = sanitizeText(chatInfo.result.title, 80) || title;
          }
          if (!inviteLink && chatInfo.result.invite_link) {
            inviteLink = String(chatInfo.result.invite_link);
          }
        }
      } catch {
        // Allow adding channel offline/pre-verification so admin can save it cleanly
      }
    }

    if (!inviteLink) {
      inviteLink = username ? `https://t.me/${username.slice(1)}` : 'https://t.me/';
    }

    const item: MandatoryChannelItem = {
      id,
      username,
      title,
      inviteLink,
      addedAt: new Date().toISOString(),
    };

    const existingIdx = this.mandatoryChannels.findIndex(
      (c) =>
        c.id.toLowerCase() === item.id.toLowerCase() ||
        (item.username && c.username?.toLowerCase() === item.username.toLowerCase())
    );
    if (existingIdx >= 0) {
      this.mandatoryChannels[existingIdx] = item;
    } else {
      this.mandatoryChannels.push(item);
    }
    this.saveAdminChannelsToDisk();
    return { ok: true, channel: item, channels: this.mandatoryChannels };
  }

  public removeMandatoryChannel(ref: string): { removed: boolean; channels: MandatoryChannelItem[] } {
    const clean = sanitizeText(ref, 120).toLowerCase().replace(/^https?:\/\/t\.me\//i, '@');
    const before = this.mandatoryChannels.length;
    this.mandatoryChannels = this.mandatoryChannels.filter(
      (c) =>
        c.id.toLowerCase() !== clean &&
        c.username?.toLowerCase() !== clean &&
        c.username?.toLowerCase() !== `@${clean.replace(/^@+/, '')}`
    );
    const removed = this.mandatoryChannels.length !== before;
    if (removed) this.saveAdminChannelsToDisk();
    return { removed, channels: this.mandatoryChannels };
  }

  private async checkUserMandatorySubscriptions(userId: string): Promise<{
    allowed: boolean;
    missing: MandatoryChannelItem[];
  }> {
    if (!this.token || this.mandatoryChannels.length === 0 || this.isAdminUser(userId)) {
      return { allowed: true, missing: [] };
    }
    const results = await Promise.all(
      this.mandatoryChannels.map(async (ch) => {
        try {
          const res = await this.callTelegram(
            'getChatMember',
            { chat_id: ch.username || ch.id, user_id: Number(userId) || userId },
            5000
          );
          if (!res?.ok) return { ch, ok: true }; // If bot isn't admin in channel yet, don't lock out everyone permanently
          const status = String(res.result?.status || '');
          const isMember = ['creator', 'administrator', 'member', 'restricted'].includes(status);
          return { ch, ok: isMember };
        } catch {
          return { ch, ok: true };
        }
      })
    );
    const missing = results.filter((r) => !r.ok).map((r) => r.ch);
    return { allowed: missing.length === 0, missing };
  }

  private buildSubscriptionGatePost(missing: MandatoryChannelItem[]): {
    post: BotPostPayload;
    telegramExtraMarkup: Record<string, unknown>;
  } {
    const urlRows = missing.map((ch) => [
      {
        text: `📢 ${ch.title} — Obuna bo‘lish`,
        url: ch.inviteLink,
      },
    ]);
    const telegramExtraMarkup = {
      inline_keyboard: [
        ...urlRows,
        [{ text: '✅ Obuna bo‘ldim (Tekshirish)', callback_data: 'check_sub' }],
      ],
    };
    const post: BotPostPayload = {
      id: `sub_gate_${Date.now()}`,
      command: '/start',
      title: '🔒 Majburiy Obuna Kanallari',
      text: [
        'Botning barcha imkoniyatlaridan foydalanish uchun quyidagi kanallarga obuna bo‘ling:',
        '',
        ...missing.map((c, idx) => `${idx + 1}. ${c.title}${c.username ? ` (${c.username})` : ''}`),
        '',
        'Obuna bo‘lgach, pastdagi «✅ Obuna bo‘ldim (Tekshirish)» tugmasini bosing.',
      ].join('\n'),
      sticker: 'shield',
      stickerPath: STICKER_PATHS.shield,
      buttons: [[{ text: '✅ Obuna bo‘ldim (Tekshirish)', callbackData: 'check_sub', color: 'emerald' }]],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
    return { post, telegramExtraMarkup };
  }

  private loadRemindersFromDisk(): void {
    try {
      if (!fs.existsSync(this.remindersStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.remindersStorePath, 'utf8'));
      if (Array.isArray(raw)) {
        this.scheduledReminders = raw.filter(
          (r) =>
            r &&
            typeof r.id === 'string' &&
            typeof r.chatId === 'string' &&
            typeof r.triggerAt === 'number'
        );
      }
    } catch {
      this.scheduledReminders = [];
    }
  }

  private saveRemindersToDisk(): void {
    try {
      fs.writeFileSync(
        this.remindersStorePath,
        JSON.stringify(this.scheduledReminders.slice(0, 200), null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal
    }
  }

  public scheduleReminder(params: {
    chatId?: string;
    minutes: number;
    title: string;
    text: string;
    sticker?: BotStickerKey;
  }): ScheduledReminderItem | null {
    const targetChat = isValidChatId(params.chatId)
      ? params.chatId.trim()
      : this.defaultChatId;
    if (!targetChat) return null;
    const safeMinutes = Math.max(1, Math.min(1440, Math.round(params.minutes)));
    const item: ScheduledReminderItem = {
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      chatId: targetChat,
      title: sanitizeText(params.title, 120) || 'Qadam Eslatma',
      text: sanitizeText(params.text, 500) || 'Rejalashtirilgan vaqt keldi!',
      sticker: params.sticker || 'schedule',
      triggerAt: Date.now() + safeMinutes * 60 * 1000,
    };
    this.scheduledReminders.push(item);
    this.saveRemindersToDisk();
    return item;
  }

  private startReminderLoop(): void {
    if (this.reminderTimer) return;
    this.reminderTimer = setInterval(() => {
      const now = Date.now();
      const due = this.scheduledReminders.filter((r) => r.triggerAt <= now);
      if (due.length === 0) return;
      this.scheduledReminders = this.scheduledReminders.filter((r) => r.triggerAt > now);
      this.saveRemindersToDisk();
      for (const rem of due) {
        void this.dispatchToTelegram(rem.chatId, {
          id: rem.id,
          command: '/eslatma',
          title: `⏰ ${rem.title}`,
          text: rem.text,
          sticker: rem.sticker,
          stickerPath: STICKER_PATHS[rem.sticker] || STICKER_PATHS.schedule,
          buttons: [
            [{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }],
          ],
          sentLive: true,
          timestamp: new Date().toISOString(),
        }).catch(() => null);
      }
    }, 3000);
    this.reminderTimer.unref?.();
  }

  public setUserbotBridge(
    bridge: UserbotBotBridge,
    onConnected?: (session: TelegramSessionProfile, token: string, chatId: string) => void
  ): void {
    this.userbotBridge = bridge;
    if (onConnected) this.onInBotConnected = onConnected;
  }

  public setOwlHandler(handler: BotOwlQuestionHandler): void {
    this.owlHandler = handler;
  }

  private loadUsernameRegistry(): void {
    try {
      if (!fs.existsSync(this.chatsStorePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.chatsStorePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        for (const [uname, cid] of Object.entries(raw)) {
          if (typeof uname === 'string' && typeof cid === 'string' && isValidChatId(cid)) {
            this.usernameToChatId.set(uname.toLowerCase(), cid);
          }
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  private saveUsernameRegistry(): void {
    try {
      const obj = Object.fromEntries(this.usernameToChatId.entries());
      fs.writeFileSync(this.chatsStorePath, JSON.stringify(obj, null, 2), 'utf8');
    } catch {
      // Non-fatal persistence failure
    }
  }

  public registerChatIdentity(chatId: string, username?: string): void {
    if (!isValidChatId(chatId) || typeof username !== 'string') return;
    const clean = username.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return;
    const handle = `@${clean}`;
    if (this.usernameToChatId.get(handle) !== chatId.trim()) {
      this.usernameToChatId.set(handle, chatId.trim());
      this.saveUsernameRegistry();
    }
  }

  public getChatIdForUsername(username: string): string | undefined {
    const clean = username.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return undefined;
    return this.usernameToChatId.get(`@${clean}`);
  }

  public setOtpDeepLinkHandler(handler: OtpDeepLinkHandler): void {
    this.otpDeepLinkHandler = handler;
  }

  public getPublicDeepLink(startParam: string): string {
    const bot = this.botUsername || 'QadamTalabaBot';
    return `https://t.me/${bot}?start=${encodeURIComponent(startParam)}`;
  }

  public observeRequestOrigin(hostHeader?: string, protoHeader?: string): void {
    if (!hostHeader) return;
    const host = hostHeader.split(',')[0].trim().toLowerCase();
    if (
      !host ||
      host.startsWith('localhost') ||
      host.startsWith('127.0.0.1') ||
      host.includes('ais-dev-') ||
      host.includes('ais-pre-')
    ) {
      return;
    }
    const proto = (protoHeader || 'https').split(',')[0].trim().toLowerCase() === 'http' ? 'http' : 'https';
    if (proto === 'https') {
      const origin = `https://${host}`;
      if (customPublicAppUrl !== origin) {
        customPublicAppUrl = origin;
        savePublicUrl(origin);
        void this.syncChatMenuButton();
      }
    }
  }

  public setCustomAppUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return false;
      customPublicAppUrl = parsed.origin;
      savePublicUrl(parsed.origin);
      void this.syncChatMenuButton();
      return true;
    } catch {
      return false;
    }
  }

  public async syncChatMenuButton(): Promise<void> {
    if (!this.token) return;
    // Completely clear the bot's built-in Mini App menu button globally and for known chats
    // so the user can attach their own app via @BotFather with zero Google Sign-In popups.
    await this.callTelegram('setChatMenuButton', {
      menu_button: { type: 'default' },
    }).catch(() => null);

    const chatIds = new Set<string>();
    if (this.defaultChatId && isValidChatId(this.defaultChatId)) chatIds.add(this.defaultChatId);
    for (const aid of this.adminIds) {
      if (isValidChatId(aid)) chatIds.add(aid);
    }
    for (const cid of this.usernameToChatId.values()) {
      if (isValidChatId(cid)) chatIds.add(cid);
    }
    for (const cid of chatIds) {
      await this.callTelegram('setChatMenuButton', {
        chat_id: cid,
        menu_button: { type: 'default' },
      }).catch(() => null);
    }
  }

  public getStatus() {
    const appUrl = getAppUrl();
    return {
      liveConnected: Boolean(this.token),
      botUsername: this.botUsername,
      hasDefaultChatId: Boolean(this.defaultChatId),
      appUrl,
      isPrivateDevUrl: isPrivatePreviewUrl(appUrl),
      stickersCount: PREMIUM_STICKER_LIST.length,
      adminIds: Array.from(this.adminIds),
      mandatoryChannelsCount: this.mandatoryChannels.length,
    };
  }

  public getProfile(): BotProfileConfig {
    return {
      ...this.profile,
      username: this.botUsername ? `@${this.botUsername}` : this.profile.username,
    };
  }

  public async updateAndSyncProfile(partial: Partial<Pick<BotProfileConfig, 'name' | 'shortDescription' | 'description'>>): Promise<{
    profile: BotProfileConfig;
    syncedLive: boolean;
  }> {
    if (typeof partial.name === 'string' && partial.name.trim()) {
      this.profile.name = sanitizeText(partial.name, 64);
    }
    if (typeof partial.shortDescription === 'string' && partial.shortDescription.trim()) {
      this.profile.shortDescription = sanitizeText(partial.shortDescription, 120);
    }
    if (typeof partial.description === 'string' && partial.description.trim()) {
      this.profile.description = sanitizeText(partial.description, 512);
    }

    const syncedLive = await this.pushProfileMetadataToTelegram();
    return { profile: this.getProfile(), syncedLive };
  }

  private async pushProfileMetadataToTelegram(): Promise<boolean> {
    if (!this.token) return false;
    try {
      const [nameRes, shortRes, descRes] = await Promise.all([
        this.callTelegram('setMyName', { name: this.profile.name }),
        this.callTelegram('setMyShortDescription', {
          short_description: this.profile.shortDescription,
        }),
        this.callTelegram('setMyDescription', {
          description: this.profile.description,
        }),
      ]);
      return Boolean(nameRes?.ok || shortRes?.ok || descRes?.ok);
    } catch {
      return false;
    }
  }

  public async initialize(): Promise<void> {
    this.startReminderLoop();
    if (!this.token) return;
    // Start polling & keep-alive immediately so /start responds with zero startup delay
    this.startPolling();
    this.startKeepAlive();
    void (async () => {
      try {
        await this.callTelegram('deleteWebhook', { drop_pending_updates: false }, 5000).catch(() => null);
        const me = await this.callTelegram('getMe', {}, 6000);
        if (me?.ok && me.result?.username) {
          this.botUsername = String(me.result.username);
        }
        if (me?.ok && me.result?.id) {
          this.botId = String(me.result.id);
        }
        if (this.defaultChatId) {
          const chatInfo = await this.callTelegram('getChat', { chat_id: this.defaultChatId }, 5000).catch(() => null);
          if (chatInfo?.ok && chatInfo.result?.username) {
            this.registerChatIdentity(this.defaultChatId, String(chatInfo.result.username));
          }
        }
        await this.callTelegram('setMyCommands', {
          commands: [
            { command: 'start', description: 'Asosiy menyu va til tanlash (10 ta til)' },
            { command: 'til', description: 'Tilni o‘zgartirish (10 ta til)' },
            { command: 'viktorina', description: 'Kanal/Guruh va yakka viktorina konstruktori' },
            { command: 'ovqat', description: 'Arzon talaba taomlari va retseptlar' },
            { command: 'ruletka', description: 'Adolatli guruh ruletkasi (/ruletka Ali, Vali)' },
            { command: 'uyqu', description: '90 daqiqa REM uyqu sikli kalkulyatori' },
            { command: 'najot', description: 'Imtihon oldi 20 daqiqalik najot rejasi' },
            { command: 'kapsula', description: 'Kelajakka vaqt kapsulasi (/kapsula 60 matn)' },
            { command: 'profil', description: 'Telefon raqam, kod va 2FA bilan ulash' },
            { command: 'nazorat_holati', description: '24/7 offline himoya holati va boshqaruv' },
            { command: 'oyin', description: 'Tezkor aql charxi va hisob o‘yini' },
            { command: 'flashcard', description: 'Interaktiv fleshkartalar mashqi' },
            { command: 'kunlik_reja', description: 'Bugungi samarali o‘qish rejasi' },
            { command: 'motivatsiya', description: 'Kunlik motivatsiya va quvvat' },
            { command: 'boyqush', description: 'Yordamchi Boyqush (AI talaba maslahatchi)' },
            { command: 'eslatma', description: 'Telegram eslatma taymeri (/eslatma 10 matn)' },
            { command: 'fokus', description: 'Pomodoro fokus sessiyasi (/fokus 25)' },
            { command: 'test', description: 'Mavzu bo‘yicha 5 ta AI test savoli' },
            { command: 'tarjima', description: 'Tezkor o‘zbekcha ↔ inglizcha tarjima' },
            { command: 'qisqartir', description: 'Uzun konspektni qisqa tezislarga aylantirish' },
            { command: 'kalkulyator', description: 'Matematik ifodalarni hisoblash' },
            { command: 'gpa', description: 'Ballar bo‘yicha tezkor GPA hisoblash' },
            { command: 'stikerlar', description: '15 ta Premium Liquid Glass stiker' },
            { command: 'xavfsizlik', description: 'Link, QR va fayllarni tekshirish' },
            { command: 'admin', description: 'Admin panel va majburiy kanallar' },
            { command: 'id', description: 'Mening Telegram ID raqamim' },
            { command: 'yordam', description: 'Barcha komandalar qo‘llanmasi' },
          ],
        }, 7000).catch(() => null);
        await this.syncChatMenuButton();
        await this.pushProfileMetadataToTelegram();
      } catch {
        // Polling remains active even on transient boot network glitch
      }
    })();
  }

  private startKeepAlive(): void {
    if (this.keepAliveTimer || !this.token) return;
    this.keepAliveTimer = setInterval(() => {
      if (!this.token) return;
      void this.callTelegram('getMe', {}, 5000).catch(() => null);
    }, 25000);
    this.keepAliveTimer.unref?.();
  }

  private async callTelegram(
    method: string,
    body: Record<string, unknown>,
    timeoutMs = 12000
  ) {
    if (!this.token) return null;
    const url = `https://api.telegram.org/bot${this.token}/${method}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return response.json() as Promise<{
      ok: boolean;
      result?: any;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    }>;
  }

  private async sendStickerPhoto(chatId: string, stickerKey: BotStickerKey): Promise<void> {
    if (!this.token) return;
    const cachedId = this.cachedPhotoFileIds.get(stickerKey);
    if (cachedId) {
      try {
        const fastRes = await this.callTelegram(
          'sendSticker',
          { chat_id: chatId, sticker: cachedId },
          5000
        );
        if (fastRes?.ok) {
          this.lastStickerSentAt.set(chatId, Date.now());
          return;
        }
        this.cachedPhotoFileIds.delete(stickerKey);
      } catch {
        this.cachedPhotoFileIds.delete(stickerKey);
      }
    }

    const rel = (STICKER_PATHS[stickerKey] || STICKER_PATHS.welcome).replace(/^\//, '');
    const absPath = path.resolve(process.cwd(), rel);
    if (!absPath.startsWith(process.cwd() + path.sep) || !fs.existsSync(absPath)) {
      return;
    }
    try {
      const smallPng = buildSmallStickerPng(absPath);
      if (!smallPng) return;
      const form = new FormData();
      form.append('chat_id', chatId);
      form.append(
        'sticker',
        new Blob([new Uint8Array(smallPng)], { type: 'image/png' }),
        `${stickerKey}.png`
      );
      const res = await fetch(`https://api.telegram.org/bot${this.token}/sendSticker`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(10000),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        result?: { sticker?: { file_id?: string } };
      } | null;
      const uploadedId = json?.result?.sticker?.file_id;
      if (json?.ok && uploadedId) {
        this.cachedPhotoFileIds.set(stickerKey, uploadedId);
        this.lastStickerSentAt.set(chatId, Date.now());
        this.saveStickerFileIdsToDisk();
      }
    } catch {
      // Ignore non-fatal media fallback failure
    }
  }

  private shouldSendStickerForPost(chatId: string, command?: string): boolean {
    if (!command || !ALLOWED_AUTO_STICKER_COMMANDS.has(command)) return false;
    const lastSent = this.lastStickerSentAt.get(chatId) || 0;
    return Date.now() - lastSent >= STICKER_COOLDOWN_MS;
  }

  public buildLanguageSelectorPost(currentLang?: BotLangCode): BotPostPayload {
    const t = getBotStrings(currentLang || 'uz');
    const colors: ButtonColorVariant[] = ['azure', 'emerald', 'violet', 'amber', 'cyan'];
    const rows: InlineButtonSpec[][] = [];
    for (let i = 0; i < BOT_LANGUAGES.length; i += 2) {
      const pair = BOT_LANGUAGES.slice(i, i + 2);
      rows.push(
        pair.map((langItem, idx) => ({
          text:
            currentLang === langItem.code
              ? `✅ ${langItem.label}`
              : langItem.label,
          callbackData: `set_lang:${langItem.code}`,
          color: colors[(i + idx) % colors.length],
        }))
      );
    }
    return {
      id: `lang_${Date.now()}`,
      command: '/til',
      title: t.langSelectTitle,
      text: t.langSelectText,
      sticker: 'welcome',
      stickerPath: STICKER_PATHS.welcome,
      buttons: rows,
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  public buildStartMenu(studentName = 'Talaba', lang: BotLangCode = 'uz'): BotPostPayload {
    const appUrl = getAppUrl();
    const t = getBotStrings(lang);
    return {
      id: `post_${Date.now()}`,
      command: '/start',
      title: this.profile.name,
      text: `${t.welcomeGreeting(sanitizeText(studentName, 60))}\n\n${t.welcomeIntro}`,
      sticker: 'welcome',
      stickerPath: STICKER_PATHS.welcome,
      buttons: [
        [
          { text: t.btnSchedule, callbackData: 'menu_schedule', color: 'azure' },
          { text: t.btnHomeworks, callbackData: 'menu_homeworks', color: 'emerald' },
        ],
        [
          { text: t.btnQuiz, callbackData: 'menu_quiz', color: 'violet' },
          { text: t.btnFood, callbackData: 'menu_food', color: 'amber' },
        ],
        [
          { text: t.btnGame, callbackData: 'menu_game', color: 'amber' },
          { text: t.btnFlashcards, callbackData: 'menu_flashcard', color: 'cyan' },
        ],
        [
          { text: t.btnWheel, callbackData: 'menu_wheel', color: 'violet' },
          { text: t.btnSleep, callbackData: 'menu_sleep', color: 'cyan' },
        ],
        [
          { text: t.btnPanic, callbackData: 'menu_panic', color: 'rose' },
          { text: t.btnOwl, callbackData: 'menu_owl', color: 'azure' },
        ],
        [
          { text: t.btnExams, callbackData: 'menu_exams', color: 'amber' },
          { text: t.btnLeaderboard, callbackData: 'menu_leaderboard', color: 'cyan' },
        ],
        [
          { text: t.btnStickers, callbackData: 'menu_stickers', color: 'violet' },
          { text: t.btnSecurity, callbackData: 'menu_security', color: 'rose' },
        ],
        [
          { text: t.btnLinkProfile, callbackData: 'menu_profile_link', color: 'emerald' },
          { text: t.btnLanguage, callbackData: 'menu_language', color: 'cyan' },
        ],
        [
          { text: t.btnMotivation, callbackData: 'menu_motivation', color: 'amber' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private resolveTargetChat(rawTarget?: string): string | null {
    const clean = typeof rawTarget === 'string' ? rawTarget.trim() : '';
    if (isValidChatId(clean)) return clean;
    if (/^@[a-zA-Z0-9_]{4,64}$/.test(clean)) return clean;
    if (/^https?:\/\/t\.me\/([a-zA-Z0-9_]{4,64})/i.test(clean)) {
      const m = /^https?:\/\/t\.me\/([a-zA-Z0-9_]{4,64})/i.exec(clean);
      if (m?.[1]) return `@${m[1]}`;
    }
    return this.defaultChatId;
  }

  public async dispatchToTelegram(
    chatId: string | undefined,
    post: BotPostPayload,
    extraReplyMarkup?: Record<string, unknown>
  ): Promise<boolean> {
    const targetChat = this.resolveTargetChat(chatId);
    if (!this.token || !targetChat) {
      return false;
    }

    const inlineKeyboard = post.buttons
      .map((row) =>
        row
          .map((btn) => resolveTelegramInlineButton(btn, 'menu_schedule'))
          .filter((b): b is Record<string, unknown> => b !== null)
      )
      .filter((row) => row.length > 0);

    const replyMarkup = extraReplyMarkup
      ? extraReplyMarkup
      : inlineKeyboard.length > 0
      ? { inline_keyboard: inlineKeyboard }
      : undefined;

    // Send small sticker sparingly (only on selected commands with 10-min cooldown)
    if (this.shouldSendStickerForPost(targetChat, post.command)) {
      const isCached = this.cachedPhotoFileIds.has(post.sticker);
      if (isCached) {
        await Promise.race([
          this.sendStickerPhoto(targetChat, post.sticker),
          new Promise<void>((r) => setTimeout(r, 450)),
        ]);
      } else {
        void this.sendStickerPhoto(targetChat, post.sticker);
      }
    }

    try {
      const res = await this.callTelegram(
        'sendMessage',
        {
          chat_id: targetChat,
          text: `${post.title}\n\n${post.text}`,
          disable_web_page_preview: true,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        },
        8000
      );
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  /**
   * Sends ONE single clean message (no sticker!) for incoming profile guard alerts.
   * When media (photo, video, videoNote, audio, voice, document) is attached, forwards the actual media
   * directly with the sender identity & safety verdict in the caption.
   */
  public async dispatchIncomingGuardAlert(
    chatId: string | undefined,
    post: BotPostPayload,
    media?: {
      kind: 'photo' | 'video' | 'videoNote' | 'audio' | 'voice' | 'document';
      buffer: Buffer;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }
  ): Promise<boolean> {
    const targetChat = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId;
    if (!this.token || !targetChat) return false;

    const inlineKeyboard = post.buttons
      .map((row) =>
        row
          .map((btn) => resolveTelegramInlineButton(btn, 'menu_schedule'))
          .filter((b): b is Record<string, unknown> => b !== null)
      )
      .filter((row) => row.length > 0);

    const fullText = `${post.title}\n\n${post.text}`;

    if (media && Buffer.isBuffer(media.buffer) && media.buffer.length > 0 && media.buffer.length <= 20 * 1024 * 1024) {
      const caption = fullText.length > 1000 ? `${fullText.slice(0, 995)}...` : fullText;
      const sendMediaEndpoint = async (
        endpoint: 'sendPhoto' | 'sendVideo' | 'sendAudio' | 'sendVoice' | 'sendDocument',
        fieldName: 'photo' | 'video' | 'audio' | 'voice' | 'document'
      ): Promise<boolean> => {
        try {
          const form = new FormData();
          form.append('chat_id', targetChat);
          form.append(
            fieldName,
            new Blob([new Uint8Array(media.buffer)], {
              type: media.mimeType || 'application/octet-stream',
            }),
            media.fileName || 'media.bin'
          );
          form.append('caption', caption);
          if (endpoint === 'sendVideo') {
            form.append('supports_streaming', 'true');
          }
          if (inlineKeyboard.length > 0) {
            form.append('reply_markup', JSON.stringify({ inline_keyboard: inlineKeyboard }));
          }
          const res = await fetch(`https://api.telegram.org/bot${this.token}/${endpoint}`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(12000),
          });
          const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
          return Boolean(json?.ok);
        } catch {
          return false;
        }
      };

      let sent = false;
      if (media.kind === 'photo') {
        sent = await sendMediaEndpoint('sendPhoto', 'photo');
      } else if (media.kind === 'video' || media.kind === 'videoNote') {
        sent = await sendMediaEndpoint('sendVideo', 'video');
      } else if (media.kind === 'voice') {
        sent = await sendMediaEndpoint('sendVoice', 'voice');
        if (!sent) sent = await sendMediaEndpoint('sendAudio', 'audio');
      } else if (media.kind === 'audio') {
        sent = await sendMediaEndpoint('sendAudio', 'audio');
      } else {
        sent = await sendMediaEndpoint('sendDocument', 'document');
      }

      if (sent) return true;
    }

    const isDangerous = fullText.includes('XAVFLI') || fullText.includes('OCHMANG');
    try {
      const res = await this.callTelegram('sendMessage', {
        chat_id: targetChat,
        text: fullText,
        disable_web_page_preview: isDangerous,
        ...(inlineKeyboard.length > 0 ? { reply_markup: { inline_keyboard: inlineKeyboard } } : {}),
      });
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  public async dispatchStickerOnly(
    chatId: string | undefined,
    stickerKey: BotStickerKey,
    caption?: string
  ): Promise<boolean> {
    const targetChat = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId;
    if (!this.token || !targetChat) return false;
    await this.sendStickerPhoto(targetChat, stickerKey);
    if (caption) {
      await this.callTelegram('sendMessage', {
        chat_id: targetChat,
        text: caption,
      });
    }
    return true;
  }

  public async dispatchDescriptionPicture(chatId?: string): Promise<boolean> {
    const targetChat = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId;
    if (!this.token || !targetChat) return false;
    const rel = this.profile.descriptionPicPath.replace(/^\//, '');
    const absPath = path.resolve(process.cwd(), rel);
    if (!absPath.startsWith(process.cwd() + path.sep) || !fs.existsSync(absPath)) {
      return false;
    }
    try {
      const fileBuffer = fs.readFileSync(absPath);
      const form = new FormData();
      form.append('chat_id', targetChat);
      form.append('photo', new Blob([fileBuffer], { type: 'image/jpeg' }), 'qadam-description-pic.jpg');
      form.append(
        'caption',
        [
          '✨ @QadamTalabaBot uchun iOS 18 Liquid Glass Description Picture (16:9)!',
          '',
          'Bot kirish ekraniga qo‘yish uchun:',
          '@BotFather → /mybots → @QadamTalabaBot → Edit Bot → Edit Description Picture → shu rasmni yuboring.',
        ].join('\n')
      );
      const res = await fetch(`https://api.telegram.org/bot${this.token}/sendPhoto`, {
        method: 'POST',
        body: form,
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      return Boolean(json?.ok);
    } catch {
      return false;
    }
  }

  private buildStickerGalleryPost(): BotPostPayload {
    const lines = PREMIUM_STICKER_LIST.map((s, idx) => `${idx + 1}. ${s.label}`);
    const rows: InlineButtonSpec[][] = [];
    for (let i = 0; i < PREMIUM_STICKER_LIST.length; i += 3) {
      const chunk = PREMIUM_STICKER_LIST.slice(i, i + 3);
      const colors: ButtonColorVariant[] = ['azure', 'emerald', 'violet', 'amber', 'cyan', 'rose'];
      rows.push(
        chunk.map((st, idx) => ({
          text: st.label,
          callbackData: `send_sticker:${st.key}`,
          color: colors[(i + idx) % colors.length],
        }))
      );
    }

    return {
      id: `stickers_${Date.now()}`,
      command: '/stikerlar',
      title: `15 ta Premium Liquid Glass Stikerlar`,
      text: `Botda ${PREMIUM_STICKER_LIST.length} ta eksklyuziv stiker mavjud:\n\n${lines.join('\n')}\n\nIstalgan tugmani bosing — bot o‘sha stikerni darhol yuboradi!`,
      sticker: 'gift',
      stickerPath: STICKER_PATHS.gift,
      buttons: rows,
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private startInBotProfileLinking(chatId: string): {
    post: BotPostPayload;
    telegramExtraMarkup: Record<string, unknown>;
  } {
    this.linkStates.set(chatId, { step: 'await_phone', updatedAt: Date.now() });
    const post: BotPostPayload = {
      id: `link_start_${Date.now()}`,
      command: '/profil',
      title: 'Bot Ichida Profilni Ulash (1-qadam: Telefon)',
      text: [
        'Telegram profilingizni to‘g‘ridan-to‘g‘ri shu bot ichida ulashingiz mumkin:',
        '',
        '1. Telefon raqamingizni yozib yuboring (masalan: +998901234567) yoki pastdagi «📱 Telefon raqamimni yuborish» tugmasini bosing.',
        '2. Telegram sizga rasmiy tasdiqlash kodini yuboradi.',
        '3. Agar 2-bosqichli parol (2FA) yoqilgan bo‘lsa, bot uni ham so‘raydi.',
        '',
        'Bekor qilish uchun /cancel yozing.',
      ].join('\n'),
      sticker: 'key',
      stickerPath: STICKER_PATHS.key,
      buttons: [[{ text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' }]],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
    const telegramExtraMarkup = {
      keyboard: [
        [{ text: '📱 Telefon raqamimni yuborish', request_contact: true }],
        [{ text: '❌ Bekor qilish' }],
      ],
      resize_keyboard: true,
      one_time_keyboard: true,
    };
    return { post, telegramExtraMarkup };
  }

  private buildQuizConstructorPost(chatId: string, lang: BotLangCode = 'uz'): BotPostPayload {
    const t = getBotStrings(lang);
    const cfg = this.quizDraftConfig.get(chatId) || {
      questionType: 'mixed' as QuizQuestionType,
      limit: 5,
      seconds: 15,
    };
    this.quizDraftConfig.set(chatId, cfg);

    const typeLabel: Record<QuizQuestionType, string> = {
      abcd: 'A/B/C/D Test',
      true_false: 'Ha / Yo‘q',
      blitz: 'Tezkor Mantiq',
      mixed: 'Aralash',
    };

    return {
      id: `quiz_cfg_${Date.now()}`,
      command: '/viktorina',
      title: t.quizMenuTitle,
      text: [
        t.quizMenuDesc,
        '',
        `• Savol turi: ${typeLabel[cfg.questionType]}`,
        `• Savollar limiti: ${cfg.limit} ta`,
        `• Dumaloq taymer: har savolga ${cfg.seconds} soniya`,
      ].join('\n'),
      sticker: 'idea',
      stickerPath: STICKER_PATHS.idea,
      buttons: [
        [
          { text: `${cfg.questionType === 'abcd' ? '✅ ' : ''}A/B/C/D`, callbackData: 'quiz_cfg_type:abcd', color: 'azure' },
          { text: `${cfg.questionType === 'true_false' ? '✅ ' : ''}Ha/Yo‘q`, callbackData: 'quiz_cfg_type:true_false', color: 'emerald' },
          { text: `${cfg.questionType === 'blitz' ? '✅ ' : ''}Mantiq`, callbackData: 'quiz_cfg_type:blitz', color: 'amber' },
          { text: `${cfg.questionType === 'mixed' ? '✅ ' : ''}Aralash`, callbackData: 'quiz_cfg_type:mixed', color: 'violet' },
        ],
        [
          { text: `${cfg.limit === 3 ? '✅ ' : ''}3 savol`, callbackData: 'quiz_cfg_limit:3', color: 'cyan' },
          { text: `${cfg.limit === 5 ? '✅ ' : ''}5 savol`, callbackData: 'quiz_cfg_limit:5', color: 'cyan' },
          { text: `${cfg.limit === 10 ? '✅ ' : ''}10 savol`, callbackData: 'quiz_cfg_limit:10', color: 'cyan' },
          { text: `${cfg.limit === 15 ? '✅ ' : ''}15 savol`, callbackData: 'quiz_cfg_limit:15', color: 'cyan' },
        ],
        [
          { text: `${cfg.seconds === 10 ? '✅ ' : ''}⏱️ 10s`, callbackData: 'quiz_cfg_sec:10', color: 'amber' },
          { text: `${cfg.seconds === 15 ? '✅ ' : ''}⏱️ 15s`, callbackData: 'quiz_cfg_sec:15', color: 'amber' },
          { text: `${cfg.seconds === 20 ? '✅ ' : ''}⏱️ 20s`, callbackData: 'quiz_cfg_sec:20', color: 'amber' },
          { text: `${cfg.seconds === 30 ? '✅ ' : ''}⏱️ 30s`, callbackData: 'quiz_cfg_sec:30', color: 'amber' },
        ],
        [
          {
            text: '🚀 Shu chat / guruhda boshlash',
            callbackData: `quiz_launch_here:${cfg.questionType}:${cfg.limit}:${cfg.seconds}`,
            color: 'emerald',
          },
        ],
        [
          { text: 'open (Kanal/Guruh konstruktori)', webAppUrl: getAppUrl('quiz'), color: 'azure' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  public async createAndStartQuizRoom(params: {
    title?: string;
    hostName?: string;
    targetChatId?: string;
    questionType?: QuizQuestionType;
    topic?: string;
    questionLimit?: number;
    secondsPerQuestion?: number;
    customQuestions?: QuizQuestionDef[];
    lang?: BotLangCode;
  }): Promise<{ room: QuizRoomState; dispatchedToTelegram: boolean }> {
    const roomId = `qz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const questionType: QuizQuestionType = params.questionType || 'mixed';
    const questionLimit = Math.max(1, Math.min(30, Math.round(params.questionLimit || 5)));
    const secondsPerQuestion = Math.max(8, Math.min(60, Math.round(params.secondsPerQuestion || 15)));
    const questions = buildQuizQuestionSet({
      questionType,
      topic: params.topic,
      questionLimit,
      customQuestions: params.customQuestions,
    });

    const targetChatId =
      params.targetChatId && params.targetChatId !== 'web_solo'
        ? this.resolveTargetChat(params.targetChatId) || params.targetChatId.trim()
        : 'web_solo';

    const room: QuizRoomState = {
      roomId,
      title: sanitizeText(params.title || 'open Jonli Viktorina', 90) || 'open Jonli Viktorina',
      hostName: sanitizeText(params.hostName || 'Talaba', 60) || 'Talaba',
      targetChatId,
      questionType,
      topic: sanitizeText(params.topic || 'Aralash', 40) || 'Aralash',
      questionLimit: questions.length,
      secondsPerQuestion,
      questions,
      currentIndex: 0,
      questionStartedAt: Date.now(),
      status: 'running',
      participants: {},
      createdAt: Date.now(),
    };

    this.quizRooms.set(roomId, room);
    let dispatchedToTelegram = false;

    if (targetChatId !== 'web_solo' && this.token) {
      dispatchedToTelegram = await this.sendQuizRoundToTelegram(roomId, 0, params.lang);
      this.scheduleQuizNextRound(roomId, params.lang);
    }

    this.onQuizRoomUpdated?.(room);
    return { room, dispatchedToTelegram };
  }

  private scheduleQuizNextRound(roomId: string, lang?: BotLangCode): void {
    const existing = this.quizTimers.get(roomId);
    if (existing) clearTimeout(existing);

    const room = this.quizRooms.get(roomId);
    if (!room || room.status !== 'running') return;

    const timer = setTimeout(() => {
      void this.advanceOrFinishQuizRoom(roomId, lang);
    }, room.secondsPerQuestion * 1000);
    timer.unref?.();
    this.quizTimers.set(roomId, timer);
  }

  private async sendQuizRoundToTelegram(
    roomId: string,
    qIdx: number,
    lang: BotLangCode = 'uz'
  ): Promise<boolean> {
    const room = this.quizRooms.get(roomId);
    if (!room || !this.token || room.targetChatId === 'web_solo') return false;
    const q = room.questions[qIdx];
    if (!q) return false;

    const t = getBotStrings(lang);
    const letters = ['A', 'B', 'C', 'D'];
    const colors: ButtonColorVariant[] = ['azure', 'emerald', 'violet', 'amber'];

    const optionButtons: InlineButtonSpec[] = q.options.map((_, i) => ({
      text: q.options.length === 2 ? q.options[i] : `${letters[i]} variant`,
      callbackData: `gquiz_ans:${roomId}:${qIdx}:${i}`,
      color: colors[i % colors.length],
    }));

    const rows: InlineButtonSpec[][] = [];
    if (optionButtons.length <= 2) {
      rows.push(optionButtons);
    } else {
      rows.push(optionButtons.slice(0, 2));
      rows.push(optionButtons.slice(2, 4));
    }
    rows.push([
      { text: t.quizNextBtn, callbackData: `gquiz_next:${roomId}`, color: 'cyan' },
      { text: t.quizFinishBtn, callbackData: `gquiz_finish:${roomId}`, color: 'rose' },
    ]);

    const post: BotPostPayload = {
      id: `qround_${roomId}_${qIdx}`,
      command: '/viktorina',
      title: t.quizQuestionHeader(q.topic, qIdx + 1, room.questions.length, room.secondsPerQuestion),
      text: [
        `🏆 ${room.title} (Tuzuvchi: ${room.hostName})`,
        '',
        q.question,
        '',
        ...q.options.map((opt, idx) => `${q.options.length === 2 ? '•' : `${letters[idx]})`} ${opt}`),
        '',
        t.quizTimerHint(room.secondsPerQuestion),
      ].join('\n'),
      sticker: 'idea',
      stickerPath: STICKER_PATHS.idea,
      buttons: rows,
      sentLive: true,
      timestamp: new Date().toISOString(),
    };

    const inlineKeyboard = post.buttons
      .map((row) =>
        row
          .map((btn) => resolveTelegramInlineButton(btn, 'menu_quiz'))
          .filter((b): b is Record<string, unknown> => b !== null)
      )
      .filter((row) => row.length > 0);

    const res = await this.callTelegram(
      'sendMessage',
      {
        chat_id: this.resolveTargetChat(room.targetChatId) || room.targetChatId,
        text: `${post.title}\n\n${post.text}`,
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: inlineKeyboard },
      },
      9000
    ).catch(() => null);

    return Boolean(res?.ok);
  }

  public recordQuizAnswer(params: {
    roomId: string;
    questionIndex: number;
    optionIndex: number;
    participantId: string;
    participantName: string;
    participantUsername?: string;
  }): {
    ok: boolean;
    alreadyAnswered?: boolean;
    isCorrect?: boolean;
    correctText?: string;
    participantScore?: { correct: number; wrong: number; totalScore: number };
    room?: QuizRoomState;
  } {
    const room = this.quizRooms.get(params.roomId);
    if (!room) return { ok: false };
    const q = room.questions[params.questionIndex];
    if (!q) return { ok: false };

    const pid = String(params.participantId || 'anon');
    if (!room.participants[pid]) {
      room.participants[pid] = {
        id: pid,
        name: sanitizeText(params.participantName || 'Talaba', 60) || 'Talaba',
        username: params.participantUsername,
        correct: 0,
        wrong: 0,
        totalScore: 0,
        totalTimeMs: 0,
        answers: {},
      };
    }
    const p = room.participants[pid];
    if (p.answers[params.questionIndex] !== undefined) {
      return {
        ok: true,
        alreadyAnswered: true,
        participantScore: { correct: p.correct, wrong: p.wrong, totalScore: p.totalScore },
        room,
      };
    }

    p.answers[params.questionIndex] = params.optionIndex;
    const elapsedMs = Math.max(200, Math.min(room.secondsPerQuestion * 1000, Date.now() - room.questionStartedAt));
    p.totalTimeMs += elapsedMs;
    const isCorrect = params.optionIndex === q.correctIndex;
    if (isCorrect) {
      p.correct += 1;
      const speedBonus = Math.max(0, Math.round(50 * (1 - elapsedMs / (room.secondsPerQuestion * 1000))));
      p.totalScore += 100 + speedBonus;
    } else {
      p.wrong += 1;
    }

    this.onQuizRoomUpdated?.(room);
    return {
      ok: true,
      alreadyAnswered: false,
      isCorrect,
      correctText: q.options[q.correctIndex],
      participantScore: { correct: p.correct, wrong: p.wrong, totalScore: p.totalScore },
      room,
    };
  }

  public async advanceOrFinishQuizRoom(roomId: string, lang: BotLangCode = 'uz'): Promise<QuizRoomState | null> {
    const room = this.quizRooms.get(roomId);
    if (!room) return null;
    if (room.status === 'finished') return room;

    const nextIdx = room.currentIndex + 1;
    if (nextIdx >= room.questions.length) {
      return this.finishQuizRoomAndBroadcast(roomId, lang);
    }

    room.currentIndex = nextIdx;
    room.questionStartedAt = Date.now();
    this.onQuizRoomUpdated?.(room);
    if (room.targetChatId !== 'web_solo' && this.token) {
      await this.sendQuizRoundToTelegram(roomId, nextIdx, lang);
      this.scheduleQuizNextRound(roomId, lang);
    }
    return room;
  }

  public async finishQuizRoomAndBroadcast(roomId: string, lang: BotLangCode = 'uz'): Promise<QuizRoomState | null> {
    const room = this.quizRooms.get(roomId);
    if (!room) return null;
    const existing = this.quizTimers.get(roomId);
    if (existing) {
      clearTimeout(existing);
      this.quizTimers.delete(roomId);
    }
    room.status = 'finished';
    room.finishedAt = Date.now();
    this.onQuizRoomUpdated?.(room);

    if (room.targetChatId !== 'web_solo' && this.token && !room.postedSummaryToTelegram) {
      room.postedSummaryToTelegram = true;
      const t = getBotStrings(lang);
      const ranked = getSortedQuizLeaderboard(room);
      const lines = formatQuizLeaderboardLines(room);
      await this.dispatchToTelegram(room.targetChatId, {
        id: `qres_${roomId}`,
        command: '/viktorina',
        title: `${t.quizLeaderboardTitle} · ${room.title}`,
        text: [
          `Savollar soni: ${room.questions.length} ta · Ishtirokchilar: ${ranked.length} nafar`,
          '',
          ...lines,
          '',
          'Yana bellashish uchun /viktorina bosing!',
        ].join('\n'),
        sticker: 'trophy',
        stickerPath: STICKER_PATHS.trophy,
        buttons: [
          [
            { text: '🔄 Yangi viktorina', callbackData: 'menu_quiz', color: 'violet' },
            { text: 'open', webAppUrl: getAppUrl(), color: 'azure' },
          ],
        ],
        sentLive: true,
        timestamp: new Date().toISOString(),
      }).catch(() => false);
    }

    return room;
  }

  public getQuizRoom(roomId: string): QuizRoomState | null {
    return this.quizRooms.get(roomId) || null;
  }

  private buildFoodMenuPost(lang: BotLangCode = 'uz'): BotPostPayload {
    const t = getBotStrings(lang);
    return {
      id: `food_${Date.now()}`,
      command: '/ovqat',
      title: t.foodTitle,
      text: [
        t.foodIntro,
        '',
        '1. 🍚 Talaba Tushlik Osh (Minutka Palov) — ~12,000 so‘m · 25 daq',
        '2. 🍝 Tuxumli Makaron & Pishloq — ~8,500 so‘m · 12 daq',
        '3. 🌯 Uy Sharoitida Talaba Lavash — ~14,000 so‘m · 15 daq',
        '4. 🥣 Nonushta Ovsiyanka & Banan/Asal — ~7,000 so‘m · 7 daq',
        '5. 🍗 Grechka + Tovuq Filesi — ~10,000 so‘m · 15 daq',
        '',
        'Animatsiyali jonli pishirish va byudjet hisoblagichini open ilovasining «Talaba Ovqat» bo‘limida sinab ko‘ring!',
      ].join('\n'),
      sticker: 'coffee',
      stickerPath: STICKER_PATHS.coffee,
      buttons: [
        [
          { text: '🍚 Osh retsepti', callbackData: 'food_pick:osh', color: 'amber' },
          { text: '🍝 Makaron retsepti', callbackData: 'food_pick:makaron', color: 'emerald' },
        ],
        [
          { text: '🌯 Lavash retsepti', callbackData: 'food_pick:lavash', color: 'rose' },
          { text: '🥣 Ovsiyanka', callbackData: 'food_pick:ovsiyanka', color: 'cyan' },
        ],
        [{ text: 'open · Jonli Oshxona', webAppUrl: getAppUrl('food'), color: 'azure' }],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildWheelPost(namesArg: string, lang: BotLangCode = 'uz'): BotPostPayload {
    const t = getBotStrings(lang);
    const items = namesArg
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const pool = items.length >= 2 ? items : ['Ali', 'Madina', 'Javohir', 'Aziza', 'Sardor', 'Dilnoza'];
    const winner = pool[Math.floor(Math.random() * pool.length)];
    return {
      id: `wheel_${Date.now()}`,
      command: '/ruletka',
      title: t.wheelTitle,
      text: [
        `Ishtirokchilar (${pool.length} ta): ${pool.join(' · ')}`,
        '',
        `🎯 Ruletka g‘olibi (Navbat egasi): ${winner}!`,
        '',
        items.length < 2 ? t.wheelIntro : 'Adolatli tasodifiy tanlov yakunlandi!',
      ].join('\n'),
      sticker: 'trophy',
      stickerPath: STICKER_PATHS.trophy,
      buttons: [
        [
          { text: '🎡 Qayta aylantirish', callbackData: 'menu_wheel', color: 'violet' },
          { text: 'open (Animatsiyali g‘ildirak)', webAppUrl: getAppUrl('pro'), color: 'azure' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildSleepCyclesPost(wakeArg: string, lang: BotLangCode = 'uz'): BotPostPayload {
    const t = getBotStrings(lang);
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(wakeArg.trim());
    const wakeMins = match ? Number(match[1]) * 60 + Number(match[2]) : 8 * 60 + 30;
    const fmt = (totalM: number) => {
      const m = ((totalM % 1440) + 1440) % 1440;
      const hh = Math.floor(m / 60);
      const mm = m % 60;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };
    const cycles = [6, 5, 4].map((c) => ({
      c,
      hours: (c * 1.5).toFixed(1),
      bed: fmt(wakeMins - c * 90 - 15),
    }));
    return {
      id: `sleep_${Date.now()}`,
      command: '/uyqu',
      title: t.sleepTitle,
      text: [
        t.sleepIntro,
        `⏰ Uyg‘onish vaqti: ${fmt(wakeMins)}`,
        '',
        ...cycles.map((x) => `• ${x.c} ta sikl (${x.hours} soat uyqu) → Soat ${x.bed} da uxlang`),
        '',
        'O‘zingizning uyg‘onish soatingizni tekshirish uchun: /uyqu 07:30',
      ].join('\n'),
      sticker: 'focus',
      stickerPath: STICKER_PATHS.focus,
      buttons: [[{ text: 'open · Uyqu kalkulyatori', webAppUrl: getAppUrl('pro'), color: 'azure' }]],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildExamPanicPost(subjectArg: string, lang: BotLangCode = 'uz'): BotPostPayload {
    const t = getBotStrings(lang);
    const subj = sanitizeText(subjectArg, 60) || 'Asosiy imtihon';
    return {
      id: `panic_${Date.now()}`,
      command: '/najot',
      title: `${t.panicTitle} · ${subj}`,
      text: [
        t.panicIntro,
        '',
        '1️⃣ 2 daqiqa: 4-4-4 nafas mashqi (4s nafas oling, 4s ushlang, 4s chiqaring).',
        `2️⃣ 12 daqiqa: "${subj}" bo‘yicha faqat TOP-5 asosiy formula va ta’riflarni ovoz chiqarib takrorlang.`,
        '3️⃣ 6 daqiqa: 1 ta mini-viktorina (+XP) ishlab miyani uyg‘oting.',
        '',
        'Siz uddalaysiz! Boyqush jamoasi siz bilan!',
      ].join('\n'),
      sticker: 'streak',
      stickerPath: STICKER_PATHS.streak,
      buttons: [
        [
          { text: '🍅 25 daq Fokus boshlash', callbackData: 'start_focus_25', color: 'emerald' },
          { text: '🧠 Viktorina', callbackData: 'menu_quiz', color: 'violet' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildQuizPost(questionIdx?: number): BotPostPayload {
    const idx =
      typeof questionIdx === 'number' && questionIdx >= 0 && questionIdx < QUIZ_BANK.length
        ? questionIdx
        : Math.floor(Math.random() * QUIZ_BANK.length);
    const q = QUIZ_BANK[idx];
    const letters = ['A', 'B', 'C', 'D'];
    const colors: ButtonColorVariant[] = ['azure', 'emerald', 'violet', 'amber'];
    return {
      id: `quiz_${Date.now()}`,
      command: '/viktorina',
      title: `🧠 Tezkor Viktorina · ${q.topic}`,
      text: [
        q.question,
        '',
        ...q.options.map((opt, i) => `${letters[i]}) ${opt}`),
        '',
        'To‘g‘ri javob uchun +20 XP olasiz!',
      ].join('\n'),
      sticker: 'idea',
      stickerPath: STICKER_PATHS.idea,
      buttons: [
        q.options.map((_, i) => ({
          text: `${letters[i]} variant`,
          callbackData: `quiz_ans:${idx}:${i}`,
          color: colors[i],
        })),
        [{ text: '🔄 Boshqa savol', callbackData: 'menu_quiz', color: 'cyan' }],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildMathBlitzGamePost(): BotPostPayload {
    const mode = Math.floor(Math.random() * 3);
    let questionText = '';
    let correct = 0;
    if (mode === 0) {
      const a = 12 + Math.floor(Math.random() * 25);
      const b = 6 + Math.floor(Math.random() * 18);
      const c = 4 + Math.floor(Math.random() * 12);
      correct = a * b - c;
      questionText = `${a} × ${b} − ${c} = ?`;
    } else if (mode === 1) {
      const start = 3 + Math.floor(Math.random() * 6);
      const step = 4 + Math.floor(Math.random() * 5);
      const seq = [start, start + step, start + step * 2, start + step * 3];
      correct = start + step * 4;
      questionText = `Ketma-ketlikni davom ettiring:\n${seq.join(', ')}, ?`;
    } else {
      const pct = [15, 20, 25, 30][Math.floor(Math.random() * 4)];
      const base = [120, 160, 200, 240, 300][Math.floor(Math.random() * 5)];
      correct = (base * pct) / 100;
      questionText = `${base} sonining ${pct}% qismi nechaga teng?`;
    }

    const distractors = new Set<number>([correct]);
    while (distractors.size < 4) {
      const delta = (Math.floor(Math.random() * 11) - 5) || 3;
      const cand = Math.max(1, correct + delta);
      distractors.add(cand);
    }
    const choices = Array.from(distractors).sort(() => Math.random() - 0.5);
    const colors: ButtonColorVariant[] = ['azure', 'emerald', 'violet', 'amber'];

    return {
      id: `game_${Date.now()}`,
      command: '/oyin',
      title: '🎮 Aql Charxi — Tezkor Hisob O‘yini',
      text: [
        questionText,
        '',
        'To‘g‘ri javobni 1 bosishda toping va ball yig‘ing!',
      ].join('\n'),
      sticker: 'trophy',
      stickerPath: STICKER_PATHS.trophy,
      buttons: [
        choices.map((val, idx) => ({
          text: String(val),
          callbackData: `game_ans:${correct}:${val}`,
          color: colors[idx % colors.length],
        })),
        [{ text: '🎲 Yangi misol', callbackData: 'menu_game', color: 'cyan' }],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildFlashcardPost(idxRaw?: number, revealed = false): BotPostPayload {
    const idx =
      typeof idxRaw === 'number' && idxRaw >= 0 && idxRaw < FLASHCARD_BANK.length
        ? idxRaw
        : Math.floor(Math.random() * FLASHCARD_BANK.length);
    const card = FLASHCARD_BANK[idx];
    return {
      id: `flash_${Date.now()}`,
      command: '/flashcard',
      title: `🃏 Fleshkarta · ${card.subject}`,
      text: [
        `❓ Savol: ${card.question}`,
        '',
        revealed
          ? `✅ Javob: ${card.answer}`
          : '💡 Avval o‘zingiz o‘ylab ko‘ring, so‘ng «Javobni ochish» tugmasini bosing!',
      ].join('\n'),
      sticker: 'notes',
      stickerPath: STICKER_PATHS.notes,
      buttons: [
        [
          ...(revealed
            ? []
            : [{ text: '👀 Javobni ochish', callbackData: `flash_reveal:${idx}`, color: 'emerald' as const }]),
          { text: '➡️ Keyingi karta', callbackData: 'flash_next', color: 'azure' as const },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  private buildAdminPanelPost(userId: string): BotPostPayload {
    const channelsText =
      this.mandatoryChannels.length > 0
        ? this.mandatoryChannels
            .map((c, i) => `${i + 1}. ${c.title} (${c.username || c.id}) — ${c.inviteLink}`)
            .join('\n')
        : 'Hozircha majburiy kanal qo‘shilmagan.';

    return {
      id: `admin_${Date.now()}`,
      command: '/admin',
      title: '👑 Admin Panel — Majburiy Kanallar Boshqaruvi',
      text: [
        `Sizning ID: ${userId}`,
        `Adminlar soni: ${this.adminIds.size} ta`,
        `Majburiy kanallar (${this.mandatoryChannels.length} ta):`,
        channelsText,
        '',
        'Botda tezkor buyruqlar:',
        '• /kanal_qosh @kanal_nomi — majburiy kanal qo‘shish',
        '• /kanal_ochir @kanal_nomi — kanalni o‘chirish',
        '• /kanallar — kanallar ro‘yxatini ko‘rish',
        '',
        'Eslatma: Obunani tekshirish ishlashi uchun botni o‘sha kanalga admin qilib qo‘ying.',
      ].join('\n'),
      sticker: 'key',
      stickerPath: STICKER_PATHS.key,
      buttons: [
        [
          { text: '📋 Kanallar ro‘yxati', callbackData: 'admin_list_channels', color: 'cyan' },
          { text: 'open', webAppUrl: getAppUrl(), color: 'azure' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  public async processWebCallback(params: {
    chatId: string;
    callbackData: string;
    fullName?: string;
    dispatchLive?: boolean;
  }): Promise<{
    post: BotPostPayload;
    lang?: BotLangCode;
    quizRoom?: QuizRoomState;
  }> {
    const chatId = params.chatId || 'studio_web_chat';
    const data = String(params.callbackData || '').trim();
    const fullName = sanitizeText(params.fullName || 'Talaba', 80) || 'Talaba';
    const sendLive = Boolean(params.dispatchLive);
    const userLang = this.getChatLanguage(chatId);

    const finish = async (
      post: BotPostPayload,
      extra?: { lang?: BotLangCode; quizRoom?: QuizRoomState }
    ) => {
      let sentLive = false;
      if (sendLive) {
        sentLive = await this.dispatchToTelegram(chatId, post);
      }
      return {
        post: { ...post, sentLive },
        lang: extra?.lang,
        quizRoom: extra?.quizRoom,
      };
    };

    if (data === 'menu_language') {
      return finish(this.buildLanguageSelectorPost(userLang));
    }

    if (data.startsWith('set_lang:')) {
      const picked = data.slice('set_lang:'.length);
      if (isValidBotLang(picked)) {
        this.setChatLanguage(chatId, picked);
        const menuPost = this.buildStartMenu(fullName, picked);
        return finish(menuPost, { lang: picked });
      }
    }

    if (data === 'menu_food') {
      return finish(this.buildFoodMenuPost(userLang));
    }

    if (data.startsWith('food_pick:')) {
      const fKey = data.slice('food_pick:'.length);
      const recipes: Record<string, { title: string; text: string }> = {
        osh: {
          title: '🍚 Talaba Tushlik Osh (12,000 so‘m · 25 daq)',
          text: 'Masalliqlar: 200g guruch, 1 dona sabzi, 1 piyoz, 100g go‘sht yoki tovuq, ozgina no‘xat va zira.\n1. Piyoz va sabzini qovuring.\n2. Suv solib 10 daqiqa qaynating.\n3. Guruchni solib past olovda 12 daq damlang!',
        },
        makaron: {
          title: '🍝 Tuxumli Makaron & Pishloq (8,500 so‘m · 12 daq)',
          text: 'Masalliqlar: 200g makaron, 2 dona tuxum, 30g pishloq, tuz/murch.\n1. Makaronni 8 daqiqa qaynating.\n2. Skovorodkada tuxumni aralashtirib pishloq seping.\n3. Ko‘kat bilan darhol torting!',
        },
        lavash: {
          title: '🌯 Uy Sharoitida Talaba Lavash (14,000 so‘m · 15 daq)',
          text: 'Masalliqlar: 1 lavash xamiri, 150g tovuq filesi, pomidor, bodring, sous.\n1. Tovuqni 7 daqiqa qovuring.\n2. Sabzavotlar bilan o‘rab skovorodkada qizartiring!',
        },
        ovsiyanka: {
          title: '🥣 Nonushta Ovsiyanka & Banan (7,000 so‘m · 7 daq)',
          text: 'Masalliqlar: 80g suli yormasi, sut yoki suv, 1 banan, 1 qoshiq asal.\n1. Sulini 5 daqiqa qaynating.\n2. Banan va asal bilan imtihon oldi miya quvvatini oling!',
        },
      };
      const r = recipes[fKey] || recipes.osh;
      return finish({
        id: `food_rec_${Date.now()}`,
        command: '/ovqat',
        title: r.title,
        text: r.text,
        sticker: 'coffee',
        stickerPath: STICKER_PATHS.coffee,
        buttons: [
          [
            { text: '🍽️ Boshqa taomlar', callbackData: 'menu_food', color: 'amber' },
            { text: 'open · Oshxona Studiyasi', webAppUrl: getAppUrl('food'), color: 'azure' },
          ],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (data === 'menu_wheel') {
      return finish(this.buildWheelPost('', userLang));
    }

    if (data === 'menu_sleep') {
      return finish(this.buildSleepCyclesPost('08:30', userLang));
    }

    if (data === 'menu_panic') {
      return finish(this.buildExamPanicPost('', userLang));
    }

    if (data === 'menu_quiz') {
      return finish(this.buildQuizConstructorPost(chatId, userLang));
    }

    if (data.startsWith('quiz_cfg_type:')) {
      const qt = data.slice('quiz_cfg_type:'.length) as QuizQuestionType;
      const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
      this.quizDraftConfig.set(chatId, { ...cur, questionType: qt });
      return finish(this.buildQuizConstructorPost(chatId, userLang));
    }

    if (data.startsWith('quiz_cfg_limit:')) {
      const lim = Math.max(1, Math.min(30, Number(data.slice('quiz_cfg_limit:'.length)) || 5));
      const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
      this.quizDraftConfig.set(chatId, { ...cur, limit: lim });
      return finish(this.buildQuizConstructorPost(chatId, userLang));
    }

    if (data.startsWith('quiz_cfg_sec:')) {
      const sec = Math.max(8, Math.min(60, Number(data.slice('quiz_cfg_sec:'.length)) || 15));
      const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
      this.quizDraftConfig.set(chatId, { ...cur, seconds: sec });
      return finish(this.buildQuizConstructorPost(chatId, userLang));
    }

    if (data.startsWith('quiz_launch_here:')) {
      const [, qtRaw, limRaw, secRaw] = data.split(':');
      const { room, dispatchedToTelegram } = await this.createAndStartQuizRoom({
        title: 'open Viktorina Bellashuvi',
        hostName: fullName,
        targetChatId: sendLive ? chatId : 'web_solo',
        questionType: (qtRaw as QuizQuestionType) || 'mixed',
        questionLimit: Number(limRaw) || 5,
        secondsPerQuestion: Number(secRaw) || 15,
        lang: userLang,
      });
      const q0 = room.questions[0];
      const letters = ['A', 'B', 'C', 'D'];
      const post: BotPostPayload = {
        id: `qstart_${room.roomId}`,
        command: '/viktorina',
        title: `🧠 ${room.title} — 1/${room.questionLimit}-savol (${room.secondsPerQuestion}s)`,
        text: q0
          ? [
              q0.question,
              '',
              ...q0.options.map((o, i) => `${q0.options.length === 2 ? '•' : `${letters[i]})`} ${o}`),
              '',
              dispatchedToTelegram
                ? '✅ Savol Telegram guruh/chatga yuborildi!'
                : '⏱️ Dumaloq taymer va jonli arena Viktorina bo‘limida ham tayyor!',
            ].join('\n')
          : 'Viktorina boshlandi!',
        sticker: 'idea',
        stickerPath: STICKER_PATHS.idea,
        buttons: q0
          ? [
              q0.options.map((o, i) => ({
                text: q0.options.length === 2 ? o : `${letters[i]}`,
                callbackData: `gquiz_ans:${room.roomId}:0:${i}`,
                color: (['azure', 'emerald', 'violet', 'amber'] as const)[i % 4],
              })),
              [{ text: '🏁 Yakunlash va natija', callbackData: `gquiz_finish:${room.roomId}`, color: 'rose' }],
            ]
          : [],
        sentLive: dispatchedToTelegram,
        timestamp: new Date().toISOString(),
      };
      return { post, quizRoom: room };
    }

    if (data.startsWith('gquiz_ans:')) {
      const [, roomId, qIdxRaw, optIdxRaw] = data.split(':');
      const res = this.recordQuizAnswer({
        roomId,
        questionIndex: Number(qIdxRaw),
        optionIndex: Number(optIdxRaw),
        participantId: chatId,
        participantName: fullName,
      });
      const nextRoom = await this.advanceOrFinishQuizRoom(roomId, userLang);
      const qNext = nextRoom && nextRoom.status === 'running' ? nextRoom.questions[nextRoom.currentIndex] : null;
      const letters = ['A', 'B', 'C', 'D'];
      if (qNext && nextRoom) {
        return {
          post: {
            id: `gq_next_${Date.now()}`,
            command: '/viktorina',
            title: `${res.isCorrect ? '✅ To‘g‘ri!' : `❌ To‘g‘risi: ${res.correctText || ''}`} · ${nextRoom.currentIndex + 1}/${nextRoom.questionLimit}`,
            text: [
              qNext.question,
              '',
              ...qNext.options.map((o, i) => `${qNext.options.length === 2 ? '•' : `${letters[i]})`} ${o}`),
            ].join('\n'),
            sticker: res.isCorrect ? 'trophy' : 'idea',
            stickerPath: res.isCorrect ? STICKER_PATHS.trophy : STICKER_PATHS.idea,
            buttons: [
              qNext.options.map((o, i) => ({
                text: qNext.options.length === 2 ? o : `${letters[i]}`,
                callbackData: `gquiz_ans:${roomId}:${nextRoom.currentIndex}:${i}`,
                color: (['azure', 'emerald', 'violet', 'amber'] as const)[i % 4],
              })),
            ],
            sentLive: false,
            timestamp: new Date().toISOString(),
          },
          quizRoom: nextRoom,
        };
      }
      const lines = nextRoom ? formatQuizLeaderboardLines(nextRoom) : [];
      return {
        post: {
          id: `gq_done_${Date.now()}`,
          command: '/viktorina',
          title: '🏆 Viktorina Yakunlandi!',
          text: [
            res.isCorrect ? '✅ Oxirgi javob to‘g‘ri!' : `❌ Oxirgi javob: ${res.correctText || ''}`,
            '',
            ...lines,
          ].join('\n'),
          sticker: 'trophy',
          stickerPath: STICKER_PATHS.trophy,
          buttons: [[{ text: '🔄 Yangi viktorina', callbackData: 'menu_quiz', color: 'violet' }]],
          sentLive: false,
          timestamp: new Date().toISOString(),
        },
        quizRoom: nextRoom || undefined,
      };
    }

    if (data.startsWith('gquiz_finish:')) {
      const roomId = data.slice('gquiz_finish:'.length);
      const done = await this.finishQuizRoomAndBroadcast(roomId, userLang);
      const lines = done ? formatQuizLeaderboardLines(done) : [];
      return {
        post: {
          id: `gq_fin_${Date.now()}`,
          command: '/viktorina',
          title: '🏆 Kim nechta topdi? — Yakuniy natija',
          text: lines.join('\n') || 'Viktorina yakunlandi.',
          sticker: 'trophy',
          stickerPath: STICKER_PATHS.trophy,
          buttons: [[{ text: '🔄 Yangi viktorina', callbackData: 'menu_quiz', color: 'violet' }]],
          sentLive: Boolean(done?.postedSummaryToTelegram),
          timestamp: new Date().toISOString(),
        },
        quizRoom: done || undefined,
      };
    }

    return this.processBotConversationTurn({
      chatId,
      text: data,
      fullName,
      dispatchLive: sendLive,
    });
  }

  public async processBotConversationTurn(params: {
    chatId: string;
    text?: string;
    contactPhone?: string;
    fullName?: string;
    telegramId?: string;
    username?: string;
    dispatchLive?: boolean;
    messageIdToDelete?: number;
  }): Promise<{
    post: BotPostPayload;
    connectedSession?: TelegramSessionProfile;
    connectedToken?: string;
  }> {
    const chatId = params.chatId;
    const rawText = typeof params.text === 'string' ? params.text.trim() : '';
    const fullName = sanitizeText(params.fullName || 'Talaba', 80) || 'Talaba';
    const senderId = params.telegramId || chatId;
    const sendLive = Boolean(params.dispatchLive);

    const respond = async (
      post: BotPostPayload,
      extraMarkup?: Record<string, unknown>,
      connectedSession?: TelegramSessionProfile,
      connectedToken?: string
    ) => {
      let sentLive = false;
      if (sendLive) {
        sentLive = await this.dispatchToTelegram(chatId, post, extraMarkup);
      }
      return {
        post: { ...post, sentLive },
        connectedSession,
        connectedToken,
      };
    };

    if (
      rawText === '/cancel' ||
      rawText === '❌ Bekor qilish' ||
      rawText.toLowerCase() === 'bekor qilish'
    ) {
      this.linkStates.delete(chatId);
      return respond(
        {
          id: `cancel_${Date.now()}`,
          command: '/cancel',
          title: 'Profil ulash bekor qilindi',
          text: 'Jarayon to‘xtatildi. Istalgan vaqtda /profil yoki /start buyrug‘ini bosing.',
          sticker: 'welcome',
          stickerPath: STICKER_PATHS.welcome,
          buttons: [[{ text: '🔗 Qaytadan profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' }]],
          sentLive: false,
          timestamp: new Date().toISOString(),
        },
        sendLive ? { remove_keyboard: true } : undefined
      );
    }

    const knownSlash = [
      '/start',
      '/til',
      '/language',
      '/jadval',
      '/vazifalar',
      '/imtihonlar',
      '/baholar',
      '/reyting',
      '/xavfsizlik',
      '/profil',
      '/nimaga_ulash',
      '/stikerlar',
      '/boyqush',
      '/banner',
      '/eslatma',
      '/fokus',
      '/test',
      '/tarjima',
      '/qisqartir',
      '/kalkulyator',
      '/gpa',
      '/nazorat_holati',
      '/viktorina',
      '/ovqat',
      '/ruletka',
      '/uyqu',
      '/najot',
      '/kapsula',
      '/oyin',
      '/flashcard',
      '/kunlik_reja',
      '/motivatsiya',
      '/id',
      '/admin',
      '/kanal_qosh',
      '/kanal_ochir',
      '/kanallar',
      '/yordam',
    ];
    const isKnownSlash = knownSlash.some((cmd) => rawText.startsWith(cmd));
    const activeState = this.linkStates.get(chatId);

    if (activeState && !isKnownSlash) {
      if (activeState.step === 'await_phone') {
        const candidatePhone = params.contactPhone || rawText;
        if (!this.userbotBridge) {
          return respond({
            id: `err_${Date.now()}`,
            command: '/profil',
            title: 'Userbot xizmati tayyor emas',
            text: 'Serverda API_ID / API_HASH ulanishini tekshiring.',
            sticker: 'shield',
            stickerPath: STICKER_PATHS.shield,
            buttons: [],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        }
        try {
          const sent = await this.userbotBridge.sendPhoneCode({
            phone: candidatePhone,
            displayName: fullName,
          });
          this.linkStates.set(chatId, {
            step: 'await_code',
            challengeId: sent.challengeId,
            phone: sent.phone,
            updatedAt: Date.now(),
          });
          return respond(
            {
              id: `code_req_${Date.now()}`,
              command: '/profil_kod',
              title: '2-qadam: Telegram Tasdiqlash Kodi',
              text: [
                `${sent.phone} raqamiga ${sent.isCodeViaApp ? 'Telegram ilovangizga (rasmiy Telegram chatiga)' : 'SMS orqali'} haqiqiy tasdiqlash kodi yuborildi!`,
                '',
                'Endi kelgan kodni shu yerga yozib yuboring.',
                'Muhim maslahat: Telegram kodni himoya qilib bloklamasligi uchun raqamlar orasiga bo‘shliq yoki tire qo‘yib yuborishingiz mumkin (masalan: 12 345 yoki 12-345) — bot avtomatik o‘qiydi.',
              ].join('\n'),
              sticker: 'key',
              stickerPath: STICKER_PATHS.key,
              buttons: [
                [
                  { text: '🔄 Kodni qayta yuborish', callbackData: 'link_resend_code', color: 'amber' },
                  { text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' },
                ],
              ],
              sentLive: false,
              timestamp: new Date().toISOString(),
            },
            sendLive ? { remove_keyboard: true } : undefined
          );
        } catch (error) {
          return respond({
            id: `phone_err_${Date.now()}`,
            command: '/profil',
            title: 'Telefon raqam xatosi',
            text:
              error instanceof Error
                ? `${error.message}\n\nQaytadan +998901234567 ko‘rinishida yuboring.`
                : 'Telefon raqamini tekshirib qayta yuboring.',
            sticker: 'shield',
            stickerPath: STICKER_PATHS.shield,
            buttons: [[{ text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' }]],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        }
      }

      if (activeState.step === 'await_code' && activeState.challengeId) {
        const digits = rawText.replace(/\D/g, '');
        if (!/^\d{4,8}$/.test(digits)) {
          return respond({
            id: `code_fmt_${Date.now()}`,
            command: '/profil_kod',
            title: 'Kod formatini tekshiring',
            text: 'Iltimos, Telegramdan kelgan raqamli kodni yuboring (masalan: 12 345).',
            sticker: 'key',
            stickerPath: STICKER_PATHS.key,
            buttons: [
              [
                { text: '🔄 Kodni qayta yuborish', callbackData: 'link_resend_code', color: 'amber' },
                { text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' },
              ],
            ],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        }

        try {
          const result = await this.userbotBridge!.verifyPhoneCode({
            challengeId: activeState.challengeId,
            code: digits,
          });
          if (result.status === '2fa_required') {
            this.linkStates.set(chatId, {
              step: 'await_2fa',
              challengeId: result.challengeId,
              phone: activeState.phone,
              updatedAt: Date.now(),
            });
            return respond({
              id: `2fa_req_${Date.now()}`,
              command: '/profil_2fa',
              title: '3-qadam: 2-bosqichli Parol (2FA)',
              text: [
                'Akkauntingizda ikki bosqichli himoya (2FA) yoqilgan.',
                result.hint ? `Parol eslatmasi (Hint): ${result.hint}` : '',
                '',
                'Iltimos, Telegram bulutli parolingizni shu yerga yozib yuboring (tekshirilgach xabaringiz o‘chiriladi).',
              ]
                .filter(Boolean)
                .join('\n'),
              sticker: 'shield',
              stickerPath: STICKER_PATHS.shield,
              buttons: [[{ text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' }]],
              sentLive: false,
              timestamp: new Date().toISOString(),
            });
          }

          this.linkStates.delete(chatId);
          this.onInBotConnected?.(result.session, result.token, chatId);
          return respond(
            {
              id: `connected_${Date.now()}`,
              command: '/profil_tayyor',
              title: 'Telegram Profilingiz Muvaffaqiyatli Ulandi!',
              text: [
                `Foydalanuvchi: ${result.session.displayName} (${result.session.username})`,
                `Telefon: ${result.session.phone || activeState.phone || ''}`,
                '',
                'Endi sizga kimdandir xabar, rasm, video, audio/ovozli xabar, fayl, havola yoki QR kod kelsa, o‘zingiz tekshirmasdan turib bot avtomatik xavfsizlik nazoratini ishga tushiradi!',
              ].join('\n'),
              sticker: 'gift',
              stickerPath: STICKER_PATHS.gift,
              buttons: [
                [
                  { text: '🛡️ Xavfsizlik markazi', callbackData: 'menu_security', color: 'rose' },
                  { text: '🦉 Yordamchi Boyqush', callbackData: 'menu_owl', color: 'cyan' },
                ],
                [{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }],
              ],
              sentLive: false,
              timestamp: new Date().toISOString(),
            },
            undefined,
            result.session,
            result.token
          );
        } catch (error) {
          return respond({
            id: `code_err_${Date.now()}`,
            command: '/profil_kod',
            title: 'Kod tekshirilmadi',
            text: error instanceof Error ? error.message : 'Kod noto‘g‘ri yoki muddati tugagan.',
            sticker: 'shield',
            stickerPath: STICKER_PATHS.shield,
            buttons: [
              [
                { text: '🔄 Kodni qayta yuborish', callbackData: 'link_resend_code', color: 'amber' },
                { text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' },
              ],
            ],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        }
      }

      if (activeState.step === 'await_2fa' && activeState.challengeId) {
        if (sendLive && params.messageIdToDelete) {
          await this.callTelegram('deleteMessage', {
            chat_id: chatId,
            message_id: params.messageIdToDelete,
          }).catch(() => null);
        }
        try {
          const result = await this.userbotBridge!.verifyTwoFactorPassword({
            challengeId: activeState.challengeId,
            password: rawText,
          });
          this.linkStates.delete(chatId);
          this.onInBotConnected?.(result.session, result.token, chatId);
          return respond(
            {
              id: `connected_2fa_${Date.now()}`,
              command: '/profil_tayyor',
              title: '2FA Tasdiqlandi — Profil Ulandi!',
              text: [
                `Foydalanuvchi: ${result.session.displayName} (${result.session.username})`,
                `Telefon: ${result.session.phone || activeState.phone || ''}`,
                '',
                'Avtomatik kiruvchi xabarlar, audio, video, QR kod, havola va fayllar himoyasi yoqildi!',
              ].join('\n'),
              sticker: 'gift',
              stickerPath: STICKER_PATHS.gift,
              buttons: [
                [
                  { text: '🛡️ Xavfsizlik markazi', callbackData: 'menu_security', color: 'rose' },
                  { text: '✨ 15 ta Stiker', callbackData: 'menu_stickers', color: 'violet' },
                ],
                [{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }],
              ],
              sentLive: false,
              timestamp: new Date().toISOString(),
            },
            undefined,
            result.session,
            result.token
          );
        } catch (error) {
          return respond({
            id: `2fa_err_${Date.now()}`,
            command: '/profil_2fa',
            title: '2-bosqichli parol xatosi',
            text: error instanceof Error ? error.message : 'Parol noto‘g‘ri. Qaytadan kiriting.',
            sticker: 'shield',
            stickerPath: STICKER_PATHS.shield,
            buttons: [[{ text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' }]],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        }
      }
    }

    if (rawText.startsWith('/id')) {
      return respond({
        id: `id_${Date.now()}`,
        command: '/id',
        title: '🆔 Sizning Telegram ID Ma’lumotlaringiz',
        text: [
          `• Telegram ID: ${senderId}`,
          `• Chat ID: ${chatId}`,
          params.username ? `• Username: ${params.username}` : null,
          `• Admin holati: ${this.isAdminUser(senderId) ? 'Ha (Admin) 👑' : 'Oddiy foydalanuvchi'}`,
          '',
          'Ushbu ID ni admin qo‘shish uchun saytdagi Bot Studioda yoki ADMIN_TELEGRAM_ID sozlamasida ishlatishingiz mumkin.',
        ]
          .filter(Boolean)
          .join('\n'),
        sticker: 'key',
        stickerPath: STICKER_PATHS.key,
        buttons: this.isAdminUser(senderId)
          ? [[{ text: '👑 Admin panel', callbackData: 'menu_admin', color: 'violet' }]]
          : [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/admin') || rawText.startsWith('/kanallar')) {
      if (sendLive && !this.isAdminUser(senderId)) {
        return respond({
          id: `admin_deny_${Date.now()}`,
          command: '/admin',
          title: '🔐 Faqat Admin Uchun',
          text: `Sizning ID (${senderId}) adminlar ro‘yxatida emas. Saytdagi Bot Studiodan ushbu ID ni Admin sifatida qo‘shishingiz mumkin.`,
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      return respond(this.buildAdminPanelPost(senderId));
    }

    if (rawText.startsWith('/kanal_qosh')) {
      if (sendLive && !this.isAdminUser(senderId)) {
        return respond({
          id: `ch_add_deny_${Date.now()}`,
          command: '/kanal_qosh',
          title: '🔐 Ruxsat Yo‘q',
          text: `Kanal qo‘shish faqat Adminlar uchun (${senderId}).`,
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      const arg = rawText.replace(/^\/kanal_qosh\s*/i, '').trim();
      if (!arg) {
        return respond({
          id: `ch_add_help_${Date.now()}`,
          command: '/kanal_qosh',
          title: '📢 Majburiy Kanal Qo‘shish',
          text: 'Foydalanish: /kanal_qosh @kanal_username\nyoki: /kanal_qosh -1001234567890 | Kanal nomi | https://t.me/+havola',
          sticker: 'key',
          stickerPath: STICKER_PATHS.key,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      const [channelRef, title, inviteLink] = arg.split('|').map((s) => s.trim());
      const added = await this.addMandatoryChannel({ channelRef, title, inviteLink });
      return respond({
        id: `ch_added_${Date.now()}`,
        command: '/kanal_qosh',
        title: added.ok ? '✅ Majburiy Kanal Qo‘shildi' : '⚠️ Kanal qo‘shilmadi',
        text: added.ok && added.channel
          ? `${added.channel.title} (${added.channel.username || added.channel.id}) majburiy obuna ro‘yxatiga qo‘shildi!\nHavola: ${added.channel.inviteLink}\n\nJami kanallar: ${added.channels.length} ta.`
          : added.error || 'Kanal ma’lumotini tekshiring.',
        sticker: 'gift',
        stickerPath: STICKER_PATHS.gift,
        buttons: [[{ text: '👑 Admin panel', callbackData: 'menu_admin', color: 'violet' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/kanal_ochir')) {
      if (sendLive && !this.isAdminUser(senderId)) {
        return respond({
          id: `ch_del_deny_${Date.now()}`,
          command: '/kanal_ochir',
          title: '🔐 Ruxsat Yo‘q',
          text: 'Kanalni o‘chirish faqat Adminlar uchun.',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      const arg = rawText.replace(/^\/kanal_ochir\s*/i, '').trim();
      const resDel = this.removeMandatoryChannel(arg);
      return respond({
        id: `ch_del_${Date.now()}`,
        command: '/kanal_ochir',
        title: resDel.removed ? '🗑️ Kanal o‘chirildi' : 'Kanal topilmadi',
        text: resDel.removed
          ? `${arg} majburiy obunadan olib tashlandi. Qolgan kanallar: ${resDel.channels.length} ta.`
          : 'O‘chirish uchun mavjud kanal @username yoki ID sini yozing: /kanal_ochir @kanal',
        sticker: 'shield',
        stickerPath: STICKER_PATHS.shield,
        buttons: [[{ text: '👑 Admin panel', callbackData: 'menu_admin', color: 'violet' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/til') || rawText.startsWith('/language')) {
      return respond(this.buildLanguageSelectorPost(this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/viktorina')) {
      return respond(this.buildQuizConstructorPost(chatId, this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/ovqat')) {
      return respond(this.buildFoodMenuPost(this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/ruletka')) {
      const arg = rawText.replace(/^\/ruletka\s*/i, '').trim();
      return respond(this.buildWheelPost(arg, this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/uyqu')) {
      const arg = rawText.replace(/^\/uyqu\s*/i, '').trim();
      return respond(this.buildSleepCyclesPost(arg, this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/najot')) {
      const arg = rawText.replace(/^\/najot\s*/i, '').trim();
      return respond(this.buildExamPanicPost(arg, this.getChatLanguage(chatId)));
    }

    if (rawText.startsWith('/kapsula')) {
      const arg = rawText.replace(/^\/kapsula\s*/i, '').trim();
      const match = /^(\d{1,5})\s+(.+)$/.exec(arg);
      if (!match) {
        return respond({
          id: `cap_help_${Date.now()}`,
          command: '/kapsula',
          title: '⏳ Talaba Vaqt Kapsulasi',
          text: 'Kelajakdagi o‘zingizga xat yozing! Masalan:\n/kapsula 120 Imtihondan 95+ oldim deb umid qilaman!',
          sticker: 'gift',
          stickerPath: STICKER_PATHS.gift,
          buttons: [[{ text: 'open · Vaqt Kapsulasi', webAppUrl: getAppUrl('pro'), color: 'azure' }]],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      const mins = Math.max(1, Math.min(1440, Number(match[1])));
      const body = match[2].trim();
      this.scheduleReminder({
        chatId,
        minutes: mins,
        title: '⏳ Vaqt Kapsulasidan Xabar!',
        text: `O‘zingizga yozgan xabaringiz:\n"${body}"`,
        sticker: 'gift',
      });
      return respond({
        id: `cap_ok_${Date.now()}`,
        command: '/kapsula',
        title: `⏳ Vaqt Kapsulasi Muhrlandi (${mins} daq)`,
        text: `"${body}"\n\nBelgilangan vaqtda bot ushbu xabarni o‘zi qaytarib yuboradi!`,
        sticker: 'gift',
        stickerPath: STICKER_PATHS.gift,
        buttons: [],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/oyin')) {
      return respond(this.buildMathBlitzGamePost());
    }

    if (rawText.startsWith('/flashcard')) {
      return respond(this.buildFlashcardPost());
    }

    if (rawText.startsWith('/motivatsiya')) {
      const quote = MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)];
      return respond({
        id: `mot_${Date.now()}`,
        command: '/motivatsiya',
        title: '🔥 Kunlik Talaba Motivatsiyasi',
        text: `${quote}\n\nBugungi fokus yoki viktorina bilan +20 XP qo‘lga kiriting!`,
        sticker: 'streak',
        stickerPath: STICKER_PATHS.streak,
        buttons: [
          [
            { text: '🍅 25 daq Fokus', callbackData: 'start_focus_25', color: 'emerald' },
            { text: '🧠 Viktorina', callbackData: 'menu_quiz', color: 'violet' },
          ],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/kunlik_reja')) {
      return respond({
        id: `plan_${Date.now()}`,
        command: '/kunlik_reja',
        title: '🗓️ Bugungi Aqlli O‘quv Reja',
        text: [
          '1. 09:00 — Dars jadvalidagi asosiy fanlar va qaydlar',
          '2. 14:30 — 25 daqiqa Pomodoro Fokus (chalg‘ituvchisiz)',
          '3. 16:00 — Uyga vazifalarni yopish (+25 XP)',
          '4. 19:30 — 3 ta Fleshkarta va 1 ta Viktorina savoli',
        ].join('\n'),
        sticker: 'schedule',
        stickerPath: STICKER_PATHS.schedule,
        buttons: [
          [
            { text: '🍅 Fokusni boshlash', callbackData: 'start_focus_25', color: 'emerald' },
            { text: '🃏 Fleshkarta', callbackData: 'menu_flashcard', color: 'cyan' },
          ],
          [{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/profil')) {
      const started = this.startInBotProfileLinking(chatId);
      return respond(started.post, sendLive ? started.telegramExtraMarkup : undefined);
    }

    if (rawText.startsWith('/stikerlar')) {
      return respond(this.buildStickerGalleryPost());
    }

    if (rawText.startsWith('/banner')) {
      let bannerSent = false;
      if (sendLive) {
        bannerSent = await this.dispatchDescriptionPicture(chatId);
      }
      return {
        post: {
          id: `banner_${Date.now()}`,
          command: '/banner',
          title: 'Bot Description Picture (16:9 Banner)',
          text: [
            'Talaba | Xavfsizlik uchun yangi iOS 18 Liquid Glass 16:9 Description Picture!',
            '',
            '@BotFather → /mybots → @QadamTalabaBot → Edit Bot → Edit Description Picture orqali shu rasmni o‘rnating.',
          ].join('\n'),
          sticker: 'owl_genius',
          stickerPath: this.profile.descriptionPicPath,
          buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
          sentLive: bannerSent,
          timestamp: new Date().toISOString(),
        },
      };
    }

    if (rawText.startsWith('/boyqush')) {
      const q = rawText.replace(/^\/boyqush\s*/i, '').trim();
      if (q && this.owlHandler) {
        try {
          const ans = await this.owlHandler(q, { chatId, fullName });
          const stKey = (ans.stickerKey in STICKER_PATHS ? ans.stickerKey : 'owl_genius') as BotStickerKey;
          return respond({
            id: `owl_bot_${Date.now()}`,
            command: '/boyqush',
            title: '🦉 Yordamchi Boyqush javobi',
            text: ans.reply,
            sticker: stKey,
            stickerPath: STICKER_PATHS[stKey],
            buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        } catch {
          // Fall through to intro prompt
        }
      }
      return respond({
        id: `owl_intro_${Date.now()}`,
        command: '/boyqush',
        title: '🦉 Yordamchi Boyqush — AI Talaba Maslahatchisi',
        text: [
          'Salom! Men Talaba | Xavfsizlik botining Yordamchi Boyqushiman.',
          'Menga "/boyqush Imtihonga qanday tayyorlanay?" ko‘rinishida yozishingiz yoki open ilovasidagi Boyqush bo‘limidan foydalanishingiz mumkin!',
        ].join('\n'),
        sticker: 'owl_genius',
        stickerPath: STICKER_PATHS.owl_genius,
        buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/eslatma')) {
      const arg = rawText.replace(/^\/eslatma\s*/i, '').trim();
      const matchLeading = arg.match(/^(\d{1,4})\s+(.+)$/);
      const matchPipe = arg.match(/^(.+?)\s*\|\s*(\d{1,4})$/);
      const mins = matchLeading
        ? Number(matchLeading[1])
        : matchPipe
        ? Number(matchPipe[2])
        : 0;
      const body = matchLeading
        ? matchLeading[2].trim()
        : matchPipe
        ? matchPipe[1].trim()
        : '';

      if (!mins || !body) {
        return respond({
          id: `rem_help_${Date.now()}`,
          command: '/eslatma',
          title: '⏰ Tezkor Telegram Eslatma',
          text: [
            'Eslatma o‘rnatish uchun quyidagicha yozing:',
            '• /eslatma 15 Uyga vazifani topshirish',
            '• /eslatma Algoritmlar imtihoniga tayyorlanish | 30',
          ].join('\n'),
          sticker: 'schedule',
          stickerPath: STICKER_PATHS.schedule,
          buttons: [[{ text: '🍅 25 daq Fokus boshlash', callbackData: 'start_focus_25', color: 'emerald' }]],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }

      this.scheduleReminder({
        chatId,
        minutes: mins,
        title: 'Rejalashtirilgan Eslatma',
        text: body,
        sticker: 'schedule',
      });
      return respond({
        id: `rem_ok_${Date.now()}`,
        command: '/eslatma',
        title: `⏰ Eslatma saqlandi (${Math.max(1, Math.min(1440, Math.round(mins)))} daqiqa)`,
        text: `Matn: ${body}\n\nVaqt kelganda bot sizga Telegram orqali stiker bilan eslatma yuboradi!`,
        sticker: 'schedule',
        stickerPath: STICKER_PATHS.schedule,
        buttons: [[{ text: '🍅 25 daq Fokus', callbackData: 'start_focus_25', color: 'emerald' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/fokus')) {
      const minsRaw = Number(rawText.replace(/^\/fokus\s*/i, '').trim());
      const mins = minsRaw === 50 ? 50 : 25;
      this.scheduleReminder({
        chatId,
        minutes: mins,
        title: `🍅 ${mins} daqiqalik Fokus Sessiyasi Yakunlandi!`,
        text: 'Tabriklaymiz! Endi 5 daqiqa ko‘zingizga dam bering va suv ichib oling (+15 XP).',
        sticker: 'focus',
      });
      return respond({
        id: `focus_start_${Date.now()}`,
        command: '/fokus',
        title: `🍅 ${mins} daqiqalik Pomodoro Fokus Boshlandi`,
        text: `Chalg‘ituvchi narsalarni chetga suring! ${mins} daqiqadan so‘ng Qadam boti sizga tanaffus vaqti kelganini eslatadi.`,
        sticker: 'focus',
        stickerPath: STICKER_PATHS.focus,
        buttons: [
          [
            { text: '🍅 50 daq Chuqur fokus', callbackData: 'start_focus_50', color: 'violet' },
            { text: 'open', webAppUrl: getAppUrl(), color: 'azure' },
          ],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/kalkulyator')) {
      const expr = rawText.replace(/^\/kalkulyator\s*/i, '').trim();
      if (!expr) {
        return respond({
          id: `calc_help_${Date.now()}`,
          command: '/kalkulyator',
          title: '🧮 Tezkor Ilmiy Kalkulyator',
          text: 'Misol yozing: /kalkulyator (85 + 92 + 78) / 3',
          sticker: 'idea',
          stickerPath: STICKER_PATHS.idea,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      try {
        const value = evaluateSafeMathExpression(expr);
        return respond({
          id: `calc_ok_${Date.now()}`,
          command: '/kalkulyator',
          title: '🧮 Hisoblash Natijasi',
          text: `${expr} = ${value}`,
          sticker: 'idea',
          stickerPath: STICKER_PATHS.idea,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        return respond({
          id: `calc_err_${Date.now()}`,
          command: '/kalkulyator',
          title: 'Ifoda xatosi',
          text: err instanceof Error ? err.message : 'Matematik ifodani tekshiring.',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
    }

    if (rawText.startsWith('/gpa')) {
      const nums = (rawText.replace(/^\/gpa\s*/i, '').match(/\d+(?:\.\d+)?/g) || [])
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
      if (nums.length === 0) {
        return respond({
          id: `gpa_help_${Date.now()}`,
          command: '/gpa',
          title: '📊 Tezkor GPA Kalkulyatori',
          text: 'Fan ballaringizni bo‘shliq bilan yozing:\n/gpa 92 85 78 95',
          sticker: 'diploma',
          stickerPath: STICKER_PATHS.diploma,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      const avgPct = nums.reduce((a, b) => a + b, 0) / nums.length;
      const gpa5 = Math.max(2, Math.min(5, (avgPct / 100) * 5));
      const gpa4 = Math.max(1, Math.min(4, (avgPct / 100) * 4));
      return respond({
        id: `gpa_res_${Date.now()}`,
        command: '/gpa',
        title: '📊 GPA Hisob-kitobi Tayyor',
        text: [
          `Kiritilgan ballar (${nums.length} ta fan): ${nums.join(', ')}`,
          `• O‘rtacha ko‘rsatkich: ${avgPct.toFixed(1)}%`,
          `• 5 ballik GPA: ${gpa5.toFixed(2)}`,
          `• 4 ballik GPA: ${gpa4.toFixed(2)}`,
        ].join('\n'),
        sticker: 'diploma',
        stickerPath: STICKER_PATHS.diploma,
        buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (
      rawText.startsWith('/test') ||
      rawText.startsWith('/tarjima') ||
      rawText.startsWith('/qisqartir')
    ) {
      const isQuiz = rawText.startsWith('/test');
      const isTranslate = rawText.startsWith('/tarjima');
      const arg = rawText.replace(/^\/(?:test|tarjima|qisqartir)\s*/i, '').trim();
      if (!arg) {
        return respond({
          id: `owl_tool_help_${Date.now()}`,
          command: isQuiz ? '/test' : isTranslate ? '/tarjima' : '/qisqartir',
          title: isQuiz
            ? '📝 AI Test Tuzuvchi'
            : isTranslate
            ? '🌐 Tezkor Tarjimon'
            : '📚 Konspekt Qisqartirgich',
          text: isQuiz
            ? 'Mavzu kiriting: /test Algoritmlar va ma’lumotlar tuzilmasi'
            : isTranslate
            ? 'Matn kiriting: /tarjima Neural networks learn patterns from data'
            : 'Uzun matn yuboring: /qisqartir <konspekt matni>',
          sticker: 'owl_genius',
          stickerPath: STICKER_PATHS.owl_genius,
          buttons: [],
          sentLive: false,
          timestamp: new Date().toISOString(),
        });
      }
      if (this.owlHandler) {
        const instruction = isQuiz
          ? `"${arg}" mavzusi bo‘yicha 5 ta variantli (A/B/C/D) tezkor test savoli va oxirida to‘g‘ri javoblar kalitini tuzib ber.`
          : isTranslate
          ? `Quyidagi matnni aniq va chiroyli qilib o‘zbek ↔ ingliz tiliga tarjima qilib ber: ${arg}`
          : `Quyidagi matnning eng muhim 5 ta asosiy tezisini qisqa va tushunarli qilib chiqarib ber: ${arg}`;
        try {
          const ans = await this.owlHandler(instruction, { chatId, fullName });
          const stKey = (ans.stickerKey in STICKER_PATHS ? ans.stickerKey : 'owl_genius') as BotStickerKey;
          return respond({
            id: `owl_tool_${Date.now()}`,
            command: isQuiz ? '/test' : isTranslate ? '/tarjima' : '/qisqartir',
            title: isQuiz
              ? `📝 ${arg} — 5 ta Test Savoli`
              : isTranslate
              ? '🌐 Yordamchi Boyqush Tarjimasi'
              : '📚 Qisqa Konspekt Tezislari',
            text: ans.reply,
            sticker: stKey,
            stickerPath: STICKER_PATHS[stKey],
            buttons: [[{ text: '🦉 Yana savol berish', callbackData: 'menu_owl', color: 'cyan' }]],
            sentLive: false,
            timestamp: new Date().toISOString(),
          });
        } catch {
          // fall through
        }
      }
    }

    if (rawText.startsWith('/nazorat_holati')) {
      const targetId = params.telegramId || chatId;
      const summary = this.guardControl?.getSummary(targetId);
      const statusText = summary
        ? [
            `• Sizning profilingiz ulanganmi: ${summary.isLinkedForChat ? 'Ha ✅ (24/7 offline rejim faol)' : 'Yo‘q ❌ (/profil orqali ulang)'}`,
            `• Nazorat holati: ${summary.guardPaused ? 'Vaqtincha pauzada ⏸️' : 'Faol 🛡️'}`,
            `• Jami ulangan profillar: ${summary.totalActiveProfiles} ta`,
            `• Tekshirilgan kiruvchi xabarlar: ${summary.monitoredCount} ta`,
            '',
            'Internet yoki saytni yopsangiz ham server 24/7 rejimda profilga kelgan xabar, audio, video, link, QR va fayllarni bir marta va aniq tahlil qilib yuboradi.',
          ].join('\n')
        : 'Serverda 24/7 profil nazorati tayyor. Ulash uchun /profil buyrug‘ini bosing.';

      return respond({
        id: `guard_stat_${Date.now()}`,
        command: '/nazorat_holati',
        title: '🛡️ 24/7 Offline Profil Nazorati Holati',
        text: statusText,
        sticker: 'shield',
        stickerPath: STICKER_PATHS.shield,
        buttons: [
          summary?.isLinkedForChat
            ? [
                summary.guardPaused
                  ? { text: '▶️ Himoyani yoqish', callbackData: 'guard_resume', color: 'emerald' }
                  : { text: '⏸️ Vaqtincha pauza', callbackData: 'guard_pause', color: 'amber' },
                { text: '🔗 Qayta ulash', callbackData: 'menu_profile_link', color: 'cyan' },
              ]
            : [{ text: '🔗 Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' }],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/yordam')) {
      const lang = this.getChatLanguage(chatId);
      const t = getBotStrings(lang);
      return respond({
        id: `help_all_${Date.now()}`,
        command: '/yordam',
        title: t.helpTitle,
        text: [
          '• /start — Til tanlash (10 ta til) va asosiy menyu',
          '• /til — Tilni o‘zgartirish (🇺🇿 🇷🇺 🇬🇧 🇹🇷 🇰🇿 🇰🇬 🇹🇯 🇸🇦 🇩🇪 🇰🇷)',
          '• /viktorina — Guruh/Kanal va yakka viktorina konstruktori',
          '• /ovqat — Arzon talaba taomlari va byudjet retseptlari',
          '• /ruletka <ismlar> — Adolatli guruh ruletkasi',
          '• /uyqu [HH:MM] — 90 daq REM uyqu sikllari',
          '• /najot [fan] — Imtihon oldi 20 daq omon qolish rejasi',
          '• /kapsula <daq> <xat> — Kelajakdagi o‘zingizga vaqt kapsulasi',
          '• /profil — Telegram profilingizni bot ichida ulash (24/7 himoya)',
          '• /oyin · /flashcard · /kunlik_reja · /motivatsiya',
          '• /boyqush <savol> · /eslatma <daq> <matn> · /fokus [25|50]',
          '• /test <mavzu> · /tarjima <matn> · /qisqartir <matn>',
          '• /kalkulyator <ifoda> · /gpa <ballar> · /stikerlar',
        ].join('\n'),
        sticker: 'owl_genius',
        stickerPath: STICKER_PATHS.owl_genius,
        buttons: [
          [
            { text: t.btnQuiz, callbackData: 'menu_quiz', color: 'violet' },
            { text: t.btnFood, callbackData: 'menu_food', color: 'amber' },
          ],
          [
            { text: t.btnLanguage, callbackData: 'menu_language', color: 'cyan' },
            { text: 'open', webAppUrl: getAppUrl(), color: 'azure' },
          ],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/nimaga_ulash')) {
      return respond({
        id: `why_${Date.now()}`,
        command: '/nimaga_ulash',
        title: 'Profil Ulash Nimaga Kerak?',
        text: WHY_LINK_EXPLANATION_TEXT,
        sticker: 'shield',
        stickerPath: STICKER_PATHS.shield,
        buttons: [
          [
            { text: '🔗 Hoziroq profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
            { text: '✨ 15 ta Stiker', callbackData: 'menu_stickers', color: 'violet' },
          ],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      });
    }

    if (rawText.startsWith('/start')) {
      this.linkStates.delete(chatId);
      if (!this.hasSelectedLanguage(chatId)) {
        return respond(this.buildLanguageSelectorPost());
      }
      return respond(this.buildStartMenu(fullName, this.getChatLanguage(chatId)));
    }

    return respond(this.buildStartMenu(fullName, this.getChatLanguage(chatId)));
  }

  public async handleIncomingUpdate(update: any): Promise<void> {
    if (!update || typeof update !== 'object') return;
    const msg = update.message;
    if (msg?.chat?.id) {
      const chatId = String(msg.chat.id);
      const text = typeof msg.text === 'string' ? msg.text.trim() : '';
      const caption = typeof msg.caption === 'string' ? msg.caption.trim() : '';
      const combinedText = text || caption;

      const from = msg.from || {};
      const fullName = sanitizeText(
        [from.first_name, from.last_name].filter(Boolean).join(' ') || 'Talaba',
        80
      );
      const senderId = String(from.id || chatId);
      const senderUsername = from.username ? `@${sanitizeText(from.username, 64)}` : '';
      if (from.username) {
        this.registerChatIdentity(chatId, String(from.username));
      }
      const senderPhone = msg.contact?.phone_number
        ? sanitizeText(msg.contact.phone_number, 24)
        : '';

      if (text.startsWith('/start')) {
        const startPayload = text.split(/\s+/)[1] || '';
        if (startPayload.startsWith('otp_') && this.otpDeepLinkHandler) {
          await this.otpDeepLinkHandler(startPayload, {
            chatId,
            telegramId: senderId,
            username: senderUsername || undefined,
            fullName,
          });
          return;
        }
        const subCheck = await this.checkUserMandatorySubscriptions(senderId);
        if (!subCheck.allowed) {
          const gate = this.buildSubscriptionGatePost(subCheck.missing);
          await this.dispatchToTelegram(chatId, gate.post, gate.telegramExtraMarkup);
          return;
        }
        this.linkStates.delete(chatId);
        if (!this.hasSelectedLanguage(chatId)) {
          await this.dispatchToTelegram(chatId, this.buildLanguageSelectorPost());
          return;
        }
        const menu = this.buildStartMenu(fullName, this.getChatLanguage(chatId));
        await this.dispatchToTelegram(chatId, menu);
        return;
      }

      const isAdminExemptCommand =
        text.startsWith('/id') ||
        text.startsWith('/admin') ||
        text.startsWith('/kanal_qosh') ||
        text.startsWith('/kanal_ochir') ||
        text.startsWith('/kanallar') ||
        text.startsWith('/til') ||
        text.startsWith('/language');

      if (!isAdminExemptCommand && this.mandatoryChannels.length > 0 && !this.isAdminUser(senderId)) {
        const subCheck = await this.checkUserMandatorySubscriptions(senderId);
        if (!subCheck.allowed) {
          const gate = this.buildSubscriptionGatePost(subCheck.missing);
          await this.dispatchToTelegram(chatId, gate.post, gate.telegramExtraMarkup);
          return;
        }
      }

      const activeLinkState = this.linkStates.get(chatId);
      if (
        msg.contact?.phone_number ||
        text.startsWith('/profil') ||
        text.startsWith('/til') ||
        text.startsWith('/language') ||
        text.startsWith('/ovqat') ||
        text.startsWith('/ruletka') ||
        text.startsWith('/uyqu') ||
        text.startsWith('/najot') ||
        text.startsWith('/kapsula') ||
        text.startsWith('/cancel') ||
        text === '❌ Bekor qilish' ||
        text.startsWith('/stikerlar') ||
        text.startsWith('/boyqush') ||
        text.startsWith('/banner') ||
        text.startsWith('/eslatma') ||
        text.startsWith('/fokus') ||
        text.startsWith('/test') ||
        text.startsWith('/tarjima') ||
        text.startsWith('/qisqartir') ||
        text.startsWith('/kalkulyator') ||
        text.startsWith('/gpa') ||
        text.startsWith('/nazorat_holati') ||
        text.startsWith('/viktorina') ||
        text.startsWith('/oyin') ||
        text.startsWith('/flashcard') ||
        text.startsWith('/kunlik_reja') ||
        text.startsWith('/motivatsiya') ||
        text.startsWith('/id') ||
        text.startsWith('/admin') ||
        text.startsWith('/kanal_qosh') ||
        text.startsWith('/kanal_ochir') ||
        text.startsWith('/kanallar') ||
        text.startsWith('/yordam') ||
        text.startsWith('/nimaga_ulash') ||
        activeLinkState
      ) {
        await this.processBotConversationTurn({
          chatId,
          text,
          contactPhone: senderPhone || undefined,
          fullName,
          telegramId: senderId,
          username: senderUsername || undefined,
          dispatchLive: true,
          messageIdToDelete: typeof msg.message_id === 'number' ? msg.message_id : undefined,
        });
        return;
      }

      if (text.startsWith('/jadval')) {
        const saved = this.getWeeklySchedules(chatId);
        if (saved.items.length > 0) {
          const chunks = this.formatWeeklyScheduleChunks(
            saved.items,
            `📚 Saqlangan haftalik dars jadvali (${saved.items.length} ta dars):`,
            saved.homeworks
          );
          for (const chunk of chunks) {
            await this.callTelegram('sendMessage', {
              chat_id: chatId,
              text: chunk,
              disable_web_page_preview: true,
            }, 8000).catch(() => null);
          }
          return;
        }
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/jadval',
          sticker: 'schedule',
          stickerPath: STICKER_PATHS.schedule,
          title: 'Haftalik Dars Jadvali',
          text: 'Hozircha jadval qo‘shilmagan. Menga dars jadvali rasmi, PDF yoki CSV/TXT fayl tashlang — hafta darslarini avtomatik to‘liq qo‘shaman!',
        });
        return;
      }
      if (text.startsWith('/vazifalar')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/vazifalar',
          sticker: 'homework',
          stickerPath: STICKER_PATHS.homework,
          title: 'Uyga Vazifalar',
          text: 'Yangi vazifalar va muddatlarni open ilovasi orqali kuzatib boring.',
        });
        return;
      }
      if (text.startsWith('/imtihonlar')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/imtihonlar',
          sticker: 'medal',
          stickerPath: STICKER_PATHS.medal,
          title: 'Yaqinlashayotgan Imtihonlar',
          text: 'Imtihon sanalari va Yordamchi Boyqushning tayyorgarlik rejasini open ilovasida ko‘ring.',
        });
        return;
      }
      if (text.startsWith('/baholar')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/baholar',
          sticker: 'diploma',
          stickerPath: STICKER_PATHS.diploma,
          title: 'Baholar va GPA Statistikasi',
          text: 'Semestr GPA hisobi va fanlar bo‘yicha ballaringiz open ilovasida sinxronlangan.',
        });
        return;
      }
      if (text.startsWith('/reyting')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/reyting',
          sticker: 'trophy',
          stickerPath: STICKER_PATHS.trophy,
          title: 'Peshqadamlar Jadvali',
          text: 'Vazifa va viktorinalar bilan XP to‘plang va guruhingizda birinchi o‘ringa chiqing!',
        });
        return;
      }
      if (text.startsWith('/xavfsizlik')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/xavfsizlik',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          title: 'Xavfsizlik va Tekshiruv Markazi',
          text: 'Menga shubhali havola (link), rasm, video, audio/ovozli xabar, fayl yoki QR kod yuboring — yuboruvchi shaxsi (ism, ID, username, telefon) va xavfsizlik darajasini darhol tahlil qilib beraman.',
        });
        return;
      }

      // Non-command incoming message / photo / video / video_note / audio / voice / document / forward -> Sender identity + security check
      const forwardFrom = msg.forward_from;
      const actorName = forwardFrom
        ? sanitizeText(
            [forwardFrom.first_name, forwardFrom.last_name].filter(Boolean).join(' ') || fullName,
            80
          )
        : fullName;
      const actorId = forwardFrom?.id ? String(forwardFrom.id) : senderId;
      const actorUsername = forwardFrom?.username
        ? `@${sanitizeText(forwardFrom.username, 64)}`
        : senderUsername;

      const mediaKind = msg.photo
        ? 'Rasm'
        : msg.video_note
        ? 'Yumaloq video'
        : msg.video
        ? 'Video'
        : msg.voice
        ? 'Ovozli xabar'
        : msg.audio
        ? 'Audio'
        : msg.document
        ? 'Fayl'
        : msg.contact
        ? 'Kontakt'
        : 'Matn xabari';

      const linkReports = combinedText ? extractAndScanLinks(combinedText) : [];
      const docName = msg.document ? sanitizeText(msg.document.file_name || 'hujjat.bin', 180) : '';
      const docMime = msg.document ? sanitizeText(msg.document.mime_type || '', 100) : '';
      const docSize = msg.document ? Number(msg.document.file_size || 0) : 0;
      const docExt = docName.includes('.') ? docName.split('.').pop()?.toLowerCase() || '' : '';

      // 1) Immediate block for dangerous executable/script extensions
      if (msg.document && DANGEROUS_FILE_EXTS.has(docExt)) {
        const fastReport = inspectFileSecurity({
          fileName: docName,
          mimeType: docMime,
          sizeBytes: docSize,
          headerHex: '',
        });
        const warnText = [
          '⛔ XAVFLI FAYL — ASLO OCHMANG!',
          '',
          `👤 Yuboruvchi: ${actorName}`,
          `🆔 Telegram ID: ${actorId}`,
          actorUsername ? `🔗 Username: ${actorUsername}` : null,
          `📄 Fayl: ${docName} (${Math.max(1, Math.round(docSize / 1024))} KB)`,
          `🛡️ Sabab: ${fastReport.summary || 'Xavfli bajariluvchi yoki skript kengaytmasi.'}`,
          '',
          'Bu fayl dars jadvali emas! Qurilmangiz xavfsizligi uchun uni darhol o‘chiring.',
        ]
          .filter(Boolean)
          .join('\n');
        await this.callTelegram('sendMessage', {
          chat_id: chatId,
          text: warnText,
          reply_markup: {
            inline_keyboard: [[{ text: '🛡️ Xavfsizlik bo‘limi', callback_data: 'menu_security' }]],
          },
        }, 8000).catch(() => null);
        return;
      }

      // 2) Smart schedule import for uploaded document or photo
      const isScheduleDocCandidate =
        Boolean(msg.document?.file_id) &&
        (SCHEDULE_TEXT_EXTS.has(docExt) ||
          docExt === 'pdf' ||
          SCHEDULE_IMAGE_EXTS.has(docExt) ||
          docMime.startsWith('image/') ||
          docMime === 'application/pdf' ||
          docMime.startsWith('text/'));

      if (msg.document?.file_id || (Array.isArray(msg.photo) && msg.photo.length > 0)) {
        const targetFileId = msg.document?.file_id
          ? msg.document.file_id
          : msg.photo![msg.photo!.length - 1]?.file_id;
        const downloaded = targetFileId ? await this.downloadTelegramFile(targetFileId) : null;
        const headerHex = downloaded ? downloaded.buffer.subarray(0, 32).toString('hex') : '';
        const effectiveFileName = msg.document ? docName : 'jadval_rasm.jpg';
        const effectiveMime = msg.document ? docMime : 'image/jpeg';
        const effectiveSize = msg.document ? docSize : downloaded?.buffer.length || 0;

        const fileReport = inspectFileSecurity({
          fileName: effectiveFileName,
          mimeType: effectiveMime,
          sizeBytes: effectiveSize,
          headerHex,
        });

        // Spoofed/dangerous header (e.g. EXE disguised as PDF/JPG)
        if (fileReport.verdict === 'dangerous') {
          const dangerText = [
            '⛔ XAVFLI FAYL — ASLO OCHMANG!',
            '',
            `👤 Yuboruvchi: ${actorName}`,
            `🆔 Telegram ID: ${actorId}`,
            actorUsername ? `🔗 Username: ${actorUsername}` : null,
            `📄 Fayl: ${effectiveFileName}`,
            `🛡️ Xulosa: ${fileReport.summary}`,
            '',
            'Fayl tarkibi zararli yoki soxta formatga o‘xshaydi!',
          ]
            .filter(Boolean)
            .join('\n');
          await this.callTelegram('sendMessage', {
            chat_id: chatId,
            text: dangerText,
            reply_markup: {
              inline_keyboard: [[{ text: '🛡️ Xavfsizlik bo‘limi', callback_data: 'menu_security' }]],
            },
          }, 8000).catch(() => null);
          return;
        }

        // Try parsing weekly class schedule for document candidates or photos
        if (downloaded && (isScheduleDocCandidate || Boolean(msg.photo))) {
          const isTextSchedule =
            SCHEDULE_TEXT_EXTS.has(docExt) ||
            (effectiveMime.startsWith('text/') && docExt !== 'html' && docExt !== 'htm');
          try {
            const parsed = await parseScheduleDocument({
              fileName: effectiveFileName,
              mimeType: effectiveMime || 'image/jpeg',
              textContent: isTextSchedule ? downloaded.buffer.toString('utf8') : undefined,
              base64Data: !isTextSchedule ? downloaded.buffer.toString('base64') : undefined,
            });
            if (parsed.items.length > 0) {
              const merged = this.mergeWeeklySchedules(chatId, parsed.items, parsed.homeworks);
              const header = [
                `✅ Dars jadvali aniqlandi va haftalik jadvalga to‘liq qo‘shildi!`,
                `📄 Fayl: ${effectiveFileName}`,
                `➕ Yangi qo‘shildi: ${merged.added} ta dars${merged.skipped > 0 ? ` (${merged.skipped} ta takroriy o‘tkazib yuborildi)` : ''}`,
                `📊 Jami saqlangan: ${merged.total} ta haftalik dars`,
              ].join('\n');
              const chunks = this.formatWeeklyScheduleChunks(merged.items, header, parsed.homeworks);
              for (let i = 0; i < chunks.length; i++) {
                await this.callTelegram('sendMessage', {
                  chat_id: chatId,
                  text: chunks[i],
                  disable_web_page_preview: true,
                  ...(i === chunks.length - 1
                    ? {
                        reply_markup: {
                          inline_keyboard: [[{ text: '📅 To‘liq jadval (/jadval)', callback_data: 'menu_schedule' }]],
                        },
                      }
                    : {}),
                }, 8000).catch(() => null);
              }
              return;
            }
          } catch {
            // Fall through to dangerous/unknown file check below
          }
        }

        // Any uploaded DOCUMENT that did NOT match a class schedule -> warn "Xavfli fayl!"
        if (msg.document) {
          const nonScheduleWarn = [
            '⚠️ XAVFLI FAYL!',
            '',
            `👤 Yuboruvchi: ${actorName}`,
            `🆔 Telegram ID: ${actorId}`,
            actorUsername ? `🔗 Username: ${actorUsername}` : null,
            `📄 Fayl: ${docName}${docSize ? ` (${Math.max(1, Math.round(docSize / 1024))} KB)` : ''}`,
            `🛡️ Sabab: Bu fayl dars jadvaliga o‘xshamadi va xavfli / noma’lum fayl sifatida belgilandi.`,
            '',
            'Ishonchli manba bo‘lmasa aslo ochmang! Agar bu dars jadvali bo‘lsa, CSV / TXT / PDF yoki aniq rasm ko‘rinishida yuboring.',
          ]
            .filter(Boolean)
            .join('\n');
          await this.callTelegram('sendMessage', {
            chat_id: chatId,
            text: nonScheduleWarn,
            reply_markup: {
              inline_keyboard: [[{ text: '🛡️ Xavfsizlik bo‘limi', callback_data: 'menu_security' }]],
            },
          }, 8000).catch(() => null);
          return;
        }
      }

      const primaryReport = linkReports[0] || null;
      const lines = [
        `👤 Yuboruvchi: ${actorName}`,
        `🆔 Telegram ID: ${actorId}`,
        actorUsername ? `🔗 Username: ${actorUsername}` : null,
        senderPhone ? `📱 Telefon: ${senderPhone}` : null,
        `📦 Kelgan kontent: ${mediaKind}`,
        primaryReport
          ? `🛡️ Xavfsizlik xulosasi: ${primaryReport.title} — ${primaryReport.summary}`
          : '✅ Xavfsizlik xulosasi: Xavfli havola yoki shubhali kengaytma aniqlanmadi.',
      ].filter(Boolean);

      await this.dispatchIncomingGuardAlert(chatId, {
        id: `guard_${Date.now()}`,
        command: '/security_guard',
        title: `Kiruvchi ${mediaKind} Nazorati`,
        text: lines.join('\n'),
        sticker: primaryReport?.verdict === 'dangerous' ? 'homework' : 'shield',
        stickerPath:
          primaryReport?.verdict === 'dangerous' ? STICKER_PATHS.homework : STICKER_PATHS.shield,
        buttons: [
          [
            { text: '🛡️ Xavfsizlik bo‘limi', callbackData: 'menu_security', color: 'rose' },
            { text: '🔗 Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
          ],
        ],
        sentLive: true,
        timestamp: new Date().toISOString(),
      });
    } else if (update.callback_query?.id && update.callback_query?.message?.chat?.id) {
      const chatId = String(update.callback_query.message.chat.id);
      const fromId = String(update.callback_query.from?.id || chatId);
      const fullName = sanitizeText(
        [update.callback_query.from?.first_name, update.callback_query.from?.last_name]
          .filter(Boolean)
          .join(' ') || 'Talaba',
        80
      );
      if (update.callback_query.from?.username) {
        this.registerChatIdentity(chatId, String(update.callback_query.from.username));
      }
      const data = String(update.callback_query.data || 'menu_main');
      const userLang = this.getChatLanguage(chatId);

      // Handle live Group/Channel Quiz answers FIRST so we give instant popup feedback via answerCallbackQuery!
      if (data.startsWith('gquiz_ans:')) {
        const [, rId, qIdxRaw, optIdxRaw] = data.split(':');
        const ansRes = this.recordQuizAnswer({
          roomId: rId,
          questionIndex: Number(qIdxRaw),
          optionIndex: Number(optIdxRaw),
          participantId: fromId,
          participantName: fullName,
          participantUsername: update.callback_query.from?.username
            ? `@${sanitizeText(update.callback_query.from.username, 64)}`
            : undefined,
        });
        const t = getBotStrings(userLang);
        const toastMsg = !ansRes.ok
          ? 'Viktorina yakunlangan'
          : ansRes.alreadyAnswered
          ? t.quizAlreadyAnswered
          : ansRes.isCorrect
          ? t.quizCorrectReply(ansRes.participantScore?.totalScore || 0, ansRes.participantScore?.correct || 0)
          : t.quizWrongReply(ansRes.correctText || '', ansRes.participantScore?.totalScore || 0);
        await this.callTelegram('answerCallbackQuery', {
          callback_query_id: update.callback_query.id,
          text: toastMsg.slice(0, 190),
          show_alert: false,
        }).catch(() => null);
        return;
      }

      await this.callTelegram('answerCallbackQuery', { callback_query_id: update.callback_query.id }).catch(() => null);

      if (data === 'menu_language') {
        await this.dispatchToTelegram(chatId, this.buildLanguageSelectorPost(userLang));
        return;
      }

      if (data.startsWith('set_lang:')) {
        const picked = data.slice('set_lang:'.length);
        if (isValidBotLang(picked)) {
          this.setChatLanguage(chatId, picked);
          this.setChatLanguage(fromId, picked);
          const loc = getBotStrings(picked);
          await this.dispatchToTelegram(chatId, {
            id: `lang_ok_${Date.now()}`,
            command: '/til',
            title: loc.langSavedTitle,
            text: loc.langSavedText,
            sticker: 'welcome',
            stickerPath: STICKER_PATHS.welcome,
            buttons: [],
            sentLive: true,
            timestamp: new Date().toISOString(),
          });
          await this.dispatchToTelegram(chatId, this.buildStartMenu(fullName, picked));
        }
        return;
      }

      if (data === 'check_sub') {
        const subCheck = await this.checkUserMandatorySubscriptions(fromId);
        if (!subCheck.allowed) {
          const gate = this.buildSubscriptionGatePost(subCheck.missing);
          await this.dispatchToTelegram(chatId, gate.post, gate.telegramExtraMarkup);
          return;
        }
        if (!this.hasSelectedLanguage(chatId)) {
          await this.dispatchToTelegram(chatId, this.buildLanguageSelectorPost());
          return;
        }
        await this.dispatchToTelegram(chatId, this.buildStartMenu(fullName, this.getChatLanguage(chatId)));
        return;
      }

      if (this.mandatoryChannels.length > 0 && !this.isAdminUser(fromId) && data !== 'menu_admin') {
        const subCheck = await this.checkUserMandatorySubscriptions(fromId);
        if (!subCheck.allowed) {
          const gate = this.buildSubscriptionGatePost(subCheck.missing);
          await this.dispatchToTelegram(chatId, gate.post, gate.telegramExtraMarkup);
          return;
        }
      }

      if (data === 'menu_profile_link') {
        const started = this.startInBotProfileLinking(chatId);
        await this.dispatchToTelegram(chatId, started.post, started.telegramExtraMarkup);
        return;
      }

      if (data === 'link_cancel') {
        this.linkStates.delete(chatId);
        await this.dispatchToTelegram(
          chatId,
          {
            id: `cb_cancel_${Date.now()}`,
            command: '/cancel',
            title: 'Profil ulash bekor qilindi',
            text: 'Xohlagan paytda «🔗 Profilni ulash» tugmasini bosishingiz mumkin.',
            sticker: 'welcome',
            stickerPath: STICKER_PATHS.welcome,
            buttons: [[{ text: '🏠 Asosiy menyu', callbackData: 'menu_schedule', color: 'azure' }]],
            sentLive: true,
            timestamp: new Date().toISOString(),
          },
          { remove_keyboard: true }
        );
        return;
      }

      if (data === 'link_resend_code') {
        const active = this.linkStates.get(chatId);
        if (active?.challengeId && this.userbotBridge) {
          try {
            const resent = await this.userbotBridge.resendPhoneCode(active.challengeId);
            await this.dispatchToTelegram(chatId, {
              id: `cb_resend_${Date.now()}`,
              command: '/profil_kod',
              title: 'Kod qayta yuborildi',
              text: `${resent.phone} raqamiga yangi tasdiqlash kodi yuborildi. Uni bo‘shliq bilan yozib yuboring (masalan: 12 345).`,
              sticker: 'key',
              stickerPath: STICKER_PATHS.key,
              buttons: [[{ text: '❌ Bekor qilish', callbackData: 'link_cancel', color: 'rose' }]],
              sentLive: true,
              timestamp: new Date().toISOString(),
            });
          } catch (error) {
            await this.dispatchToTelegram(chatId, {
              id: `cb_resend_err_${Date.now()}`,
              command: '/profil_kod',
              title: 'Qayta yuborishda xatolik',
              text: error instanceof Error ? error.message : 'Qaytadan urinib ko‘ring.',
              sticker: 'shield',
              stickerPath: STICKER_PATHS.shield,
              buttons: [[{ text: '🔗 Qaytadan boshlash', callbackData: 'menu_profile_link', color: 'emerald' }]],
              sentLive: true,
              timestamp: new Date().toISOString(),
            });
          }
        }
        return;
      }

      if (data === 'menu_stickers') {
        await this.dispatchToTelegram(chatId, this.buildStickerGalleryPost());
        return;
      }

      if (data.startsWith('send_sticker:')) {
        const key = data.slice('send_sticker:'.length) as BotStickerKey;
        const found = PREMIUM_STICKER_LIST.find((s) => s.key === key);
        if (found) {
          await this.dispatchStickerOnly(chatId, found.key, `✨ Premium Stiker: ${found.label}`);
        }
        return;
      }

      if (data === 'menu_food') {
        await this.dispatchToTelegram(chatId, this.buildFoodMenuPost(userLang));
        return;
      }

      if (data.startsWith('food_pick:')) {
        const fKey = data.slice('food_pick:'.length);
        const recipes: Record<string, { title: string; text: string }> = {
          osh: {
            title: '🍚 Talaba Tushlik Osh (12,000 so‘m · 25 daq)',
            text: 'Masalliqlar: 200g guruch, 1 dona sabzi, 1 piyoz, 100g go‘sht yoki tovuq, ozgina no‘xat va zira.\n1. Piyoz va sabzini qovuring.\n2. Suv solib 10 daqiqa qaynating.\n3. Guruchni solib past olovda 12 daq damlang!',
          },
          makaron: {
            title: '🍝 Tuxumli Makaron & Pishloq (8,500 so‘m · 12 daq)',
            text: 'Masalliqlar: 200g makaron, 2 dona tuxum, 30g pishloq, tuz/murch.\n1. Makaronni 8 daqiqa qaynating.\n2. Skovorodkada tuxumni aralashtirib pishloq seping.\n3. Ko‘kat bilan darhol torting!',
          },
          lavash: {
            title: '🌯 Uy Sharoitida Talaba Lavash (14,000 so‘m · 15 daq)',
            text: 'Masalliqlar: 1 lavash xamiri, 150g tovuq filesi, pomidor, bodring, sous.\n1. Tovuqni 7 daqiqa qovuring.\n2. Sabzavotlar bilan o‘rab skovorodkada qizartiring!',
          },
          ovsiyanka: {
            title: '🥣 Nonushta Ovsiyanka & Banan (7,000 so‘m · 7 daq)',
            text: 'Masalliqlar: 80g suli yormasi, sut yoki suv, 1 banan, 1 qoshiq asal.\n1. Sulini 5 daqiqa qaynating.\n2. Banan va asal bilan imtihon oldi miya quvvatini oling!',
          },
        };
        const r = recipes[fKey] || recipes.osh;
        await this.dispatchToTelegram(chatId, {
          id: `food_rec_${Date.now()}`,
          command: '/ovqat',
          title: r.title,
          text: r.text,
          sticker: 'coffee',
          stickerPath: STICKER_PATHS.coffee,
          buttons: [[{ text: 'open · Animatsiyali Pishirish', webAppUrl: getAppUrl(), color: 'azure' }]],
          sentLive: true,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (data === 'menu_wheel') {
        await this.dispatchToTelegram(chatId, this.buildWheelPost('', userLang));
        return;
      }

      if (data === 'menu_sleep') {
        await this.dispatchToTelegram(chatId, this.buildSleepCyclesPost('08:30', userLang));
        return;
      }

      if (data === 'menu_panic') {
        await this.dispatchToTelegram(chatId, this.buildExamPanicPost('', userLang));
        return;
      }

      if (data === 'menu_quiz') {
        await this.dispatchToTelegram(chatId, this.buildQuizConstructorPost(chatId, userLang));
        return;
      }

      if (data.startsWith('quiz_cfg_type:')) {
        const qt = data.slice('quiz_cfg_type:'.length) as QuizQuestionType;
        const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
        this.quizDraftConfig.set(chatId, { ...cur, questionType: qt });
        await this.dispatchToTelegram(chatId, this.buildQuizConstructorPost(chatId, userLang));
        return;
      }

      if (data.startsWith('quiz_cfg_limit:')) {
        const lim = Math.max(1, Math.min(30, Number(data.slice('quiz_cfg_limit:'.length)) || 5));
        const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
        this.quizDraftConfig.set(chatId, { ...cur, limit: lim });
        await this.dispatchToTelegram(chatId, this.buildQuizConstructorPost(chatId, userLang));
        return;
      }

      if (data.startsWith('quiz_cfg_sec:')) {
        const sec = Math.max(8, Math.min(60, Number(data.slice('quiz_cfg_sec:'.length)) || 15));
        const cur = this.quizDraftConfig.get(chatId) || { questionType: 'mixed', limit: 5, seconds: 15 };
        this.quizDraftConfig.set(chatId, { ...cur, seconds: sec });
        await this.dispatchToTelegram(chatId, this.buildQuizConstructorPost(chatId, userLang));
        return;
      }

      if (data.startsWith('quiz_launch_here:')) {
        const [, qtRaw, limRaw, secRaw] = data.split(':');
        await this.createAndStartQuizRoom({
          title: 'open Viktorina Bellashuvi',
          hostName: fullName,
          targetChatId: chatId,
          questionType: (qtRaw as QuizQuestionType) || 'mixed',
          questionLimit: Number(limRaw) || 5,
          secondsPerQuestion: Number(secRaw) || 15,
          lang: userLang,
        });
        return;
      }

      if (data.startsWith('gquiz_next:')) {
        const rId = data.slice('gquiz_next:'.length);
        await this.advanceOrFinishQuizRoom(rId, userLang);
        return;
      }

      if (data.startsWith('gquiz_finish:')) {
        const rId = data.slice('gquiz_finish:'.length);
        await this.finishQuizRoomAndBroadcast(rId, userLang);
        return;
      }

      if (data.startsWith('quiz_ans:')) {
        const [, qIdxRaw, pickedRaw] = data.split(':');
        const qIdx = Number(qIdxRaw);
        const picked = Number(pickedRaw);
        const q = QUIZ_BANK[qIdx];
        if (q) {
          const isCorrect = picked === q.correctIndex;
          const prev = this.quizScores.get(chatId) || { score: 0, streak: 0 };
          const next = isCorrect
            ? { score: prev.score + 20, streak: prev.streak + 1 }
            : { score: prev.score, streak: 0 };
          this.quizScores.set(chatId, next);
          await this.dispatchToTelegram(chatId, {
            id: `quiz_res_${Date.now()}`,
            command: '/viktorina',
            title: isCorrect ? '🎉 To‘g‘ri javob! (+20 XP)' : '💡 Bu safar noto‘g‘ri bo‘ldi',
            text: [
              isCorrect
                ? `Barakalla! "${q.options[q.correctIndex]}" — to‘g‘ri variant!`
                : `To‘g‘ri javob: "${q.options[q.correctIndex]}"`,
              `Jami balingiz: ${next.score} XP · Seriya: ${next.streak} ta`,
            ].join('\n'),
            sticker: isCorrect ? 'trophy' : 'owl_genius',
            stickerPath: isCorrect ? STICKER_PATHS.trophy : STICKER_PATHS.owl_genius,
            buttons: [
              [
                { text: '➡️ Keyingi savol', callbackData: 'menu_quiz', color: 'violet' },
                { text: '🎮 Aql charxi', callbackData: 'menu_game', color: 'amber' },
              ],
            ],
            sentLive: true,
            timestamp: new Date().toISOString(),
          });
        }
        return;
      }

      if (data === 'menu_game') {
        await this.dispatchToTelegram(chatId, this.buildMathBlitzGamePost());
        return;
      }

      if (data.startsWith('game_ans:')) {
        const [, correctRaw, pickedRaw] = data.split(':');
        const isCorrect = correctRaw === pickedRaw;
        const prev = this.quizScores.get(chatId) || { score: 0, streak: 0 };
        const next = isCorrect
          ? { score: prev.score + 15, streak: prev.streak + 1 }
          : { score: prev.score, streak: 0 };
        this.quizScores.set(chatId, next);
        await this.dispatchToTelegram(chatId, {
          id: `game_res_${Date.now()}`,
          command: '/oyin',
          title: isCorrect ? '⚡ Ajoyib! (+15 XP)' : '🔁 Yaqin keldingiz!',
          text: [
            isCorrect
              ? `Aniq hisob: ${correctRaw}!`
              : `To‘g‘ri natija: ${correctRaw} (siz ${pickedRaw} tanladingiz).`,
            `Jami XP: ${next.score} · Seriya: ${next.streak}`,
          ].join('\n'),
          sticker: isCorrect ? 'streak' : 'idea',
          stickerPath: isCorrect ? STICKER_PATHS.streak : STICKER_PATHS.idea,
          buttons: [[{ text: '🎲 Yana o‘ynash', callbackData: 'menu_game', color: 'amber' }]],
          sentLive: true,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (data === 'menu_flashcard' || data === 'flash_next') {
        await this.dispatchToTelegram(chatId, this.buildFlashcardPost());
        return;
      }

      if (data.startsWith('flash_reveal:')) {
        const idx = Number(data.slice('flash_reveal:'.length));
        await this.dispatchToTelegram(chatId, this.buildFlashcardPost(idx, true));
        return;
      }

      if (data === 'menu_motivation') {
        await this.processBotConversationTurn({ chatId, text: '/motivatsiya', fullName, dispatchLive: true });
        return;
      }

      if (data === 'menu_admin' || data === 'admin_list_channels') {
        await this.dispatchToTelegram(chatId, this.buildAdminPanelPost(fromId));
        return;
      }

      if (data === 'menu_owl') {
        await this.dispatchToTelegram(chatId, {
          id: `cb_owl_${Date.now()}`,
          command: '/boyqush',
          title: '🦉 Yordamchi Boyqush',
          text: 'Menga savolingizni "/boyqush Dars rejasi tuzib ber" deb yozing yoki open ilovasidagi Boyqush bo‘limini oching!',
          sticker: 'owl_genius',
          stickerPath: STICKER_PATHS.owl_genius,
          buttons: [[{ text: 'open', webAppUrl: getAppUrl(), color: 'azure' }]],
          sentLive: true,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (data === 'start_focus_25' || data === 'start_focus_50') {
        const mins = data === 'start_focus_50' ? 50 : 25;
        await this.processBotConversationTurn({
          chatId,
          text: `/fokus ${mins}`,
          dispatchLive: true,
        });
        return;
      }

      if (data === 'menu_guard_status') {
        await this.processBotConversationTurn({
          chatId,
          text: '/nazorat_holati',
          telegramId: fromId,
          dispatchLive: true,
        });
        return;
      }

      if (data === 'guard_pause' || data === 'guard_resume') {
        const paused = data === 'guard_pause';
        const changed = this.guardControl?.setPaused(fromId, paused) || false;
        await this.dispatchIncomingGuardAlert(chatId, {
          id: `cb_guard_${Date.now()}`,
          command: '/nazorat_holati',
          title: changed
            ? paused
              ? '⏸️ Profil nazorati vaqtincha to‘xtatildi'
              : '▶️ Profil nazorati qayta yoqildi!'
            : 'Profil ulanmagan',
          text: changed
            ? paused
              ? 'Xohlagan paytda qayta yoqishingiz mumkin.'
              : 'Endi keluvchi xabarlar yana 24/7 rejimda aniqlanadi.'
            : 'Avval /profil buyrug‘i orqali profilingizni ulang.',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [
            changed
              ? [
                  paused
                    ? { text: '▶️ Himoyani yoqish', callbackData: 'guard_resume', color: 'emerald' }
                    : { text: '⏸️ Pauza qilish', callbackData: 'guard_pause', color: 'amber' },
                ]
              : [{ text: '🔗 Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' }],
          ],
          sentLive: true,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const appUrl = getAppUrl();
      const map: Record<string, { title: string; text: string; sticker: BotStickerKey }> = {
        menu_schedule: {
          title: 'Dars Jadvali',
          text: 'Haftalik dars jadvali, o‘qituvchi va rasm/fayl/PDF orqali aqlli jadval qo‘shish open ilovasida sinxronlangan.',
          sticker: 'schedule',
        },
        menu_homeworks: {
          title: 'Uyga Vazifalar',
          text: 'Faol vazifalar va deadline eslatmalari har kuni Telegram orqali yuboriladi.',
          sticker: 'homework',
        },
        menu_exams: {
          title: 'Imtihon Kunlari',
          text: 'Yaqinlashayotgan imtihonlar sanasi, vaqti va auditoriyasi nazorat ostida.',
          sticker: 'medal',
        },
        menu_grades: {
          title: 'Baholar va GPA',
          text: 'Oraliq va yakuniy nazorat ballaringizni open ilovasida kuzating.',
          sticker: 'diploma',
        },
        menu_leaderboard: {
          title: 'Peshqadamlar Jadvali',
          text: 'Talabalar reytingi real vaqtda yangilanmoqda.',
          sticker: 'trophy',
        },
        menu_security: {
          title: 'Xavfsizlik, Link, Audio/Video va QR Tekshiruv',
          text: 'Har qanday havola, QR kod rasmi, audio, ovozli xabar, video yoki hujjatni yuboring — xavfli yoki xavfsiz ekanini hamda yuboruvchi ID/telefonini darhol aniqlab beramiz.',
          sticker: 'shield',
        },
        menu_why_link: {
          title: 'Profil Ulash Nimaga Kerak?',
          text: WHY_LINK_EXPLANATION_TEXT,
          sticker: 'shield',
        },
      };

      if (data === 'menu_schedule') {
        const saved = this.getWeeklySchedules(chatId);
        if (saved.items.length > 0) {
          const chunks = this.formatWeeklyScheduleChunks(
            saved.items,
            `📚 Saqlangan haftalik dars jadvali (${saved.items.length} ta dars):`,
            saved.homeworks
          );
          for (const chunk of chunks) {
            await this.callTelegram('sendMessage', {
              chat_id: chatId,
              text: chunk,
              disable_web_page_preview: true,
            }, 8000).catch(() => null);
          }
          return;
        }
      }

      const selected = map[data] || map.menu_schedule;
      await this.dispatchToTelegram(chatId, {
        id: `cb_${Date.now()}`,
        command: data,
        title: selected.title,
        text: selected.text,
        sticker: selected.sticker,
        stickerPath: STICKER_PATHS[selected.sticker],
        buttons: [[{ text: 'open', webAppUrl: appUrl, color: 'azure' }]],
        sentLive: true,
        timestamp: new Date().toISOString(),
      });
    }
  }

  private enqueueUpdate(update: any): void {
    const uid = typeof update?.update_id === 'number' ? update.update_id : 0;
    if (uid > 0) {
      if (this.processedUpdateIds.has(uid)) return;
      this.processedUpdateIds.add(uid);
      if (this.processedUpdateIds.size > 1000) {
        const first = this.processedUpdateIds.values().next().value;
        if (first !== undefined) this.processedUpdateIds.delete(first);
      }
    }

    const msgText = typeof update?.message?.text === 'string' ? update.message.text.trim() : '';
    const isInstantCommand =
      Boolean(update?.callback_query) ||
      msgText.startsWith('/start') ||
      msgText.startsWith('/menu') ||
      msgText.startsWith('/til') ||
      msgText.startsWith('/language') ||
      msgText.startsWith('/id');

    // Fast-lane execution for /start, menu buttons, and language selection so they NEVER wait behind heavy jobs
    if (isInstantCommand) {
      void Promise.race([
        this.handleIncomingUpdate(update),
        new Promise<void>((resolve) => setTimeout(resolve, 9000)),
      ]).catch(() => undefined);
      return;
    }

    const chatKey = String(
      update?.message?.chat?.id ||
        update?.callback_query?.message?.chat?.id ||
        'global'
    );
    const prev = this.chatQueues.get(chatKey) || Promise.resolve();
    const next = prev
      .then(() =>
        Promise.race([
          this.handleIncomingUpdate(update),
          new Promise<void>((resolve) => setTimeout(resolve, 11000)),
        ])
      )
      .catch(() => undefined)
      .finally(() => {
        if (this.chatQueues.get(chatKey) === next) {
          this.chatQueues.delete(chatKey);
        }
      });
    this.chatQueues.set(chatKey, next);
  }

  private startPolling(): void {
    if (!this.token) return;
    if (this.pollingActive) return;
    this.pollingActive = true;
    const myGen = ++this.pollGeneration;
    this.lastPollTickAt = Date.now();

    const poll = async () => {
      while (this.pollingActive && this.token && myGen === this.pollGeneration) {
        try {
          this.lastPollTickAt = Date.now();
          const res = await this.callTelegram(
            'getUpdates',
            {
              offset: this.lastUpdateId + 1,
              timeout: 15,
              limit: 100,
              allowed_updates: ['message', 'callback_query'],
            },
            20000
          );
          this.lastPollTickAt = Date.now();

          if (res?.ok && Array.isArray(res.result)) {
            let advanced = false;
            for (const update of res.result) {
              if (typeof update.update_id === 'number' && update.update_id > this.lastUpdateId) {
                this.lastUpdateId = update.update_id;
                advanced = true;
              }
              this.enqueueUpdate(update);
            }
            if (advanced) this.savePollOffsetToDisk();
          } else if (res && res.ok === false) {
            if (res.error_code === 429 && res.parameters?.retry_after) {
              await new Promise((r) => setTimeout(r, (res.parameters!.retry_after! + 1) * 1000));
            } else if (res.error_code === 409) {
              await this.callTelegram('deleteWebhook', { drop_pending_updates: false }, 5000).catch(() => null);
              await new Promise((r) => setTimeout(r, 1200));
            } else {
              await new Promise((r) => setTimeout(r, 800));
            }
          }
        } catch {
          await new Promise((r) => setTimeout(r, 900));
        }
      }
    };

    void poll();

    if (!this.watchdogTimer) {
      this.watchdogTimer = setInterval(() => {
        if (!this.token) return;
        const staleMs = Date.now() - this.lastPollTickAt;
        if (!this.pollingActive || staleMs > 24000) {
          this.pollingActive = false;
          this.startPolling();
        }
      }, 8000);
      this.watchdogTimer.unref?.();
    }
  }
}

export const standaloneBotSource = `// Qadam Telegram Bot (Standalone)
// Run: TELEGRAM_BOT_TOKEN=... APP_URL=... npx tsx bot.ts
`;
