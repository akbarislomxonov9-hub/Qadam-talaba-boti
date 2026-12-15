import { GoogleGenAI, Type } from '@google/genai';

export interface ParsedScheduleRow {
  dayOfWeek: 'Dushanba' | 'Seshanba' | 'Chorshanba' | 'Payshanba' | 'Juma' | 'Shanba';
  subject: string;
  teacher: string;
  room: string;
  startTime: string;
  endTime: string;
  lessonType: "Ma'ruza" | 'Amaliyot' | 'Laboratoriya' | 'Seminar';
}

const VALID_DAYS = new Set([
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
]);

const VALID_TYPES = new Set(["Ma'ruza", 'Amaliyot', 'Laboratoriya', 'Seminar']);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalizeRow(raw: any): ParsedScheduleRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const day = String(raw.dayOfWeek || '').trim();
  const subject = String(raw.subject || '').trim().slice(0, 100);
  const teacher = String(raw.teacher || "O'qituvchi").trim().slice(0, 80) || "O'qituvchi";
  const room = String(raw.room || 'Auditoriya').trim().slice(0, 40) || 'Auditoriya';
  const startTime = String(raw.startTime || '').trim();
  const endTime = String(raw.endTime || '').trim();
  const lessonType = String(raw.lessonType || "Ma'ruza").trim();

  if (!VALID_DAYS.has(day) || !subject || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    return null;
  }

  return {
    dayOfWeek: day as ParsedScheduleRow['dayOfWeek'],
    subject,
    teacher,
    room,
    startTime,
    endTime,
    lessonType: (VALID_TYPES.has(lessonType) ? lessonType : "Ma'ruza") as ParsedScheduleRow['lessonType'],
  };
}

function tryDeterministicParse(text: string): ParsedScheduleRow[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed);
      const arr: unknown[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.schedules)
        ? json.schedules
        : [];
      const rows = arr.map(normalizeRow).filter((r): r is ParsedScheduleRow => Boolean(r));
      if (rows.length > 0) return rows;
    } catch {
      // Fall through to CSV/AI
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
  const csvRows: ParsedScheduleRow[] = [];
  for (const line of lines) {
    const parts = line.split(/[;,|]/).map((p) => p.trim());
    if (parts.length >= 4) {
      const candidate = normalizeRow({
        dayOfWeek: parts[0],
        startTime: parts[1],
        endTime: parts[2],
        subject: parts[3],
        room: parts[4] || 'Auditoriya',
        teacher: parts[5] || "O'qituvchi",
        lessonType: parts[6] || "Ma'ruza",
      });
      if (candidate) csvRows.push(candidate);
    }
  }
  return csvRows;
}

export async function parseScheduleDocument(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
}): Promise<ParsedScheduleRow[]> {
  if (params.textContent && (params.fileName.endsWith('.json') || params.fileName.endsWith('.csv'))) {
    const deterministic = tryDeterministicParse(params.textContent);
    if (deterministic.length > 0) return deterministic;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (params.textContent) {
      const fallbackRows = tryDeterministicParse(params.textContent);
      if (fallbackRows.length > 0) return fallbackRows;
    }
    throw new Error(
      'Rasm yoki PDF jadvalini o‘qish uchun Settings > Secrets bo‘limida GEMINI_API_KEY sozlangan bo‘lishi kerak (yoki CSV/JSON fayl yuklang).'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const instruction = [
    'Ushbu rasm, PDF yoki hujjatdan talaba dars jadvalidagi barcha darslarni ajratib ol.',
    'Hafta kunlarini faqat quyidagi o‘zbekcha nomlarda ber: Dushanba, Seshanba, Chorshanba, Payshanba, Juma, Shanba.',
    'Vaqtlarni HH:MM (24 soatlik, masalan 08:30, 10:00) formatida yoz.',
    "Mashg'ulot turini faqat quyidagilardan biriga mosla: Ma'ruza, Amaliyot, Laboratoriya, Seminar.",
    'Agar tugash vaqti ko‘rsatilmagan bo‘lsa, boshlanish vaqtiga 80 daqiqa qo‘shib hisobla.',
  ].join(' ');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.base64Data) {
    const allowedMime = [
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf',
    ].includes(params.mimeType)
      ? params.mimeType
      : 'image/jpeg';

    parts.push({
      inlineData: {
        mimeType: allowedMime,
        data: params.base64Data,
      },
    });
  }

  parts.push({
    text: params.textContent
      ? `${instruction}\n\nHujjat matni:\n${params.textContent.slice(0, 12000)}`
      : instruction,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            dayOfWeek: { type: Type.STRING },
            subject: { type: Type.STRING },
            teacher: { type: Type.STRING },
            room: { type: Type.STRING },
            startTime: { type: Type.STRING },
            endTime: { type: Type.STRING },
            lessonType: { type: Type.STRING },
          },
          required: ['dayOfWeek', 'subject', 'startTime', 'endTime'],
        },
      },
    },
  });

  const jsonStr = (response.text ?? '[]').trim();
  const parsed = JSON.parse(jsonStr) as unknown[];
  if (!Array.isArray(parsed)) return [];
  return parsed.map(normalizeRow).filter((r): r is ParsedScheduleRow => Boolean(r));
}
