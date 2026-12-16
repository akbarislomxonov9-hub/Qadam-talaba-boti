import { GoogleGenAI } from '@google/genai';

export interface OwlContextSummary {
  studentName: string;
  studentGroup: string;
  currentGpa: number;
  currentXp: number;
  schedules: Array<{ dayOfWeek: string; startTime: string; subject: string; room: string }>;
  homeworks: Array<{ subject: string; title: string; dueDate: string; status: string }>;
  exams: Array<{ subject: string; examDate: string; examTime: string; room: string; format: string }>;
  grades: Array<{ subject: string; score: number; maxScore: number }>;
}

function buildSmartFallbackReply(question: string, ctx: OwlContextSummary): string {
  const lower = question.toLowerCase();
  const pendingHw = ctx.homeworks.filter((h) => h.status !== 'completed');

  if (lower.includes('imtihon')) {
    const examLines = ctx.exams
      .slice(0, 4)
      .map((e, i) => `${i + 1}. ${e.subject} — ${e.examDate} ${e.examTime} (${e.room}, ${e.format})`);
    return [
      `🦉 ${ctx.studentName}, yaqin imtihonlar uchun tezkor tayyorgarlik rejasi:`,
      examLines.length > 0 ? examLines.join('\n') : '• Hozircha rejalashtirilgan imtihon kiritilmagan.',
      '',
      'Tavsiya:',
      '• Har bir fan uchun 2 ta 25 daqiqalik Pomodoro sessiya ajrating.',
      '• Asosiy ta’riflarni fleshkartalarga yozib, Active Recall usulida takrorlang.',
      '• Imtihondan 1 kun oldin faqat xatolaringiz ustida ishlang.',
    ].join('\n');
  }

  if (lower.includes('vazifa') || lower.includes('topshiriq')) {
    const hwLines = pendingHw
      .slice(0, 5)
      .map((h, i) => `${i + 1}. ${h.subject}: ${h.title} (muddat: ${h.dueDate})`);
    return [
      `📚 ${ctx.studentName}, bajarilishi kerak bo‘lgan uyga vazifalar (${pendingHw.length} ta):`,
      hwLines.length > 0 ? hwLines.join('\n') : '• Barcha uyga vazifalar bajarilgan! Ajoyib natija.',
      '',
      'Maslahat: Eng yaqin muddatli vazifadan boshlang va tugatgach Telegram botga yuborib +25 XP oling.',
    ].join('\n');
  }

  if (lower.includes('gpa') || lower.includes('baho')) {
    const avgGrades = ctx.grades
      .slice(0, 5)
      .map((g) => `• ${g.subject}: ${g.score}/${g.maxScore}`);
    return [
      `📊 ${ctx.studentName}, hozirgi GPA ko‘rsatkichingiz: ${ctx.currentGpa.toFixed(2)} (${ctx.currentXp} XP).`,
      avgGrades.length > 0 ? avgGrades.join('\n') : '',
      '',
      'GPA’ni ko‘tarish uchun:',
      '• Krediti yuqori fanlarda yakuniy nazoratdan 86+ ball olishga e’tibor qarating.',
      '• Oraliq va amaliy ishlarni vaqtida topshiring — ular umumiy balning 40–60% ini tashkil qiladi.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const schLines = ctx.schedules
    .slice(0, 5)
    .map((s) => `• ${s.dayOfWeek} ${s.startTime} — ${s.subject} (${s.room})`);
  return [
    `🦉 Salom, ${ctx.studentName} (${ctx.studentGroup})! Mana sizning bugungi akademik rejangiz:`,
    schLines.length > 0 ? schLines.join('\n') : '• Jadval hali kiritilmagan — Pro App orqali rasm yoki PDF yuklab qo‘shishingiz mumkin.',
    '',
    `• Faol vazifalar: ${pendingHw.length} ta`,
    `• Yaqin imtihonlar: ${ctx.exams.length} ta`,
    `• Joriy GPA: ${ctx.currentGpa.toFixed(2)} · XP: ${ctx.currentXp}`,
    '',
    'Tavsiya: 25 daqiqa diqqat bilan ishlang (Pomodoro), so‘ng 5 daqiqa dam oling!',
  ].join('\n');
}

function detectStickerKey(question: string): string {
  const lower = question.toLowerCase();
  if (lower.includes('imtihon') || lower.includes('test')) return 'medal';
  if (lower.includes('vazifa')) return 'homework';
  if (lower.includes('jadval') || lower.includes('reja')) return 'schedule';
  if (lower.includes('baho') || lower.includes('gpa')) return 'diploma';
  if (lower.includes('fokus') || lower.includes('vaqt')) return 'focus';
  if (lower.includes('g‘oya') || lower.includes('goya') || lower.includes('qisqa')) return 'idea';
  return 'owl_genius';
}

export async function askOwlAssistant(params: {
  question: string;
  history?: Array<{ role: 'user' | 'owl'; text: string }>;
  context: OwlContextSummary;
}): Promise<{ reply: string; stickerKey: string }> {
  const cleanQuestion = params.question.trim().slice(0, 1500);
  if (!cleanQuestion) {
    throw new Error('Savol matnini kiriting.');
  }

  const stickerKey = detectStickerKey(cleanQuestion);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      reply: buildSmartFallbackReply(cleanQuestion, params.context),
      stickerKey,
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const ctx = params.context;
  const scheduleSummary = ctx.schedules
    .slice(0, 12)
    .map((s) => `${s.dayOfWeek} ${s.startTime}: ${s.subject} (${s.room})`)
    .join('; ');
  const hwSummary = ctx.homeworks
    .filter((h) => h.status !== 'completed')
    .slice(0, 8)
    .map((h) => `${h.subject} — ${h.title} (muddat: ${h.dueDate})`)
    .join('; ');
  const examSummary = ctx.exams
    .slice(0, 6)
    .map((e) => `${e.subject} (${e.examDate} ${e.examTime}, ${e.room}, ${e.format})`)
    .join('; ');
  const gradeSummary = ctx.grades
    .slice(0, 8)
    .map((g) => `${g.subject}: ${g.score}/${g.maxScore}`)
    .join('; ');

  const historyLines = (params.history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Talaba' : 'Boyqush'}: ${m.text.slice(0, 400)}`)
    .join('\n');

  const systemInstruction = [
    'Sen Qadam ekotizimidagi aqlli va mehribon "Yordamchi Boyqush"san (talabalar shaxsiy akademiya yordamchisi).',
    'Faqat o‘zbek tilida (lotin alifbosida) javob ber.',
    'Javoblaring aniq, amaliy, do‘stona va tartibli bo‘lsin (qisqa bandlar bilan).',
    'Talabaning quyidagi real ma’lumotlaridan foydalanib maslahat, kun tartibi, imtihonga tayyorgarlik rejasi, tarjima, konspekt qisqartirish, test savollari yoki fanlar bo‘yicha tushuntirish ber:',
    `- Talaba: ${ctx.studentName} (Guruh: ${ctx.studentGroup})`,
    `- GPA: ${ctx.currentGpa.toFixed(2)}, XP: ${ctx.currentXp}`,
    `- Dars jadvali: ${scheduleSummary || 'kiritilmagan'}`,
    `- Faol uyga vazifalar: ${hwSummary || 'barchasi bajarilgan'}`,
    `- Yaqin imtihonlar: ${examSummary || 'yo‘q'}`,
    `- Oxirgi baholar: ${gradeSummary || 'kiritilmagan'}`,
  ].join('\n');

  const promptInput = historyLines
    ? `${historyLines}\nTalaba: ${cleanQuestion}`
    : cleanQuestion;

  const candidateModels = ['gemini-4-hydrogen', 'gemini-2.5-flash'] as const;

  for (const modelName of candidateModels) {
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: modelName,
          input: promptInput,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Gemini timeout')), 14000)
        ),
      ]);
      const reply = interaction.output_text?.trim();
      if (reply) {
        return { reply, stickerKey };
      }
    } catch {
      // Try next fallback model or local academic assistant
    }
  }

  return {
    reply: buildSmartFallbackReply(cleanQuestion, params.context),
    stickerKey,
  };
}

/**
 * Safe recursive-descent arithmetic expression evaluator (no eval/Function).
 * Supports +, -, *, /, %, ^, and parentheses.
 */
export function evaluateSafeMathExpression(raw: string): number {
  const input = raw.replace(/\s+/g, '').replace(/,/g, '.');
  if (!input || input.length > 120 || !/^[0-9+\-*/%^().]+$/.test(input)) {
    throw new Error('Faqat raqamlar va +, -, *, /, ^, (, ) belgilarini kiriting.');
  }

  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < input.length && (input[pos] === '+' || input[pos] === '-')) {
      const op = input[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (pos < input.length && (input[pos] === '*' || input[pos] === '/' || input[pos] === '%')) {
      const op = input[pos++];
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') {
        if (rhs === 0) throw new Error('Nolga bo‘lish mumkin emas.');
        val /= rhs;
      } else {
        if (rhs === 0) throw new Error('Nolga bo‘lish mumkin emas.');
        val %= rhs;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseFactor();
    if (pos < input.length && input[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseFactor = (): number => {
    if (input[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (input[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (input[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (input[pos] !== ')') throw new Error('Qavslar noto‘g‘ri yopilgan.');
      pos++;
      return val;
    }
    const start = pos;
    let dotSeen = false;
    while (pos < input.length && (/[0-9]/.test(input[pos]) || input[pos] === '.')) {
      if (input[pos] === '.') {
        if (dotSeen) throw new Error('Noto‘g‘ri o‘nlik son.');
        dotSeen = true;
      }
      pos++;
    }
    if (pos === start) throw new Error('Ifoda noto‘g‘ri kiritilgan.');
    const num = Number(input.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Cheksiz qiymat.');
    return num;
  };

  const result = parseExpr();
  if (pos !== input.length || !Number.isFinite(result)) {
    throw new Error('Matematik ifoda noto‘g‘ri.');
  }
  return Number(result.toFixed(6));
}
