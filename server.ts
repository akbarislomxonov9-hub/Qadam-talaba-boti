import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import {
  getAppUrl,
  isValidChatId,
  isValidTargetChat,
  PREMIUM_STICKER_LIST,
  sanitizeText,
  STICKER_PATHS,
  TelegramBotService,
  type BotPostPayload,
  type BotStickerKey,
} from './server/telegramService.ts';
import {
  BOT_LANGUAGES,
  getBotStrings,
  isValidBotLang,
} from './server/botI18n.ts';
import {
  getSortedQuizLeaderboard,
  type QuizQuestionDef,
  type QuizQuestionType,
} from './server/quizService.ts';
import { askOwlAssistant } from './server/owlAssistantService.ts';
import {
  analyzeUrlSecurity,
  createInstantTelegramSession,
  createOtpChallenge,
  extractAndScanLinks,
  getOtpChallengeByStartToken,
  getOtpChallengeStatus,
  inspectFileSecurity,
  markOtpDeliveredToTelegram,
  verifyOtpChallenge,
  verifySessionToken,
} from './server/securityService.ts';
import { parseScheduleDocument } from './server/scheduleImportService.ts';
import {
  UserbotManager,
  type AutoBotAlertEvent,
} from './server/userbotService.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  const telegramBot = new TelegramBotService();
  telegramBot.setOtpDeepLinkHandler(async (startToken, info) => {
    const challenge = getOtpChallengeByStartToken(startToken);
    if (!challenge) {
      await telegramBot.dispatchToTelegram(info.chatId, {
        id: `otp_expired_${Date.now()}`,
        command: '/login_code',
        title: 'Tasdiqlash kodi muddati tugagan',
        text: 'Ilovaga qaytib yangi tasdiqlash kodi so‘rang.',
        sticker: 'shield',
        stickerPath: STICKER_PATHS.shield,
        buttons: [],
        sentLive: true,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (
      info.username &&
      info.username.toLowerCase() !== challenge.username.toLowerCase()
    ) {
      await telegramBot.dispatchToTelegram(info.chatId, {
        id: `otp_mismatch_${Date.now()}`,
        command: '/login_code',
        title: 'Username mos kelmadi',
        text: [
          `Ilovada ${challenge.username} kiritilgan, lekin sizning Telegram username’ingiz ${info.username}.`,
          `Xavfsizlik uchun ilovada aynan o‘zingizning ${info.username} username’ingizni kiriting va kodni qayta so‘rang.`,
        ].join('\n'),
        sticker: 'shield',
        stickerPath: STICKER_PATHS.shield,
        buttons: [],
        sentLive: true,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const codePost: BotPostPayload = {
      id: `otp_tg_${Date.now()}`,
      command: challenge.purpose === 'link' ? '/link_profile' : '/login_code',
      title:
        challenge.purpose === 'link'
          ? `Qadam Profil Ulash Kodi (${challenge.codeLength} xonali)`
          : `Qadam Kirish Kodi (${challenge.codeLength} xonali)`,
      text: [
        `Foydalanuvchi: ${challenge.username}`,
        `Tasdiqlash kodingiz: ${challenge.code}`,
        `Amal qilish muddati: 5 daqiqa`,
        '',
        'Ushbu kodni hech kimga bermang. Kodni Qadam ilovasiga kiriting.',
      ].join('\n'),
      sticker: 'welcome',
      stickerPath: STICKER_PATHS.welcome,
      buttons: [
        [{ text: '🛡️ Profil xavfsizligi', callbackData: 'menu_security', color: 'rose' }],
      ],
      sentLive: true,
      timestamp: new Date().toISOString(),
    };

    const delivered = await telegramBot.dispatchToTelegram(info.chatId, codePost);
    if (delivered) {
      markOtpDeliveredToTelegram(challenge.username, challenge.purpose, info.telegramId);
    }
  });

  // Connected SSE clients for automatic incoming Telegram message alerts
  const sseClients = new Set<{ res: Response; telegramId?: string }>();

  // Temporary in-memory media buffer cache for streaming incoming Telegram audio/video (>2.5MB)
  const mediaCache = new Map<
    string,
    { buffer: Buffer; mimeType: string; fileName: string; createdAt: number }
  >();
  const storeTempMedia = (buffer: Buffer, mimeType: string, fileName: string): string => {
    const now = Date.now();
    for (const [key, item] of mediaCache.entries()) {
      if (now - item.createdAt > 15 * 60_000) {
        mediaCache.delete(key);
      }
    }
    let totalBytes = 0;
    for (const item of mediaCache.values()) {
      totalBytes += item.buffer.length;
    }
    while (totalBytes + buffer.length > 80 * 1024 * 1024 && mediaCache.size > 0) {
      const oldestKey = mediaCache.keys().next().value;
      if (!oldestKey) break;
      const removed = mediaCache.get(oldestKey);
      mediaCache.delete(oldestKey);
      if (removed) totalBytes -= removed.buffer.length;
    }
    const id = `m_${now}_${Math.random().toString(36).slice(2, 9)}`;
    mediaCache.set(id, { buffer, mimeType, fileName, createdAt: now });
    return id;
  };

  const userbotManager = new UserbotManager(async (alert: AutoBotAlertEvent) => {
    const sentLive = await telegramBot.dispatchIncomingGuardAlert(
      alert.targetTelegramId,
      alert.post,
      alert.media
    );
    let mediaUrl: string | undefined;
    if (alert.media && alert.media.buffer.length > 0) {
      const mediaId = storeTempMedia(
        alert.media.buffer,
        alert.media.mimeType,
        alert.media.fileName
      );
      mediaUrl = `/api/bot/media/${mediaId}`;
    }

    const mediaPreview = alert.media
      ? {
          kind:
            alert.media.kind === 'voice'
              ? 'audio'
              : alert.media.kind === 'videoNote'
              ? 'video'
              : alert.media.kind,
          fileName: alert.media.fileName,
          mimeType: alert.media.mimeType,
          mediaUrl,
          dataUrl:
            alert.media.sizeBytes <= 200_000 &&
            (alert.media.kind === 'photo' ||
              alert.media.kind === 'audio' ||
              alert.media.kind === 'voice' ||
              alert.media.kind === 'video' ||
              alert.media.kind === 'videoNote')
              ? `data:${alert.media.mimeType};base64,${alert.media.buffer.toString('base64')}`
              : undefined,
        }
      : undefined;

    const payload = JSON.stringify({
      post: { ...alert.post, sentLive },
      report: alert.report,
      senderGuard: alert.senderGuard,
      mediaPreview,
      targetTelegramId: alert.targetTelegramId,
    });
    for (const client of Array.from(sseClients)) {
      if (
        !alert.targetTelegramId ||
        !client.telegramId ||
        client.telegramId === alert.targetTelegramId
      ) {
        try {
          if (client.res.writableEnded || client.res.destroyed) {
            sseClients.delete(client);
            continue;
          }
          client.res.write(`data: ${payload}\n\n`);
        } catch {
          sseClients.delete(client);
        }
      }
    }
  });

  telegramBot.setUserbotBridge(userbotManager, (session, _token, _chatId) => {
    const alertPayload = JSON.stringify({
      type: 'userbot_linked',
      session,
    });
    for (const client of sseClients) {
      client.res.write(`data: ${alertPayload}\n\n`);
    }
  });

  telegramBot.setGuardControl({
    getSummary: (telegramId) => userbotManager.getGuardSummaryForTelegram(telegramId),
    setPaused: (telegramId, paused) =>
      userbotManager.setGuardPausedByTelegramId(telegramId, paused),
  });

  telegramBot.setOwlHandler(async (question, info) => {
    return askOwlAssistant({
      question,
      context: {
        studentName: info.fullName,
        studentGroup: 'KI-214',
        currentGpa: 4.75,
        currentXp: 1450,
        schedules: [],
        homeworks: [],
        exams: [],
        grades: [],
      },
    });
  });

  telegramBot.setQuizRoomListener((room) => {
    const payload = JSON.stringify({
      type: 'quiz_room',
      room,
      leaderboard: getSortedQuizLeaderboard(room),
    });
    for (const client of sseClients) {
      client.res.write(`data: ${payload}\n\n`);
    }
  });

  await telegramBot.initialize();
  userbotManager.setBotIdentity(telegramBot.getBotUsername(), telegramBot.getBotId());
  void userbotManager.restoreSavedSessions().catch(() => 0);

  app.use('/api', (req, _res, next) => {
    telegramBot.observeRequestOrigin(
      req.get('x-forwarded-host') || req.get('host'),
      req.get('x-forwarded-proto') || req.protocol
    );
    next();
  });

  // Liveness & 24/7 keep-alive endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, uptimeSec: Math.round(process.uptime()), status: 'running' });
  });

  app.get('/api/bot/keepalive', (_req, res) => {
    userbotManager.setBotIdentity(telegramBot.getBotUsername(), telegramBot.getBotId());
    res.json({
      ok: true,
      uptimeSec: Math.round(process.uptime()),
      status: telegramBot.getStatus(),
    });
  });

  // Stream cached incoming audio/video/document with Range support
  app.get('/api/bot/media/:mediaId', (req, res) => {
    const item = mediaCache.get(req.params.mediaId);
    if (!item) {
      res.status(404).json({ error: 'Media topilmadi yoki muddati tugagan' });
      return;
    }
    const total = item.buffer.length;
    res.setHeader('Content-Type', item.mimeType || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(item.fileName || 'media.bin')}"`
    );

    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        if (start >= 0 && start <= end && end < total) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          res.end(item.buffer.subarray(start, end + 1));
          return;
        }
      }
    }
    res.setHeader('Content-Length', String(total));
    res.end(item.buffer);
  });

  // Bot health & config status (never exposes secrets)
  app.get('/api/bot/status', (_req, res) => {
    const ubStatus = userbotManager.getStatus();
    res.json({
      ...telegramBot.getStatus(),
      userbotConfigured: ubStatus.configured,
      activeSessionsCount: ubStatus.activeSessionsCount,
      monitoredMessagesCount: ubStatus.monitoredMessagesCount,
      offlineReady: ubStatus.offlineReady,
    });
  });

  // Admin IDs & Mandatory Channel Subscriptions CRUD
  app.get('/api/bot/admin-channels', (_req, res) => {
    res.json(telegramBot.getAdminChannelsState());
  });

  app.post('/api/bot/admin-channels', async (req, res) => {
    try {
      const action = String(req.body?.action || '').trim();
      if (action === 'add_admin') {
        const out = telegramBot.addAdminId(String(req.body?.adminId || ''));
        if (!out.ok) {
          res.status(400).json({ error: out.error || 'Admin ID xato' });
          return;
        }
        res.json(telegramBot.getAdminChannelsState());
        return;
      }
      if (action === 'remove_admin') {
        telegramBot.removeAdminId(String(req.body?.adminId || ''));
        res.json(telegramBot.getAdminChannelsState());
        return;
      }
      if (action === 'add_channel') {
        const out = await telegramBot.addMandatoryChannel({
          channelRef: String(req.body?.channelRef || ''),
          title: typeof req.body?.title === 'string' ? req.body.title : undefined,
          inviteLink: typeof req.body?.inviteLink === 'string' ? req.body.inviteLink : undefined,
        });
        if (!out.ok) {
          res.status(400).json({ error: out.error || 'Kanal qo‘shilmadi' });
          return;
        }
        res.json(telegramBot.getAdminChannelsState());
        return;
      }
      if (action === 'remove_channel') {
        telegramBot.removeMandatoryChannel(String(req.body?.channelRef || ''));
        res.json(telegramBot.getAdminChannelsState());
        return;
      }
      res.status(400).json({ error: 'Noto‘g‘ri amal (action)' });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Admin kanallarini yangilashda xatolik',
      });
    }
  });

  // Real-time SSE stream for automatic incoming Telegram alerts
  app.get('/api/bot/events', (req, res) => {
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const session = verifySessionToken(rawToken);
    if (!session) {
      res.status(401).json({ error: 'Avval profilingizni ulang' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const clientEntry = { res, telegramId: session.telegramId };
    sseClients.add(clientEntry);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(clientEntry);
    });
  });

  // --- Real Telegram Userbot Phone + Code + 2FA Password Auth ---
  app.get('/api/userbot/status', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = verifySessionToken(token);
    res.json(userbotManager.getStatus(session?.id));
  });

  app.post('/api/userbot/send-code', async (req, res) => {
    try {
      const result = await userbotManager.sendPhoneCode({
        phone: req.body?.phone,
        displayName: req.body?.displayName,
        groupName: req.body?.groupName,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Telegram kod yuborishda xatolik',
      });
    }
  });

  app.post('/api/userbot/resend-code', async (req, res) => {
    try {
      const result = await userbotManager.resendPhoneCode(req.body?.challengeId);
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Kodni qayta yuborishda xatolik',
      });
    }
  });

  app.post('/api/userbot/verify-code', async (req, res) => {
    try {
      const result = await userbotManager.verifyPhoneCode({
        challengeId: req.body?.challengeId,
        code: req.body?.code,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Telegram kodini tasdiqlashda xatolik',
      });
    }
  });

  app.post('/api/userbot/verify-password', async (req, res) => {
    try {
      const result = await userbotManager.verifyTwoFactorPassword({
        challengeId: req.body?.challengeId,
        password: req.body?.password,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : '2-bosqichli parolni tekshirishda xatolik',
      });
    }
  });

  app.post('/api/userbot/disconnect', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = verifySessionToken(token);
    if (session) {
      await userbotManager.disconnect(session.id);
    }
    res.json({ ok: true });
  });

  // Get Bot Profile (Name, Bio / Short Description, Description, Bot Pic, Description Pic)
  app.get('/api/bot/profile', (_req, res) => {
    res.json({ profile: telegramBot.getProfile() });
  });

  // Update & sync Bot Name, Bio, Description, and optional public Mini App URL
  app.post('/api/bot/sync-profile', async (req, res) => {
    const { name, shortDescription, description, miniAppUrl } = req.body ?? {};
    if (typeof miniAppUrl === 'string' && miniAppUrl.trim()) {
      telegramBot.setCustomAppUrl(miniAppUrl);
    }
    const result = await telegramBot.updateAndSyncProfile({
      name: typeof name === 'string' ? name : undefined,
      shortDescription: typeof shortDescription === 'string' ? shortDescription : undefined,
      description: typeof description === 'string' ? description : undefined,
    });
    res.json({ ...result, status: telegramBot.getStatus() });
  });

  // Instant Telegram @username / Mini App session login & creation (Zero Google Sign-In)
  app.post('/api/auth/telegram/instant', (req, res) => {
    try {
      const result = createInstantTelegramSession({
        username: req.body?.username,
        displayName: req.body?.displayName,
        groupName: req.body?.groupName,
        telegramId: req.body?.telegramId ? String(req.body.telegramId) : undefined,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Telegram @username bilan kirishda xatolik',
      });
    }
  });

  // --- Telegram Username + Real 6/8-digit Bot OTP Auth ---
  app.post('/api/auth/telegram/request-code', async (req, res) => {
    try {
      const codeLength = req.body?.codeLength === 8 ? 8 : 6;
      const purpose = req.body?.purpose === 'link' ? 'link' : 'login';
      const challenge = createOtpChallenge({
        username: req.body?.username,
        displayName: req.body?.displayName,
        groupName: req.body?.groupName,
        codeLength,
        purpose,
        telegramId: req.body?.telegramId,
        phone: req.body?.phone,
      });

      const botStatus = telegramBot.getStatus();
      const explicitChatId = isValidChatId(req.body?.chatId) ? req.body.chatId.trim() : undefined;
      const resolvedChatId = explicitChatId || telegramBot.getChatIdForUsername(challenge.username);

      const liveCodePost: BotPostPayload = {
        id: `otp_${Date.now()}`,
        command: purpose === 'link' ? '/link_profile' : '/login_code',
        title:
          purpose === 'link'
            ? `Profilni Ulash Kodi (${codeLength} xonali)`
            : `Qadam Kirish Kodi (${codeLength} xonali)`,
        text: [
          `Foydalanuvchi: ${challenge.username}`,
          `Tasdiqlash kodingiz: ${challenge.code}`,
          `Amal qilish muddati: 5 daqiqa`,
          '',
          'Ushbu kodni hech kimga bermang. Ilovaga kirish uchun kodni tasdiqlang.',
        ].join('\n'),
        sticker: 'welcome',
        stickerPath: STICKER_PATHS.welcome,
        buttons: [
          [{ text: '🛡️ Profil xavfsizligi', callbackData: 'menu_security', color: 'rose' }],
        ],
        sentLive: false,
        timestamp: new Date().toISOString(),
      };

      let sentLive = false;
      if (botStatus.liveConnected && resolvedChatId) {
        sentLive = await telegramBot.dispatchToTelegram(resolvedChatId, liveCodePost);
        if (sentLive) {
          markOtpDeliveredToTelegram(challenge.username, purpose, resolvedChatId);
        }
      }

      const deepLinkUrl = !sentLive
        ? telegramBot.getPublicDeepLink(challenge.startToken)
        : null;

      // Never expose the secret OTP code to the web client when Telegram Bot is live!
      const safePreviewText = sentLive
        ? `${challenge.username} uchun haqiqiy ${codeLength} xonali tasdiqlash kodi Telegram botingizga yuborildi. Xavfsizlik uchun kod saytda ko‘rsatilmaydi.`
        : botStatus.liveConnected
        ? `${challenge.username} uchun kod tayyor. Haqiqiy kodni Telegramda olish uchun botda Start tugmasini bosing.`
        : `${challenge.username} uchun oflayn sinov kodi: ${challenge.code}`;

      res.json({
        username: challenge.username,
        codeLength,
        expiresInSeconds: challenge.expiresInSeconds,
        sentLive,
        needsBotStart: botStatus.liveConnected && !sentLive,
        deepLinkUrl,
        botUsername: botStatus.botUsername || 'QadamTalabaBot',
        botPost: {
          ...liveCodePost,
          text: safePreviewText,
          sentLive,
        },
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Kod yuborishda xatolik',
      });
    }
  });

  app.get('/api/auth/telegram/code-status', (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username : '';
    const purpose = req.query.purpose === 'link' ? 'link' : 'login';
    res.json(getOtpChallengeStatus(username, purpose));
  });

  app.post('/api/auth/telegram/verify', (req, res) => {
    try {
      const purpose = req.body?.purpose === 'link' ? 'link' : 'login';
      const result = verifyOtpChallenge({
        username: req.body?.username,
        code: req.body?.code,
        purpose,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Kodni tasdiqlashda xatolik',
      });
    }
  });

  app.get('/api/auth/telegram/session', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Sessiya faol emas' });
      return;
    }
    res.json({ session });
  });

  // --- Security Scanners: Link, QR, File/Image & Incoming Sender Identity Guard ---
  app.post('/api/security/scan-link', (req, res) => {
    const url = sanitizeText(req.body?.url, 1000);
    if (!url) {
      res.status(400).json({ error: 'Tekshirish uchun havola kiriting' });
      return;
    }
    const report = analyzeUrlSecurity(url, 'link');
    res.json({ report });
  });

  app.post('/api/security/scan-qr', (req, res) => {
    const payload = sanitizeText(req.body?.payload, 1000);
    if (!payload) {
      res.status(400).json({ error: 'QR kod tarkibi topilmadi' });
      return;
    }
    const report = analyzeUrlSecurity(payload, 'qr');
    res.json({ report });
  });

  app.post('/api/security/scan-file', (req, res) => {
    const fileName = sanitizeText(req.body?.fileName, 180);
    const mimeType = sanitizeText(req.body?.mimeType || '', 100);
    const sizeBytes = Number(req.body?.sizeBytes || 0);
    const headerHex = sanitizeText(req.body?.headerHex || '', 64);
    const sha256 = sanitizeText(req.body?.sha256 || '', 128);

    if (!fileName) {
      res.status(400).json({ error: 'Fayl nomi kiritilishi shart' });
      return;
    }

    const report = inspectFileSecurity({
      fileName,
      mimeType,
      sizeBytes,
      headerHex,
      sha256: sha256 || undefined,
    });
    res.json({ report });
  });

  app.post('/api/bot/incoming-guard', async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName || 'Noma’lum foydalanuvchi', 80);
    const telegramId = sanitizeText(req.body?.telegramId || '784512093', 32);
    const username = sanitizeText(req.body?.username || '', 64);
    const phone = sanitizeText(req.body?.phone || '', 24);
    const contentType = sanitizeText(req.body?.contentType || 'matn', 20) as
      | 'matn'
      | 'rasm'
      | 'video'
      | 'audio'
      | 'fayl'
      | 'qr';
    const previewText = sanitizeText(req.body?.previewText || '', 800);
    const fileName = sanitizeText(req.body?.fileName || '', 180);
    const mimeType = sanitizeText(req.body?.mimeType || '', 100);
    const sizeBytes = Number(req.body?.sizeBytes || 0);
    const headerHex = sanitizeText(req.body?.headerHex || '', 64);
    const qrPayload = sanitizeText(req.body?.qrPayload || '', 1000);
    const chatId = req.body?.chatId;
    const rawDataUrl =
      typeof req.body?.mediaDataUrl === 'string' ? req.body.mediaDataUrl.slice(0, 6_000_000) : '';

    let report = null;
    if (contentType === 'qr' && qrPayload) {
      report = analyzeUrlSecurity(qrPayload, 'qr');
    } else if (
      (contentType === 'fayl' ||
        contentType === 'rasm' ||
        contentType === 'video' ||
        contentType === 'audio') &&
      fileName
    ) {
      report = inspectFileSecurity({ fileName, mimeType, sizeBytes, headerHex });
    }

    const linkReports = previewText ? extractAndScanLinks(previewText) : [];
    if (linkReports.length > 0 && (!report || linkReports[0].verdict === 'dangerous')) {
      report = linkReports[0];
    }

    const mediaLabel =
      contentType === 'rasm'
        ? 'Rasm'
        : contentType === 'video'
        ? 'Video'
        : contentType === 'audio'
        ? 'Audio / Ovozli xabar'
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

    const identityLines = [
      verdictBanner,
      '',
      `👤 Yuboruvchi: ${fullName}`,
      `🆔 Telegram ID: ${telegramId}`,
      username ? `🔗 Username: ${username.startsWith('@') ? username : `@${username}`}` : null,
      phone ? `📱 Telefon: ${phone}` : null,
      `📦 Kontent: ${mediaLabel}`,
      qrPayload && contentType === 'qr' ? `🔍 QR kod ichidagi manzil: ${qrPayload}` : null,
      linkReports.length > 0 && linkReports[0].extractedTarget
        ? `🌐 Havola: ${linkReports[0].extractedTarget}`
        : null,
      previewText ? `💬 Matn: ${previewText}` : null,
    ].filter(Boolean);

    const post: BotPostPayload = {
      id: `guard_${Date.now()}`,
      command: '/security_guard',
      title:
        report?.verdict === 'dangerous'
          ? `🚨 XAVFLI ${mediaLabel.toUpperCase()} — OCHMANG!`
          : `🔔 Yangi ${mediaLabel} keldi`,
      text: identityLines.join('\n'),
      sticker: 'shield',
      stickerPath: '',
      buttons: [
        [
          { text: '🛡️ Havola / QR tekshirish', callbackData: 'menu_security', color: 'rose' },
          { text: '🔗 Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
        ],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };

    let attachedMedia:
      | {
          kind: 'photo' | 'video' | 'audio' | 'voice' | 'document';
          buffer: Buffer;
          fileName: string;
          mimeType: string;
          sizeBytes: number;
        }
      | undefined;

    const dataMatch = /^data:([^;]+);base64,(.+)$/.exec(rawDataUrl);
    if (dataMatch) {
      const detectedMime = dataMatch[1];
      const buf = Buffer.from(dataMatch[2], 'base64');
      if (buf.length > 0) {
        const mediaKind =
          contentType === 'rasm' || contentType === 'qr'
            ? 'photo'
            : contentType === 'video'
            ? 'video'
            : contentType === 'audio'
            ? 'audio'
            : 'document';
        attachedMedia = {
          kind: mediaKind,
          buffer: buf,
          fileName: fileName || `media_${Date.now()}.bin`,
          mimeType: detectedMime || mimeType || 'application/octet-stream',
          sizeBytes: buf.length,
        };
      }
    }

    const sentLive = await telegramBot.dispatchIncomingGuardAlert(chatId, post, attachedMedia);
    const mediaUrl = attachedMedia
      ? `/api/bot/media/${storeTempMedia(
          attachedMedia.buffer,
          attachedMedia.mimeType,
          attachedMedia.fileName
        )}`
      : undefined;
    res.json({
      post: { ...post, sentLive },
      report,
      mediaPreview: attachedMedia
        ? {
            kind: attachedMedia.kind === 'voice' ? 'audio' : attachedMedia.kind,
            fileName: attachedMedia.fileName,
            mimeType: attachedMedia.mimeType,
            mediaUrl,
            dataUrl: rawDataUrl || undefined,
          }
        : undefined,
      senderGuard: {
        fullName,
        telegramId,
        username: username || undefined,
        phone: phone || undefined,
        contentType,
        previewText: previewText || undefined,
        fileName: fileName || undefined,
      },
    });
  });

  // --- Schedule Document / Image / PDF / Smart Text Import (AI + Deterministic Rules) ---
  app.post('/api/schedule/parse-document', async (req, res) => {
    try {
      const fileName = sanitizeText(req.body?.fileName || 'jadval.jpg', 180);
      const mimeType = sanitizeText(req.body?.mimeType || 'image/jpeg', 100);
      const base64Data =
        typeof req.body?.base64Data === 'string' ? req.body.base64Data.slice(0, 7_000_000) : undefined;
      const textContent =
        typeof req.body?.textContent === 'string' ? req.body.textContent.slice(0, 30_000) : undefined;
      const defaultDay =
        typeof req.body?.defaultDay === 'string' ? sanitizeText(req.body.defaultDay, 20) : undefined;

      if (!base64Data && !textContent) {
        res.status(400).json({ error: 'Rasm, PDF yoki matnli fayl yuklang' });
        return;
      }

      const result = await parseScheduleDocument({
        fileName,
        mimeType,
        base64Data,
        textContent,
        defaultDay: defaultDay as any,
      });

      res.json({
        items: result.items,
        homeworks: result.homeworks,
        detectedSource: result.detectedSource,
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Jadvalni o‘qishda xatolik yuz berdi',
      });
    }
  });

  app.get('/api/bot/schedules', (req, res) => {
    const chatId = typeof req.query?.chatId === 'string' ? req.query.chatId : undefined;
    res.json(telegramBot.getWeeklySchedules(chatId));
  });

  app.post('/api/bot/schedules/clear', (req, res) => {
    const chatId = typeof req.body?.chatId === 'string' ? req.body.chatId : undefined;
    telegramBot.clearWeeklySchedules(chatId);
    res.json({ ok: true });
  });

  // Interactive Bot Conversation Turn (in-app Bot Studio supports /profil, /til, /viktorina, /ovqat, /ruletka, /uyqu, /najot, /kapsula & callbacks)
  app.post('/api/bot/message', async (req, res) => {
    try {
      const chatId =
        isValidTargetChat(req.body?.chatId)
          ? String(req.body.chatId).trim()
          : sanitizeText(req.body?.sessionChatKey || 'studio_web_chat', 64) || 'studio_web_chat';
      const callbackData =
        typeof req.body?.callbackData === 'string' ? req.body.callbackData.trim() : '';
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const fullName = sanitizeText(req.body?.studentName || 'Talaba', 60) || 'Talaba';
      const dispatchLive = isValidTargetChat(req.body?.chatId);
      const requestedLang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : '';
      if (isValidBotLang(requestedLang)) {
        telegramBot.setChatLanguage(chatId, requestedLang);
      }

      if (callbackData) {
        const result = await telegramBot.processWebCallback({
          chatId,
          callbackData,
          fullName,
          dispatchLive,
        });
        res.json(result);
        return;
      }

      const result = await telegramBot.processBotConversationTurn({
        chatId,
        text,
        fullName,
        dispatchLive,
      });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Bot xabarini qayta ishlashda xatolik',
      });
    }
  });

  // Send any of the 15 Premium Stickers to live Telegram
  app.post('/api/bot/send-sticker', async (req, res) => {
    const key = String(req.body?.stickerKey || 'welcome') as BotStickerKey;
    const chatId = req.body?.chatId;
    const found = PREMIUM_STICKER_LIST.find((s) => s.key === key);
    if (!found) {
      res.status(400).json({ error: 'Stiker topilmadi' });
      return;
    }
    const sentLive = await telegramBot.dispatchStickerOnly(
      isValidChatId(chatId) ? chatId : undefined,
      found.key,
      `✨ Premium Stiker: ${found.label}`
    );
    res.json({ ok: true, sticker: found, sentLive });
  });

  // Schedule a live Telegram reminder from Pro Tools / Web / Mini App
  app.post('/api/bot/reminder', (req, res) => {
    const text = sanitizeText(req.body?.text, 300);
    const minutes = Number(req.body?.minutes || 15);
    const chatId = req.body?.chatId;
    if (!text) {
      res.status(400).json({ error: 'Eslatma matnini kiriting' });
      return;
    }
    const item = telegramBot.scheduleReminder({
      chatId: isValidChatId(chatId) ? chatId : undefined,
      minutes: Number.isFinite(minutes) ? minutes : 15,
      title: 'Qadam Pro Eslatma',
      text,
      sticker: 'schedule',
    });
    if (!item) {
      res.status(400).json({ error: 'Telegram Chat ID topilmadi' });
      return;
    }
    res.json({ ok: true, reminder: item });
  });

  // Send 16:9 Description Picture banner to live Telegram chat for BotFather setup
  app.post('/api/bot/send-description-pic', async (req, res) => {
    const chatId = req.body?.chatId;
    const sentLive = await telegramBot.dispatchDescriptionPicture(
      isValidChatId(chatId) ? chatId : undefined
    );
    const profile = telegramBot.getProfile();
    res.json({
      ok: true,
      sentLive,
      descriptionPicPath: profile.descriptionPicPath,
    });
  });

  // AI Yordamchi Boyqush (Helper Owl) Endpoint
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question : '';
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const ctx = req.body?.context || {};
      const result = await askOwlAssistant({
        question,
        history,
        context: {
          studentName: sanitizeText(ctx.studentName || 'Talaba', 60) || 'Talaba',
          studentGroup: sanitizeText(ctx.studentGroup || 'KI-214', 32) || 'KI-214',
          currentGpa: Number(ctx.currentGpa || 4.6),
          currentXp: Number(ctx.currentXp || 1280),
          schedules: Array.isArray(ctx.schedules) ? ctx.schedules.slice(0, 20) : [],
          homeworks: Array.isArray(ctx.homeworks) ? ctx.homeworks.slice(0, 20) : [],
          exams: Array.isArray(ctx.exams) ? ctx.exams.slice(0, 15) : [],
          grades: Array.isArray(ctx.grades) ? ctx.grades.slice(0, 20) : [],
        },
      });
      res.json({
        reply: result.reply,
        stickerKey: result.stickerKey,
        stickerPath: STICKER_PATHS[result.stickerKey as BotStickerKey] || STICKER_PATHS.owl_genius,
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Yordamchi Boyqush javob bera olmadi',
      });
    }
  });

  // Trigger /start (first run prompts language choice across 10 languages unless lang selected)
  app.post('/api/bot/start', async (req, res) => {
    const studentName = sanitizeText(req.body?.studentName || 'Talaba', 60) || 'Talaba';
    const chatId = req.body?.chatId;
    if (chatId !== undefined && chatId !== '' && !isValidTargetChat(chatId)) {
      res.status(400).json({ error: 'Noto‘g‘ri Telegram Chat ID formati' });
      return;
    }

    const sessionKey =
      isValidTargetChat(chatId)
        ? String(chatId).trim()
        : sanitizeText(req.body?.sessionChatKey || 'studio_web_chat', 64) || 'studio_web_chat';
    const requestedLang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : '';
    if (isValidBotLang(requestedLang)) {
      telegramBot.setChatLanguage(sessionKey, requestedLang);
    }

    const post = !telegramBot.hasSelectedLanguage(sessionKey)
      ? telegramBot.buildLanguageSelectorPost()
      : telegramBot.buildStartMenu(studentName, telegramBot.getChatLanguage(sessionKey));

    const sentLive = await telegramBot.dispatchToTelegram(
      isValidTargetChat(chatId) ? String(chatId).trim() : undefined,
      post
    );
    res.json({ post: { ...post, sentLive } });
  });

  // Dispatch homework post + premium sticker to Telegram Bot
  app.post('/api/bot/send-homework', async (req, res) => {
    const subject = sanitizeText(req.body?.subject, 100);
    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description || '', 500);
    const dueDate = sanitizeText(req.body?.dueDate, 32);
    const priority = sanitizeText(req.body?.priority || 'Muhim', 20);
    const chatId = req.body?.chatId;

    if (!subject || !title || !dueDate) {
      res.status(400).json({ error: 'Fan, vazifa nomi va muddat kiritilishi shart' });
      return;
    }
    if (chatId !== undefined && chatId !== '' && !isValidChatId(chatId)) {
      res.status(400).json({ error: 'Noto‘g‘ri Telegram Chat ID formati' });
      return;
    }

    const appUrl = getAppUrl();
    const post: BotPostPayload = {
      id: `hw_${Date.now()}`,
      command: '/vazifalar',
      title: `Yangi Uyga Vazifa: ${subject}`,
      text: [
        `Topshiriq: ${title}`,
        description ? `Izoh: ${description}` : '',
        `Muddat: ${dueDate} · Muhimlik: ${priority}`,
        '',
        'Vazifani bajarib +25 XP oling va reytingda ko‘tariling!',
      ]
        .filter(Boolean)
        .join('\n'),
      sticker: 'homework',
      stickerPath: STICKER_PATHS.homework,
      buttons: [
        [
          { text: '✅ Bajarildi deb belgilash', callbackData: 'menu_homeworks', color: 'emerald' },
          { text: '📅 Dars jadvali', callbackData: 'menu_schedule', color: 'violet' },
        ],
        [{ text: 'open', webAppUrl: appUrl, color: 'azure' }],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };

    const sentLive = await telegramBot.dispatchToTelegram(chatId, post);
    res.json({ post: { ...post, sentLive } });
  });

  // Dispatch exam reminder + sticker to Telegram Bot
  app.post('/api/bot/send-exam', async (req, res) => {
    const subject = sanitizeText(req.body?.subject, 100);
    const examDate = sanitizeText(req.body?.examDate, 32);
    const examTime = sanitizeText(req.body?.examTime, 10);
    const room = sanitizeText(req.body?.room, 40);
    const format = sanitizeText(req.body?.format || 'Test', 20);
    const chatId = req.body?.chatId;

    if (!subject || !examDate || !examTime || !room) {
      res.status(400).json({ error: 'Imtihon ma’lumotlari to‘liq emas' });
      return;
    }
    if (chatId !== undefined && chatId !== '' && !isValidChatId(chatId)) {
      res.status(400).json({ error: 'Noto‘g‘ri Telegram Chat ID formati' });
      return;
    }

    const appUrl = getAppUrl();
    const post: BotPostPayload = {
      id: `ex_${Date.now()}`,
      command: '/imtihonlar',
      title: `Imtihon Eslatmasi: ${subject}`,
      text: [
        `Sana: ${examDate} · Soat: ${examTime}`,
        `Auditoriya: ${room} · Format: ${format}`,
        '',
        'Tayyorgarlikni tekshiring va imtihondan 15 daqiqa oldin auditoriyada bo‘ling.',
      ].join('\n'),
      sticker: 'trophy',
      stickerPath: STICKER_PATHS.trophy,
      buttons: [
        [
          { text: '📊 Baholarni ko‘rish', callbackData: 'menu_grades', color: 'amber' },
          { text: '🏆 Peshqadamlar', callbackData: 'menu_leaderboard', color: 'cyan' },
        ],
        [{ text: 'open', webAppUrl: appUrl, color: 'azure' }],
      ],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };

    const sentLive = await telegramBot.dispatchToTelegram(chatId, post);
    res.json({ post: { ...post, sentLive } });
  });

  // 10-Language Bot Support APIs
  app.get('/api/bot/languages', (_req, res) => {
    res.json({ languages: BOT_LANGUAGES });
  });

  app.post('/api/bot/language', async (req, res) => {
    const langRaw = String(req.body?.lang || '').trim();
    if (!isValidBotLang(langRaw)) {
      res.status(400).json({ error: 'Noto‘g‘ri til kodi' });
      return;
    }
    const chatId = req.body?.chatId;
    const sessionKey =
      isValidTargetChat(chatId)
        ? String(chatId).trim()
        : sanitizeText(req.body?.sessionChatKey || 'studio_web_chat', 64) || 'studio_web_chat';
    const studentName = sanitizeText(req.body?.studentName || 'Talaba', 60) || 'Talaba';

    telegramBot.setChatLanguage(sessionKey, langRaw);
    const post = telegramBot.buildStartMenu(studentName, langRaw);
    const sentLive = isValidTargetChat(chatId)
      ? await telegramBot.dispatchToTelegram(String(chatId).trim(), post)
      : false;
    res.json({ ok: true, lang: langRaw, locale: getBotStrings(langRaw), post: { ...post, sentLive } });
  });

  // Group / Channel Live Quiz Rooms & Creator
  app.post('/api/quiz/rooms', async (req, res) => {
    try {
      const title = sanitizeText(req.body?.title || 'open Viktorina Bellashuvi', 90) || 'open Viktorina Bellashuvi';
      const hostName = sanitizeText(req.body?.hostName || 'Talaba', 60) || 'Talaba';
      const targetChatIdRaw = typeof req.body?.targetChatId === 'string' ? req.body.targetChatId.trim() : 'web_solo';
      if (targetChatIdRaw !== 'web_solo' && targetChatIdRaw !== '' && !isValidTargetChat(targetChatIdRaw)) {
        res.status(400).json({ error: 'Guruh/Kanal manzili (@kanal yoki Chat ID) noto‘g‘ri formatda' });
        return;
      }

      const qtRaw = String(req.body?.questionType || 'mixed') as QuizQuestionType;
      const questionType: QuizQuestionType = ['abcd', 'truefalse', 'math', 'mixed'].includes(qtRaw)
        ? qtRaw
        : 'mixed';
      const topic = sanitizeText(req.body?.topic || 'Aralash', 40) || 'Aralash';
      const questionLimit = Math.max(1, Math.min(30, Number(req.body?.questionLimit || 5)));
      const secondsPerQuestion = Math.max(8, Math.min(60, Number(req.body?.secondsPerQuestion || 15)));
      const langRaw = String(req.body?.lang || 'uz').trim();
      const lang = isValidBotLang(langRaw) ? langRaw : 'uz';

      const customRaw = Array.isArray(req.body?.customQuestions) ? req.body.customQuestions : [];
      const customQuestions: QuizQuestionDef[] = customRaw
        .slice(0, 30)
        .map((q: any, idx: number) => {
          const opts = Array.isArray(q?.options)
            ? q.options.map((o: unknown) => sanitizeText(o, 120)).filter(Boolean).slice(0, 4)
            : [];
          if (!q?.question || opts.length < 2) return null;
          const correctIndex = Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex || 0)));
          return {
            id: sanitizeText(q.id || `custom_${idx}`, 40) || `custom_${idx}`,
            topic: sanitizeText(q.topic || 'Maxsus savol', 40) || 'Maxsus savol',
            type: opts.length === 2 ? 'truefalse' : 'abcd',
            question: sanitizeText(q.question, 260),
            options: opts,
            correctIndex,
            explanation: sanitizeText(q.explanation || 'Muallif savoli.', 180),
          } as QuizQuestionDef;
        })
        .filter((x: QuizQuestionDef | null): x is QuizQuestionDef => Boolean(x));

      const result = await telegramBot.createAndStartQuizRoom({
        title,
        hostName,
        targetChatId: targetChatIdRaw || 'web_solo',
        questionType,
        topic,
        questionLimit,
        secondsPerQuestion,
        customQuestions,
        lang,
      });

      res.json({
        room: result.room,
        dispatchedToTelegram: result.dispatchedToTelegram,
        leaderboard: getSortedQuizLeaderboard(result.room),
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Viktorina yaratishda xatolik',
      });
    }
  });

  app.get('/api/quiz/rooms/:roomId', (req, res) => {
    const room = telegramBot.getQuizRoom(req.params.roomId);
    if (!room) {
      res.status(404).json({ error: 'Viktorina topilmadi' });
      return;
    }
    res.json({ room, leaderboard: getSortedQuizLeaderboard(room) });
  });

  app.post('/api/quiz/rooms/:roomId/answer', (req, res) => {
    const roomId = req.params.roomId;
    const questionIndex = Number(req.body?.questionIndex ?? 0);
    const optionIndex = Number(req.body?.optionIndex ?? 0);
    const participantId = sanitizeText(req.body?.participantId || 'web_student', 64) || 'web_student';
    const participantName = sanitizeText(req.body?.participantName || 'Talaba', 60) || 'Talaba';
    const participantUsername = sanitizeText(req.body?.participantUsername || '', 64) || undefined;

    const result = telegramBot.recordQuizAnswer({
      roomId,
      questionIndex,
      optionIndex,
      participantId,
      participantName,
      participantUsername,
    });
    if (!result.ok || !result.room) {
      res.status(404).json({ error: 'Savol yoki viktorina topilmadi' });
      return;
    }
    res.json({
      ...result,
      leaderboard: getSortedQuizLeaderboard(result.room),
    });
  });

  app.post('/api/quiz/rooms/:roomId/next', async (req, res) => {
    const langRaw = String(req.body?.lang || 'uz').trim();
    const lang = isValidBotLang(langRaw) ? langRaw : 'uz';
    const room = await telegramBot.advanceOrFinishQuizRoom(req.params.roomId, lang);
    if (!room) {
      res.status(404).json({ error: 'Viktorina topilmadi' });
      return;
    }
    res.json({ room, leaderboard: getSortedQuizLeaderboard(room) });
  });

  app.post('/api/quiz/rooms/:roomId/finish', async (req, res) => {
    const langRaw = String(req.body?.lang || 'uz').trim();
    const lang = isValidBotLang(langRaw) ? langRaw : 'uz';
    const room = await telegramBot.finishQuizRoomAndBroadcast(req.params.roomId, lang);
    if (!room) {
      res.status(404).json({ error: 'Viktorina topilmadi' });
      return;
    }
    res.json({
      room,
      leaderboard: getSortedQuizLeaderboard(room),
      postedSummaryToTelegram: Boolean(room.postedSummaryToTelegram),
    });
  });

  // Student Food Recipe Dispatch to Telegram
  app.post('/api/bot/send-food', async (req, res) => {
    const title = sanitizeText(req.body?.title || 'Talaba Taomi', 120);
    const text = sanitizeText(req.body?.text || '', 900);
    const chatId = req.body?.chatId;
    if (!title || !text) {
      res.status(400).json({ error: 'Taom nomi va retsepti kiritilishi shart' });
      return;
    }
    if (chatId !== undefined && chatId !== '' && !isValidTargetChat(chatId)) {
      res.status(400).json({ error: 'Noto‘g‘ri Telegram Chat ID yoki @kanal manzili' });
      return;
    }
    const post: BotPostPayload = {
      id: `food_send_${Date.now()}`,
      command: '/ovqat',
      title: `🍽️ ${title}`,
      text,
      sticker: 'coffee',
      stickerPath: STICKER_PATHS.coffee,
      buttons: [[{ text: 'open · Talaba Ovqat Studiyasi', webAppUrl: getAppUrl(), color: 'azure' }]],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
    const sentLive = await telegramBot.dispatchToTelegram(
      isValidTargetChat(chatId) ? String(chatId).trim() : undefined,
      post
    );
    res.json({ ok: true, post: { ...post, sentLive } });
  });

  // Group Wheel Winner Dispatch to Telegram
  app.post('/api/bot/send-wheel', async (req, res) => {
    const names = Array.isArray(req.body?.names)
      ? req.body.names.map((n: unknown) => sanitizeText(n, 40)).filter(Boolean).slice(0, 20)
      : [];
    const winner = sanitizeText(req.body?.winner || names[0] || 'Talaba', 80);
    const condition = sanitizeText(req.body?.condition || '', 120);
    const mode = sanitizeText(req.body?.mode || 'students', 24);
    const chatId = req.body?.chatId;
    if (chatId !== undefined && chatId !== '' && !isValidTargetChat(chatId)) {
      res.status(400).json({ error: 'Noto‘g‘ri Telegram Chat ID yoki @kanal manzili' });
      return;
    }
    const post: BotPostPayload = {
      id: `wheel_send_${Date.now()}`,
      command: '/ruletka',
      title:
        mode === 'conditions'
          ? '🎯 3D Shartlar Ruletkasi Natijasi!'
          : '🎡 Adolatli 3D Guruh Ruletkasi Natijasi!',
      text: [
        names.length > 0 ? `Variantlar (${names.length} ta): ${names.join(', ')}` : '',
        mode === 'conditions'
          ? `🎯 Tanlangan shart: ${winner}!`
          : `🏆 Tasodifiy tanlangan g‘olib: ${winner}!`,
        condition ? `⚡ Tushgan shart / vazifa: ${condition}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      sticker: 'gift',
      stickerPath: STICKER_PATHS.gift,
      buttons: [[{ text: '🔄 Yana aylantirish', callbackData: 'menu_wheel', color: 'violet' }]],
      sentLive: false,
      timestamp: new Date().toISOString(),
    };
    const sentLive = await telegramBot.dispatchToTelegram(
      isValidTargetChat(chatId) ? String(chatId).trim() : undefined,
      post
    );
    res.json({ ok: true, post: { ...post, sentLive } });
  });

  // Telegram Webhook endpoint
  app.post('/api/bot/webhook', async (req, res) => {
    await telegramBot.handleIncomingUpdate(req.body);
    res.json({ ok: true });
  });

  if (!isProduction) {
    // Serve a real classic Service Worker in dev mode so Chrome/Android/Desktop PWA installability passes 100%
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const CACHE_NAME = 'open-pwa-v4';
const CORE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/splash-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => null)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
    ])
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/@vite/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => null);
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => null);
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
`);
    });

    // Serve a clean WebSocket-free /@vite/client shim when HMR is disabled behind HTTPS reverse proxy
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
export class ErrorOverlay {}
export function createHotContext() {
  return {
    accept() {},
    prune() {},
    dispose() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`open server running on http://0.0.0.0:${PORT}`);

    // 24/7 keep-alive heartbeat so bot polling & userbot identity stay warm continuously
    const keepAliveTimer = setInterval(() => {
      userbotManager.setBotIdentity(telegramBot.getBotUsername(), telegramBot.getBotId());
      void fetch(`http://127.0.0.1:${PORT}/api/health`).catch(() => null);
    }, 45000);
    keepAliveTimer.unref?.();
  });
}

// Non-fatal process-level error guards so transient network drops never crash the 24/7 bot
process.on('unhandledRejection', (err) => {
  console.warn('[open-24/7] Unhandled rejection caught:', err instanceof Error ? err.message : err);
});
process.on('uncaughtException', (err) => {
  console.warn('[open-24/7] Uncaught exception caught:', err instanceof Error ? err.message : err);
});

void startServer();
