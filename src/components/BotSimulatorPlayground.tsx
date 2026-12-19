import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AppWindow,
  FileText,
  Globe,
  Image as ImageIcon,
  Mic,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Video,
  Zap,
} from 'lucide-react';
import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
} from '../types/qadam';
import type { AppPageId } from './PageShell';
import { BotMiniAppView, type MiniAppTab } from './BotMiniAppView';

interface BotLangOption {
  code: string;
  label: string;
  flag: string;
}

const FALLBACK_LANGUAGES: BotLangOption[] = [
  { code: 'uz', label: 'O‘zbek', flag: 'UZ' },
  { code: 'ru', label: 'Русский', flag: 'RU' },
  { code: 'en', label: 'English', flag: 'EN' },
  { code: 'kk', label: 'Қазақ', flag: 'KZ' },
  { code: 'ky', label: 'Кыргыз', flag: 'KG' },
  { code: 'tg', label: 'Тоҷик', flag: 'TJ' },
  { code: 'tk', label: 'Türkmen', flag: 'TM' },
  { code: 'tr', label: 'Türkçe', flag: 'TR' },
  { code: 'ar', label: 'العربية', flag: 'AR' },
  { code: 'es', label: 'Español', flag: 'ES' },
];

interface SimInlineButton {
  label: string;
  action: string;
  payload?: string;
}

interface SimMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  latencyMs?: number;
  mediaKind?: 'photo' | 'audio' | 'video' | 'pdf';
  mediaTitle?: string;
  buttons?: SimInlineButton[][];
}

export interface BotSimulatorPlaygroundProps {
  studentName: string;
  studentGroup: string;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentGpa: number;
  currentXp: number;
  compact?: boolean;
  onAddQuickLesson?: (draft: {
    dayOfWeek: ScheduleItem['dayOfWeek'];
    subject: string;
    startTime: string;
    teacher?: string;
    room?: string;
  }) => void;
  onDeleteSchedule?: (id: string) => void;
  onAddQuickHomework?: (draft: {
    subject: string;
    title: string;
    dueDate: string;
  }) => void;
  onToggleHomework?: (id: string) => void;
  onDeleteHomework?: (id: string) => void;
  onAddQuickGrade?: (draft: {
    subject: string;
    score: number;
    maxScore: number;
    credits: number;
  }) => void;
  onEarnXp?: (points: number, reason: string) => void;
  onNavigatePage?: (page: AppPageId) => void;
}

const WEEK_DAYS_MAP: Record<string, ScheduleItem['dayOfWeek']> = {
  dushanba: 'Dushanba',
  seshanba: 'Seshanba',
  chorshanba: 'Chorshanba',
  payshanba: 'Payshanba',
  juma: 'Juma',
  shanba: 'Shanba',
};

const QUICK_COMMANDS = [
  '/start',
  '/jadval',
  '/vazifa',
  '/imtihon',
  '/baho',
  '/reyting',
  '/ovqat',
  '/viktorina',
  '/ruletka',
  '/til',
  '/help',
];

function nowTime(): string {
  return new Date().toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function playDemoChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.08, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // Ignore audio restrictions silently
  }
}

function getMainMenuButtons(lang: string): SimInlineButton[][] {
  if (lang === 'en') {
    return [
      [
        { label: 'Schedule', action: 'cmd:/jadval' },
        { label: 'Homework', action: 'cmd:/vazifa' },
      ],
      [
        { label: 'Quiz Arena', action: 'mini:quiz' },
        { label: 'Student Food', action: 'mini:food' },
      ],
      [
        { label: 'Open App (open)', action: 'mini:schedule' },
        { label: 'Language (10)', action: 'cmd:/til' },
      ],
    ];
  }
  if (lang === 'ru') {
    return [
      [
        { label: 'Расписание', action: 'cmd:/jadval' },
        { label: 'Задания', action: 'cmd:/vazifa' },
      ],
      [
        { label: 'Викторина', action: 'mini:quiz' },
        { label: 'Еда студента', action: 'mini:food' },
      ],
      [
        { label: 'Открыть App (open)', action: 'mini:schedule' },
        { label: 'Язык (10)', action: 'cmd:/til' },
      ],
    ];
  }
  return [
    [
      { label: 'Dars jadvali', action: 'cmd:/jadval' },
      { label: 'Uyga vazifalar', action: 'cmd:/vazifa' },
    ],
    [
      { label: 'Viktorina (O‘ynash)', action: 'mini:quiz' },
      { label: 'Talaba Ovqat', action: 'mini:food' },
    ],
    [
      { label: 'Omad Ruletkasi', action: 'mini:wheel' },
      { label: 'GPA & Reyting', action: 'cmd:/baho' },
    ],
    [
      { label: 'Appni bot ichida ochish', action: 'mini:schedule' },
      { label: 'Tilni tanlash (10)', action: 'cmd:/til' },
    ],
  ];
}

function getLanguageGreeting(lang: string, studentName: string): string {
  switch (lang) {
    case 'ru':
      return `Язык сохранён: Русский.\nПривет, ${studentName}! Бот работает быстро и без зависаний. Нажмите «Открыть App (open)», чтобы запустить настоящее приложение прямо внутри бота.`;
    case 'en':
      return `Language saved: English.\nWelcome, ${studentName}! Open the real interactive app directly inside this bot frame using "Open App (open)" or test any command below.`;
    case 'tr':
      return `Dil seçildi: Türkçe.\nMerhaba, ${studentName}! Gerçek uygulamayı doğrudan bot içinde açabilirsiniz.`;
    case 'kk':
      return `Тіл сақталды: Қазақ.\nСәлем, ${studentName}! Нақты қосымшаны бот ішінде ашып қолданыңыз.`;
    case 'ky':
      return `Тил сакталды: Кыргыз.\nСалам, ${studentName}! Тиркемени боттун ичинде түз ачсаңыз болот.`;
    case 'tg':
      return `Забон интихоб шуд: Тоҷик.\nСалом, ${studentName}! Барномаро бевосита дар дохили бот кушоед.`;
    case 'tk':
      return `Dil saýlandy: Türkmen.\nSalam, ${studentName}! Programmany botuň içinde göni açyň.`;
    case 'ar':
      return `تم حفظ اللغة: العربية.\nأهلاً بك يا ${studentName}! يمكنك فتح التطبيق الكامل داخل البوت مباشرة.`;
    case 'es':
      return `Idioma guardado: Español.\n¡Hola, ${studentName}! Abre la app real directamente dentro del bot.`;
    default:
      return `Til saqlandi: O‘zbek tili.\nAssalomu alaykum, ${studentName}! Bu yerda open boti va ichidagi haqiqiy ilova bitta joyda qotmasdan, to‘liq ishlaydi.\n\nPastdagi "App" tugmasini bosib jadval, vazifa, viktorina, taom, baho va ruletkani bot ichidan chiqmasdan ishlating.`;
  }
}

export function BotSimulatorPlayground({
  studentName,
  studentGroup,
  schedules,
  homeworks,
  exams,
  grades,
  leaderboard,
  currentGpa,
  currentXp,
  compact = false,
  onAddQuickLesson,
  onDeleteSchedule,
  onAddQuickHomework,
  onToggleHomework,
  onDeleteHomework,
  onAddQuickGrade,
  onEarnXp,
  onNavigatePage,
}: BotSimulatorPlaygroundProps) {
  const [languages, setLanguages] = useState<BotLangOption[]>(FALLBACK_LANGUAGES);
  const [selectedLang, setSelectedLang] = useState<string>('uz');
  const [inputText, setInputText] = useState<string>('');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [botLiveOnline, setBotLiveOnline] = useState<boolean | null>(null);
  const [adminChannelCount, setAdminChannelCount] = useState<number>(0);
  const [pingBusy, setPingBusy] = useState<boolean>(false);
  const [miniAppOpen, setMiniAppOpen] = useState<boolean>(false);
  const [miniAppTab, setMiniAppTab] = useState<MiniAppTab>('schedule');
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  const [messages, setMessages] = useState<SimMessage[]>([
    {
      id: 'welcome_init',
      sender: 'bot',
      text: `Assalomu alaykum, ${studentName}! open boti shu joyda qimirlamasdan, to‘liq haqiqiy ilovadek ishlaydi.\n\nTilni tanlang yoki pastdagi ko‘k "App" tugmasi bilan ilovani bot ichida oching:`,
      timestamp: nowTime(),
      latencyMs: 2,
      buttons: [
        [
          { label: 'O‘zbek', action: 'lang:uz' },
          { label: 'Русский', action: 'lang:ru' },
          { label: 'English', action: 'lang:en' },
        ],
        [
          { label: 'Appni ochish (open)', action: 'mini:schedule' },
          { label: 'Barcha 10 til', action: 'cmd:/til' },
        ],
      ],
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const msgCounterRef = useRef(1);

  useEffect(() => {
    let active = true;
    fetch('/api/bot/languages')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.languages || !Array.isArray(data.languages)) return;
        const normalized: BotLangOption[] = data.languages.map(
          (item: { code?: string; label?: string; name?: string }) => ({
            code: String(item.code || 'uz'),
            label: String(item.label || item.name || item.code || 'O‘zbek'),
            flag: String(item.code || 'uz').toUpperCase(),
          })
        );
        if (normalized.length > 0) setLanguages(normalized);
      })
      .catch(() => undefined);

    fetch('/api/bot/admin-channels')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.channels) ? data.channels : [];
        setAdminChannelCount(list.length);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  // Scroll ONLY the internal chat box, never the outer page
  useEffect(() => {
    const el = scrollRef.current;
    if (el && !miniAppOpen) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, miniAppOpen]);

  const nextId = (prefix: string) => {
    msgCounterRef.current += 1;
    return `${prefix}_${Date.now()}_${msgCounterRef.current}`;
  };

  const appendBotOnly = (text: string, buttons?: SimInlineButton[][]) => {
    setMessages((prev) => [
      ...prev.slice(-40),
      {
        id: nextId('b_sys'),
        sender: 'bot',
        text,
        timestamp: nowTime(),
        latencyMs: 1,
        buttons,
      },
    ]);
  };

  const appendPair = (
    userMsg: Omit<SimMessage, 'id' | 'sender' | 'timestamp'>,
    botMsg: Omit<SimMessage, 'id' | 'sender' | 'timestamp'>
  ) => {
    const ts = nowTime();
    setMessages((prev) => [
      ...prev.slice(-40),
      { id: nextId('u'), sender: 'user', timestamp: ts, ...userMsg },
      { id: nextId('b'), sender: 'bot', timestamp: ts, ...botMsg },
    ]);
  };

  const openMiniApp = (tab: MiniAppTab) => {
    setMiniAppTab(tab);
    setMiniAppOpen(true);
  };

  const handleLanguagePick = async (code: string) => {
    setMiniAppOpen(false);
    const t0 = performance.now();
    setSelectedLang(code);
    try {
      await fetch('/api/bot/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: code,
          sessionChatKey: 'web_simulator_chat',
          studentName,
        }),
      });
    } catch {
      // Keep simulator working offline
    }
    const elapsed = Math.max(1, Math.round(performance.now() - t0));
    const langObj = languages.find((l) => l.code === code);
    appendPair(
      { text: `${langObj?.label || code.toUpperCase()}` },
      {
        text: getLanguageGreeting(code, studentName),
        latencyMs: elapsed,
        buttons: getMainMenuButtons(code),
      }
    );
  };

  const buildLanguagePickerButtons = (): SimInlineButton[][] => {
    const rows: SimInlineButton[][] = [];
    for (let i = 0; i < languages.length; i += 2) {
      rows.push(
        languages.slice(i, i + 2).map((l) => ({
          label: l.label,
          action: `lang:${l.code}`,
        }))
      );
    }
    return rows;
  };

  const handleCommand = (rawInput: string) => {
    setMiniAppOpen(false);
    const t0 = performance.now();
    const text = rawInput.trim();
    if (!text) return;
    const lower = text.toLowerCase();

    if (lower === '/start' || lower === '/til' || lower === '/language') {
      appendPair(
        { text },
        {
          text:
            lower === '/start'
              ? `Xush kelibsiz, ${studentName}! Avval tilni tanlang (10 ta til):`
              : `Tilni almashtirish (hozirgi: ${selectedLang.toUpperCase()}):`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: buildLanguagePickerButtons(),
        }
      );
      return;
    }

    if (lower === '/jadval' || lower.includes('jadval')) {
      const lines = schedules.slice(0, 6).map(
        (s, i) =>
          `${i + 1}. ${s.dayOfWeek} · ${s.startTime} — ${s.subject}${s.room ? ` (${s.room})` : ''}`
      );
      appendPair(
        { text },
        {
          text:
            lines.length > 0
              ? `Guruh ${studentGroup} — dars jadvali (${schedules.length} ta):\n\n${lines.join('\n')}`
              : 'Hozircha jadval bo‘sh. Pastdan Appni ochib dars qo‘shing.',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [
            [
              { label: 'Jadvalni bot ichida ochish', action: 'mini:schedule' },
              { label: 'Vazifalar', action: 'mini:tasks' },
            ],
          ],
        }
      );
      return;
    }

    if (lower === '/vazifa' || lower === '/homework' || lower.startsWith('vazifa:')) {
      if (lower.startsWith('vazifa:')) {
        const title = text.slice(7).trim();
        if (title) {
          onAddQuickHomework?.({ subject: 'Umumiy fan', title, dueDate: 'Ertaga' });
          appendPair(
            { text },
            {
              text: `Haqiqiy vazifa qo‘shildi: "${title}" (muddat: Ertaga).`,
              latencyMs: Math.max(1, Math.round(performance.now() - t0)),
              buttons: [[{ label: 'Vazifalar oynasini ochish', action: 'mini:tasks' }]],
            }
          );
          return;
        }
      }
      const pending = homeworks.filter((h) => h.status === 'pending');
      const lines = pending
        .slice(0, 5)
        .map((h, i) => `${i + 1}. ${h.subject}: ${h.title} (${h.dueDate})`);
      appendPair(
        { text },
        {
          text:
            lines.length > 0
              ? `Faol vazifalar (${pending.length} ta):\n\n${lines.join('\n')}`
              : 'Barcha vazifalar bajarilgan!',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [
            [
              { label: 'Bajarilganini belgilash (App)', action: 'mini:tasks' },
              { label: 'Imtihonlar', action: 'cmd:/imtihon' },
            ],
          ],
        }
      );
      return;
    }

    if (lower === '/imtihon' || lower.includes('imtihon')) {
      const lines = exams
        .slice(0, 5)
        .map((e, i) => `${i + 1}. ${e.subject} — ${e.examDate} ${e.examTime} (${e.room})`);
      appendPair(
        { text },
        {
          text:
            lines.length > 0
              ? `Yaqin imtihonlar (${exams.length} ta):\n\n${lines.join('\n')}`
              : 'Yaqin imtihonlar yo‘q.',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [[{ label: 'Bot ichida ko‘rish', action: 'mini:tasks' }]],
        }
      );
      return;
    }

    if (lower === '/baho' || lower === '/reyting' || lower.includes('gpa')) {
      const top = leaderboard
        .slice(0, 3)
        .map((l, i) => `${i + 1}. ${l.displayName} (${l.groupName}) — ${l.xp} XP`);
      appendPair(
        { text },
        {
          text: `GPA: ${currentGpa.toFixed(2)} · XP: ${currentXp} · Baholar: ${grades.length} ta\n\nTop 3:\n${top.join('\n')}`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [[{ label: 'Baholar & Reyting (App)', action: 'mini:grades' }]],
        }
      );
      return;
    }

    if (lower === '/ovqat' || lower.includes('ovqat')) {
      appendPair(
        { text },
        {
          text: 'Talaba Ovqat bo‘limini to‘g‘ridan-to‘g‘ri bot ichida oching: byudjet kiriting, retsept tanlang va pishiring!',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [
            [
              { label: 'Oshxonani bot ichida ochish', action: 'mini:food' },
              { label: '3D katta sahifa', action: 'nav:food' },
            ],
          ],
        }
      );
      return;
    }

    if (lower === '/viktorina' || lower === '/quiz' || lower.includes('viktorina')) {
      appendPair(
        { text },
        {
          text: 'Viktorina tayyor! Dumaloq taymerli testni shu botning o‘zida boshlashingiz yoki katta guruh/kanal rejimini ochishingiz mumkin.',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [
            [
              { label: 'Viktorina boshlash (App)', action: 'mini:quiz' },
              { label: 'Guruh / Kanal sahifa', action: 'nav:quiz' },
            ],
          ],
        }
      );
      return;
    }

    if (lower.startsWith('/ruletka') || lower.includes('ruletka')) {
      const arg = text.replace(/^\/ruletka\s*/i, '').trim();
      const pool = arg
        ? arg.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)
        : ['Ali', 'Madina', 'Sardor', 'Aziza', 'Javohir'];
      const winner = pool[Math.floor(Math.random() * pool.length)];
      appendPair(
        { text },
        {
          text: `Omad ruletkasi (${pool.length} ta ishtirokchi):\nG‘olib: ${winner}!`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [[{ label: 'Aylanuvchi ruletkani ochish', action: 'mini:wheel' }]],
        }
      );
      return;
    }

    if (lower === '/id') {
      appendPair(
        { text },
        {
          text: `Foydalanuvchi: ${studentName}\nGuruh: ${studentGroup}\nTil: ${selectedLang.toUpperCase()}\nMajburiy kanallar: ${adminChannelCount} ta`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: getMainMenuButtons(selectedLang),
        }
      );
      return;
    }

    if (lower === '/help' || lower.includes('yordam')) {
      appendPair(
        { text },
        {
          text: `Buyruqlar:\n/start — Til tanlash va bosh menyu\n/jadval — Dars jadvali\n/vazifa — Vazifalar\n/imtihon — Imtihonlar\n/baho — GPA & Reyting\n/ovqat — Talaba Ovqat\n/viktorina — Viktorina o‘ynash\n/ruletka Ali, Vali — Tezkor tanlov\n"Vazifa: Fizika 5-mashq" — Real vazifa qo‘shish\n"Dushanba 10:00 Ona tili" — Real dars qo‘shish`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: getMainMenuButtons(selectedLang),
        }
      );
      return;
    }

    // Smart natural lesson parser -> adds to real schedules
    const dayEntry = Object.entries(WEEK_DAYS_MAP).find(([k]) => lower.includes(k));
    const timeMatch = text.match(/(\d{1,2}[:.]\d{2})/);
    const detectedDay = dayEntry ? dayEntry[1] : null;
    const detectedTime = timeMatch ? timeMatch[1].replace('.', ':') : '09:00';
    const cleanedSubject = text
      .replace(/dushanba|seshanba|chorshanba|payshanba|juma|shanba/gi, '')
      .replace(/dars|qo['’`]?sh|ertaga|bugun|soat|\d{1,2}[:.]\d{2}/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (detectedDay || lower.includes('dars') || lower.includes('ona tili') || lower.includes('matematika')) {
      const subject = cleanedSubject.length >= 2 ? cleanedSubject : 'Ona tili';
      const targetDay: ScheduleItem['dayOfWeek'] = detectedDay || 'Dushanba';
      const payload = JSON.stringify({ dayOfWeek: targetDay, subject, startTime: detectedTime });
      appendPair(
        { text },
        {
          text: `Dars aniqlandi: ${targetDay} · ${detectedTime} — ${subject}.\nQuyidagi tugma bilan real jadvalingizga qo‘shing:`,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          buttons: [
            [
              { label: 'Jadvalga qo‘shish', action: 'add_lesson', payload },
              { label: 'Appda ko‘rish', action: 'mini:schedule' },
            ],
          ],
        }
      );
      return;
    }

    appendPair(
      { text },
      {
        text: `Qabul qilindi: "${text}".\nMenyudan foydalaning yoki "App" tugmasini bosib haqiqiy ilovani bot ichida oching.`,
        latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        buttons: getMainMenuButtons(selectedLang),
      }
    );
  };

  const handleInlineAction = (btn: SimInlineButton) => {
    if (btn.action.startsWith('lang:')) {
      void handleLanguagePick(btn.action.slice(5));
      return;
    }
    if (btn.action.startsWith('cmd:')) {
      handleCommand(btn.action.slice(4));
      return;
    }
    if (btn.action.startsWith('mini:')) {
      openMiniApp(btn.action.slice(5) as MiniAppTab);
      return;
    }
    if (btn.action.startsWith('nav:')) {
      onNavigatePage?.(btn.action.slice(4) as AppPageId);
      return;
    }
    if (btn.action === 'add_lesson' && btn.payload) {
      try {
        const draft = JSON.parse(btn.payload) as {
          dayOfWeek: ScheduleItem['dayOfWeek'];
          subject: string;
          startTime: string;
        };
        onAddQuickLesson?.(draft);
        appendBotOnly(
          `Real jadvalga qo‘shildi: ${draft.dayOfWeek} · ${draft.startTime} — ${draft.subject}.`,
          [[{ label: 'Jadvalni Appda ochish', action: 'mini:schedule' }]]
        );
      } catch {
        // Ignore
      }
    }
  };

  const simulateIncomingMedia = (kind: 'photo' | 'audio' | 'video' | 'pdf') => {
    setMiniAppOpen(false);
    const t0 = performance.now();
    const map: Record<typeof kind, { user: string; title: string; reply: string }> = {
      photo: {
        user: 'Rasm yuborildi: dars_jadvali.jpg',
        title: 'Dars jadvali rasmi · Chorshanba 08:30 Ona tili',
        reply:
          'Rasm tezkor tahlil qilindi (qotmasdan!).\nAniqlangan dars: Chorshanba 08:30 — Ona tili · 204-xona.',
      },
      audio: {
        user: 'Audio / Ovozli xabar (0:14)',
        title: 'Ovozli xabar (tinglash uchun bosing)',
        reply:
          'Audio xabar darhol oqimli pleyer bilan ko‘rsatildi. Play tugmasini bosib ovozini sinab ko‘ring.',
      },
      video: {
        user: 'Video: maruza_lavha.mp4 (4.2 MB)',
        title: 'Video fayl (4.2 MB)',
        reply:
          'Video xabar asosiy navbatni band qilmasdan qayta ishlandi va tezda ko‘rsatildi.',
      },
      pdf: {
        user: 'Hujjat: uyga_vazifa.pdf',
        title: 'PDF hujjat · Xavfsiz',
        reply:
          'PDF fayl tekshirildi va vazifa sifatida saqlashga tayyor.',
      },
    };
    const item = map[kind];
    appendPair(
      { text: item.user, mediaKind: kind, mediaTitle: item.title },
      {
        text: item.reply,
        latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        buttons:
          kind === 'photo'
            ? [
                [
                  {
                    label: 'Ona tilini qo‘shish',
                    action: 'add_lesson',
                    payload: JSON.stringify({
                      dayOfWeek: 'Chorshanba',
                      subject: 'Ona tili',
                      startTime: '08:30',
                    }),
                  },
                  { label: 'Jadval (App)', action: 'mini:schedule' },
                ],
              ]
            : getMainMenuButtons(selectedLang),
      }
    );
  };

  const runRealServerPing = async () => {
    setPingBusy(true);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/bot/status', { cache: 'no-store' });
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      setPingMs(elapsed);
      if (res.ok) {
        setBotLiveOnline(true);
        appendBotOnly(
          `Server javobi: ${elapsed} ms · 24/7 tezkor rejim faol · Majburiy kanallar: ${adminChannelCount} ta.`
        );
      } else {
        setBotLiveOnline(false);
      }
    } catch {
      setBotLiveOnline(false);
      setPingMs(null);
    } finally {
      setPingBusy(false);
    }
  };

  const resetChat = () => {
    setMiniAppOpen(false);
    setMessages([
      {
        id: nextId('reset'),
        sender: 'bot',
        text: `Suhbat tozalandi. /start bilan boshlang yoki pastdagi "App" tugmasini bosing.`,
        timestamp: nowTime(),
        latencyMs: 1,
        buttons: buildLanguagePickerButtons().slice(0, 3),
      },
    ]);
  };

  // Fixed locked height — never shifts or jumps regardless of message count or Mini App state
  const frameHeightClass = compact
    ? 'h-[540px] lg:h-[560px]'
    : 'h-[590px] xl:h-[640px]';

  return (
    <div
      className={`liquid-glass rounded-[32px] overflow-hidden border border-white/60 dark:border-white/10 ${frameHeightClass}`}
    >
      <div
        className={`grid grid-cols-1 h-full min-h-0 ${
          compact ? 'lg:grid-cols-12' : 'xl:grid-cols-12'
        }`}
      >
        {/* Left: Locked-Height Telegram Bot Chat / Embedded Real Mini App */}
        <div
          className={`${
            compact ? 'lg:col-span-7' : 'xl:col-span-7'
          } flex flex-col h-full min-h-0 overflow-hidden bg-[#0e1621] text-slate-100`}
        >
          {miniAppOpen ? (
            <BotMiniAppView
              activeTab={miniAppTab}
              onChangeTab={setMiniAppTab}
              onClose={() => setMiniAppOpen(false)}
              onOpenFullPage={(page) => {
                setMiniAppOpen(false);
                onNavigatePage?.(page);
              }}
              onPostToChat={(text) => appendBotOnly(text)}
              studentName={studentName}
              studentGroup={studentGroup}
              schedules={schedules}
              homeworks={homeworks}
              exams={exams}
              grades={grades}
              leaderboard={leaderboard}
              currentGpa={currentGpa}
              currentXp={currentXp}
              onAddQuickLesson={onAddQuickLesson}
              onDeleteSchedule={onDeleteSchedule}
              onAddQuickHomework={onAddQuickHomework}
              onToggleHomework={onToggleHomework}
              onDeleteHomework={onDeleteHomework}
              onAddQuickGrade={onAddQuickGrade}
              onEarnXp={onEarnXp}
            />
          ) : (
            <>
              {/* Pinned Telegram Header */}
              <div className="shrink-0 px-4 py-3 bg-[#17212b] border-b border-white/10 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    T
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      Talaba | Xavfsizlik
                    </p>
                    <p className="text-[11px] text-sky-300 truncate">
                      Qat’iy oynada · Til: {selectedLang.toUpperCase()}
                      {pingMs !== null ? ` · ${pingMs} ms` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openMiniApp('schedule')}
                    className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <AppWindow className="w-3.5 h-3.5" />
                    App
                  </button>
                  <button
                    type="button"
                    onClick={() => void runRealServerPing()}
                    disabled={pingBusy}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {pingBusy ? '...' : 'Tezlik'}
                  </button>
                  <button
                    type="button"
                    onClick={resetChat}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                    aria-label="Suhbatni tozalash"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Internal-Only Scrollable Message Stream */}
              <div
                ref={scrollRef}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#0e1621]"
              >
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14 }}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                        msg.sender === 'user'
                          ? 'bg-[#2b5278] text-white rounded-br-md'
                          : 'bg-[#182533] text-slate-100 rounded-bl-md border border-white/5'
                      }`}
                    >
                      {msg.mediaKind && (
                        <div className="mb-2 pb-2 border-b border-white/15 flex items-center justify-between gap-2 text-[11px] font-semibold text-sky-300">
                          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                            {msg.mediaKind === 'photo' && <ImageIcon className="w-3.5 h-3.5 shrink-0" />}
                            {msg.mediaKind === 'audio' && <Mic className="w-3.5 h-3.5 shrink-0" />}
                            {msg.mediaKind === 'video' && <Video className="w-3.5 h-3.5 shrink-0" />}
                            {msg.mediaKind === 'pdf' && <FileText className="w-3.5 h-3.5 shrink-0" />}
                            <span className="truncate">{msg.mediaTitle || msg.mediaKind}</span>
                          </span>
                          {msg.mediaKind === 'audio' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPlayingAudioId(msg.id);
                                playDemoChime();
                                window.setTimeout(() => setPlayingAudioId(null), 950);
                              }}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Play className="w-3 h-3" />
                              {playingAudioId === msg.id ? 'Ijroda' : 'Play'}
                            </button>
                          )}
                        </div>
                      )}
                      <p>{msg.text}</p>
                      <div className="mt-1 flex items-center justify-end gap-2 text-[10px] font-mono tabular-nums text-slate-400">
                        {typeof msg.latencyMs === 'number' && (
                          <span className="text-emerald-300">{msg.latencyMs} ms</span>
                        )}
                        <span>{msg.timestamp}</span>
                      </div>
                    </div>

                    {msg.buttons && msg.buttons.length > 0 && (
                      <div className="mt-1.5 space-y-1.5 w-full max-w-[88%]">
                        {msg.buttons.map((row, rIdx) => (
                          <div
                            key={rIdx}
                            className={`grid gap-1.5 ${
                              row.length === 3
                                ? 'grid-cols-3'
                                : row.length === 2
                                ? 'grid-cols-2'
                                : 'grid-cols-1'
                            }`}
                          >
                            {row.map((btn) => (
                              <button
                                key={`${btn.action}_${btn.label}`}
                                type="button"
                                onClick={() => handleInlineAction(btn)}
                                className="px-2.5 py-2 rounded-xl bg-[#203042] hover:bg-[#2b425c] border border-white/10 text-[11px] font-medium text-sky-100 transition-colors cursor-pointer truncate"
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              {/* Pinned Telegram Input Bar + Blue Mini App Button */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCommand(inputText);
                  setInputText('');
                }}
                className="shrink-0 p-3 bg-[#17212b] border-t border-white/10 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => openMiniApp('schedule')}
                  className="min-h-[40px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                  title="Bot ichida haqiqiy ilovani ochish"
                >
                  <AppWindow className="w-3.5 h-3.5" />
                  open
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="/start yoki: Dushanba 10:00 Ona tili"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#0e1621] border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Yuborish</span>
                </button>
              </form>
            </>
          )}
        </div>

        {/* Right: Matching Fixed-Height Independently Scrollable Control Pane */}
        <div
          className={`hidden ${
            compact ? 'lg:flex lg:col-span-5' : 'xl:flex xl:col-span-5'
          } flex-col h-full min-h-0 overflow-y-auto overscroll-contain p-5 space-y-5 bg-white/80 dark:bg-slate-900/80 border-l border-slate-200/70 dark:border-white/10`}
        >
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Bot + Haqiqiy App boshqaruvi
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Chapdagi oyna bitta joyda qat’iy turadi. Tugmalar orqali ilovani bevosita bot ichida oching.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Bot ichida haqiqiy ilovani ochish
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['schedule', 'Dars jadvali'],
                  ['tasks', 'Vazifa & Imtihon'],
                  ['quiz', 'Viktorina (Jonli)'],
                  ['food', 'Talaba Ovqat'],
                  ['grades', 'GPA & Reyting'],
                  ['wheel', 'Omad Ruletkasi'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => openMiniApp(tab)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer text-left truncate ${
                    miniAppOpen && miniAppTab === tab
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-blue-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Tezkor buyruqlar
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleCommand(cmd)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-100 dark:bg-slate-800 dark:hover:bg-blue-900/40 text-xs font-mono font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Kiruvchi media sinovi (qotmasdan)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => simulateIncomingMedia('photo')}
                className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 border border-sky-200/70 dark:border-sky-800/60 text-xs font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                Rasm
              </button>
              <button
                type="button"
                onClick={() => simulateIncomingMedia('audio')}
                className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 text-xs font-semibold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                Audio
              </button>
              <button
                type="button"
                onClick={() => simulateIncomingMedia('video')}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60 text-xs font-semibold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                Video
              </button>
              <button
                type="button"
                onClick={() => simulateIncomingMedia('pdf')}
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                PDF
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              10 ta til sinovi
            </p>
            <div className="flex flex-wrap gap-1.5">
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => void handleLanguagePick(lang.code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                    selectedLang === lang.code
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {botLiveOnline === null
                ? 'Tayyor · Bitta joyda qat’iy'
                : botLiveOnline
                ? `Server faol (${pingMs} ms)`
                : 'Lokal rejim'}
            </span>
            {compact && onNavigatePage && (
              <button
                type="button"
                onClick={() => onNavigatePage('bot')}
                className="text-blue-700 dark:text-blue-300 font-semibold hover:underline cursor-pointer"
              >
                To‘liq Bot sahifasi →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
