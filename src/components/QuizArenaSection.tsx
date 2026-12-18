import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { safeFetchJson } from '../utils/safeFetchJson';

type QuizMode = 'solo' | 'channel' | 'creator';
type QuestionTypeFilter = 'mixed' | 'abcd' | 'truefalse' | 'math';

interface QuizQuestionItem {
  id: string;
  topic: string;
  type: 'abcd' | 'truefalse' | 'true_false' | 'math';
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

interface ParticipantRank {
  id: string;
  name: string;
  username?: string;
  correct: number;
  wrong: number;
  totalScore: number;
}

interface QuizRoomSnapshot {
  roomId: string;
  title: string;
  hostName: string;
  targetChatId: string;
  questionType: QuestionTypeFilter;
  topic: string;
  questionLimit: number;
  secondsPerQuestion: number;
  questions: QuizQuestionItem[];
  currentIndex: number;
  questionStartedAt: number;
  status: 'running' | 'finished';
  postedSummaryToTelegram?: boolean;
  isOfflineLocal?: boolean;
}

interface QuizArenaSectionProps {
  studentName: string;
  telegramChatId: string;
  onChangeTelegramChatId?: (chatId: string) => void;
  onEarnXp: (points: number, reason: string) => void;
  onDispatchMessageToBotChat?: (payload: { title: string; text: string }) => void;
}

const TOPICS = [
  'Aralash',
  'Informatika',
  'Matematika',
  'Ingliz tili',
  'Ona tili',
  'Kiberxavfsizlik',
  'Fizika',
  'Talaba hayoti',
];

const LOCAL_FALLBACK_BANK: QuizQuestionItem[] = [
  {
    id: 'loc_1',
    topic: 'Informatika',
    type: 'abcd',
    question: 'HTTP protokolida muvaffaqiyatli javob kodi qaysi?',
    options: ['200 OK', '404 Not Found', '500 Server Error', '302 Redirect'],
    correctIndex: 0,
    explanation: '200 OK so‘rov muvaffaqiyatli bajarilganini bildiradi.',
  },
  {
    id: 'loc_2',
    topic: 'Fizika',
    type: 'abcd',
    question: 'Xalqaro birliklar tizimida (SI) elektr kuchlanishning o‘lchov birligi nima?',
    options: ['Amper (A)', 'Volt (V)', 'Om (Ω)', 'Vatt (W)'],
    correctIndex: 1,
    explanation: 'Elektr kuchlanish Volt (V) da o‘lchanadi.',
  },
  {
    id: 'loc_3',
    topic: 'Informatika',
    type: 'truefalse',
    question: 'HTML dasturlash tili hisoblanadi (tsikl va shart operatorlariga ega to‘liq til).',
    options: ['Ha (To‘g‘ri)', 'Yo‘q (Noto‘g‘ri)'],
    correctIndex: 1,
    explanation: 'HTML — belgilash tili (HyperText Markup Language), dasturlash tili emas.',
  },
  {
    id: 'loc_4',
    topic: 'Matematika',
    type: 'math',
    question: 'Agar talaba kuniga 45 daqiqa kod yozsa, 8 kunda jami necha soat mashq qilgan bo‘ladi?',
    options: ['4 soat', '5 soat', '6 soat', '7.5 soat'],
    correctIndex: 2,
    explanation: '45 × 8 = 360 daqiqa = 6 soat.',
  },
  {
    id: 'loc_5',
    topic: 'Kiberxavfsizlik',
    type: 'abcd',
    question: 'Veb-sayt trafigini shifrlaydigan xavfsiz protokol qaysi?',
    options: ['HTTP', 'FTP', 'HTTPS (TLS)', 'Telnet'],
    correctIndex: 2,
    explanation: 'HTTPS TLS orqali barcha ma’lumotlarni shifrlaydi.',
  },
  {
    id: 'loc_6',
    topic: 'Ingliz tili',
    type: 'abcd',
    question: '«Assignment deadline» birikmasining o‘zbekcha ma’nosi nima?',
    options: ['Dars jadvali', 'Topshiriq topshirish muddati', 'Stipendiya miqdori', 'Imtihon xonasi'],
    correctIndex: 1,
    explanation: 'Deadline — topshiriqni topshirishning oxirgi muddati.',
  },
  {
    id: 'loc_7',
    topic: 'Ona tili',
    type: 'truefalse',
    question: '«Muvaffaqiyat» so‘zi ikki «f» harfi bilan yoziladi.',
    options: ['Ha (To‘g‘ri)', 'Yo‘q (Noto‘g‘ri)'],
    correctIndex: 0,
    explanation: 'To‘g‘ri imlosi — muvaffaqiyat.',
  },
  {
    id: 'loc_8',
    topic: 'Talaba hayoti',
    type: 'abcd',
    question: 'Kredit-modul tizimida 1 akademik kredit odatda nechta soat o‘quv yuklamasiga teng?',
    options: ['10 soat', '30 soat', '60 soat', '90 soat'],
    correctIndex: 1,
    explanation: 'Odatda 1 kredit = 30 akademik soat yuklama.',
  },
  {
    id: 'loc_9',
    topic: 'Matematika',
    type: 'math',
    question: '144 sonining kvadrat ildizi nechaga teng?',
    options: ['11', '12', '13', '14'],
    correctIndex: 1,
    explanation: '12 × 12 = 144.',
  },
  {
    id: 'loc_10',
    topic: 'Fizika',
    type: 'abcd',
    question: 'Vakuumda yorug‘lik tezligi taxminan nechaga teng?',
    options: ['300 000 km/s', '150 000 km/s', '340 m/s', '1 000 km/s'],
    correctIndex: 0,
    explanation: 'Yorug‘lik tezligi c ≈ 300 000 km/s.',
  },
];

function buildLocalSoloRoom(params: {
  title: string;
  hostName: string;
  questionType: QuestionTypeFilter;
  topic: string;
  questionLimit: number;
  secondsPerQuestion: number;
  customQuestions: QuizQuestionItem[];
}): QuizRoomSnapshot {
  const pool = [...params.customQuestions, ...LOCAL_FALLBACK_BANK];
  const filteredByType = pool.filter((q) => {
    if (params.questionType === 'mixed') return true;
    if (params.questionType === 'truefalse') {
      return q.type === 'truefalse' || q.type === 'true_false' || q.options.length === 2;
    }
    return q.type === params.questionType;
  });
  const filteredByTopic =
    params.topic === 'Aralash'
      ? filteredByType
      : filteredByType.filter((q) => q.topic === params.topic);

  const source =
    filteredByTopic.length >= params.questionLimit
      ? filteredByTopic
      : filteredByType.length > 0
      ? [...filteredByTopic, ...filteredByType, ...pool]
      : pool;

  const picked: QuizQuestionItem[] = [];
  for (let i = 0; i < params.questionLimit; i++) {
    const item = source[i % source.length];
    picked.push({ ...item, id: `${item.id}_${i}` });
  }

  return {
    roomId: `local_qz_${Date.now()}`,
    title: params.title,
    hostName: params.hostName,
    targetChatId: 'web_solo',
    questionType: params.questionType,
    topic: params.topic,
    questionLimit: picked.length,
    secondsPerQuestion: params.secondsPerQuestion,
    questions: picked,
    currentIndex: 0,
    questionStartedAt: Date.now(),
    status: 'running',
    isOfflineLocal: true,
  };
}

export function QuizArenaSection({
  studentName,
  telegramChatId,
  onEarnXp,
  onDispatchMessageToBotChat,
}: QuizArenaSectionProps) {
  const [mode, setMode] = useState<QuizMode>('solo');
  const [quizTitle, setQuizTitle] = useState('Talabalar Bilim Bellashuvi');
  const [questionType, setQuestionType] = useState<QuestionTypeFilter>('mixed');
  const [topic, setTopic] = useState<string>('Aralash');
  const [questionLimit, setQuestionLimit] = useState<number>(5);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<number>(15);
  const [targetChannelOrGroup, setTargetChannelOrGroup] = useState<string>(telegramChatId || '');

  // Custom Creator Bank
  const [customBank, setCustomBank] = useState<QuizQuestionItem[]>([
    {
      id: 'custom_sample_1',
      topic: 'Informatika',
      type: 'abcd',
      question: 'HTTP protokolida muvaffaqiyatli javob kodi qaysi?',
      options: ['200 OK', '404 Not Found', '500 Server Error', '302 Redirect'],
      correctIndex: 0,
      explanation: '200 OK so‘rov muvaffaqiyatli bajarilganini bildiradi.',
    },
  ]);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftType, setDraftType] = useState<'abcd' | 'truefalse'>('abcd');
  const [draftOpts, setDraftOpts] = useState<string[]>(['', '', '', '']);
  const [draftTfOpts, setDraftTfOpts] = useState<string[]>(['To‘g‘ri (Ha)', 'Noto‘g‘ri (Yo‘q)']);
  const [draftCorrectIdx, setDraftCorrectIdx] = useState<number>(0);

  // Active Game State
  const [room, setRoom] = useState<QuizRoomSnapshot | null>(null);
  const [leaderboard, setLeaderboard] = useState<ParticipantRank[]>([]);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [answerFeedback, setAnswerFeedback] = useState<{
    isCorrect: boolean;
    correctText: string;
  } | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(15);
  const [creating, setCreating] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [dispatchedFlag, setDispatchedFlag] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [xpAwardedForRoom, setXpAwardedForRoom] = useState<string | null>(null);

  const participantIdRef = useRef<string>(`web_${Math.random().toString(36).slice(2, 8)}`);
  const autoAdvanceLockRef = useRef<string>('');

  useEffect(() => {
    if (telegramChatId && !targetChannelOrGroup) {
      setTargetChannelOrGroup(telegramChatId);
    }
  }, [telegramChatId, targetChannelOrGroup]);

  const handleAddCustomQuestion = () => {
    const cleanQ = draftQuestion.trim();
    if (!cleanQ) {
      setErrorMsg('Avval savol matnini kiriting');
      return;
    }
    const opts =
      draftType === 'truefalse'
        ? draftTfOpts.map((o) => o.trim()).filter(Boolean)
        : draftOpts.map((o) => o.trim()).filter(Boolean);
    if (opts.length < (draftType === 'truefalse' ? 2 : 3)) {
      setErrorMsg('Kamida barcha javob variantlarini to‘ldiring');
      return;
    }
    const newItem: QuizQuestionItem = {
      id: `cust_${Date.now()}`,
      topic: topic === 'Aralash' ? 'Muallif savoli' : topic,
      type: draftType,
      question: cleanQ,
      options: opts,
      correctIndex: Math.min(draftCorrectIdx, opts.length - 1),
      explanation: 'Savol tuzuvchi tomonidan kiritilgan javob.',
    };
    setCustomBank((prev) => [newItem, ...prev]);
    setDraftQuestion('');
    setDraftOpts(['', '', '', '']);
    setDraftCorrectIdx(0);
    setErrorMsg(null);
  };

  const handleStartQuiz = async (launchWithTarget?: 'solo' | 'telegram') => {
    setErrorMsg(null);
    const useTelegram =
      launchWithTarget === 'telegram' || (launchWithTarget !== 'solo' && mode === 'channel');
    const cleanTarget = targetChannelOrGroup.trim();
    if (useTelegram && !cleanTarget) {
      setErrorMsg('Guruh yoki Kanal manzilini kiriting (@kanal, @guruh yoki Chat ID)');
      return;
    }

    const safeLimit = Math.max(1, Math.min(30, Number(questionLimit) || 5));
    const safeSec = Math.max(8, Math.min(60, Number(secondsPerQuestion) || 15));

    setCreating(true);
    try {
      const payload = {
        title: quizTitle.trim() || 'open Viktorina Bellashuvi',
        hostName: studentName || 'Talaba',
        targetChatId: useTelegram ? cleanTarget : 'web_solo',
        questionType,
        topic,
        questionLimit: safeLimit,
        secondsPerQuestion: safeSec,
        customQuestions: mode === 'creator' ? customBank : [],
      };

      const result = await safeFetchJson<{
        room?: QuizRoomSnapshot;
        leaderboard?: ParticipantRank[];
        dispatchedToTelegram?: boolean;
        error?: string;
      }>('/api/quiz/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (result.ok && result.data?.room) {
        setRoom(result.data.room);
        setLeaderboard(Array.isArray(result.data.leaderboard) ? result.data.leaderboard : []);
        setDispatchedFlag(Boolean(result.data.dispatchedToTelegram));
        setPickedOption(null);
        setAnswerFeedback(null);
        setRemainingSec(result.data.room.secondsPerQuestion);
        setXpAwardedForRoom(null);
        autoAdvanceLockRef.current = '';
        return;
      }

      // If Solo mode and backend returned non-JSON/offline/404, seamlessly run full local quiz engine!
      if (!useTelegram) {
        const localRoom = buildLocalSoloRoom({
          title: payload.title,
          hostName: payload.hostName,
          questionType,
          topic,
          questionLimit: safeLimit,
          secondsPerQuestion: safeSec,
          customQuestions: mode === 'creator' ? customBank : [],
        });
        setRoom(localRoom);
        setLeaderboard([]);
        setDispatchedFlag(false);
        setPickedOption(null);
        setAnswerFeedback(null);
        setRemainingSec(localRoom.secondsPerQuestion);
        setXpAwardedForRoom(null);
        autoAdvanceLockRef.current = '';
        return;
      }

      setErrorMsg(
        result.errorMessage ||
          'Telegram guruh/kanalga yuborish uchun server ulanishi talab qilinadi. Yoki «Saytda Boshlash» tugmasidan foydalaning.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleNextQuestion = useCallback(async () => {
    if (!room) return;
    if (room.isOfflineLocal) {
      const nextIdx = room.currentIndex + 1;
      setRoom((prev) =>
        prev
          ? nextIdx >= prev.questionLimit
            ? { ...prev, status: 'finished' }
            : { ...prev, currentIndex: nextIdx, questionStartedAt: Date.now() }
          : null
      );
      setPickedOption(null);
      setAnswerFeedback(null);
      setRemainingSec(room.secondsPerQuestion);
      return;
    }

    const res = await safeFetchJson<{
      room?: QuizRoomSnapshot;
      leaderboard?: ParticipantRank[];
    }>(`/api/quiz/rooms/${encodeURIComponent(room.roomId)}/next`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (res.ok && res.data?.room) {
      setRoom(res.data.room);
      setLeaderboard(Array.isArray(res.data.leaderboard) ? res.data.leaderboard : []);
      setPickedOption(null);
      setAnswerFeedback(null);
      setRemainingSec(res.data.room.secondsPerQuestion);
    }
  }, [room]);

  const handleFinishQuiz = useCallback(async () => {
    if (!room) return;
    if (room.isOfflineLocal) {
      setRoom((prev) => (prev ? { ...prev, status: 'finished' } : null));
      return;
    }

    setFinishing(true);
    try {
      const res = await safeFetchJson<{
        room?: QuizRoomSnapshot;
        leaderboard?: ParticipantRank[];
        postedSummaryToTelegram?: boolean;
      }>(`/api/quiz/rooms/${encodeURIComponent(room.roomId)}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok && res.data?.room) {
        setRoom(res.data.room);
        const lb: ParticipantRank[] = Array.isArray(res.data.leaderboard)
          ? res.data.leaderboard
          : [];
        setLeaderboard(lb);
        if (res.data.postedSummaryToTelegram && onDispatchMessageToBotChat) {
          const lines = lb
            .map((p, idx) => `${idx + 1}. ${p.name} — ${p.correct} ta to‘g‘ri (${p.totalScore} ball)`)
            .join('\n');
          onDispatchMessageToBotChat({
            title: `🏆 Kim nechta topdi? · ${res.data.room.title}`,
            text: lines || 'Viktorina natijalari Telegram kanal/guruhga yuborildi.',
          });
        }
      }
    } finally {
      setFinishing(false);
    }
  }, [room, onDispatchMessageToBotChat]);

  const handlePickOption = async (optIndex: number) => {
    if (!room || room.status !== 'running' || pickedOption !== null) return;
    setPickedOption(optIndex);

    if (room.isOfflineLocal) {
      const q = room.questions[room.currentIndex];
      if (!q) return;
      const isCorrect = optIndex === q.correctIndex;
      setAnswerFeedback({
        isCorrect,
        correctText: q.options[q.correctIndex] || '',
      });
      setLeaderboard((prev) => {
        const existing = prev.find((p) => p.id === participantIdRef.current);
        const nextEntry: ParticipantRank = existing
          ? {
              ...existing,
              correct: existing.correct + (isCorrect ? 1 : 0),
              wrong: existing.wrong + (isCorrect ? 0 : 1),
              totalScore: existing.totalScore + (isCorrect ? 10 : 0),
            }
          : {
              id: participantIdRef.current,
              name: studentName || 'Talaba',
              correct: isCorrect ? 1 : 0,
              wrong: isCorrect ? 0 : 1,
              totalScore: isCorrect ? 10 : 0,
            };
        return [nextEntry];
      });
      return;
    }

    const res = await safeFetchJson<{
      isCorrect?: boolean;
      correctText?: string;
      leaderboard?: ParticipantRank[];
    }>(`/api/quiz/rooms/${encodeURIComponent(room.roomId)}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionIndex: room.currentIndex,
        optionIndex: optIndex,
        participantId: participantIdRef.current,
        participantName: studentName || 'Talaba',
      }),
    });
    if (res.ok && res.data) {
      setAnswerFeedback({
        isCorrect: Boolean(res.data.isCorrect),
        correctText: String(res.data.correctText || ''),
      });
      if (Array.isArray(res.data.leaderboard)) {
        setLeaderboard(res.data.leaderboard);
      }
    }
  };

  // Circular countdown ticker (100ms precision for smooth SVG ring sweep)
  useEffect(() => {
    if (!room || room.status !== 'running') return;
    const tick = () => {
      const elapsed = (Date.now() - room.questionStartedAt) / 1000;
      const left = Math.max(0, room.secondsPerQuestion - elapsed);
      setRemainingSec(left);

      if (left <= 0.05) {
        const lockKey = `${room.roomId}_${room.currentIndex}`;
        if (autoAdvanceLockRef.current !== lockKey) {
          autoAdvanceLockRef.current = lockKey;
          void handleNextQuestion();
        }
      }
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [room, handleNextQuestion]);

  // Live poll Telegram Group/Channel participants every 2s while room is running
  useEffect(() => {
    if (!room || room.status !== 'running' || room.targetChatId === 'web_solo' || room.isOfflineLocal) {
      return;
    }
    const id = setInterval(() => {
      void safeFetchJson<{
        room?: QuizRoomSnapshot;
        leaderboard?: ParticipantRank[];
      }>(`/api/quiz/rooms/${encodeURIComponent(room.roomId)}`).then((d) => {
        if (d.ok && d.data?.room) {
          const nextRoom = d.data.room;
          setRoom((prev) => {
            if (!prev) return nextRoom;
            if (prev.currentIndex !== nextRoom.currentIndex) {
              setPickedOption(null);
              setAnswerFeedback(null);
            }
            return nextRoom;
          });
        }
        if (d.ok && Array.isArray(d.data?.leaderboard)) {
          setLeaderboard(d.data.leaderboard);
        }
      });
    }, 2000);
    return () => clearInterval(id);
  }, [room]);

  // Award XP once when quiz finishes
  useEffect(() => {
    if (!room || room.status !== 'finished') return;
    if (xpAwardedForRoom === room.roomId) return;
    setXpAwardedForRoom(room.roomId);
    const mine = leaderboard.find((p) => p.id === participantIdRef.current);
    const earned = Math.max(10, (mine?.correct || 1) * 10);
    onEarnXp(earned, `Viktorina yakunlandi (${mine?.correct || 0} ta to‘g‘ri)`);
  }, [room, leaderboard, xpAwardedForRoom, onEarnXp]);

  const activeQuestion = useMemo(() => {
    if (!room || room.status !== 'running') return null;
    return room.questions[room.currentIndex] || null;
  }, [room]);

  // Circular SVG timer math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const totalDur = room?.secondsPerQuestion || secondsPerQuestion;
  const progressRatio = room ? Math.max(0, Math.min(1, remainingSec / totalDur)) : 1;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const timerColor =
    remainingSec <= 4
      ? '#f43f5e'
      : remainingSec <= totalDur * 0.45
      ? '#f59e0b'
      : '#10b981';

  return (
    <section
      id="viktorina-bolimi"
      className="liquid-glass rounded-[32px] p-4 sm:p-8 space-y-6 scroll-mt-28 w-full min-w-0 overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 min-w-0">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
            Viktorina Arenasi · Kanal va Guruh Bellashuvi
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            Dumaloq soniyacha taymer, savol turi va savol limiti tanlovi bilan yakka yoki Telegram guruh/kanalda o‘ynang — oxirida kim nechta topganini bot guruhga yuboradi.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {(
            [
              ['solo', 'Yakka o‘ynash', Sparkles],
              ['channel', 'Kanal / Guruh bilan', Users],
              ['creator', 'O‘zim savol tuzish', Plus],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`pro-btn px-3.5 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[42px] cursor-pointer ${
                  active
                    ? 'liquid-glass-azure text-white'
                    : 'liquid-glass-subtle text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Grid: Config/Creator vs Active Arena */}
      {!room ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
          {/* Left: Quiz Configurator */}
          <div className="lg:col-span-7 min-w-0 w-full liquid-glass-subtle rounded-3xl p-4 sm:p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Viktorina nomi
                </label>
                <input
                  type="text"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  maxLength={90}
                  placeholder="Masalan: Kiberxavfsizlik Bellashuvi"
                  className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Fan / Mavzu
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Question Type Selector */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Savol turini tanlang
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 min-w-0">
                {(
                  [
                    ['mixed', 'Aralash'],
                    ['abcd', 'A / B / C / D'],
                    ['truefalse', 'Ha / Yo‘q'],
                    ['math', 'Tezkor Mantiq'],
                  ] as const
                ).map(([tId, tLabel]) => (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => setQuestionType(tId)}
                    className={`min-h-[44px] w-full min-w-0 px-2.5 py-2 rounded-2xl text-xs font-semibold text-center cursor-pointer liquid-transition ${
                      questionType === tId
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                        : 'bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {tLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Question Limit + Circular Timer Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Savol limiti (1–30)
                  </label>
                  <span className="text-xs font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {questionLimit} ta savol
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[3, 5, 10, 15, 20].map((lim) => (
                    <button
                      key={lim}
                      type="button"
                      onClick={() => setQuestionLimit(lim)}
                      className={`min-h-[40px] min-w-[42px] px-2.5 rounded-xl text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                        questionLimit === lim
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-white/75 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                      }`}
                    >
                      {lim}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={questionLimit}
                    onChange={(e) =>
                      setQuestionLimit(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                    }
                    className="w-16 min-h-[40px] px-2 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-xs font-mono font-semibold tabular-nums text-center"
                    aria-label="Maxsus savol limiti"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Dumaloq soniyacha vaqti
                  </label>
                  <span className="text-xs font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {secondsPerQuestion} soniya
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[10, 15, 20, 30].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSecondsPerQuestion(sec)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                        secondsPerQuestion === sec
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'bg-white/75 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Channel / Group target */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-500/20 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  Telegram Guruh / Kanal manzili
                </label>
                {telegramChatId && targetChannelOrGroup !== telegramChatId && (
                  <button
                    type="button"
                    onClick={() => setTargetChannelOrGroup(telegramChatId)}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Saqlangan ID ({telegramChatId})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={targetChannelOrGroup}
                onChange={(e) => setTargetChannelOrGroup(e.target.value)}
                placeholder="@talaba_guruhi, @kanalim yoki -1001234567890"
                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                Bot guruh yoki kanalda tugmali savollar yuboradi, har bir qatnashchining to‘g‘ri javoblarini hisoblaydi va oxirida reytingni o‘sha joyga avtomatik tashlaydi (bot guruh/kanalda admin bo‘lishi kerak).
              </p>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 rounded-2xl break-words">
                {errorMsg}
              </p>
            )}

            {/* Launch Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={creating}
                onClick={() => void handleStartQuiz('solo')}
                className="pro-btn liquid-glass-azure w-full sm:w-auto px-4 sm:px-5 py-3 rounded-2xl text-sm font-semibold text-white inline-flex items-center justify-center text-center gap-2 min-h-[48px] cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{creating ? 'Yuklanmoqda...' : 'Saytda Boshlash (Dumaloq Taymer)'}</span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={creating}
                onClick={() => void handleStartQuiz('telegram')}
                className="pro-btn liquid-btn-emerald w-full sm:w-auto px-4 sm:px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center justify-center text-center gap-2 min-h-[48px] cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>Kanal / Guruhga Yuborish &amp; O‘ynash</span>
              </motion.button>
            </div>
          </div>

          {/* Right: Custom Question Authoring Studio OR Circular Timer Preview */}
          <div className="lg:col-span-5 min-w-0 w-full space-y-4">
            {mode === 'creator' ? (
              <div className="liquid-glass-subtle rounded-3xl p-4 sm:p-5 space-y-4 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    O‘zingiz savol tuzing
                  </h3>
                  <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {customBank.length} ta tayyor
                  </span>
                </div>

                <textarea
                  value={draftQuestion}
                  onChange={(e) => setDraftQuestion(e.target.value)}
                  rows={2}
                  maxLength={240}
                  placeholder="Savolingizni yozing..."
                  className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftType('abcd');
                      setDraftCorrectIdx(0);
                    }}
                    className={`flex-1 min-w-[120px] min-h-[40px] px-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      draftType === 'abcd'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    4 ta variant (A/B/C/D)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftType('truefalse');
                      setDraftCorrectIdx(0);
                    }}
                    className={`flex-1 min-w-[120px] min-h-[40px] px-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      draftType === 'truefalse'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    2 ta variant (Ha / Yo‘q)
                  </button>
                </div>

                <div className="space-y-2">
                  {(draftType === 'truefalse' ? draftTfOpts : draftOpts).map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => setDraftCorrectIdx(idx)}
                        className={`min-h-[38px] min-w-[38px] rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center shrink-0 ${
                          draftCorrectIdx === idx
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white/70 dark:bg-slate-900/60 text-slate-500 border border-slate-200/70 dark:border-white/10'
                        }`}
                        title="To‘g‘ri javob sifatida belgilash"
                      >
                        {draftType === 'truefalse' ? (idx === 0 ? 'Ha' : 'Yo‘q') : ['A', 'B', 'C', 'D'][idx]}
                      </button>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          if (draftType === 'truefalse') {
                            const next = [...draftTfOpts];
                            next[idx] = e.target.value;
                            setDraftTfOpts(next);
                          } else {
                            const next = [...draftOpts];
                            next[idx] = e.target.value;
                            setDraftOpts(next);
                          }
                        }}
                        placeholder={`${idx + 1}-variant`}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/70 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddCustomQuestion}
                  className="w-full min-h-[44px] rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Savolni ro‘yxatga qo‘shish
                </button>

                {customBank.length > 0 && (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {customBank.map((cq, idx) => (
                      <div
                        key={cq.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/65 dark:bg-slate-900/50 text-xs min-w-0"
                      >
                        <span className="truncate text-slate-800 dark:text-slate-100">
                          {idx + 1}. {cq.question}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomBank((p) => p.filter((x) => x.id !== cq.id))}
                          className="text-rose-500 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="liquid-glass-subtle rounded-3xl p-6 flex flex-col items-center justify-center text-center space-y-4">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="7"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={circumference * 0.22}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {secondsPerQuestion}s
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Dumaloq taymer
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Haqiqiy Tezkor Bellashuv
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs">
                    Har bir savol uchun {secondsPerQuestion} soniya ketadi. Guruh yoki kanalingizdagi barcha talabalar javob berishi bilan bot «Kim nechta topdi?» jadvalini avtomatik tuzadi va yuboradi.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ACTIVE ARENA OR FINISHED LEADERBOARD */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
          {/* Question Stage / Final Trophy Stage */}
          <div className="lg:col-span-7 min-w-0 w-full liquid-glass-subtle rounded-3xl p-4 sm:p-6 space-y-5">
            {room.status === 'running' && activeQuestion ? (
              <>
                <div className="flex items-center justify-between gap-4 min-w-0">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {activeQuestion.topic} · Savol {room.currentIndex + 1} / {room.questionLimit}
                    </p>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug break-words">
                      {activeQuestion.question}
                    </h3>
                  </div>

                  {/* Animated Circular Countdown Ring (Dumaloq Soniyacha) */}
                  <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                      <circle
                        cx="48"
                        cy="48"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="7"
                        className="text-slate-200 dark:text-slate-800"
                      />
                      <circle
                        cx="48"
                        cy="48"
                        r={radius}
                        fill="none"
                        stroke={timerColor}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        style={{ transition: 'stroke-dashoffset 0.1s linear, stroke 0.25s ease' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        className="text-xl sm:text-2xl font-bold font-mono tabular-nums"
                        style={{ color: timerColor }}
                      >
                        {Math.ceil(remainingSec)}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">soniya</span>
                    </div>
                  </div>
                </div>

                {/* Progress bar across questionLimit */}
                <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${Math.round(((room.currentIndex + 1) / room.questionLimit) * 100)}%`,
                    }}
                  />
                </div>

                {/* Answer Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                  {activeQuestion.options.map((opt, idx) => {
                    const isPicked = pickedOption === idx;
                    const isRightAnswer = answerFeedback && idx === activeQuestion.correctIndex;
                    const isWrongPicked =
                      answerFeedback && isPicked && !answerFeedback.isCorrect;

                    return (
                      <motion.button
                        key={idx}
                        whileHover={pickedOption === null ? { scale: 1.015 } : undefined}
                        whileTap={pickedOption === null ? { scale: 0.985 } : undefined}
                        type="button"
                        disabled={pickedOption !== null}
                        onClick={() => void handlePickOption(idx)}
                        className={`min-h-[52px] w-full min-w-0 px-4 py-3 rounded-2xl text-left text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                          isRightAnswer
                            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25'
                            : isWrongPicked
                            ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/25'
                            : isPicked
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/85 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 hover:border-blue-400'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-slate-900/10 dark:bg-white/10 flex items-center justify-center text-xs font-mono font-bold shrink-0">
                            {activeQuestion.options.length === 2
                              ? idx === 0
                                ? '✓'
                                : '✕'
                              : ['A', 'B', 'C', 'D'][idx]}
                          </span>
                          <span className="break-words">{opt}</span>
                        </span>
                        {isRightAnswer && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {isWrongPicked && <XCircle className="w-4 h-4 shrink-0" />}
                      </motion.button>
                    );
                  })}
                </div>

                <AnimatePresence>
                  {answerFeedback && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className={`p-3.5 rounded-2xl text-xs font-medium break-words ${
                        answerFeedback.isCorrect
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {answerFeedback.isCorrect
                        ? 'Ajoyib! To‘g‘ri javob topdingiz — ball hisoblandi.'
                        : `Noto‘g‘ri. To‘g‘ri javob: ${answerFeedback.correctText}`}
                      {activeQuestion.explanation ? ` · ${activeQuestion.explanation}` : ''}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleFinishQuiz()}
                    disabled={finishing}
                    className="min-h-[44px] px-4 py-2 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                  >
                    Yakunlash va natijani ko‘rish
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNextQuestion()}
                    className="pro-btn liquid-glass-azure min-h-[44px] px-5 py-2 rounded-2xl text-white text-xs font-semibold cursor-pointer"
                  >
                    {room.currentIndex + 1 >= room.questionLimit
                      ? 'Natijani ochish'
                      : 'Keyingi savol →'}
                  </button>
                </div>
              </>
            ) : (
              /* FINISHED SUMMARY */
              <div className="text-center py-4 space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-amber-400/20 text-amber-500 mx-auto flex items-center justify-center">
                  <Crown className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Viktorina Yakunlandi · Kim nechta topdi?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {room.postedSummaryToTelegram
                      ? `Natijalar Telegram guruh/kanali (${room.targetChatId}) ga yuborildi!`
                      : `${room.questionLimit} ta savol yakunlandi.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {room.targetChatId !== 'web_solo' && !room.postedSummaryToTelegram && (
                    <button
                      type="button"
                      onClick={() => void handleFinishQuiz()}
                      disabled={finishing}
                      className="pro-btn liquid-btn-emerald min-h-[44px] px-5 py-2.5 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Kanal / Guruhga natijani yuborish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRoom(null);
                      setLeaderboard([]);
                    }}
                    className="pro-btn liquid-glass-azure min-h-[44px] px-5 py-2.5 rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Yangi Viktorina Boshlash
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Leaderboard ("Kim nechta topdi?") */}
          <div className="lg:col-span-5 min-w-0 w-full liquid-glass-subtle rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500 shrink-0" />
                Kim nechta topdi? (Jonli Reyting)
              </h3>
              {dispatchedFlag && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  Telegramda faol
                </span>
              )}
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Hali javoblar yo‘q. Birinchi bo‘lib javob belgilang yoki Telegram guruh/kanalda qatnashuvchilar tugmalarni bosishini kuting!
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/65 border border-slate-200/60 dark:border-white/10 min-w-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400/25 text-amber-700 dark:text-amber-300'
                            : idx === 1
                            ? 'bg-slate-300/30 text-slate-700 dark:text-slate-200'
                            : idx === 2
                            ? 'bg-orange-400/25 text-orange-700 dark:text-orange-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {p.name}
                        </p>
                        {p.username && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {p.username}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {p.correct} ta to‘g‘ri
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {p.totalScore} ball · {p.wrong} xato
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
