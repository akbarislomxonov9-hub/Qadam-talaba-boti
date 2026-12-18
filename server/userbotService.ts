import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { Api, TelegramClient } from 'telegram';
import { NewMessage, type NewMessageEvent } from 'telegram/events/index.js';
import { StringSession } from 'telegram/sessions/index.js';
import {
  analyzeUrlSecurity,
  extractAndScanLinks,
  inspectFileSecurity,
  signSessionToken,
  type SecurityScanReport,
  type TelegramSessionProfile,
} from './securityService.ts';
import {
  STICKER_PATHS,
  type BotPostPayload,
} from './telegramService.ts';

interface PendingUserbotAuth {
  client: TelegramClient;
  phone: string;
  phoneCodeHash: string;
  displayName?: string;
  groupName: string;
  createdAt: number;
}

interface ActiveUserbotSession {
  client: TelegramClient;
  session: TelegramSessionProfile;
  monitoredCount: number;
  guardPaused: boolean;
  connectedAt: string;
}

interface PersistedUserbotRecord {
  id: string;
  encryptedSession: string;
  session: TelegramSessionProfile;
  guardPaused?: boolean;
  updatedAt: string;
}

export interface IncomingMediaAttachment {
  kind: 'photo' | 'video' | 'videoNote' | 'audio' | 'voice' | 'document';
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AutoBotAlertEvent {
  post: BotPostPayload;
  report: SecurityScanReport | null;
  media?: IncomingMediaAttachment;
  senderGuard: {
    fullName: string;
    telegramId: string;
    username?: string;
    phone?: string;
    contentType: 'matn' | 'rasm' | 'video' | 'audio' | 'fayl' | 'qr';
    previewText?: string;
    fileName?: string;
  };
  targetTelegramId?: string;
}

const PHONE_E164_REGEX = /^\+\d{9,15}$/;
const SESSIONS_STORE_PATH = path.resolve(process.cwd(), '.qadam-userbot-sessions.json');
const SECRET_KEY_PATH = path.resolve(process.cwd(), '.qadam-secret.key');

const pendingAuths = new Map<string, PendingUserbotAuth>();
const activeUserbots = new Map<string, ActiveUserbotSession>();
const seenMessageKeys = new Map<string, number>();

function getStableEncryptionKey(): Buffer {
  const envSecret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.TELEGRAM_API_HASH?.trim() ||
    '';
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(`qadam_ub:${envSecret}`).digest();
  }
  try {
    if (fs.existsSync(SECRET_KEY_PATH)) {
      const hex = fs.readFileSync(SECRET_KEY_PATH, 'utf8').trim();
      if (/^[a-f0-9]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
    const generated = crypto.randomBytes(32);
    fs.writeFileSync(SECRET_KEY_PATH, generated.toString('hex'), { mode: 0o600 });
    return generated;
  } catch {
    return crypto.createHash('sha256').update('qadam_fallback_local_key_v1').digest();
  }
}

function encryptStringSession(plain: string): string {
  const key = getStableEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

function decryptStringSession(payload: string): string | null {
  try {
    const parts = payload.split('.');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const key = getStableEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function getApiCredentials(): { apiId: number; apiHash: string } {
  const rawId = process.env.TELEGRAM_API_ID || process.env.API_ID || '';
  const rawHash = process.env.TELEGRAM_API_HASH || process.env.API_HASH || '';
  const apiId = Number(rawId.trim());
  const apiHash = rawHash.trim();
  if (!Number.isInteger(apiId) || apiId <= 0 || !/^[a-fA-F0-9]{16,64}$/.test(apiHash)) {
    throw new Error(
      'Serverda TELEGRAM_API_ID va TELEGRAM_API_HASH sozlanmagan. Iltimos muhit o‘zgaruvchilarini tekshiring.'
    );
  }
  return { apiId, apiHash };
}

export function isUserbotConfigured(): boolean {
  try {
    getApiCredentials();
    return true;
  } catch {
    return false;
  }
}

export function normalizePhoneNumber(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const stripped = raw.replace(/[\s\-()]/g, '').trim();
  const withPlus = stripped.startsWith('+') ? stripped : `+${stripped}`;
  return PHONE_E164_REGEX.test(withPlus) ? withPlus : '';
}

const MAX_QR_DECODE_BYTES = 2_200_000;
const MAX_QR_PIXELS = 1800 * 1800;

function computeFastHash(buf: Buffer): string {
  const hash = crypto.createHash('sha256');
  if (buf.length <= 3_000_000) {
    hash.update(buf);
  } else {
    // Sample head, middle, tail + exact length so 20MB videos never block the Node event loop
    hash.update(String(buf.length));
    hash.update(buf.subarray(0, 262_144));
    const mid = Math.floor(buf.length / 2);
    hash.update(buf.subarray(mid - 131_072, mid + 131_072));
    hash.update(buf.subarray(buf.length - 262_144));
  }
  return hash.digest('hex');
}

function decodeQrFromImageBuffer(buf: Buffer): string | null {
  if (!buf || buf.length < 16 || buf.length > MAX_QR_DECODE_BYTES) return null;
  try {
    const hex = buf.subarray(0, 8).toString('hex').toUpperCase();
    if (hex.startsWith('89504E47')) {
      const png = PNG.sync.read(buf);
      if (png.width * png.height > MAX_QR_PIXELS) return null;
      const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
        inversionAttempts: 'dontInvert',
      });
      return qr?.data || null;
    }
    if (hex.startsWith('FFD8FF')) {
      const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
      if (decoded.width * decoded.height > MAX_QR_PIXELS) return null;
      const qr = jsQR(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height, {
        inversionAttempts: 'dontInvert',
      });
      return qr?.data || null;
    }
  } catch {
    return null;
  }
  return null;
}

async function yieldToEventLoop(): Promise<void> {
  await new Promise<void>((resolve) => setImmediate(resolve));
}

function cleanupStaleChallenges(): void {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [id, entry] of pendingAuths.entries()) {
    if (entry.createdAt < cutoff) {
      pendingAuths.delete(id);
      void entry.client.disconnect().catch(() => null);
    }
  }
}

function markSeenMessageKey(key: string): boolean {
  const now = Date.now();
  // Prune old entries periodically
  if (seenMessageKeys.size > 1500) {
    const expiry = now - 10 * 60 * 1000;
    for (const [k, ts] of seenMessageKeys.entries()) {
      if (ts < expiry) seenMessageKeys.delete(k);
    }
  }
  const existing = seenMessageKeys.get(key);
  if (existing && now - existing < 10 * 60 * 1000) {
    return false; // Already processed
  }
  seenMessageKeys.set(key, now);
  return true;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(errorMessage)), ms)),
  ]);
}

export class UserbotManager {
  private onAlertCallback: (alert: AutoBotAlertEvent) => Promise<void> | void;
  private ignoredBotUsernames = new Set<string>(['qadamtalaba_bot', 'qadamtalababot', 'botfather']);
  private ignoredBotIds = new Set<string>(['777000', '42777']);
  private sessionAlertQueues = new Map<string, Promise<void>>();
  private sessionQueueDepth = new Map<string, number>();

  constructor(onAlert: (alert: AutoBotAlertEvent) => Promise<void> | void) {
    this.onAlertCallback = onAlert;
    this.startKeepAliveLoop();
  }

  private enqueueAlertDispatch(sessionKey: string, task: () => Promise<void>): void {
    const depth = this.sessionQueueDepth.get(sessionKey) || 0;
    if (depth >= 12) return; // Drop excess storm duplicates rather than exhausting memory/CPU
    this.sessionQueueDepth.set(sessionKey, depth + 1);
    const prev = this.sessionAlertQueues.get(sessionKey) || Promise.resolve();
    const next = prev
      .then(() => withTimeout(task(), 14000, 'Alert callback timeout'))
      .catch(() => undefined)
      .finally(() => {
        const cur = (this.sessionQueueDepth.get(sessionKey) || 1) - 1;
        if (cur <= 0) {
          this.sessionQueueDepth.delete(sessionKey);
        } else {
          this.sessionQueueDepth.set(sessionKey, cur);
        }
        if (this.sessionAlertQueues.get(sessionKey) === next) {
          this.sessionAlertQueues.delete(sessionKey);
        }
      });
    this.sessionAlertQueues.set(sessionKey, next);
  }

  private startKeepAliveLoop(): void {
    const timer = setInterval(() => {
      for (const rec of activeUserbots.values()) {
        void (async () => {
          try {
            if (!rec.client.connected) {
              await withTimeout(rec.client.connect(), 10000, 'Reconnect timeout');
              return;
            }
            // Lightweight MTProto state ping prevents silent socket sleep
            await withTimeout(
              rec.client.invoke(new Api.updates.GetState()),
              8000,
              'MTProto ping timeout'
            );
          } catch {
            try {
              await rec.client.disconnect().catch(() => null);
              await withTimeout(rec.client.connect(), 10000, 'Recovery connect timeout');
            } catch {
              // Will retry on next 25s tick
            }
          }
        })();
      }
    }, 20000);
    timer.unref?.();
  }

  public setBotIdentity(botUsername?: string | null, botId?: string | null): void {
    if (botUsername) {
      this.ignoredBotUsernames.add(botUsername.replace(/^@+/, '').toLowerCase());
    }
    if (botId) {
      this.ignoredBotIds.add(String(botId));
    }
  }

  public getStatus(userId?: string) {
    const active = userId ? activeUserbots.get(userId) : undefined;
    let totalMonitored = 0;
    for (const rec of activeUserbots.values()) {
      totalMonitored += rec.monitoredCount;
    }
    return {
      configured: isUserbotConfigured(),
      connected: Boolean(active),
      guardPaused: active?.guardPaused ?? false,
      activeSessionsCount: activeUserbots.size,
      monitoredMessagesCount: active?.monitoredCount ?? totalMonitored,
      offlineReady: activeUserbots.size > 0,
    };
  }

  public getGuardSummaryForTelegram(telegramId?: string): {
    totalActiveProfiles: number;
    isLinkedForChat: boolean;
    guardPaused: boolean;
    monitoredCount: number;
  } {
    let isLinkedForChat = false;
    let guardPaused = false;
    let monitoredCount = 0;
    for (const rec of activeUserbots.values()) {
      monitoredCount += rec.monitoredCount;
      if (telegramId && rec.session.telegramId === telegramId) {
        isLinkedForChat = true;
        guardPaused = rec.guardPaused;
      }
    }
    return {
      totalActiveProfiles: activeUserbots.size,
      isLinkedForChat,
      guardPaused,
      monitoredCount,
    };
  }

  public setGuardPausedByTelegramId(telegramId: string, paused: boolean): boolean {
    let changed = false;
    for (const rec of activeUserbots.values()) {
      if (rec.session.telegramId === telegramId) {
        rec.guardPaused = paused;
        changed = true;
      }
    }
    if (changed) this.saveSessionsToDisk();
    return changed;
  }

  private loadPersistedRecords(): PersistedUserbotRecord[] {
    try {
      if (!fs.existsSync(SESSIONS_STORE_PATH)) return [];
      const raw = JSON.parse(fs.readFileSync(SESSIONS_STORE_PATH, 'utf8'));
      return Array.isArray(raw) ? (raw as PersistedUserbotRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSessionsToDisk(): void {
    try {
      const records: PersistedUserbotRecord[] = [];
      for (const rec of activeUserbots.values()) {
        const sessionStr = String((rec.client.session as StringSession)?.save?.() || '');
        if (!sessionStr) continue;
        records.push({
          id: rec.session.id,
          encryptedSession: encryptStringSession(sessionStr),
          session: rec.session,
          guardPaused: rec.guardPaused,
          updatedAt: new Date().toISOString(),
        });
      }
      fs.writeFileSync(SESSIONS_STORE_PATH, JSON.stringify(records, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
    } catch {
      // Non-fatal persistence error
    }
  }

  public async restoreSavedSessions(): Promise<number> {
    if (!isUserbotConfigured()) return 0;
    const records = this.loadPersistedRecords();
    if (records.length === 0) return 0;

    let restored = 0;
    const { apiId, apiHash } = getApiCredentials();

    for (const rec of records) {
      const plainSession = decryptStringSession(rec.encryptedSession);
      if (!plainSession) continue;

      try {
        const client = new TelegramClient(new StringSession(plainSession), apiId, apiHash, {
          connectionRetries: 5,
          autoReconnect: true,
          retryDelay: 2000,
        });
        client.setLogLevel('none' as any);
        await withTimeout(client.connect(), 18000, 'Session reconnect timeout');
        const authorized = await withTimeout(
          client.isUserAuthorized(),
          10000,
          'Auth check timeout'
        );
        if (!authorized) {
          await client.disconnect().catch(() => null);
          continue;
        }

        await this.disconnectMatchingSessions(rec.session.telegramId, rec.session.phone);
        this.attachIncomingMessageGuard(client, rec.session);
        activeUserbots.set(rec.session.id, {
          client,
          session: rec.session,
          monitoredCount: 0,
          guardPaused: Boolean(rec.guardPaused),
          connectedAt: new Date().toISOString(),
        });
        restored += 1;
      } catch {
        // Skip broken session without blocking startup
      }
    }

    if (restored > 0) {
      this.saveSessionsToDisk();
    }
    return restored;
  }

  private async disconnectMatchingSessions(telegramId?: string, phone?: string): Promise<void> {
    for (const [key, rec] of activeUserbots.entries()) {
      if (
        (telegramId && rec.session.telegramId === telegramId) ||
        (phone && rec.session.phone === phone)
      ) {
        activeUserbots.delete(key);
        await rec.client.disconnect().catch(() => null);
      }
    }
  }

  public async sendPhoneCode(params: {
    phone: string;
    displayName?: string;
    groupName?: string;
  }): Promise<{ challengeId: string; phone: string; isCodeViaApp: boolean }> {
    cleanupStaleChallenges();
    const { apiId, apiHash } = getApiCredentials();
    const phone = normalizePhoneNumber(params.phone);
    if (!phone) {
      throw new Error('Telefon raqamini xalqaro formatda kiriting (masalan: +998901234567)');
    }

    const client = new TelegramClient(new StringSession(''), apiId, apiHash, {
      connectionRetries: 4,
      autoReconnect: true,
      retryDelay: 1500,
    });
    client.setLogLevel('none' as any);

    try {
      await withTimeout(
        client.connect(),
        18000,
        'Telegram serveriga ulanish vaqti tugadi. Qaytadan urinib ko‘ring.'
      );
      const sent = await withTimeout(
        client.sendCode({ apiId, apiHash }, phone),
        18000,
        'Telegram kod yuborish javobi kechikdi. Qaytadan urining.'
      );
      const challengeId = crypto.randomUUID();
      pendingAuths.set(challengeId, {
        client,
        phone,
        phoneCodeHash: sent.phoneCodeHash,
        displayName:
          typeof params.displayName === 'string' && params.displayName.trim()
            ? params.displayName.trim().slice(0, 60)
            : undefined,
        groupName:
          typeof params.groupName === 'string' && params.groupName.trim()
            ? params.groupName.trim().slice(0, 32)
            : 'KI-214',
        createdAt: Date.now(),
      });

      return {
        challengeId,
        phone,
        isCodeViaApp: Boolean(sent.isCodeViaApp),
      };
    } catch (error) {
      await client.disconnect().catch(() => null);
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('PHONE_NUMBER_INVALID')) {
        throw new Error('Telefon raqami Telegramda noto‘g‘ri formatda ko‘rsatildi.');
      }
      if (msg.includes('PHONE_NUMBER_FLOOD') || msg.includes('FLOOD_WAIT')) {
        throw new Error('Telegramga juda ko‘p urinish bo‘ldi. Biroz kutib qayta urining.');
      }
      throw new Error(msg.startsWith('Telegram') ? msg : `Telegram kod yuborishda xatolik: ${msg}`);
    }
  }

  public async resendPhoneCode(challengeIdRaw: string): Promise<{
    challengeId: string;
    phone: string;
    isCodeViaApp: boolean;
  }> {
    const challengeId = typeof challengeIdRaw === 'string' ? challengeIdRaw.trim() : '';
    const pending = pendingAuths.get(challengeId);
    if (!pending) {
      throw new Error('Tasdiqlash sessiyasi topilmadi yoki muddati tugagan. Qaytadan telefon raqam kiriting.');
    }

    try {
      const resent = await withTimeout(
        pending.client.invoke(
          new Api.auth.ResendCode({
            phoneNumber: pending.phone,
            phoneCodeHash: pending.phoneCodeHash,
          })
        ),
        15000,
        'Kodni qayta yuborish vaqti tugadi.'
      );
      if ('phoneCodeHash' in resent && typeof resent.phoneCodeHash === 'string' && resent.phoneCodeHash) {
        pending.phoneCodeHash = resent.phoneCodeHash;
      }
      pending.createdAt = Date.now();
      const isCodeViaApp =
        'type' in resent && resent.type instanceof Api.auth.SentCodeTypeApp;

      return {
        challengeId,
        phone: pending.phone,
        isCodeViaApp,
      };
    } catch (error: any) {
      const msg = String(error?.errorMessage || error?.message || error || '');
      if (msg.includes('SEND_CODE_UNAVAILABLE')) {
        throw new Error('Telegram hozircha boshqa usulda qayta yuborishga ruxsat bermadi. Kelgan kodni tekshiring.');
      }
      if (msg.includes('FLOOD_WAIT')) {
        throw new Error('Telegram kutish cheklovi qo‘ydi. Bir necha soniyadan keyin urining.');
      }
      throw new Error(`Kodni qayta yuborishda xatolik: ${msg}`);
    }
  }

  public async verifyPhoneCode(params: {
    challengeId: string;
    code: string;
  }): Promise<
    | { status: '2fa_required'; challengeId: string; hint: string }
    | { status: 'connected'; token: string; session: TelegramSessionProfile }
  > {
    const challengeId = typeof params.challengeId === 'string' ? params.challengeId.trim() : '';
    const cleanCode = typeof params.code === 'string' ? params.code.replace(/\D/g, '') : '';
    const pending = pendingAuths.get(challengeId);
    if (!pending) {
      throw new Error('Tasdiqlash sessiyasi topilmadi yoki muddati tugagan. Qaytadan kod oling.');
    }
    if (!/^\d{4,8}$/.test(cleanCode)) {
      throw new Error('Telegramdan kelgan raqamli kodni to‘liq kiriting.');
    }

    try {
      await withTimeout(
        pending.client.invoke(
          new Api.auth.SignIn({
            phoneNumber: pending.phone,
            phoneCodeHash: pending.phoneCodeHash,
            phoneCode: cleanCode,
          })
        ),
        18000,
        'Telegram javobi kechikdi. Qaytadan urining.'
      );
      return await this.finalizeConnectedClient(challengeId, pending);
    } catch (error: any) {
      const errText = String(error?.errorMessage || error?.message || error || '');
      if (errText.includes('SESSION_PASSWORD_NEEDED')) {
        let hint = '';
        try {
          const pwdInfo = await withTimeout(
            pending.client.invoke(new Api.account.GetPassword()),
            10000,
            '2FA info timeout'
          );
          hint = typeof pwdInfo?.hint === 'string' ? pwdInfo.hint : '';
        } catch {
          hint = '';
        }
        return {
          status: '2fa_required',
          challengeId,
          hint,
        };
      }
      if (errText.includes('PHONE_CODE_INVALID')) {
        throw new Error('Telegram kodi noto‘g‘ri kiritildi.');
      }
      if (errText.includes('PHONE_CODE_EXPIRED')) {
        pendingAuths.delete(challengeId);
        await pending.client.disconnect().catch(() => null);
        throw new Error('Telegram kodining muddati tugagan. Qaytadan kod so‘rang.');
      }
      throw new Error(`Kodni tasdiqlashda xatolik: ${errText}`);
    }
  }

  public async verifyTwoFactorPassword(params: {
    challengeId: string;
    password: string;
  }): Promise<{ status: 'connected'; token: string; session: TelegramSessionProfile }> {
    const challengeId = typeof params.challengeId === 'string' ? params.challengeId.trim() : '';
    const password = typeof params.password === 'string' ? params.password : '';
    const pending = pendingAuths.get(challengeId);
    if (!pending) {
      throw new Error('2-bosqichli tasdiqlash sessiyasi topilmadi. Qaytadan boshlang.');
    }
    if (!password) {
      throw new Error('2-bosqichli parolni kiriting.');
    }

    const { apiId, apiHash } = getApiCredentials();
    try {
      await withTimeout(
        pending.client.signInWithPassword(
          { apiId, apiHash },
          {
            password: async () => password,
            onError: async (err) => {
              throw err;
            },
          }
        ),
        18000,
        '2-bosqichli parol tekshiruvi kechikdi. Qaytadan urining.'
      );
      return await this.finalizeConnectedClient(challengeId, pending);
    } catch (error: any) {
      const errText = String(error?.errorMessage || error?.message || error || '');
      if (errText.includes('PASSWORD_HASH_INVALID')) {
        throw new Error('2-bosqichli parol noto‘g‘ri. Qaytadan kiriting.');
      }
      throw new Error(`2-bosqichli parolni tekshirishda xatolik: ${errText}`);
    }
  }

  private async finalizeConnectedClient(
    challengeId: string,
    pending: PendingUserbotAuth
  ): Promise<{ status: 'connected'; token: string; session: TelegramSessionProfile }> {
    pendingAuths.delete(challengeId);
    const me = (await pending.client.getMe()) as Api.User;
    const username = me?.username ? `@${me.username.toLowerCase()}` : `@tg_${String(me?.id || '')}`;
    const fullName =
      pending.displayName ||
      [me?.firstName, me?.lastName].filter(Boolean).join(' ').trim() ||
      username;

    const session: TelegramSessionProfile = {
      id: `ub_${String(me?.id || crypto.randomBytes(6).toString('hex'))}`,
      username,
      displayName: fullName,
      groupName: pending.groupName,
      telegramId: me?.id ? String(me.id) : undefined,
      phone: pending.phone,
      profileLinked: true,
      userbotConnected: true,
      codeLength: 6,
    };

    // Disconnect ALL existing userbot connections for this user/phone so there are NEVER duplicate listeners
    await this.disconnectMatchingSessions(session.telegramId, session.phone);

    this.attachIncomingMessageGuard(pending.client, session);
    activeUserbots.set(session.id, {
      client: pending.client,
      session,
      monitoredCount: 0,
      guardPaused: false,
      connectedAt: new Date().toISOString(),
    });

    this.saveSessionsToDisk();

    const token = signSessionToken(session);
    return {
      status: 'connected',
      token,
      session,
    };
  }

  private attachIncomingMessageGuard(
    client: TelegramClient,
    session: TelegramSessionProfile
  ): void {
    client.addEventHandler(async (event: NewMessageEvent) => {
      try {
        const msg = event.message;
        if (!msg || msg.out || msg.action) return;

        // Ignore large broadcast channels so only personal DMs & real group messages are alerted
        if (event.isChannel && !event.isGroup) return;

        const activeRec = activeUserbots.get(session.id);
        if (!activeRec || activeRec.guardPaused) return;

        const chatIdStr = String(msg.chatId || msg.senderId || 'chat');
        const msgIdStr = String(msg.id || '');
        if (!msgIdStr) return;

        // 1. Strict deduplication by (ownerId, chatId, messageId)
        const dedupeKey = `${session.telegramId || session.id}:${chatIdStr}:${msgIdStr}`;
        if (!markSeenMessageKey(dedupeKey)) {
          return;
        }

        // 2. Deduplicate multi-photo/video media albums (groupedId) so an album triggers ONE alert
        if (msg.groupedId) {
          const groupKey = `${session.telegramId || session.id}:${chatIdStr}:grp:${String(msg.groupedId)}`;
          if (!markSeenMessageKey(groupKey)) {
            return;
          }
        }

        const rawSenderId = msg.senderId ? String(msg.senderId) : '';
        if (
          rawSenderId &&
          (this.ignoredBotIds.has(rawSenderId) ||
            (session.telegramId && rawSenderId === session.telegramId))
        ) {
          return;
        }

        const doc = msg.document as any;
        const docMime = String(doc?.mimeType || '').toLowerCase();
        const docSize = Number(doc?.size || 0);
        const attrName = doc?.attributes?.find((a: any) => a.fileName)?.fileName;
        const MAX_FORWARD_BYTES = 20_000_000;

        const hasPhoto = Boolean(msg.photo);
        const hasVideo = !hasPhoto && Boolean(msg.videoNote || msg.video || docMime.startsWith('video/'));
        const hasAudio =
          !hasPhoto && !hasVideo && Boolean(msg.voice || msg.audio || docMime.startsWith('audio/'));
        const hasDoc = !hasPhoto && !hasVideo && !hasAudio && Boolean(msg.document);

        // Resolve sender and download eligible media concurrently with snappy anti-freeze timeouts
        const senderPromise: Promise<any> = (async (): Promise<any> => {
          try {
            const sender = await withTimeout(msg.getSender(), 2800, 'getSender timeout');
            if (sender) return sender;
            return await withTimeout(msg.getChat(), 2000, 'getChat timeout');
          } catch {
            return null;
          }
        })();

        const downloadTimeoutMs = hasVideo ? 12000 : hasAudio ? 10000 : hasPhoto ? 7500 : 9500;
        const shouldDownloadMedia =
          hasPhoto || ((hasVideo || hasAudio || hasDoc) && docSize <= MAX_FORWARD_BYTES);
        const mediaDownloadPromise: Promise<Buffer | undefined> = shouldDownloadMedia
          ? withTimeout(
              client.downloadMedia(msg, {}) as Promise<Buffer | undefined>,
              downloadTimeoutMs,
              'Media download timeout'
            ).catch(() => undefined)
          : Promise.resolve(undefined);

        const [senderEntity, downloadedMediaBuf] = await Promise.all([
          senderPromise,
          mediaDownloadPromise,
        ]);

        const telegramId = String(senderEntity?.id || msg.senderId || msg.chatId || '—');
        const rawUsername = senderEntity?.username ? String(senderEntity.username).toLowerCase() : '';

        // 3. CRITICAL ANTI-LOOP FILTER:
        // Never alert on messages from @QadamTalabaBot, ANY other bot, Telegram 777000, or self!
        if (
          senderEntity?.bot === true ||
          this.ignoredBotIds.has(telegramId) ||
          (rawUsername && this.ignoredBotUsernames.has(rawUsername)) ||
          (session.telegramId && telegramId === session.telegramId)
        ) {
          return;
        }

        activeRec.monitoredCount += 1;

        const fullName =
          [senderEntity?.firstName, senderEntity?.lastName].filter(Boolean).join(' ').trim() ||
          senderEntity?.title ||
          'Noma’lum foydalanuvchi';
        const username = senderEntity?.username ? `@${senderEntity.username}` : undefined;
        const phone = senderEntity?.phone
          ? `+${String(senderEntity.phone).replace(/^\+/, '')}`
          : undefined;

        const textBody = typeof msg.message === 'string' ? msg.message.trim() : '';
        let contentType: AutoBotAlertEvent['senderGuard']['contentType'] = 'matn';
        let fileName: string | undefined;
        let report: SecurityScanReport | null = null;
        let mediaAttachment: IncomingMediaAttachment | undefined;

        if (hasPhoto) {
          contentType = 'rasm';
          fileName = `rasm_${msg.id}.jpg`;
          if (Buffer.isBuffer(downloadedMediaBuf) && downloadedMediaBuf.length > 0) {
            mediaAttachment = {
              kind: 'photo',
              buffer: downloadedMediaBuf,
              fileName,
              mimeType: 'image/jpeg',
              sizeBytes: downloadedMediaBuf.length,
            };
            const headerHex = downloadedMediaBuf.subarray(0, 32).toString('hex').toUpperCase();
            const sha256 = computeFastHash(downloadedMediaBuf);
            // Yield once before optional QR decode so /start and SSE stay instant
            await yieldToEventLoop();
            const qrPayload = decodeQrFromImageBuffer(downloadedMediaBuf);
            if (qrPayload) {
              contentType = 'qr';
              report = analyzeUrlSecurity(qrPayload, 'qr');
            } else {
              report = inspectFileSecurity({
                fileName,
                mimeType: 'image/jpeg',
                sizeBytes: downloadedMediaBuf.length,
                headerHex,
                sha256,
              });
            }
          }
        } else if (hasVideo) {
          contentType = 'video';
          const isRound = Boolean(msg.videoNote);
          const videoName = String(
            attrName || (isRound ? `yumaloq_video_${msg.id}.mp4` : `video_${msg.id}.mp4`)
          );
          const videoMime = docMime || 'video/mp4';
          fileName = videoName;
          let headerHex = '';
          let sha256: string | undefined;
          if (Buffer.isBuffer(downloadedMediaBuf) && downloadedMediaBuf.length > 0) {
            headerHex = downloadedMediaBuf.subarray(0, 32).toString('hex').toUpperCase();
            sha256 = computeFastHash(downloadedMediaBuf);
            mediaAttachment = {
              kind: isRound ? 'videoNote' : 'video',
              buffer: downloadedMediaBuf,
              fileName: videoName,
              mimeType: videoMime,
              sizeBytes: downloadedMediaBuf.length,
            };
          }
          report = inspectFileSecurity({
            fileName: videoName,
            mimeType: videoMime,
            sizeBytes: docSize,
            headerHex,
            sha256,
          });
        } else if (hasAudio) {
          contentType = 'audio';
          const isVoice = Boolean(msg.voice);
          const audioName = String(
            attrName || (isVoice ? `ovoz_${msg.id}.ogg` : `audio_${msg.id}.mp3`)
          );
          const audioMime = docMime || (isVoice ? 'audio/ogg' : 'audio/mpeg');
          fileName = audioName;
          let headerHex = '';
          let sha256: string | undefined;
          if (Buffer.isBuffer(downloadedMediaBuf) && downloadedMediaBuf.length > 0) {
            headerHex = downloadedMediaBuf.subarray(0, 32).toString('hex').toUpperCase();
            sha256 = computeFastHash(downloadedMediaBuf);
            mediaAttachment = {
              kind: isVoice ? 'voice' : 'audio',
              buffer: downloadedMediaBuf,
              fileName: audioName,
              mimeType: audioMime,
              sizeBytes: downloadedMediaBuf.length,
            };
          }
          report = inspectFileSecurity({
            fileName: audioName,
            mimeType: audioMime,
            sizeBytes: docSize,
            headerHex,
            sha256,
          });
        } else if (hasDoc) {
          contentType = 'fayl';
          const docName = String(attrName || `fayl_${msg.id}.bin`);
          const mime = docMime || 'application/octet-stream';
          fileName = docName;
          let headerHex = '';
          let sha256: string | undefined;
          if (Buffer.isBuffer(downloadedMediaBuf) && downloadedMediaBuf.length > 0) {
            headerHex = downloadedMediaBuf.subarray(0, 32).toString('hex').toUpperCase();
            sha256 = computeFastHash(downloadedMediaBuf);
            mediaAttachment = {
              kind: 'document',
              buffer: downloadedMediaBuf,
              fileName: docName,
              mimeType: mime,
              sizeBytes: downloadedMediaBuf.length,
            };
          }
          report = inspectFileSecurity({
            fileName: docName,
            mimeType: mime,
            sizeBytes: docSize,
            headerHex,
            sha256,
          });
        }

        const linkReports = textBody ? extractAndScanLinks(textBody) : [];
        if (linkReports.length > 0 && (!report || linkReports[0].verdict === 'dangerous')) {
          report = linkReports[0];
        }

        const mediaLabel =
          contentType === 'rasm'
            ? 'Rasm'
            : contentType === 'video'
            ? msg.videoNote
              ? 'Yumaloq video'
              : 'Video'
            : contentType === 'audio'
            ? msg.voice
              ? 'Ovozli xabar'
              : 'Audio'
            : contentType === 'fayl'
            ? `Fayl (${fileName || 'hujjat'})`
            : contentType === 'qr'
            ? 'QR kodli rasm'
            : linkReports.length > 0
            ? 'Havolali xabar'
            : 'Xabar';

        const verdictBanner = report
          ? report.verdict === 'dangerous'
            ? `⛔ DIQQAT: XAVFLI! OCHMANG VA YUKLAB OLMANG!\nSabab: ${report.summary}`
            : report.verdict === 'suspicious'
            ? `⚠️ SHUBHALI! OCHISHDAN OLDIN TEKSHIRING!\nIzoh: ${report.summary}`
            : `✅ XAVFSIZ: ${report.title}`
          : '✅ XAVFSIZ: Zararli havola yoki xavfli belgi topilmadi.';

        const lines = [
          verdictBanner,
          '',
          `👤 Yuboruvchi: ${fullName}`,
          `🆔 Telegram ID: ${telegramId}`,
          username ? `🔗 Username: ${username}` : null,
          phone ? `📱 Telefon: ${phone}` : null,
          `📦 Kontent: ${mediaLabel}`,
          report?.extractedTarget && contentType === 'qr'
            ? `🔍 QR kod ichidagi manzil: ${report.extractedTarget}`
            : null,
          linkReports.length > 0 && linkReports[0].extractedTarget
            ? `🌐 Havola: ${linkReports[0].extractedTarget}`
            : null,
          textBody ? `💬 Matn: ${textBody.slice(0, 320)}` : null,
        ].filter(Boolean);

        const post: BotPostPayload = {
          id: `auto_${Date.now()}_${msg.id}`,
          command: '/auto_guard',
          title:
            report?.verdict === 'dangerous'
              ? `🚨 XAVFLI ${mediaLabel.toUpperCase()} — OCHMANG!`
              : `🔔 Yangi ${mediaLabel} keldi`,
          text: lines.join('\n'),
          // No sticker for incoming media/guard alerts — real media is attached directly!
          sticker: 'shield',
          stickerPath: '',
          buttons: [
            [
              { text: '🛡️ Xavfsizlik bo‘limi', callbackData: 'menu_security', color: 'rose' },
              { text: '⚙️ Nazorat holati', callbackData: 'menu_guard_status', color: 'emerald' },
            ],
          ],
          sentLive: false,
          timestamp: new Date().toISOString(),
        };

        // Dispatch non-blockingly through per-session queue so MTProto event loop NEVER stalls
        this.enqueueAlertDispatch(session.telegramId || session.id, async () => {
          await this.onAlertCallback({
            post,
            report,
            media: mediaAttachment,
            senderGuard: {
              fullName,
              telegramId,
              username,
              phone,
              contentType,
              previewText: textBody ? textBody.slice(0, 300) : undefined,
              fileName,
            },
            targetTelegramId: session.telegramId,
          });
        });
      } catch {
        // Non-fatal incoming listener guard
      }
    }, new NewMessage({ incoming: true }));
  }

  public async disconnect(userId: string): Promise<void> {
    const rec = activeUserbots.get(userId);
    if (!rec) return;
    activeUserbots.delete(userId);
    this.saveSessionsToDisk();
    await rec.client.disconnect().catch(() => null);
  }
}
