import crypto from 'crypto';

export type SecurityVerdict = 'safe' | 'suspicious' | 'dangerous';

export interface SecurityScanReport {
  kind: 'link' | 'qr' | 'file' | 'image' | 'message';
  verdict: SecurityVerdict;
  score: number;
  title: string;
  summary: string;
  reasons: string[];
  extractedTarget?: string;
  sha256?: string;
  detectedType?: string;
}

export interface TelegramSessionProfile {
  id: string;
  username: string;
  displayName: string;
  groupName: string;
  telegramId?: string;
  phone?: string;
  profileLinked: boolean;
  userbotConnected?: boolean;
  codeLength: 6 | 8;
}

interface PendingOtpRecord {
  username: string;
  displayName: string;
  groupName: string;
  codeLength: 6 | 8;
  salt: string;
  hash: string;
  startToken: string;
  deliveryCode: string;
  deliveredToTelegram: boolean;
  expiresAt: number;
  attempts: number;
  purpose: 'login' | 'link';
  telegramId?: string;
  phone?: string;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const USERNAME_REGEX = /^@?[a-zA-Z0-9_]{3,32}$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const TELEGRAM_ID_REGEX = /^\d{5,20}$/;

const pendingOtps = new Map<string, PendingOtpRecord>();
const linkedProfiles = new Map<string, TelegramSessionProfile>();

const SUSPICIOUS_TLDS = new Set([
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'xyz',
  'top',
  'click',
  'work',
  'zip',
  'mov',
  'loan',
]);

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'clck.ru',
]);

const TRUSTED_EDU_OR_KNOWN_HOSTS = new Set([
  'telegram.org',
  't.me',
  'core.telegram.org',
  'google.com',
  'github.com',
  'wikipedia.org',
  'edu.uz',
  'tuit.uz',
  'hemis.uz',
  'gov.uz',
]);

const PHISHING_KEYWORDS = [
  'teleram',
  'telegarm',
  'teleqram',
  'tg-bonus',
  'telegram-gift',
  'premium-free',
  'payme-bonus',
  'click-bonus',
  'uzcard-gift',
  'humo-bonus',
  'verify-wallet',
  'login-update',
  'free-stars',
  'airdrop-claim',
];

const DANGEROUS_EXTENSIONS = new Set([
  'exe',
  'apk',
  'bat',
  'cmd',
  'scr',
  'vbs',
  'js',
  'jse',
  'ps1',
  'msi',
  'hta',
  'com',
  'pif',
  'jar',
  'sh',
  'elf',
]);

export function normalizeTelegramUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!USERNAME_REGEX.test(trimmed)) return '';
  return trimmed.startsWith('@') ? trimmed.toLowerCase() : `@${trimmed.toLowerCase()}`;
}

export function createOtpChallenge(params: {
  username: string;
  displayName?: string;
  groupName?: string;
  codeLength: 6 | 8;
  purpose: 'login' | 'link';
  telegramId?: string;
  phone?: string;
}): { code: string; username: string; startToken: string; expiresInSeconds: number } {
  const normUser = normalizeTelegramUsername(params.username);
  if (!normUser) {
    throw new Error('Telegram username noto‘g‘ri (masalan: @talaba_uz)');
  }

  const len = params.codeLength === 8 ? 8 : 6;
  const min = len === 8 ? 10000000 : 100000;
  const max = len === 8 ? 99999999 : 999999;
  const code = String(crypto.randomInt(min, max + 1));

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(code, salt, 32).toString('hex');
  const startToken = `otp_${crypto.randomBytes(8).toString('hex')}`;

  const safeDisplay =
    typeof params.displayName === 'string' && params.displayName.trim()
      ? params.displayName.trim().slice(0, 60)
      : normUser.slice(1);

  const safeGroup =
    typeof params.groupName === 'string' && params.groupName.trim()
      ? params.groupName.trim().slice(0, 32)
      : 'KI-214';

  const safeTgId =
    typeof params.telegramId === 'string' && TELEGRAM_ID_REGEX.test(params.telegramId.trim())
      ? params.telegramId.trim()
      : undefined;

  const safePhone =
    typeof params.phone === 'string' && PHONE_REGEX.test(params.phone.trim())
      ? params.phone.trim().slice(0, 20)
      : undefined;

  pendingOtps.set(`${params.purpose}:${normUser}`, {
    username: normUser,
    displayName: safeDisplay,
    groupName: safeGroup,
    codeLength: len,
    salt,
    hash,
    startToken,
    deliveryCode: code,
    deliveredToTelegram: false,
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
    purpose: params.purpose,
    telegramId: safeTgId,
    phone: safePhone,
  });

  return {
    code,
    username: normUser,
    startToken,
    expiresInSeconds: 300,
  };
}

export function getOtpChallengeByStartToken(startToken: string): {
  key: string;
  username: string;
  displayName: string;
  codeLength: 6 | 8;
  purpose: 'login' | 'link';
  code: string;
} | null {
  const clean = typeof startToken === 'string' ? startToken.trim() : '';
  if (!clean) return null;
  for (const [key, rec] of pendingOtps.entries()) {
    if (rec.startToken === clean) {
      if (Date.now() > rec.expiresAt) {
        pendingOtps.delete(key);
        return null;
      }
      return {
        key,
        username: rec.username,
        displayName: rec.displayName,
        codeLength: rec.codeLength,
        purpose: rec.purpose,
        code: rec.deliveryCode,
      };
    }
  }
  return null;
}

export function markOtpDeliveredToTelegram(
  username: string,
  purpose: 'login' | 'link',
  telegramId?: string
): void {
  const normUser = normalizeTelegramUsername(username);
  if (!normUser) return;
  const rec = pendingOtps.get(`${purpose}:${normUser}`);
  if (!rec) return;
  rec.deliveredToTelegram = true;
  if (telegramId && TELEGRAM_ID_REGEX.test(telegramId.trim())) {
    rec.telegramId = telegramId.trim();
  }
}

export function getOtpChallengeStatus(
  username: string,
  purpose: 'login' | 'link'
): { active: boolean; deliveredToTelegram: boolean } {
  const normUser = normalizeTelegramUsername(username);
  if (!normUser) return { active: false, deliveredToTelegram: false };
  const key = `${purpose}:${normUser}`;
  const rec = pendingOtps.get(key);
  if (!rec) return { active: false, deliveredToTelegram: false };
  if (Date.now() > rec.expiresAt) {
    pendingOtps.delete(key);
    return { active: false, deliveredToTelegram: false };
  }
  return {
    active: true,
    deliveredToTelegram: rec.deliveredToTelegram,
  };
}

export function verifyOtpChallenge(params: {
  username: string;
  code: string;
  purpose: 'login' | 'link';
}): { token: string; session: TelegramSessionProfile } {
  const normUser = normalizeTelegramUsername(params.username);
  if (!normUser) {
    throw new Error('Telegram username noto‘g‘ri');
  }
  const cleanCode = typeof params.code === 'string' ? params.code.replace(/\s+/g, '') : '';
  if (!/^\d{6,8}$/.test(cleanCode)) {
    throw new Error('Kod 6 yoki 8 ta raqamdan iborat bo‘lishi kerak');
  }

  const key = `${params.purpose}:${normUser}`;
  const record = pendingOtps.get(key);
  if (!record) {
    throw new Error('Tasdiqlash kodi topilmadi. Avval kod so‘rang.');
  }
  if (Date.now() > record.expiresAt) {
    pendingOtps.delete(key);
    throw new Error('Kod muddati tugagan. Yangi kod oling.');
  }
  record.attempts += 1;
  if (record.attempts > 5) {
    pendingOtps.delete(key);
    throw new Error('Juda ko‘p noto‘g‘ri urinish. Yangi kod so‘rang.');
  }

  const expectedBuf = Buffer.from(record.hash, 'hex');
  const actualBuf = crypto.scryptSync(cleanCode, record.salt, 32);
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    throw new Error('Kiritilgan kod noto‘g‘ri.');
  }

  pendingOtps.delete(key);

  const existingProfile = linkedProfiles.get(normUser);
  const session: TelegramSessionProfile = {
    id: `tg_${crypto.createHash('sha256').update(normUser).digest('hex').slice(0, 16)}`,
    username: normUser,
    displayName: record.displayName || existingProfile?.displayName || normUser.slice(1),
    groupName: record.groupName || existingProfile?.groupName || 'KI-214',
    telegramId:
      record.telegramId ||
      existingProfile?.telegramId ||
      String(100000000 + (parseInt(crypto.createHash('sha256').update(normUser).digest('hex').slice(0, 7), 16) % 899999999)),
    phone: record.phone || existingProfile?.phone,
    profileLinked: params.purpose === 'link' ? true : Boolean(existingProfile?.profileLinked),
    codeLength: record.codeLength,
  };

  linkedProfiles.set(normUser, session);
  const token = signSessionToken(session);
  return { token, session };
}

export function createInstantTelegramSession(params: {
  username: string;
  displayName?: string;
  groupName?: string;
  telegramId?: string;
}): { token: string; session: TelegramSessionProfile } {
  const normUser = normalizeTelegramUsername(params.username);
  if (!normUser) {
    throw new Error('Telegram @username noto‘g‘ri (masalan: @talaba_uz)');
  }

  const existingProfile = linkedProfiles.get(normUser);
  const safeDisplay =
    typeof params.displayName === 'string' && params.displayName.trim()
      ? params.displayName.trim().slice(0, 60)
      : existingProfile?.displayName || normUser.slice(1);
  const safeGroup =
    typeof params.groupName === 'string' && params.groupName.trim()
      ? params.groupName.trim().slice(0, 32)
      : existingProfile?.groupName || 'KI-214';
  const safeTgId =
    typeof params.telegramId === 'string' && TELEGRAM_ID_REGEX.test(params.telegramId.trim())
      ? params.telegramId.trim()
      : existingProfile?.telegramId ||
        String(
          100000000 +
            (parseInt(crypto.createHash('sha256').update(normUser).digest('hex').slice(0, 7), 16) %
              899999999)
        );

  const session: TelegramSessionProfile = {
    id: `tg_${crypto.createHash('sha256').update(normUser).digest('hex').slice(0, 16)}`,
    username: normUser,
    displayName: safeDisplay,
    groupName: safeGroup,
    telegramId: safeTgId,
    phone: existingProfile?.phone,
    profileLinked: Boolean(existingProfile?.profileLinked),
    userbotConnected: Boolean(existingProfile?.userbotConnected),
    codeLength: existingProfile?.codeLength || 6,
  };

  linkedProfiles.set(normUser, session);
  const token = signSessionToken(session);
  return { token, session };
}

export function signSessionToken(session: TelegramSessionProfile): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...session,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): TelegramSessionProfile | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as TelegramSessionProfile & {
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return {
      id: parsed.id,
      username: parsed.username,
      displayName: parsed.displayName,
      groupName: parsed.groupName,
      telegramId: parsed.telegramId,
      phone: parsed.phone,
      profileLinked: Boolean(parsed.profileLinked),
      userbotConnected: Boolean(parsed.userbotConnected),
      codeLength: parsed.codeLength === 8 ? 8 : 6,
    };
  } catch {
    return null;
  }
}

// Offline Static URL & Link Security Analyzer (Zero SSRF — never fetches external URLs)
export function analyzeUrlSecurity(
  rawInput: string,
  kind: 'link' | 'qr' = 'link'
): SecurityScanReport {
  const trimmed = rawInput.trim().slice(0, 1000);
  const reasons: string[] = [];
  let riskPoints = 0;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return {
      kind,
      verdict: 'dangerous',
      score: 98,
      title: kind === 'qr' ? 'QR kodda xavfli skript aniqlandi' : 'Xavfli skript havolasi',
      summary: 'Ushbu havola brauzerda zararli kod bajarishga urinishi mumkin. Ochmang!',
      reasons: ['Xavfli protokol (javascript: / data: / vbscript:) aniqlandi'],
      extractedTarget: trimmed,
    };
  }

  let parsed: URL | null = null;
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(normalized);
  } catch {
    return {
      kind,
      verdict: 'suspicious',
      score: 45,
      title: kind === 'qr' ? 'QR kod matni o‘qildi' : 'Nostandart matn / havola',
      summary: 'QR yoki matn oddiy ko‘rinishda, lekin to‘g‘ri URL manzili emas.',
      reasons: ['To‘liq veb-manzil tuzilmasi topilmadi'],
      extractedTarget: trimmed,
    };
  }

  const host = parsed.hostname.toLowerCase();
  const fullUrlLower = parsed.href.toLowerCase();

  if (parsed.protocol === 'http:') {
    riskPoints += 25;
    reasons.push('Shifrlanmagan HTTP protokoli ishlatilgan (HTTPS emas)');
  }
  if (parsed.username || parsed.password || trimmed.includes('@')) {
    riskPoints += 50;
    reasons.push('Havolada "@" orqali chalg‘ituvchi manzil (spoofing) belgisi bor');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) {
    riskPoints += 55;
    reasons.push('Domen o‘rniga to‘g‘ridan-to‘g‘ri IP manzil ko‘rsatilgan');
  }
  if (host.includes('xn--')) {
    riskPoints += 55;
    reasons.push('Punycode (xn--) o‘xshash harflar bilan soxta domen xavfi');
  }

  const parts = host.split('.');
  const tld = parts[parts.length - 1] || '';
  if (SUSPICIOUS_TLDS.has(tld)) {
    riskPoints += 30;
    reasons.push(`Yuqori xavfli domen hududi (.${tld})`);
  }
  if (parts.length >= 4) {
    riskPoints += 20;
    reasons.push('Haddan tashqari ko‘p subdomenlar ishlatilgan');
  }
  if (SHORTENER_HOSTS.has(host)) {
    riskPoints += 25;
    reasons.push('Qisqartirilgan havola — yakuniy manzil yashirilgan');
  }

  for (const kw of PHISHING_KEYWORDS) {
    if (fullUrlLower.includes(kw)) {
      riskPoints += 65;
      reasons.push(`Fishing / soxta brend belgisi aniqlandi ("${kw}")`);
      break;
    }
  }

  const pathname = parsed.pathname.toLowerCase();
  for (const ext of DANGEROUS_EXTENSIONS) {
    if (pathname.endsWith(`.${ext}`)) {
      riskPoints += 75;
      reasons.push(`Yuklanuvchi xavfli fayl kengaytmasi (.${ext})`);
      break;
    }
  }

  const isKnownSafe = Array.from(TRUSTED_EDU_OR_KNOWN_HOSTS).some(
    (trusted) => host === trusted || host.endsWith(`.${trusted}`)
  );

  if (isKnownSafe && riskPoints === 0) {
    reasons.push('Tasdiqlangan rasmiy yoki ta’lim domeni');
  } else if (reasons.length === 0) {
    reasons.push('HTTPS himoyasi mavjud va shubhali fishing belgilari topilmadi');
  }

  const clampedScore = Math.min(100, riskPoints);
  const verdict: SecurityVerdict =
    clampedScore >= 55 ? 'dangerous' : clampedScore >= 25 ? 'suspicious' : 'safe';

  return {
    kind,
    verdict,
    score: clampedScore,
    title:
      verdict === 'dangerous'
        ? `${kind === 'qr' ? 'QR kod' : 'Havola'} XAVFLI (${host})`
        : verdict === 'suspicious'
        ? `${kind === 'qr' ? 'QR kod' : 'Havola'} shubhali (${host})`
        : `${kind === 'qr' ? 'QR kod' : 'Havola'} xavfsiz (${host})`,
    summary:
      verdict === 'dangerous'
        ? 'Fishing, zararli fayl yoki soxta domen belgilari aniqlandi. Ushbu manzilga kirmang.'
        : verdict === 'suspicious'
        ? 'Ehtiyot bo‘ling: manzilda noaniq yoki shifrlanmagan belgilar mavjud.'
        : 'Havolada zararli belgilar aniqlanmadi.',
    reasons,
    extractedTarget: parsed.href,
  };
}

export function extractAndScanLinks(text: string): SecurityScanReport[] {
  const urlMatches = text.match(/(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/gi) || [];
  return urlMatches.slice(0, 5).map((u) => analyzeUrlSecurity(u, 'link'));
}

export function inspectFileSecurity(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  headerHex: string;
  sha256?: string;
}): SecurityScanReport {
  const cleanName = params.fileName.trim().slice(0, 180) || 'noma_lum_fayl';
  const lowerName = cleanName.toLowerCase();
  const hex = (params.headerHex || '').toUpperCase().replace(/[^0-9A-F]/g, '');
  const reasons: string[] = [];
  let riskPoints = 0;

  const segments = lowerName.split('.');
  const ext = segments.length > 1 ? segments[segments.length - 1] : '';

  if (segments.length >= 3) {
    const prevExt = segments[segments.length - 2];
    if (['jpg', 'jpeg', 'png', 'pdf', 'doc', 'docx', 'mp4'].includes(prevExt) && DANGEROUS_EXTENSIONS.has(ext)) {
      riskPoints += 90;
      reasons.push(`Ikki qavatli niqoblangan kengaytma (.${prevExt}.${ext})`);
    }
  }

  if (DANGEROUS_EXTENSIONS.has(ext)) {
    riskPoints += 75;
    reasons.push(`Ijro etiluvchi yoki xavfli fayl turi (.${ext})`);
  }

  let detectedType = 'Noma’lum format';
  if (hex.startsWith('4D5A')) {
    detectedType = 'Windows EXE / DLL (MZ)';
    riskPoints += 95;
    reasons.push('Fayl sarlavhasi bajariluvchi Windows dasturi (MZ/EXE) ekanini ko‘rsatmoqda');
  } else if (hex.startsWith('7F454C46')) {
    detectedType = 'Linux ELF Binary';
    riskPoints += 90;
    reasons.push('Fayl sarlavhasi bajariluvchi ELF dasturi');
  } else if (hex.startsWith('2321')) {
    detectedType = 'Shell / Skript (#!)';
    riskPoints += 80;
    reasons.push('Skript fayli (#!) aniqlandi');
  } else if (hex.startsWith('89504E47')) {
    detectedType = 'PNG Rasm';
  } else if (hex.startsWith('FFD8FF')) {
    detectedType = 'JPEG Rasm';
  } else if (hex.startsWith('47494638')) {
    detectedType = 'GIF Rasm';
  } else if (hex.startsWith('25504446')) {
    detectedType = 'PDF Hujjat';
  } else if (hex.startsWith('504B0304')) {
    detectedType = ext === 'apk' ? 'Android APK' : 'ZIP / Office Arxiv';
    if (ext === 'apk') {
      riskPoints += 75;
      reasons.push('Android ilova paketi (.apk) — ishonchsiz manbadan o‘rnatish xavfli');
    }
  } else if (hex.includes('66747970')) {
    detectedType = 'MP4 Video';
  }

  // Extension spoofing check (e.g. .jpg extension but not an image header)
  const isImageExt = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
  if (
    isImageExt &&
    hex.length >= 8 &&
    !hex.startsWith('89504E47') &&
    !hex.startsWith('FFD8FF') &&
    !hex.startsWith('47494638') &&
    !hex.startsWith('52494646')
  ) {
    riskPoints += 65;
    reasons.push(`Kengaytma (.${ext}) faylning haqiqiy baytlari (${detectedType}) bilan mos kelmaydi`);
  }

  if (params.sizeBytes > 50 * 1024 * 1024) {
    riskPoints += 15;
    reasons.push('Fayl hajmi katta (> 50 MB)');
  }

  if (reasons.length === 0) {
    reasons.push(`Magic-bayt imzosi (${detectedType}) fayl kengaytmasiga mos va zararli sarlavha topilmadi`);
  }

  const score = Math.min(100, riskPoints);
  const verdict: SecurityVerdict =
    score >= 55 ? 'dangerous' : score >= 25 ? 'suspicious' : 'safe';

  return {
    kind: isImageExt ? 'image' : 'file',
    verdict,
    score,
    title:
      verdict === 'dangerous'
        ? `Fayl XAVFLI: ${cleanName}`
        : verdict === 'suspicious'
        ? `Fayl shubhali: ${cleanName}`
        : `Fayl xavfsiz: ${cleanName}`,
    summary:
      verdict === 'dangerous'
        ? 'Faylda zararli bajariluvchi kod yoki niqoblangan format aniqlandi. Ochmang!'
        : verdict === 'suspicious'
        ? 'Fayl turi yoki kengaytmasi qo‘shimcha tekshiruvni talab qiladi.'
        : `Fayl haqiqiy ${detectedType} formatida va xavfsiz.`,
    reasons,
    detectedType,
    sha256: params.sha256,
  };
}
