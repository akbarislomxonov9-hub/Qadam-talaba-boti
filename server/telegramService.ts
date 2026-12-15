import fs from 'fs';
import path from 'path';
import { extractAndScanLinks, inspectFileSecurity } from './securityService.ts';

export type BotStickerKey =
  | 'welcome'
  | 'homework'
  | 'trophy'
  | 'shield'
  | 'schedule'
  | 'diploma';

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

const TOKEN_PATTERN = /^\d{6,14}:[A-Za-z0-9_-]{20,80}$/;
const CHAT_ID_PATTERN = /^-?\d{5,20}$/;

export const STICKER_PATHS: Record<BotStickerKey, string> = {
  welcome: '/src/assets/images/sticker_welcome_owl_1797325647498.jpg',
  homework: '/src/assets/images/sticker_homework_rocket_1797325648036.jpg',
  trophy: '/src/assets/images/sticker_trophy_crown_1797325647298.jpg',
  shield: '/src/assets/images/sticker_shield_guard_1797327761167.jpg',
  schedule: '/src/assets/images/sticker_schedule_clock_1797327761272.jpg',
  diploma: '/src/assets/images/sticker_diploma_star_1797327760159.jpg',
};

export const WHY_LINK_EXPLANATION_TEXT = [
  'Telegram profilingizni ulash sizga quyidagi avtomatik imkoniyatlarni beradi:',
  '',
  '1. Avtomatik Xavfsizlik Nazorati — sizga kimdandir xabar, rasm, video, fayl yoki QR kod kelsa, o‘zingiz tekshirib o‘tirmasdan bot darhol tahlil qiladi va xabar beradi.',
  '2. Yuboruvchi Shaxsini Ko‘rsatish — kelgan xabar egasining ismi, Telegram ID raqami, @username’i va telefon raqami (ochiq bo‘lsa) botga chiqariladi.',
  '3. Link va QR Himoyasi — fishing havolalar, soxta domenlar va .apk/.exe niqoblangan fayllar darhol aniqlanadi.',
  '4. Oson Ulanish — API kalitlar bot egasi tomonidan bir marta sozlangan, siz faqat telefon raqam, Telegram kod va agar yoqilgan bo‘lsa 2-bosqichli parolni kiritasiz.',
].join('\n');

export const DEFAULT_BOT_PROFILE: BotProfileConfig = {
  name: 'Qadam — Talaba Yordamchisi',
  username: '@QadamTalabaBot',
  shortDescription:
    'Talabalar uchun dars jadvali, uyga vazifa va imtihon eslatmalari, baholar nazorati va peshqadamlar boti.',
  description: [
    'Qadam boti talabalik hayotingizni tartibli boshqarishga yordam beradi:',
    '',
    '• Haftalik dars jadvali va auditoriya vaqtlari',
    '• Uyga vazifalar va imtihon kunlari bo‘yicha Telegram eslatmalari',
    '• Baholar va semestr GPA statistikasi',
    '• XP yig‘ish va peshqadamlar jadvalida bellashuv',
    '• iOS 18 Liquid Glass uslubidagi Qadam Mini App',
    '',
    'Boshlash uchun /start tugmasini bosing.',
  ].join('\n'),
  avatarPath: '/src/assets/images/bot_profile_avatar_1797326519784.jpg',
  descriptionPicPath: '/src/assets/images/bot_description_banner_1797326520191.jpg',
};

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

export function isValidChatId(chatId: unknown): chatId is string {
  return typeof chatId === 'string' && CHAT_ID_PATTERN.test(chatId.trim());
}

let customPublicAppUrl: string | null = null;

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

export class TelegramBotService {
  private token: string | null = null;
  private defaultChatId: string | null = null;
  private botUsername: string | null = null;
  private pollingActive = false;
  private lastUpdateId = 0;
  private profile: BotProfileConfig = { ...DEFAULT_BOT_PROFILE };
  private usernameToChatId = new Map<string, string>();
  private chatsStorePath = path.resolve(process.cwd(), '.qadam-tg-chats.json');
  private otpDeepLinkHandler: OtpDeepLinkHandler | null = null;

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
    if (customPublicAppUrl || !hostHeader) return;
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
      customPublicAppUrl = `https://${host}`;
    }
  }

  public setCustomAppUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return false;
      customPublicAppUrl = parsed.origin;
      return true;
    } catch {
      return false;
    }
  }

  public getStatus() {
    const appUrl = getAppUrl();
    return {
      liveConnected: Boolean(this.token),
      botUsername: this.botUsername,
      hasDefaultChatId: Boolean(this.defaultChatId),
      appUrl,
      isPrivateDevUrl: appUrl.includes('ais-dev-'),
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
    if (!this.token) return;
    try {
      const me = await this.callTelegram('getMe', {});
      if (me?.ok && me.result?.username) {
        this.botUsername = String(me.result.username);
      }
      if (this.defaultChatId) {
        const chatInfo = await this.callTelegram('getChat', { chat_id: this.defaultChatId });
        if (chatInfo?.ok && chatInfo.result?.username) {
          this.registerChatIdentity(this.defaultChatId, String(chatInfo.result.username));
        }
      }
      await this.callTelegram('setMyCommands', {
        commands: [
          { command: 'start', description: 'Asosiy oynali menyu va Mini App' },
          { command: 'jadval', description: 'Bugungi dars jadvali' },
          { command: 'vazifalar', description: 'Faol uyga vazifalar' },
          { command: 'imtihonlar', description: 'Yaqin imtihon kunlari' },
          { command: 'baholar', description: 'Baholar va GPA statistikasi' },
          { command: 'reyting', description: 'Peshqadamlar jadvali' },
          { command: 'xavfsizlik', description: 'Link, QR va fayllarni tekshirish' },
          { command: 'profil', description: 'Profilni telefon va 2FA bilan ulash' },
          { command: 'nimaga_ulash', description: 'Profil ulash nimaga kerak?' },
        ],
      });
      await this.pushProfileMetadataToTelegram();
      this.startPolling();
    } catch {
      this.pollingActive = false;
    }
  }

  private async callTelegram(method: string, body: Record<string, unknown>) {
    if (!this.token) return null;
    const url = `https://api.telegram.org/bot${this.token}/${method}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return response.json() as Promise<{ ok: boolean; result?: any }>;
  }

  private async sendStickerPhoto(chatId: string, stickerKey: BotStickerKey): Promise<void> {
    if (!this.token) return;
    const relativePath = STICKER_PATHS[stickerKey].replace(/^\//, '');
    const absPath = path.resolve(process.cwd(), relativePath);
    if (!absPath.startsWith(process.cwd() + path.sep) || !fs.existsSync(absPath)) {
      return;
    }
    try {
      const fileBuffer = fs.readFileSync(absPath);
      const form = new FormData();
      form.append('chat_id', chatId);
      form.append('sticker', new Blob([fileBuffer], { type: 'image/jpeg' }), `${stickerKey}.jpg`);
      await fetch(`https://api.telegram.org/bot${this.token}/sendSticker`, {
        method: 'POST',
        body: form,
      });
    } catch {
      try {
        const fileBuffer = fs.readFileSync(absPath);
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('photo', new Blob([fileBuffer], { type: 'image/jpeg' }), `${stickerKey}.jpg`);
        await fetch(`https://api.telegram.org/bot${this.token}/sendPhoto`, {
          method: 'POST',
          body: form,
        });
      } catch {
        // Ignore non-fatal media fallback failure
      }
    }
  }

  public buildStartMenu(studentName = 'Talaba'): BotPostPayload {
    const appUrl = getAppUrl();
    return {
      id: `post_${Date.now()}`,
      command: '/start',
      title: this.profile.name,
      text: [
        `Assalomu alaykum, ${sanitizeText(studentName, 60)}!`,
        '',
        'Qadam ekotizimiga xush kelibsiz. Quyidagi rangli oynali menyu orqali dars jadvali, uyga vazifa, imtihonlar, baholar, xavfsizlik nazorati (QR / Link / Fayl) va profil ulashni boshqaring.',
      ].join('\n'),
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
          { text: '🏆 Peshqadamlar', callbackData: 'menu_leaderboard', color: 'cyan' },
          { text: '🛡️ Xavfsizlik / QR / Link', callbackData: 'menu_security', color: 'rose' },
        ],
        [
          { text: '🔗 Profilni ulash (Raqam + 2FA)', callbackData: 'menu_profile_link', color: 'emerald' },
          { text: '❓ Profil ulash nimaga kerak?', callbackData: 'menu_why_link', color: 'violet' },
        ],
        [
          { text: '✨ Qadam Bot Appni ochish', webAppUrl: `${appUrl}/?mode=miniapp`, color: 'azure' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
  }

  public async dispatchToTelegram(chatId: string | undefined, post: BotPostPayload): Promise<boolean> {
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

    const res = await this.callTelegram('sendMessage', {
      chat_id: targetChat,
      text: `${post.title}\n\n${post.text}`,
      reply_markup: { inline_keyboard: inlineKeyboard },
    });

    return Boolean(res?.ok);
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
        const menu = this.buildStartMenu(fullName);
        await this.dispatchToTelegram(chatId, menu);
        return;
      }
      if (text.startsWith('/jadval')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/jadval',
          title: 'Bugungi Dars Jadvali',
          text: 'Dars jadvalining to‘liq ko‘rinishi va rasm/fayl orqali import uchun Mini Appni oching.',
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
          text: 'Yangi vazifalar va muddatlarni veb-ilova yoki Mini App orqali kuzatib boring.',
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
          text: 'Vazifalarni o‘z vaqtida bajarib XP to‘plang va guruhingizda birinchi o‘ringa chiqing!',
        });
        return;
      }
      if (text.startsWith('/xavfsizlik')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/xavfsizlik',
          title: 'Xavfsizlik va Tekshiruv Markazi',
          text: 'Menga shubhali havola (link), rasm, video, fayl yoki QR kod yuboring — yuboruvchi shaxsi (ism, ID, username, telefon) va xavfsizlik darajasini darhol tahlil qilib beraman.',
        });
        return;
      }
      if (text.startsWith('/profil')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/profil',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          title: 'Profilni Ulash (Telefon + Telegram kod + 2FA)',
          text: [
            `Sizning Telegram ma’lumotlaringiz:`,
            `• Ism: ${fullName}`,
            `• Telegram ID: ${senderId}`,
            senderUsername ? `• Username: ${senderUsername}` : '• Username: kiritilmagan',
            '',
            'Sayt yoki Mini Appdagi "Profilni ulash" tugmasini bosib telefon raqamingizga kelgan Telegram kod (va agar yoqilgan bo‘lsa 2-bosqichli parol) orqali avtomatik himoyani yoqing.',
          ].join('\n'),
        });
        return;
      }
      if (text.startsWith('/nimaga_ulash')) {
        await this.dispatchToTelegram(chatId, {
          ...this.buildStartMenu(fullName),
          command: '/nimaga_ulash',
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          title: 'Profil Ulash Nimaga Kerak?',
          text: WHY_LINK_EXPLANATION_TEXT,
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
        sticker: primaryReport?.verdict === 'dangerous' ? 'homework' : 'welcome',
        stickerPath:
          primaryReport?.verdict === 'dangerous' ? STICKER_PATHS.homework : STICKER_PATHS.welcome,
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

      const appUrl = getAppUrl();
      const map: Record<string, { title: string; text: string; sticker: BotStickerKey }> = {
        menu_schedule: {
          title: 'Dars Jadvali',
          text: 'Haftalik dars jadvali, auditoriya va rasm/fayl orqali jadval qo‘shish Mini Appda sinxronlangan.',
          sticker: 'welcome',
        },
        menu_homeworks: {
          title: 'Uyga Vazifalar',
          text: 'Faol vazifalar va deadline eslatmalari har kuni Telegram orqali yuboriladi.',
          sticker: 'homework',
        },
        menu_exams: {
          title: 'Imtihon Kunlari',
          text: 'Yaqinlashayotgan imtihonlar sanasi, vaqti va auditoriyasi nazorat ostida.',
          sticker: 'welcome',
        },
        menu_grades: {
          title: 'Baholar va GPA',
          text: 'Oraliq va yakuniy nazorat ballaringizni Mini Appda kuzating.',
          sticker: 'trophy',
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
        menu_profile_link: {
          title: 'Profilni Ulash (Telefon + Kod + 2FA)',
          text: 'Qadam ilovasida telefon raqamingizni kiriting, Telegramingizga kelgan kodni va agar yoqilgan bo‘lsa 2-bosqichli parolingizni tasdiqlang.',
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
          [{ text: 'Mini Appda ochish', webAppUrl: `${appUrl}/?mode=miniapp`, color: 'azure' }],
        ],
        sentLive: true,
        timestamp: new Date().toISOString(),
      });
    }
  }

  private startPolling(): void {
    if (this.pollingActive || !this.token) return;
    this.pollingActive = true;

    const poll = async () => {
      while (this.pollingActive && this.token) {
        try {
          const res = await this.callTelegram('getUpdates', {
            offset: this.lastUpdateId + 1,
            timeout: 20,
          });
          if (res?.ok && Array.isArray(res.result)) {
            for (const update of res.result) {
              if (typeof update.update_id === 'number') {
                this.lastUpdateId = Math.max(this.lastUpdateId, update.update_id);
              }
              await this.handleIncomingUpdate(update);
            }
          }
        } catch {
          await new Promise((r) => setTimeout(r, 4000));
        }
      }
    };

    void poll();
  }
}

export const standaloneBotSource = `// Qadam Telegram Bot (Standalone Node.js / TypeScript)
// Ishga tushirish: TELEGRAM_BOT_TOKEN=... APP_URL=... npx tsx bot.ts

import 'dotenv/config';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const APP_URL = process.env.APP_URL || 'https://your-qadam-domain.com';

if (!BOT_TOKEN) {
  throw new Error('TELEGRAM_BOT_TOKEN muhit o‘zgaruvchisini kiriting');
}

const API = \`https://api.telegram.org/bot\${BOT_TOKEN}\`;

const BOT_PROFILE = {
  name: 'Qadam — Talaba Yordamchisi',
  shortDescription:
    'Talabalar uchun dars jadvali, uyga vazifa va imtihon eslatmalari, baholar nazorati va peshqadamlar boti.',
  description: [
    'Qadam boti talabalik hayotingizni tartibli boshqarishga yordam beradi:',
    '',
    '• Haftalik dars jadvali va auditoriya vaqtlari',
    '• Uyga vazifalar va imtihon kunlari bo‘yicha Telegram eslatmalari',
    '• Baholar va semestr GPA statistikasi',
    '• XP yig‘ish va peshqadamlar jadvalida bellashuv',
    '• iOS 18 Liquid Glass uslubidagi Qadam Mini App',
  ].join('\\n'),
};

async function tg(method: string, body: Record<string, unknown>) {
  const res = await fetch(\`\${API}/\${method}\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function setupBotProfile() {
  await tg('setMyName', { name: BOT_PROFILE.name });
  await tg('setMyShortDescription', { short_description: BOT_PROFILE.shortDescription });
  await tg('setMyDescription', { description: BOT_PROFILE.description });
  await tg('setMyCommands', {
    commands: [
      { command: 'start', description: 'Asosiy oynali menyu va Mini App' },
      { command: 'jadval', description: 'Bugungi dars jadvali' },
      { command: 'vazifalar', description: 'Faol uyga vazifalar' },
      { command: 'imtihonlar', description: 'Yaqin imtihon kunlari' },
      { command: 'baholar', description: 'Baholar va GPA statistikasi' },
      { command: 'reyting', description: 'Peshqadamlar jadvali' },
    ],
  });
  // Eslatma: Bot Pic (avatar) va Description Pic (640x360) @BotFather orqali /setuserpic va /setdescription -> Picture orqali yuklanadi.
}

async function sendStartMenu(chatId: number, firstName: string) {
  // 1. Premium stiker yuborish
  await tg('sendSticker', {
    chat_id: chatId,
    sticker: 'CAACAgIAAxkBAAEB...', // O'zingizning Telegram stiker file_id ingiz
  }).catch(() => null);

  // 2. Oynali (Inline) menyu bilan post yuborish
  await tg('sendMessage', {
    chat_id: chatId,
    text: \`Assalomu alaykum, \${firstName}!\\n\\nQadam talabalar yordamchisi ishga tushdi. Quyidagi menyudan kerakli bo‘limni tanlang:\`,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '📅 Dars jadvali', callback_data: 'schedule' },
          { text: '📚 Uyga vazifalar', callback_data: 'homeworks' },
        ],
        [
          { text: '📝 Imtihon kunlari', callback_data: 'exams' },
          { text: '📊 Baholarim', callback_data: 'grades' },
        ],
        [{ text: '🏆 Peshqadamlar jadvali', callback_data: 'leaderboard' }],
        [{ text: '✨ Qadam Mini Appni ochish', web_app: { url: \`\${APP_URL}/?mode=miniapp\` } }],
      ],
    },
  });
}

let offset = 0;
async function poll() {
  await setupBotProfile();
  while (true) {
    const data = (await tg('getUpdates', { offset, timeout: 25 })) as any;
    if (data?.ok && Array.isArray(data.result)) {
      for (const upd of data.result) {
        offset = upd.update_id + 1;
        if (upd.message?.text?.startsWith('/start')) {
          await sendStartMenu(upd.message.chat.id, upd.message.from?.first_name || 'Talaba');
        }
      }
    }
  }
}

void poll();
`;
