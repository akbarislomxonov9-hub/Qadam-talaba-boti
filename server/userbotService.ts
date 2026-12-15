import crypto from 'crypto';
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
}

export interface AutoBotAlertEvent {
  post: BotPostPayload;
  report: SecurityScanReport | null;
  senderGuard: {
    fullName: string;
    telegramId: string;
    username?: string;
    phone?: string;
    contentType: 'matn' | 'rasm' | 'video' | 'fayl' | 'qr';
    previewText?: string;
    fileName?: string;
  };
  targetTelegramId?: string;
}

const PHONE_E164_REGEX = /^\+\d{9,15}$/;
const pendingAuths = new Map<string, PendingUserbotAuth>();
const activeUserbots = new Map<string, ActiveUserbotSession>();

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

function decodeQrFromImageBuffer(buf: Buffer): string | null {
  if (!buf || buf.length < 16) return null;
  try {
    const hex = buf.subarray(0, 8).toString('hex').toUpperCase();
    if (hex.startsWith('89504E47')) {
      const png = PNG.sync.read(buf);
      if (png.width * png.height > 4000 * 4000) return null;
      const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      return qr?.data || null;
    }
    if (hex.startsWith('FFD8FF')) {
      const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
      if (decoded.width * decoded.height > 4000 * 4000) return null;
      const qr = jsQR(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height);
      return qr?.data || null;
    }
  } catch {
    return null;
  }
  return null;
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

export class UserbotManager {
  private onAlertCallback: (alert: AutoBotAlertEvent) => Promise<void> | void;

  constructor(onAlert: (alert: AutoBotAlertEvent) => Promise<void> | void) {
    this.onAlertCallback = onAlert;
  }

  public getStatus(userId?: string) {
    const active = userId ? activeUserbots.get(userId) : undefined;
    return {
      configured: isUserbotConfigured(),
      connected: Boolean(active),
      activeSessionsCount: activeUserbots.size,
      monitoredMessagesCount: active?.monitoredCount ?? 0,
    };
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
      connectionRetries: 3,
    });
    client.setLogLevel('none' as any);
    await client.connect();

    try {
      const sent = await client.sendCode({ apiId, apiHash }, phone);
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
      throw new Error(`Telegram kod yuborishda xatolik: ${msg}`);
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
      const resent = await pending.client.invoke(
        new Api.auth.ResendCode({
          phoneNumber: pending.phone,
          phoneCodeHash: pending.phoneCodeHash,
        })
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
      await pending.client.invoke(
        new Api.auth.SignIn({
          phoneNumber: pending.phone,
          phoneCodeHash: pending.phoneCodeHash,
          phoneCode: cleanCode,
        })
      );
      return await this.finalizeConnectedClient(challengeId, pending);
    } catch (error: any) {
      const errText = String(error?.errorMessage || error?.message || error || '');
      if (errText.includes('SESSION_PASSWORD_NEEDED')) {
        let hint = '';
        try {
          const pwdInfo = await pending.client.invoke(new Api.account.GetPassword());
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
      await pending.client.signInWithPassword(
        { apiId, apiHash },
        {
          password: async () => password,
          onError: async (err) => {
            throw err;
          },
        }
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

    const existing = activeUserbots.get(session.id);
    if (existing) {
      await existing.client.disconnect().catch(() => null);
    }

    this.attachIncomingMessageGuard(pending.client, session);
    activeUserbots.set(session.id, {
      client: pending.client,
      session,
      monitoredCount: 0,
    });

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
        if (!msg || msg.out) return; // Only monitor incoming messages from others

        const activeRec = activeUserbots.get(session.id);
        if (activeRec) activeRec.monitoredCount += 1;

        let senderEntity: any = null;
        try {
          senderEntity = await msg.getSender();
        } catch {
          senderEntity = null;
        }

        const fullName =
          [senderEntity?.firstName, senderEntity?.lastName].filter(Boolean).join(' ').trim() ||
          senderEntity?.title ||
          'Noma’lum foydalanuvchi';
        const telegramId = String(senderEntity?.id || msg.senderId || msg.chatId || '—');
        const username = senderEntity?.username ? `@${senderEntity.username}` : undefined;
        const phone = senderEntity?.phone
          ? `+${String(senderEntity.phone).replace(/^\+/, '')}`
          : undefined;

        const textBody = typeof msg.message === 'string' ? msg.message.trim() : '';
        let contentType: AutoBotAlertEvent['senderGuard']['contentType'] = 'matn';
        let fileName: string | undefined;
        let report: SecurityScanReport | null = null;

        if (msg.photo) {
          contentType = 'rasm';
          fileName = `telegram_photo_${msg.id}.jpg`;
          try {
            const mediaBuf = (await client.downloadMedia(msg, {})) as Buffer | undefined;
            if (Buffer.isBuffer(mediaBuf) && mediaBuf.length > 0) {
              const headerHex = mediaBuf.subarray(0, 32).toString('hex').toUpperCase();
              const sha256 = crypto.createHash('sha256').update(mediaBuf).digest('hex');
              const qrPayload = decodeQrFromImageBuffer(mediaBuf);
              if (qrPayload) {
                contentType = 'qr';
                report = analyzeUrlSecurity(qrPayload, 'qr');
              } else {
                report = inspectFileSecurity({
                  fileName,
                  mimeType: 'image/jpeg',
                  sizeBytes: mediaBuf.length,
                  headerHex,
                  sha256,
                });
              }
            }
          } catch {
            // Non-fatal download fallback
          }
        } else if (msg.video) {
          contentType = 'video';
          const doc = msg.document as any;
          const attrName = doc?.attributes?.find((a: any) => a.fileName)?.fileName;
          const videoName = String(attrName || `video_${msg.id}.mp4`);
          fileName = videoName;
          report = inspectFileSecurity({
            fileName: videoName,
            mimeType: String(doc?.mimeType || 'video/mp4'),
            sizeBytes: Number(doc?.size || 0),
            headerHex: '',
          });
        } else if (msg.document) {
          contentType = 'fayl';
          const doc = msg.document as any;
          const attrName = doc?.attributes?.find((a: any) => a.fileName)?.fileName;
          const docName = String(attrName || `fayl_${msg.id}.bin`);
          fileName = docName;
          let headerHex = '';
          let sha256: string | undefined;
          if (Number(doc?.size || 0) <= 2 * 1024 * 1024) {
            try {
              const buf = (await client.downloadMedia(msg, {})) as Buffer | undefined;
              if (Buffer.isBuffer(buf) && buf.length > 0) {
                headerHex = buf.subarray(0, 32).toString('hex').toUpperCase();
                sha256 = crypto.createHash('sha256').update(buf).digest('hex');
              }
            } catch {
              // ignore download failure
            }
          }
          report = inspectFileSecurity({
            fileName: docName,
            mimeType: String(doc?.mimeType || 'application/octet-stream'),
            sizeBytes: Number(doc?.size || 0),
            headerHex,
            sha256,
          });
        }

        if (!report && textBody) {
          const linkReports = extractAndScanLinks(textBody);
          if (linkReports.length > 0) {
            report = linkReports[0];
          }
        }

        const mediaLabel =
          contentType === 'rasm'
            ? 'Rasm'
            : contentType === 'video'
            ? 'Video'
            : contentType === 'fayl'
            ? 'Fayl'
            : contentType === 'qr'
            ? 'QR kodli rasm'
            : 'Xabar';

        const lines = [
          `Yuboruvchi: ${fullName}`,
          `Telegram ID: ${telegramId}`,
          username ? `Username: ${username}` : null,
          phone ? `Telefon: ${phone}` : null,
          `Kelgan kontent: ${mediaLabel}${fileName ? ` (${fileName})` : ''}`,
          textBody ? `Matn: ${textBody.slice(0, 300)}` : null,
          report
            ? `Xavfsizlik xulosasi: ${report.title} (${report.verdict === 'dangerous' ? 'XAVFLI' : report.verdict === 'suspicious' ? 'SHUBHALI' : 'XAVFSIZ'})`
            : 'Xavfsizlik xulosasi: Oddiy xabar, havfli havola yoki fayl aniqlanmadi',
        ].filter(Boolean);

        const post: BotPostPayload = {
          id: `auto_${Date.now()}_${msg.id}`,
          command: '/auto_guard',
          title: `Avtomatik Nazorat: ${mediaLabel} keldi`,
          text: lines.join('\n'),
          sticker: 'shield',
          stickerPath: STICKER_PATHS.shield,
          buttons: [
            [
              { text: '🛡️ Xavfsizlik bo‘limi', callbackData: 'menu_security', color: 'rose' },
              { text: '❓ Profil ulash nimaga kerak?', callbackData: 'menu_why_link', color: 'violet' },
            ],
          ],
          sentLive: false,
          timestamp: new Date().toISOString(),
        };

        await this.onAlertCallback({
          post,
          report,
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
      } catch {
        // Non-fatal incoming listener guard
      }
    }, new NewMessage({ incoming: true }));
  }

  public async disconnect(userId: string): Promise<void> {
    const rec = activeUserbots.get(userId);
    if (!rec) return;
    activeUserbots.delete(userId);
    await rec.client.disconnect().catch(() => null);
  }
}
