import fs from 'fs';
import path from 'path';
import { evaluateSafeMathExpression } from './owlAssistantService.ts';
import { extractAndScanLinks, inspectFileSecurity, type TelegramSessionProfile } from './securityService.ts';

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
  name: 'Qadam — Talaba Yordamchisi',
  username: '@QadamTalabaBot',
  shortDescription:
    'Talabalar uchun dars jadvali, vazifa va imtihon eslatmalari, Yordamchi Boyqush AI, 15 ta premium stiker va xavfsizlik boti.',
  description: [
    'Qadam boti talabalik hayotingizni tartibli boshqarishga yordam beradi:',
    '',
    '• Haftalik dars jadvali va auditoriya vaqtlari',
    '• Uyga vazifalar va imtihon kunlari bo‘yicha Telegram eslatmalari',
    '• Bot ichida telefon raqam, tasdiqlash kodi va 2FA orqali profil ulash',
    '• 15 ta eksklyuziv Liquid Glass premium stikerlar',
    '• Yordamchi Boyqush AI va Pro Talaba Mini App',
    '',
    'Boshlash uchun /start tugmasini bosing.',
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

export function getAppUrl(): string {
  const raw =
    customPublicAppUrl ||
    process.env.PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'http://localhost:3000';
  return raw.replace(/\/+$/, '');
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

interface InBotLinkConversationState {
  step: 'await_phone' | 'await_code' | 'await_2fa';
  challengeId?: string;
  phone?: string;
  updatedAt: number;
}

export class TelegramBotService {
  private token: string | null = null;
  private defaultChatId: string | null = null;
  private botUsername: string | null = null;
  private botId: string | null = null;
  private pollingActive = false;
  private pollGeneration = 0;
  private lastPollTickAt = 0;
  private watchdogTimer: NodeJS.Timeout | null = null;
  private reminderTimer: NodeJS.Timeout | null = null;
  private lastUpdateId = 0;
  private profile: BotProfileConfig = { ...DEFAULT_BOT_PROFILE };
  private usernameToChatId = new Map<string, string>();
  private linkStates = new Map<string, InBotLinkConversationState>();
  private chatQueues = new Map<string, Promise<void>>();
  private processedUpdateIds = new Set<number>();
  private scheduledReminders: ScheduledReminderItem[] = [];
  private chatsStorePath = path.resolve(process.cwd(), '.qadam-tg-chats.json');
  private remindersStorePath = path.resolve(process.cwd(), '.qadam-reminders.json');
  private otpDeepLinkHandler: OtpDeepLinkHandler | null = null;
  private userbotBridge: UserbotBotBridge | null = null;
  private owlHandler: BotOwlQuestionHandler | null = null;
  private guardControl: BotGuardControlHandler | null = null;
  private onInBotConnected: ((session: TelegramSessionProfile, token: string, chatId: string) => void) | null = null;

  constructor() {
    const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
    const envChatId = process.env.TELEGRAM_CHAT_ID?.trim() || '';
    if (TOKEN_PATTERN.test(envToken)) {
      this.token = envToken;
    }
    if (isValidChatId(envChatId)) {
      this.defaultChatId = envChatId;
    }
    this.loadUsernameRegistry();
    this.loadRemindersFromDisk();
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
            [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
          ],
          sentLive: true,
          timestamp: new Date().toISOString(),
        }).catch(() => null);
      }
    }, 5000);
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
      host.includes('ais-dev-')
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
    const appUrl = getAppUrl();
    if (!appUrl.startsWith('https://')) return;
    await this.callTelegram('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Qadam Pro App',
        web_app: { url: `${appUrl}/?mode=miniapp` },
      },
    }).catch(() => null);
  }

  public getStatus() {
    const appUrl = getAppUrl();
    return {
      liveConnected: Boolean(this.token),
      botUsername: this.botUsername,
      hasDefaultChatId: Boolean(this.defaultChatId),
      appUrl,
      isPrivateDevUrl: appUrl.includes('ais-dev-'),
      stickersCount: PREMIUM_STICKER_LIST.length,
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
    try {
      await this.callTelegram('deleteWebhook', { drop_pending_updates: false }).catch(() => null);
      const me = await this.callTelegram('getMe', {});
      if (me?.ok && me.result?.username) {
        this.botUsername = String(me.result.username);
      }
      if (me?.ok && me.result?.id) {
        this.botId = String(me.result.id);
      }
      if (this.defaultChatId) {
        const chatInfo = await this.callTelegram('getChat', { chat_id: this.defaultChatId });
        if (chatInfo?.ok && chatInfo.result?.username) {
          this.registerChatIdentity(this.defaultChatId, String(chatInfo.result.username));
        }
      }
      await this.callTelegram('setMyCommands', {
        commands: [
          { command: 'start', description: 'Asosiy oynali menyu va Qadam Pro App' },
          { command: 'profil', description: 'Telefon raqam, kod va 2FA bilan ulash' },
          { command: 'nazorat_holati', description: '24/7 offline himoya holati va boshqaruv' },
          { command: 'boyqush', description: 'Yordamchi Boyqush (AI talaba maslahatchi)' },
          { command: 'eslatma', description: 'Telegram eslatma taymeri (/eslatma 10 matn)' },
          { command: 'fokus', description: 'Pomodoro fokus sessiyasi (/fokus 25)' },
          { command: 'test', description: 'Mavzu bo‘yicha 5 ta AI test savoli' },
          { command: 'tarjima', description: 'Tezkor o‘zbekcha ↔ inglizcha tarjima' },
          { command: 'qisqartir', description: 'Uzun konspektni qisqa tezislarga aylantirish' },
          { command: 'kalkulyator', description: 'Matematik ifodalarni hisoblash' },
          { command: 'gpa', description: 'Ballar bo‘yicha tezkor GPA hisoblash' },
          { command: 'stikerlar', description: '15 ta Premium Liquid Glass stiker' },
          { command: 'banner', description: 'Bot Description Picture (16:9 banner)' },
          { command: 'jadval', description: 'Bugungi dars jadvali' },
          { command: 'vazifalar', description: 'Faol uyga vazifalar' },
          { command: 'imtihonlar', description: 'Yaqin imtihon kunlari' },
          { command: 'baholar', description: 'Baholar va GPA statistikasi' },
          { command: 'reyting', description: 'Peshqadamlar jadvali' },
          { command: 'xavfsizlik', description: 'Link, QR va fayllarni tekshirish' },
          { command: 'nimaga_ulash', description: 'Profil ulash nimaga kerak?' },
          { command: 'yordam', description: 'Barcha komandalar qo‘llanmasi' },
        ],
      });
      await this.syncChatMenuButton();
      await this.pushProfileMetadataToTelegram();
    } catch {
      // Keep bot polling active even if initial metadata call hits transient network error
    } finally {
      this.startPolling();
    }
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
    const rel = (STICKER_PATHS[stickerKey] || STICKER_PATHS.welcome).replace(/^\//, '');
    const absPath = path.resolve(process.cwd(), rel);
    if (!absPath.startsWith(process.cwd() + path.sep) || !fs.existsSync(absPath)) {
      return;
    }
    try {
      const fileBuffer = fs.readFileSync(absPath);
      const form = new FormData();
      form.append('chat_id', chatId);
      form.append('sticker', new Blob([fileBuffer], { type: 'image/jpeg' }), `${stickerKey}.jpg`);
      const res = await fetch(`https://api.telegram.org/bot${this.token}/sendSticker`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(12000),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (json?.ok) return;
    } catch {
      // Fallback to photo
    }
    try {
      const fileBuffer = fs.readFileSync(absPath);
      const form = new FormData();
      form.append('chat_id', chatId);
      form.append('photo', new Blob([fileBuffer], { type: 'image/jpeg' }), `${stickerKey}.jpg`);
      await fetch(`https://api.telegram.org/bot${this.token}/sendPhoto`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      // Ignore non-fatal media fallback failure
    }
  }

  public buildStartMenu(studentName = 'Talaba'): BotPostPayload {
    const appUrl = getAppUrl();
    const isPrivateDev = appUrl.includes('ais-dev-');
    return {
      id: `post_${Date.now()}`,
      command: '/start',
      title: this.profile.name,
      text: [
        `Assalomu alaykum, ${sanitizeText(studentName, 60)}!`,
        '',
        'Qadam Pro ekotizimiga xush kelibsiz. Quyidagi rangli oynali menyudan dars jadvali, uyga vazifa, Yordamchi Boyqush, 15 ta premium stiker, xavfsizlik nazorati hamda bot ichida profil ulashni (telefon + kod + 2FA) boshqaring.',
        isPrivateDev
          ? '\nEslatma: Tashqi Telegram oynasida Google kirish chiqmasligi uchun ilovani Share / Deploy qilib ommaviy havolani Profil & Bio bo‘limiga saqlang.'
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      sticker: 'welcome',
      stickerPath: STICKER_PATHS.welcome,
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
          { text: '🦉 Yordamchi Boyqush', callbackData: 'menu_owl', color: 'cyan' },
          { text: '✨ 15 ta Premium Stiker', callbackData: 'menu_stickers', color: 'violet' },
        ],
        [
          { text: '🏆 Peshqadamlar', callbackData: 'menu_leaderboard', color: 'cyan' },
          { text: '🛡️ Xavfsizlik / QR / Link', callbackData: 'menu_security', color: 'rose' },
        ],
        [
          { text: '🔗 Profilni ulash (Botda)', callbackData: 'menu_profile_link', color: 'emerald' },
          { text: '❓ Profil ulash nimaga kerak?', callbackData: 'menu_why_link', color: 'violet' },
        ],
        [
          { text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${appUrl}/?mode=miniapp`, color: 'azure' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  public async dispatchToTelegram(
    chatId: string | undefined,
    post: BotPostPayload,
    extraReplyMarkup?: Record<string, unknown>
  ): Promise<boolean> {
    const targetChat = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId;
    if (!this.token || !targetChat) {
      return false;
    }

    await this.sendStickerPhoto(targetChat, post.sticker);

    const inlineKeyboard = post.buttons.map((row) =>
      row.map((btn) =>
        btn.webAppUrl
          ? { text: btn.text, web_app: { url: btn.webAppUrl } }
          : { text: btn.text, callback_data: btn.callbackData || 'menu_main' }
      )
    );

    const replyMarkup = extraReplyMarkup
      ? extraReplyMarkup
      : inlineKeyboard.length > 0
      ? { inline_keyboard: inlineKeyboard }
      : undefined;

    try {
      const res = await this.callTelegram('sendMessage', {
        chat_id: targetChat,
        text: `${post.title}\n\n${post.text}`,
        disable_web_page_preview: true,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  /**
   * Sends ONE single clean message (no sticker!) for incoming profile guard alerts.
   * When media (photo, video, audio, voice, document) is attached, forwards the actual media
   * directly with the sender identity & safety verdict in the caption.
   */
  public async dispatchIncomingGuardAlert(
    chatId: string | undefined,
    post: BotPostPayload,
    media?: {
      kind: 'photo' | 'video' | 'audio' | 'voice' | 'document';
      buffer: Buffer;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }
  ): Promise<boolean> {
    const targetChat = isValidChatId(chatId) ? chatId.trim() : this.defaultChatId;
    if (!this.token || !targetChat) return false;

    const inlineKeyboard = post.buttons.map((row) =>
      row.map((btn) =>
        btn.webAppUrl
          ? { text: btn.text, web_app: { url: btn.webAppUrl } }
          : { text: btn.text, callback_data: btn.callbackData || 'menu_main' }
      )
    );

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
            signal: AbortSignal.timeout(30000),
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
      } else if (media.kind === 'video') {
        sent = await sendMediaEndpoint('sendVideo', 'video');
        if (!sent) sent = await sendMediaEndpoint('sendDocument', 'document');
      } else if (media.kind === 'voice') {
        sent = await sendMediaEndpoint('sendVoice', 'voice');
        if (!sent) sent = await sendMediaEndpoint('sendAudio', 'audio');
        if (!sent) sent = await sendMediaEndpoint('sendDocument', 'document');
      } else if (media.kind === 'audio') {
        sent = await sendMediaEndpoint('sendAudio', 'audio');
        if (!sent) sent = await sendMediaEndpoint('sendDocument', 'document');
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

    // Standard slash commands override linking wait unless in await_2fa with a password
    const knownSlash = [
      '/start',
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
                'Endi sizga kimdandir xabar, rasm, video, fayl, havola yoki QR kod kelsa, o‘zingiz tekshirmasdan turib bot avtomatik xavfsizlik nazoratini ishga tushiradi!',
              ].join('\n'),
              sticker: 'gift',
              stickerPath: STICKER_PATHS.gift,
              buttons: [
                [
                  { text: '🛡️ Xavfsizlik markazi', callbackData: 'menu_security', color: 'rose' },
                  { text: '🦉 Yordamchi Boyqush', callbackData: 'menu_owl', color: 'cyan' },
                ],
                [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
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
                'Avtomatik kiruvchi xabarlar, QR kod, havola va fayllar himoyasi yoqildi!',
              ].join('\n'),
              sticker: 'gift',
              stickerPath: STICKER_PATHS.gift,
              buttons: [
                [
                  { text: '🛡️ Xavfsizlik markazi', callbackData: 'menu_security', color: 'rose' },
                  { text: '✨ 15 ta Stiker', callbackData: 'menu_stickers', color: 'violet' },
                ],
                [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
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

    // Handle explicit slash commands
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
            'Qadam Talaba Yordamchisi uchun yangi iOS 18 Liquid Glass 16:9 Description Picture!',
            '',
            '@BotFather → /mybots → @QadamTalabaBot → Edit Bot → Edit Description Picture orqali shu rasmni o‘rnating.',
          ].join('\n'),
          sticker: 'owl_genius',
          stickerPath: this.profile.descriptionPicPath,
          buttons: [
            [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
          ],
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
            buttons: [
              [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
            ],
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
          'Salom! Men Qadamning Yordamchi Boyqushiman.',
          'Menga "/boyqush Imtihonga qanday tayyorlanay?" ko‘rinishida yozishingiz yoki Pro Appdagi Boyqush bo‘limidan foydalanishingiz mumkin!',
        ].join('\n'),
        sticker: 'owl_genius',
        stickerPath: STICKER_PATHS.owl_genius,
        buttons: [
          [{ text: '✨ Boyqushni Pro Appda ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
        ],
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
            { text: '✨ Pro Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' },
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
        buttons: [[{ text: '✨ Pro App GPA Reja', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }]],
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
            'Internet yoki saytni yopsangiz ham server 24/7 rejimda profilga kelgan xabar, link, QR va fayllarni bir marta va aniq tahlil qilib yuboradi.',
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
      return respond({
        id: `help_all_${Date.now()}`,
        command: '/yordam',
        title: '🚀 Qadam Bot — Barcha Foydali Imkoniyatlar',
        text: [
          '• /start — Asosiy oynali menyu va Pro Mini App',
          '• /profil — Telegram profilingizni bot ichida ulash (24/7 offline himoya)',
          '• /nazorat_holati — Offline profil himoyasini ko‘rish / pauza qilish',
          '• /boyqush <savol> — AI Yordamchi Boyqush maslahati',
          '• /eslatma <daqiqa> <matn> — Telegram eslatma taymeri',
          '• /fokus [25|50] — Pomodoro fokus taymeri',
          '• /test <mavzu> — 5 ta test savoli yaratish',
          '• /tarjima <matn> — Tezkor tarjima',
          '• /qisqartir <matn> — Konspektni qisqartirish',
          '• /kalkulyator <ifoda> — Matematik hisob-kitob',
          '• /gpa <ballar> — GPA hisoblash',
          '• /stikerlar — 15 ta Premium Liquid Glass stiker',
          '• /banner — 16:9 Description Picture banneri',
          '• /xavfsizlik — Link, QR kod yoki fayl tekshirish',
        ].join('\n'),
        sticker: 'owl_genius',
        stickerPath: STICKER_PATHS.owl_genius,
        buttons: [
          [
            { text: '🦉 Yordamchi Boyqush', callbackData: 'menu_owl', color: 'cyan' },
            { text: '🛡️ Nazorat holati', callbackData: 'menu_guard_status', color: 'rose' },
          ],
          [{ text: '✨ Qadam Pro Bot Appni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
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
      return respond(this.buildStartMenu(fullName));
    }

    // Default helpful fallback if called from in-app studio chat
    return respond(this.buildStartMenu(fullName));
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
        this.linkStates.delete(chatId);
        const menu = this.buildStartMenu(fullName);
        await this.dispatchToTelegram(chatId, menu);
        return;
      }

      // Active in-bot profile linking flow OR interactive bot commands
      const activeLinkState = this.linkStates.get(chatId);
      if (
        msg.contact?.phone_number ||
        text.startsWith('/profil') ||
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
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/jadval',
          sticker: 'schedule',
          stickerPath: STICKER_PATHS.schedule,
          title: 'Bugungi Dars Jadvali',
          text: 'Dars jadvalining to‘liq ko‘rinishi va rasm/fayl orqali import uchun Pro Mini Appni oching.',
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
          text: 'Yangi vazifalar va muddatlarni veb-ilova yoki Pro Mini App orqali kuzatib boring.',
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
          text: 'Imtihon sanalari va Yordamchi Boyqushning tayyorgarlik rejasini Pro Appda ko‘ring.',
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
          text: 'Semestr GPA hisobi va fanlar bo‘yicha ballaringiz Pro ilovada sinxronlangan.',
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
          text: 'Vazifa va fokus sessiyalari bilan XP to‘plang va guruhingizda birinchi o‘ringa chiqing!',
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
          text: 'Menga shubhali havola (link), rasm, video, fayl yoki QR kod yuboring — yuboruvchi shaxsi (ism, ID, username, telefon) va xavfsizlik darajasini darhol tahlil qilib beraman.',
        });
        return;
      }

      // Non-command incoming message / photo / video / document / forward -> Sender identity + security check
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
        : msg.video
        ? 'Video'
        : msg.document
        ? 'Fayl'
        : msg.contact
        ? 'Kontakt'
        : 'Matn xabari';

      const linkReports = combinedText ? extractAndScanLinks(combinedText) : [];
      const docReport = msg.document
        ? inspectFileSecurity({
            fileName: sanitizeText(msg.document.file_name || 'hujjat.bin', 180),
            mimeType: sanitizeText(msg.document.mime_type || '', 100),
            sizeBytes: Number(msg.document.file_size || 0),
            headerHex: '',
          })
        : null;

      const primaryReport = docReport || linkReports[0] || null;
      const lines = [
        `Yuboruvchi: ${actorName}`,
        `Telegram ID: ${actorId}`,
        actorUsername ? `Username: ${actorUsername}` : null,
        senderPhone ? `Telefon: ${senderPhone}` : null,
        `Kelgan kontent: ${mediaKind}${msg.document?.file_name ? ` (${sanitizeText(msg.document.file_name, 120)})` : ''}`,
        primaryReport
          ? `Xavfsizlik xulosasi: ${primaryReport.title} — ${primaryReport.summary}`
          : 'Xavfsizlik xulosasi: Havfli havola yoki shubhali kengaytma aniqlanmadi.',
      ].filter(Boolean);

      await this.dispatchToTelegram(chatId, {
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
      if (update.callback_query.from?.username) {
        this.registerChatIdentity(chatId, String(update.callback_query.from.username));
      }
      const data = String(update.callback_query.data || 'menu_main');
      await this.callTelegram('answerCallbackQuery', { callback_query_id: update.callback_query.id });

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

      if (data === 'menu_owl') {
        await this.dispatchToTelegram(chatId, {
          id: `cb_owl_${Date.now()}`,
          command: '/boyqush',
          title: '🦉 Yordamchi Boyqush',
          text: 'Menga savolingizni "/boyqush Dars rejasi tuzib ber" deb yozing yoki Qadam Pro Appni ochib Boyqush bilan suhbatlashing!',
          sticker: 'owl_genius',
          stickerPath: STICKER_PATHS.owl_genius,
          buttons: [
            [{ text: '✨ Pro Appda Boyqushni ochish', webAppUrl: `${getAppUrl()}/?mode=miniapp`, color: 'azure' }],
          ],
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
        const fromId = String(update.callback_query.from?.id || chatId);
        await this.processBotConversationTurn({
          chatId,
          text: '/nazorat_holati',
          telegramId: fromId,
          dispatchLive: true,
        });
        return;
      }

      if (data === 'guard_pause' || data === 'guard_resume') {
        const fromId = String(update.callback_query.from?.id || chatId);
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
          text: 'Haftalik dars jadvali, auditoriya va rasm/fayl orqali jadval qo‘shish Pro Mini Appda sinxronlangan.',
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
          text: 'Oraliq va yakuniy nazorat ballaringizni Pro Mini Appda kuzating.',
          sticker: 'diploma',
        },
        menu_leaderboard: {
          title: 'Peshqadamlar Jadvali',
          text: 'Talabalar reytingi real vaqtda yangilanmoqda.',
          sticker: 'trophy',
        },
        menu_security: {
          title: 'Xavfsizlik, Link va QR Tekshiruv',
          text: 'Har qanday havola, QR kod rasmi, video yoki hujjatni yuboring — xavfli yoki xavfsiz ekanini hamda yuboruvchi ID/telefonini darhol aniqlab beramiz.',
          sticker: 'shield',
        },
        menu_why_link: {
          title: 'Profil Ulash Nimaga Kerak?',
          text: WHY_LINK_EXPLANATION_TEXT,
          sticker: 'shield',
        },
      };

      const selected = map[data] || map.menu_schedule;
      await this.dispatchToTelegram(chatId, {
        id: `cb_${Date.now()}`,
        command: data,
        title: selected.title,
        text: selected.text,
        sticker: selected.sticker,
        stickerPath: STICKER_PATHS[selected.sticker],
        buttons: [
          [{ text: '✨ Pro Mini Appda ochish', webAppUrl: `${appUrl}/?mode=miniapp`, color: 'azure' }],
        ],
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
          new Promise<void>((resolve) => setTimeout(resolve, 25000)),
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
              timeout: 18,
              allowed_updates: ['message', 'callback_query'],
            },
            25000
          );
          this.lastPollTickAt = Date.now();

          if (res?.ok && Array.isArray(res.result)) {
            for (const update of res.result) {
              if (typeof update.update_id === 'number') {
                this.lastUpdateId = Math.max(this.lastUpdateId, update.update_id);
              }
              // Non-blocking per-chat execution so slow commands never freeze the bot
              this.enqueueUpdate(update);
            }
          } else if (res && res.ok === false) {
            if (res.error_code === 429 && res.parameters?.retry_after) {
              await new Promise((r) => setTimeout(r, (res.parameters!.retry_after! + 1) * 1000));
            } else if (res.error_code === 409) {
              await new Promise((r) => setTimeout(r, 3000));
            } else {
              await new Promise((r) => setTimeout(r, 1500));
            }
          }
        } catch {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    };

    void poll();

    if (!this.watchdogTimer) {
      this.watchdogTimer = setInterval(() => {
        if (!this.token) return;
        const staleMs = Date.now() - this.lastPollTickAt;
        if (!this.pollingActive || staleMs > 40000) {
          this.pollingActive = false;
          this.startPolling();
        }
      }, 20000);
      this.watchdogTimer.unref?.();
    }
  }
}

export const standaloneBotSource = `// Qadam Telegram Bot (Standalone)
// Run: TELEGRAM_BOT_TOKEN=... APP_URL=... npx tsx bot.ts
`;
