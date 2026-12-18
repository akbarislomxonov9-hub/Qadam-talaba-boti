export type QuizQuestionType = 'abcd' | 'true_false' | 'blitz' | 'mixed';

export interface QuizQuestionDef {
  id: string;
  type: 'abcd' | 'true_false' | 'blitz';
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizParticipantScore {
  id: string;
  name: string;
  username?: string;
  correct: number;
  wrong: number;
  totalScore: number;
  totalTimeMs: number;
  answers: Record<number, number>;
}

export interface QuizRoomState {
  roomId: string;
  title: string;
  hostName: string;
  targetChatId: string; // '@channel', '-100123...', or 'web_solo'
  questionType: QuizQuestionType;
  topic: string;
  questionLimit: number;
  secondsPerQuestion: number;
  questions: QuizQuestionDef[];
  currentIndex: number;
  questionStartedAt: number;
  status: 'running' | 'finished';
  participants: Record<string, QuizParticipantScore>;
  createdAt: number;
  finishedAt?: number;
  postedSummaryToTelegram?: boolean;
}

export const REAL_QUIZ_BANK: QuizQuestionDef[] = [
  {
    id: 'q_inf_1',
    type: 'abcd',
    topic: 'Informatika',
    question: 'Binary Search (ikkilik qidiruv) algoritmining eng yomon vaqt murakkabligi qanday?',
    options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
    correctIndex: 1,
    explanation: 'Saralangan massiv har qadamda ikkiga bo‘lingani uchun O(log n).',
  },
  {
    id: 'q_inf_2',
    type: 'abcd',
    topic: 'Informatika',
    question: 'FIFO (First-In, First-Out) tamoyili asosida ishlaydigan ma’lumotlar tuzilmasi qaysi?',
    options: ['Stack (Stek)', 'Queue (Navbat)', 'Binary Tree', 'Hash Set'],
    correctIndex: 1,
    explanation: 'Queue (navbat)da birinchi kirgan element birinchi chiqadi.',
  },
  {
    id: 'q_inf_3',
    type: 'abcd',
    topic: 'Informatika',
    question: 'HTTP protokolida "404 Not Found" status kodi nimani bildiradi?',
    options: ['Serverda ichki xato', 'So‘ralgan manba topilmadi', 'Ruxsat berilmadi', 'So‘rov muvaffaqiyatli'],
    correctIndex: 1,
  },
  {
    id: 'q_inf_4',
    type: 'abcd',
    topic: 'Informatika',
    question: 'TCP va UDP o‘rtasidagi asosiy farq nimada?',
    options: [
      'TCP ulanish va kafolatlangan yetkazib berishni ta’minlaydi, UDP esa tezkor va ulanishsiz',
      'UDP faqat matn yuboradi',
      'TCP faqat mahalliy tarmoqda ishlaydi',
      'Ikkalasi ham bir xil ishlaydi',
    ],
    correctIndex: 0,
  },
  {
    id: 'q_math_1',
    type: 'abcd',
    topic: 'Matematika',
    question: "f(x) = 3x² + 4x - 5 funksiyaning birinchi tartibli hosilasi f'(x) nechaga teng?",
    options: ['3x + 4', '6x + 4', '6x - 5', 'x³ + 2x²'],
    correctIndex: 1,
  },
  {
    id: 'q_math_2',
    type: 'abcd',
    topic: 'Matematika',
    question: 'log₂(64) qiymati nechaga teng?',
    options: ['5', '6', '7', '8'],
    correctIndex: 1,
  },
  {
    id: 'q_math_3',
    type: 'abcd',
    topic: 'Matematika',
    question: 'To‘g‘ri burchakli uchburchakning katetlari 6 sm va 8 sm bo‘lsa, gipotenuza nechaga teng?',
    options: ['10 sm', '12 sm', '14 sm', '9 sm'],
    correctIndex: 0,
  },
  {
    id: 'q_uz_1',
    type: 'abcd',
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
    id: 'q_uz_2',
    type: 'abcd',
    topic: 'Ona tili',
    question: 'O‘zbek tilida nechta kelishik mavjud?',
    options: ['5 ta', '6 ta', '7 ta', '8 ta'],
    correctIndex: 1,
  },
  {
    id: 'q_en_1',
    type: 'abcd',
    topic: 'Ingliz tili',
    question: '"Consistent" so‘zining o‘zbekcha eng aniq tarjimasi qaysi?',
    options: ['Tasodifiy', 'Izchil / Barqaror', 'Shoshilinch', 'Murakkab'],
    correctIndex: 1,
  },
  {
    id: 'q_en_2',
    type: 'abcd',
    topic: 'Ingliz tili',
    question: 'Which sentence uses the Present Perfect tense correctly?',
    options: [
      'She has finished her thesis already.',
      'She have finish her thesis yesterday.',
      'She is finished her thesis tomorrow.',
      'She finishing her thesis now.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q_sec_1',
    type: 'abcd',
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
    id: 'q_sec_2',
    type: 'abcd',
    topic: 'Kiberxavfsizlik',
    question: 'SHA-256 algoritmi nima uchun ishlatiladi?',
    options: [
      'Video siqish uchun',
      'Fayl va ma’lumotlarning o‘zgarmas kriptografik xeshini olish uchun',
      'Wi-Fi tezligini oshirish uchun',
      'Ekran yorqinligini sozlash uchun',
    ],
    correctIndex: 1,
  },
  {
    id: 'q_phy_1',
    type: 'abcd',
    topic: 'Fizika',
    question: 'Xalqaro birliklar tizimida (SI) elektr kuchlanishning o‘lchov birligi nima?',
    options: ['Amper (A)', 'Volt (V)', 'Om (Ω)', 'Vatt (W)'],
    correctIndex: 1,
  },
  {
    id: 'q_phy_2',
    type: 'abcd',
    topic: 'Fizika',
    question: 'Vakuumda yorug‘lik tezligi taxminan nechaga teng?',
    options: ['300 000 km/s', '150 000 km/s', '340 m/s', '1 000 km/s'],
    correctIndex: 0,
  },
  // TRUE / FALSE (Ha / Yo‘q)
  {
    id: 'q_tf_1',
    type: 'true_false',
    topic: 'Informatika',
    question: 'HTML dasturlash tili hisoblanadi (loop va shart operatorlariga ega to‘liq til).',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 1,
    explanation: 'HTML — belgilash tili (HyperText Markup Language), dasturlash tili emas.',
  },
  {
    id: 'q_tf_2',
    type: 'true_false',
    topic: 'Kiberxavfsizlik',
    question: 'HTTPS protokoli foydalanuvchi va server orasidagi ma’lumotni TLS orqali shifrlaydi.',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 0,
  },
  {
    id: 'q_tf_3',
    type: 'true_false',
    topic: 'Matematika',
    question: 'Har qanday juft tub son faqat 2 ga teng.',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 0,
  },
  {
    id: 'q_tf_4',
    type: 'true_false',
    topic: 'Fizika',
    question: 'Tovush to‘lqinlari mutlaq vakuum (bo‘shliq)da tarqala oladi.',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 1,
  },
  {
    id: 'q_tf_5',
    type: 'true_false',
    topic: 'Talaba Hayoti',
    question: '90 daqiqalik REM uyqu sikli oxirida uyg‘onish charchoqni kamaytiradi.',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 0,
  },
  {
    id: 'q_tf_6',
    type: 'true_false',
    topic: 'Informatika',
    question: 'RAM (tezkor xotira) elektr o‘chirilganda ham barcha ma’lumotlarni saqlab qoladi.',
    options: ["Ha (To‘g‘ri)", "Yo‘q (Noto‘g‘ri)"],
    correctIndex: 1,
  },
];

export function generateBlitzQuestion(index: number): QuizQuestionDef {
  const mode = Math.floor(Math.random() * 3);
  let question = '';
  let correct = 0;

  if (mode === 0) {
    const a = 12 + Math.floor(Math.random() * 24);
    const b = 5 + Math.floor(Math.random() * 14);
    const c = 3 + Math.floor(Math.random() * 11);
    correct = a * b - c;
    question = `Tezkor hisob: ${a} × ${b} − ${c} = ?`;
  } else if (mode === 1) {
    const start = 4 + Math.floor(Math.random() * 7);
    const step = 4 + Math.floor(Math.random() * 6);
    const seq = [start, start + step, start + step * 2, start + step * 3];
    correct = start + step * 4;
    question = `Mantiqiy ketma-ketlikni davom ettiring: ${seq.join(', ')}, ?`;
  } else {
    const pct = [15, 20, 25, 30, 40][Math.floor(Math.random() * 5)];
    const base = [120, 160, 200, 240, 300, 360][Math.floor(Math.random() * 6)];
    correct = (base * pct) / 100;
    question = `${base} sonining ${pct}% qismi nechaga teng?`;
  }

  const optionsSet = new Set<number>([correct]);
  while (optionsSet.size < 4) {
    const delta = Math.floor(Math.random() * 13) - 6 || 4;
    optionsSet.add(Math.max(1, correct + delta));
  }
  const nums = Array.from(optionsSet).sort(() => Math.random() - 0.5);
  return {
    id: `blitz_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'blitz',
    topic: 'Tezkor Mantiq',
    question,
    options: nums.map(String),
    correctIndex: nums.indexOf(correct),
  };
}

export function buildQuizQuestionSet(params: {
  questionType: QuizQuestionType;
  topic?: string;
  questionLimit: number;
  customQuestions?: QuizQuestionDef[];
}): QuizQuestionDef[] {
  const limit = Math.max(1, Math.min(30, Math.round(params.questionLimit || 5)));
  const cleanCustom = Array.isArray(params.customQuestions)
    ? params.customQuestions.filter(
        (q) =>
          q &&
          typeof q.question === 'string' &&
          q.question.trim().length > 0 &&
          Array.isArray(q.options) &&
          q.options.length >= 2
      )
    : [];

  const result: QuizQuestionDef[] = [...cleanCustom].slice(0, limit);

  if (result.length < limit) {
    const need = limit - result.length;
    if (params.questionType === 'blitz') {
      for (let i = 0; i < need; i++) {
        result.push(generateBlitzQuestion(i));
      }
    } else {
      let pool = REAL_QUIZ_BANK.filter((q) => {
        if (params.questionType === 'abcd') return q.type === 'abcd';
        if (params.questionType === 'true_false') return q.type === 'true_false';
        return true;
      });
      if (params.topic && params.topic !== 'Barchasi' && params.topic !== 'Maxsus') {
        const topicMatches = pool.filter(
          (q) => q.topic.toLowerCase() === params.topic!.toLowerCase()
        );
        if (topicMatches.length > 0) pool = topicMatches;
      }

      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      for (const item of shuffled) {
        if (result.length >= limit) break;
        if (!result.some((r) => r.id === item.id)) {
          result.push(item);
        }
      }

      // Fill remaining slots if requested limit > pool size (with blitz or cycled bank)
      let extraIdx = 0;
      while (result.length < limit) {
        if (params.questionType === 'mixed' || extraIdx % 2 === 1) {
          result.push(generateBlitzQuestion(extraIdx));
        } else {
          const fallbackPool = shuffled.length > 0 ? shuffled : REAL_QUIZ_BANK;
          const base = fallbackPool[extraIdx % fallbackPool.length];
          result.push({ ...base, id: `${base.id}_dup_${extraIdx}` });
        }
        extraIdx++;
      }
    }
  }

  return result.slice(0, limit);
}

export function getSortedQuizLeaderboard(room: QuizRoomState): QuizParticipantScore[] {
  return Object.values(room.participants).sort((a, b) => {
    if (b.correct !== a.correct) return b.correct - a.correct;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.totalTimeMs - b.totalTimeMs;
  });
}

export function formatQuizLeaderboardLines(room: QuizRoomState): string[] {
  const ranked = getSortedQuizLeaderboard(room);
  const totalQ = room.questions.length;
  if (ranked.length === 0) {
    return ['Hali hech kim javob bermadi. Keyingi safar faolroq bo‘ling!'];
  }
  const medals = ['🥇', '🥈', '🥉'];
  return ranked.map((p, idx) => {
    const badge = medals[idx] || `${idx + 1}.`;
    const handle = p.username ? ` (${p.username})` : '';
    return `${badge} ${p.name}${handle} — ${p.correct}/${totalQ} ta to‘g‘ri (${p.totalScore} ball)`;
  });
}
