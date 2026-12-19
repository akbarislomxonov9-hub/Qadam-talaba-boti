import { GoogleGenAI } from '@google/genai';

export type DayOfWeekUz =
  | 'Dushanba'
  | 'Seshanba'
  | 'Chorshanba'
  | 'Payshanba'
  | 'Juma'
  | 'Shanba';

export interface ParsedScheduleRow {
  dayOfWeek: DayOfWeekUz;
  subject: string;
  teacher: string;
  room: string;
  startTime: string;
  endTime: string;
  lessonType: "Ma'ruza" | 'Amaliyot' | 'Laboratoriya' | 'Seminar';
}

export interface ParsedHomeworkRow {
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  priority: 'Muhim' | "O'rta" | 'Oddiy';
}

export interface ParsedDocumentResult {
  items: ParsedScheduleRow[];
  homeworks: ParsedHomeworkRow[];
  detectedSource: 'ai' | 'rules';
}

const VALID_DAYS: DayOfWeekUz[] = [
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
];

const VALID_DAYS_SET = new Set<string>(VALID_DAYS);
const VALID_TYPES = new Set(["Ma'ruza", 'Amaliyot', 'Laboratoriya', 'Seminar']);
const TIME_RE = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/;

const SUBJECT_DICTIONARY: Array<{ keywords: string[]; canonical: string }> = [
  { keywords: ['ona tili', 'onatili', 'uzbek tili', 'o‘zbek tili', 'родной язык'], canonical: 'Ona tili' },
  { keywords: ['adabiyot', 'литература', 'literature'], canonical: 'Adabiyot' },
  { keywords: ['matematika', 'oliy matematika', 'математика', 'math'], canonical: 'Matematika' },
  { keywords: ['algebra', 'алгебра'], canonical: 'Algebra' },
  { keywords: ['geometriya', 'геометрия'], canonical: 'Geometriya' },
  { keywords: ['fizika', 'физика', 'physics'], canonical: 'Fizika' },
  { keywords: ['kimyo', 'химия', 'chemistry'], canonical: 'Kimyo' },
  { keywords: ['biologiya', 'биология', 'biology'], canonical: 'Biologiya' },
  { keywords: ['tarix', 'история', 'history'], canonical: 'Tarix' },
  { keywords: ['huquq', 'davlat va huquq', 'право'], canonical: 'Huquqshunoslik' },
  { keywords: ['ingliz tili', 'english', 'английский'], canonical: 'Ingliz tili' },
  { keywords: ['rus tili', 'русский язык'], canonical: 'Rus tili' },
  { keywords: ['informatika', 'информатика', 'computer science'], canonical: 'Informatika' },
  { keywords: ['dasturlash', 'programming', 'python', 'javascript', 'web dasturlash'], canonical: 'Dasturlash' },
  { keywords: ['algoritm', 'algoritmlar', 'data structures'], canonical: 'Algoritmlar va ma’lumotlar tuzilmasi' },
  { keywords: ["ma'lumotlar bazasi", 'malumotlar bazasi', 'database', 'sql'], canonical: "Ma'lumotlar bazasi" },
  { keywords: ['kiberxavfsizlik', 'axborot xavfsizligi', 'cybersecurity'], canonical: 'Axborot xavfsizligi' },
  { keywords: ['iqtisodiyot', 'экономика', 'economics'], canonical: 'Iqtisodiyot' },
  { keywords: ['tarbiya', 'ma’naviyat', 'manaviyat'], canonical: 'Tarbiya' },
  { keywords: ['falsafa', 'философия', 'philosophy'], canonical: 'Falsafa' },
  { keywords: ['geografiya', 'география'], canonical: 'Geografiya' },
  { keywords: ['jismoniy tarbiya', 'sport', 'физкультура'], canonical: 'Jismoniy tarbiya' },
];

const PARA_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: '08:30', end: '09:50' },
  2: { start: '10:00', end: '11:20' },
  3: { start: '11:30', end: '12:50' },
  4: { start: '13:30', end: '14:50' },
  5: { start: '15:00', end: '16:20' },
  6: { start: '16:30', end: '17:50' },
};

function padHm(raw: string): string | null {
  const m = raw.trim().match(TIME_RE);
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function addMinutesToTime(startTime: string, minutesToAdd: number): string {
  const [h, m] = startTime.split(':').map(Number);
  const total = (h * 60 + m + minutesToAdd) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function resolveDayFromText(text: string): DayOfWeekUz | null {
  const lower = text.toLowerCase();
  const aliasMap: Array<[RegExp, DayOfWeekUz]> = [
    [/\b(dushanba|du\b|понедельник|пн|monday|mon)\b/i, 'Dushanba'],
    [/\b(seshanba|se\b|вторник|вт|tuesday|tue)\b/i, 'Seshanba'],
    [/\b(chorshanba|chor|среда|ср|wednesday|wed)\b/i, 'Chorshanba'],
    [/\b(payshanba|pay|четверг|чт|thursday|thu)\b/i, 'Payshanba'],
    [/\b(juma|jum|пятница|пт|friday|fri)\b/i, 'Juma'],
    [/\b(shanba|shan|суббота|сб|saturday|sat)\b/i, 'Shanba'],
  ];
  for (const [re, day] of aliasMap) {
    if (re.test(lower)) return day;
  }

  // DD.MM.YYYY or YYYY-MM-DD weekday detection
  const dmy = text.match(/\b(\d{2})[./-](\d{2})[./-](\d{4})\b/);
  if (dmy) {
    const dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    if (!Number.isNaN(dt.getTime())) {
      const jsDay = dt.getDay(); // 0=Sun, 1=Mon...6=Sat
      if (jsDay >= 1 && jsDay <= 6) {
        return VALID_DAYS[jsDay - 1];
      }
    }
  }
  const ymd = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (ymd) {
    const dt = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    if (!Number.isNaN(dt.getTime())) {
      const jsDay = dt.getDay();
      if (jsDay >= 1 && jsDay <= 6) {
        return VALID_DAYS[jsDay - 1];
      }
    }
  }

  return null;
}

function normalizeDayName(raw: unknown, fallbackDay: DayOfWeekUz = 'Dushanba'): DayOfWeekUz {
  const s = String(raw || '').trim();
  if (VALID_DAYS_SET.has(s)) return s as DayOfWeekUz;
  return resolveDayFromText(s) || fallbackDay;
}

function normalizeLessonType(raw: unknown): ParsedScheduleRow['lessonType'] {
  const s = String(raw || '').trim();
  if (VALID_TYPES.has(s)) return s as ParsedScheduleRow['lessonType'];
  const lower = s.toLowerCase();
  if (lower.includes('lab')) return 'Laboratoriya';
  if (lower.includes('seminar') || lower.includes('sem')) return 'Seminar';
  if (lower.includes('amal') || lower.includes('prak')) return 'Amaliyot';
  return "Ma'ruza";
}

function normalizeRow(raw: any, fallbackDay: DayOfWeekUz = 'Dushanba'): ParsedScheduleRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const dayOfWeek = normalizeDayName(raw.dayOfWeek, fallbackDay);
  const subject = String(raw.subject || '').trim().slice(0, 100);
  const teacher = String(raw.teacher || "O'qituvchi").trim().slice(0, 80) || "O'qituvchi";
  const room = String(raw.room || 'Auditoriya').trim().slice(0, 40) || 'Auditoriya';
  const startTime = padHm(String(raw.startTime || '')) || '';
  if (!subject || !startTime) return null;
  const endTime = padHm(String(raw.endTime || '')) || addMinutesToTime(startTime, 80);
  const lessonType = normalizeLessonType(raw.lessonType);

  return {
    dayOfWeek,
    subject,
    teacher,
    room,
    startTime,
    endTime,
    lessonType,
  };
}

function normalizeHomeworkRow(raw: any): ParsedHomeworkRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const subject = String(raw.subject || '').trim().slice(0, 100);
  const title = String(raw.title || '').trim().slice(0, 160);
  if (!subject || !title) return null;
  const description = String(raw.description || '').trim().slice(0, 400);
  const rawDate = String(raw.dueDate || '').trim();
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
  const rawPrio = String(raw.priority || 'Muhim').trim();
  const priority: ParsedHomeworkRow['priority'] =
    rawPrio === "O'rta" || rawPrio === 'Oddiy' ? rawPrio : 'Muhim';
  return { subject, title, description, dueDate, priority };
}

function tryDeterministicParse(
  text: string,
  defaultDay: DayOfWeekUz = 'Dushanba'
): { items: ParsedScheduleRow[]; homeworks: ParsedHomeworkRow[] } {
  const trimmed = text.trim();
  if (!trimmed) return { items: [], homeworks: [] };

  // 1. JSON payload support
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed);
      const arr: unknown[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.schedules)
        ? json.schedules
        : Array.isArray(json?.items)
        ? json.items
        : [];
      const hwArr: unknown[] = Array.isArray(json?.homeworks) ? json.homeworks : [];
      const items = arr
        .map((r) => normalizeRow(r, defaultDay))
        .filter((r): r is ParsedScheduleRow => Boolean(r));
      const homeworks = hwArr
        .map(normalizeHomeworkRow)
        .filter((h): h is ParsedHomeworkRow => Boolean(h));
      if (items.length > 0 || homeworks.length > 0) {
        return { items, homeworks };
      }
    } catch {
      // Fall through to CSV/text keyword parsing
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
  const items: ParsedScheduleRow[] = [];
  const homeworks: ParsedHomeworkRow[] = [];

  // 2. CSV / Delimited rows (; | tab ,)
  for (const line of lines) {
    const delimiter = /[;|]/.test(line)
      ? /[;|]/
      : line.includes('\t')
      ? '\t'
      : line.split(',').length >= 4
      ? ','
      : null;
    if (!delimiter) continue;
    const parts = line.split(delimiter).map((p) => p.trim().replace(/^"(.*)"$/, '$1'));
    if (parts.length >= 4) {
      const candidate = normalizeRow(
        {
          dayOfWeek: parts[0],
          startTime: parts[1],
          endTime: parts[2],
          subject: parts[3],
          room: parts[4] || 'Auditoriya',
          teacher: parts[5] || "O'qituvchi",
          lessonType: parts[6] || "Ma'ruza",
        },
        defaultDay
      );
      if (candidate) items.push(candidate);
    }
  }
  if (items.length > 0) {
    return { items, homeworks };
  }

  // 3. Natural Uzbek/Russian/English line-by-line & keyword schedule/homework extraction
  let currentDay: DayOfWeekUz = resolveDayFromText(trimmed) || defaultDay;
  let autoParaIdx = 1;

  for (const line of lines) {
    const lineDay = resolveDayFromText(line);
    if (lineDay) currentDay = lineDay;

    const lower = line.toLowerCase();
    let matchedSubject: string | null = null;
    for (const entry of SUBJECT_DICTIONARY) {
      if (entry.keywords.some((kw) => lower.includes(kw))) {
        matchedSubject = entry.canonical;
        break;
      }
    }

    // Time extraction: "08:30 - 09:50", "09:00", or "1-para"
    const rangeMatch = line.match(/([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3])[:.]([0-5]\d)/);
    const singleTimeMatch = !rangeMatch ? line.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/) : null;
    const paraMatch = line.match(/\b([1-6])\s*-?\s*(?:para|soat|dars|пара)\b/i);

    let startTime = '';
    let endTime = '';
    if (rangeMatch) {
      startTime = `${rangeMatch[1].padStart(2, '0')}:${rangeMatch[2]}`;
      endTime = `${rangeMatch[3].padStart(2, '0')}:${rangeMatch[4]}`;
    } else if (singleTimeMatch) {
      startTime = `${singleTimeMatch[1].padStart(2, '0')}:${singleTimeMatch[2]}`;
      endTime = addMinutesToTime(startTime, 80);
    } else if (paraMatch) {
      const slot = PARA_TIMES[Number(paraMatch[1])] || PARA_TIMES[1];
      startTime = slot.start;
      endTime = slot.end;
    }

    // Teacher extraction
    const explicitTeacherMatch = line.match(
      /(?:o‘qituvchi|o'qituvchi|oqituvchi|ustoz|domla|teacher|преподаватель)\s*[:\-]\s*([A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ‘’'\s.]{3,50})/i
    );
    const surnameInitialMatch = line.match(
      /\b([A-ZА-ЯЎҚҒҲ][a-zа-яўқғҳ‘’']{2,22}(?:ova|eva|ov|ev|yev|yeva)\s+[A-ZА-ЯЎҚҒҲ](?:\.[A-ZА-ЯЎҚҒҲ]?\.?|\b))/
    );
    const teacher = explicitTeacherMatch
      ? explicitTeacherMatch[1].split(/[,;|]|uyga vazifa/i)[0].trim().slice(0, 60)
      : surnameInitialMatch
      ? surnameInitialMatch[1].trim()
      : "O'qituvchi";

    // Room extraction (strip HH:MM times first so "09:00" never matches as room "09")
    const lineWithoutTimes = line.replace(/([01]?\d|2[0-3])[:.]([0-5]\d)/g, ' ');
    const roomMatch =
      lineWithoutTimes.match(/(?:xona|auditoriya|kabinet|room|aud\.?)\s*[:\-]\s*([A-Za-zА-Яа-я0-9\-]{1,18})/i) ||
      lineWithoutTimes.match(/\b([A-Za-zА-Яа-я]?-?\d{2,4}\s*-?\s*(?:xona|aud|kabinet|room))\b/i) ||
      lineWithoutTimes.match(/\b([A-Za-z]?-?\d{3}[A-Za-z]?)\b/);
    const room = roomMatch ? roomMatch[1].trim().slice(0, 32) : 'Auditoriya';

    // Homework extraction in same line
    const hwMatch = line.match(
      /(?:uyga\s*vazifa|vazifa|topshiriq|homework|дз)\s*[:\-]\s*(.+)$/i
    );
    const mashqMatch = !hwMatch ? line.match(/(\d+\s*-?\s*mashq[^,;|]*)/i) : null;
    const hwTitle = hwMatch ? hwMatch[1].trim() : mashqMatch ? mashqMatch[1].trim() : '';

    if (matchedSubject) {
      if (!startTime) {
        const slot = PARA_TIMES[autoParaIdx] || PARA_TIMES[1];
        startTime = slot.start;
        endTime = slot.end;
        autoParaIdx = Math.min(6, autoParaIdx + 1);
      }

      const lessonType = normalizeLessonType(line);
      items.push({
        dayOfWeek: currentDay,
        subject: matchedSubject,
        teacher,
        room,
        startTime,
        endTime,
        lessonType,
      });

      if (hwTitle) {
        homeworks.push({
          subject: matchedSubject,
          title: hwTitle.slice(0, 150),
          description: `${currentDay} (${startTime}) darsidan avtomatik ajratilgan vazifa.`,
          dueDate: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
          priority: 'Muhim',
        });
      }
    } else if (hwTitle) {
      homeworks.push({
        subject: items[items.length - 1]?.subject || 'Umumiy fan',
        title: hwTitle.slice(0, 150),
        description: line.slice(0, 260),
        dueDate: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
        priority: 'Muhim',
      });
    }
  }

  return { items, homeworks };
}

export async function parseScheduleDocument(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  defaultDay?: DayOfWeekUz;
}): Promise<ParsedDocumentResult> {
  const defaultDay: DayOfWeekUz =
    params.defaultDay && VALID_DAYS_SET.has(params.defaultDay) ? params.defaultDay : 'Dushanba';

  // Fast instant path for plain text or CSV/JSON without binary media so the app responds in <5ms
  if (params.textContent && (!params.base64Data || params.fileName.endsWith('.json') || params.fileName.endsWith('.csv') || params.fileName.endsWith('.txt'))) {
    const deterministic = tryDeterministicParse(params.textContent, defaultDay);
    if (deterministic.items.length > 0 || deterministic.homeworks.length > 0) {
      return { ...deterministic, detectedSource: 'rules' };
    }
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (params.textContent) {
      const fallback = tryDeterministicParse(params.textContent, defaultDay);
      if (fallback.items.length > 0 || fallback.homeworks.length > 0) {
        return { ...fallback, detectedSource: 'rules' };
      }
    }
    throw new Error(
      'Rasm yoki PDF jadvalini o‘qish uchun GEMINI_API_KEY sozlangan bo‘lishi kerak (yoki fan va dars matnini kiriting).'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 15000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const instruction = [
    'Ushbu rasm, PDF yoki matndan talabaning BARCHA darslarini va agar ko‘rsatilgan bo‘lsa UYGA VAZIFALARINI aniq ajratib ol.',
    `Agar hafta kuni ko‘rsatilmagan bo‘lsa yoki sana berilgan bo‘lsa sanani hafta kuniga aylantir; umuman topilmasa "${defaultDay}" ni ishlat.`,
    'Hafta kunlari faqat: Dushanba, Seshanba, Chorshanba, Payshanba, Juma, Shanba.',
    'Vaqtlarni HH:MM (masalan 08:30, 10:00) formatida ber. Agar faqat "1-para", "2-para" bo‘lsa 08:30-09:50, 10:00-11:20 qilib ol. Umuman vaqt bo‘lmasa 09:00-10:20 qo‘y.',
    "Mashg'ulot turi faqat: Ma'ruza, Amaliyot, Laboratoriya, Seminar.",
    "O'qituvchi ismi va auditoriya (xona) ko'rsatilgan bo'lsa aniq ko'chir; ko'rsatilmasa teacher=\"O'qituvchi\", room=\"Auditoriya\".",
    'Agar rasm yoki matnda uyga vazifa ("uyga vazifa", "mashq", "topshiriq", "homework") ham bo‘lsa, uni `homeworks` massiviga alohida chiqar.',
    'Shuningdek fan nomlari ("Ona tili", "Matematika", "Ingliz tili" va hokazo) qisqartirilgan bo‘lsa ham to‘liq va to‘g‘ri yoz.',
  ].join(' ');

  const inputParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string }
  > = [];

  if (params.base64Data) {
    const cleanMime = params.mimeType.toLowerCase();
    if (cleanMime === 'application/pdf') {
      inputParts.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: params.base64Data,
      });
    } else {
      const allowedImageMime = ['image/png', 'image/jpeg', 'image/webp'].includes(cleanMime)
        ? cleanMime
        : 'image/jpeg';
      inputParts.push({
        type: 'image',
        mime_type: allowedImageMime,
        data: params.base64Data,
      });
    }
  }

  inputParts.push({
    type: 'text',
    text: params.textContent
      ? `${instruction}\n\nHujjat matni:\n${params.textContent.slice(0, 15000)}`
      : instruction,
  });

  const schema = {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            dayOfWeek: { type: 'string' },
            subject: { type: 'string' },
            teacher: { type: 'string' },
            room: { type: 'string' },
            startTime: { type: 'string' },
            endTime: { type: 'string' },
            lessonType: { type: 'string' },
          },
          required: ['dayOfWeek', 'subject', 'startTime', 'endTime'],
        },
      },
      homeworks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            dueDate: { type: 'string' },
            priority: { type: 'string' },
          },
          required: ['subject', 'title'],
        },
      },
    },
    required: ['items', 'homeworks'],
  };

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: inputParts as any,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      store: false,
    });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI jadval tahlili vaqt chegarasidan oshdi')), 16000)
    );
    const interaction = await Promise.race([interactionPromise, timeoutPromise]);

    const outputs = Array.isArray((interaction as any)?.outputs) ? (interaction as any).outputs : [];
    const textOutput = outputs.find((o: any) => o?.type === 'text' && typeof o?.text === 'string')?.text || '{}';
    const parsed = JSON.parse(textOutput.trim()) as { items?: unknown[]; homeworks?: unknown[] };
    const aiItems = Array.isArray(parsed?.items)
      ? parsed.items
          .map((r) => normalizeRow(r, defaultDay))
          .filter((r): r is ParsedScheduleRow => Boolean(r))
      : [];
    const aiHomeworks = Array.isArray(parsed?.homeworks)
      ? parsed.homeworks
          .map(normalizeHomeworkRow)
          .filter((h): h is ParsedHomeworkRow => Boolean(h))
      : [];

    if (aiItems.length > 0 || aiHomeworks.length > 0) {
      return { items: aiItems, homeworks: aiHomeworks, detectedSource: 'ai' };
    }
  } catch {
    // Fall back to deterministic rule parser if textContent exists or model rejects/times out
  }

  if (params.textContent) {
    const fallback = tryDeterministicParse(params.textContent, defaultDay);
    return { ...fallback, detectedSource: 'rules' };
  }

  return { items: [], homeworks: [], detectedSource: 'ai' };
}
