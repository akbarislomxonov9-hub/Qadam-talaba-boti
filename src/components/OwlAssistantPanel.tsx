import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { STICKER_OWL_GENIUS_IMAGE } from '../data/seedData';
import { safePostJson } from '../lib/safeFetch';
import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  OwlChatMessage,
  ScheduleItem,
} from '../types/qadam';

interface OwlAssistantPanelProps {
  studentName: string;
  studentGroup: string;
  currentGpa: number;
  currentXp: number;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  compact?: boolean;
}

const QUICK_PROMPTS = [
  'Bugungi darslarim va rejamni tuzib ber',
  'Yaqin imtihonlarga tayyorgarlik rejasi',
  'Faol uyga vazifalarimni tushuntirib ber',
  'GPA ko‘tarish bo‘yicha aniq maslahat ber',
];

export const OwlAssistantPanel: React.FC<OwlAssistantPanelProps> = ({
  studentName,
  studentGroup,
  currentGpa,
  currentXp,
  schedules,
  homeworks,
  exams,
  grades,
  compact = false,
}) => {
  const [messages, setMessages] = useState<OwlChatMessage[]>([
    {
      id: 'owl_welcome',
      role: 'owl',
      text: `Assalomu alaykum, ${studentName}! Men Yordamchi Boyqushman. Dars jadvalingiz, uyga vazifalaringiz, imtihonlaringiz va baholaringizni bilaman — istalgan savolingizni bering!`,
      stickerPath: STICKER_OWL_GENIUS_IMAGE,
      timestamp: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendQuestion = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || loading) return;
    setError('');
    setInput('');

    const now = new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
    const userMsg: OwlChatMessage = {
      id: `u_owl_${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: now,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await safePostJson<{ reply?: string; stickerPath?: string }>(
        '/api/assistant/chat',
        {
          question: q,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          context: {
            studentName,
            studentGroup,
            currentGpa,
            currentXp,
            schedules: schedules.map((s) => ({
              dayOfWeek: s.dayOfWeek,
              startTime: s.startTime,
              subject: s.subject,
              room: s.room,
            })),
            homeworks: homeworks.map((h) => ({
              subject: h.subject,
              title: h.title,
              dueDate: h.dueDate,
              status: h.status,
            })),
            exams: exams.map((e) => ({
              subject: e.subject,
              examDate: e.examDate,
              examTime: e.examTime,
              room: e.room,
              format: e.format,
            })),
            grades: grades.map((g) => ({
              subject: g.subject,
              score: g.score,
              maxScore: g.maxScore,
            })),
          },
        }
      );

      if (!res.ok || !res.data?.reply) {
        const pendingHw = homeworks.filter((h) => h.status !== 'completed').length;
        const offlineAnswer = [
          `🦉 ${studentName} (${studentGroup}), hozir oflayn maslahat:`,
          `• Darslar: ${schedules.length} ta · Faol vazifalar: ${pendingHw} ta · Imtihonlar: ${exams.length} ta`,
          `• Joriy GPA: ${currentGpa.toFixed(2)} (${currentXp} XP)`,
          'Tavsiya: Eng yaqin vazifani 25 daqiqalik Fokus taymer bilan bajaring va baholaringizni nazorat qiling!',
        ].join('\n');
        setMessages((prev) => [
          ...prev,
          {
            id: `owl_local_${Date.now()}`,
            role: 'owl',
            text: offlineAnswer,
            stickerPath: STICKER_OWL_GENIUS_IMAGE,
            timestamp: new Date().toLocaleTimeString('uz-UZ', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `owl_ans_${Date.now()}`,
          role: 'owl',
          text: res.data!.reply!,
          stickerPath: res.data!.stickerPath || STICKER_OWL_GENIUS_IMAGE,
          timestamp: new Date().toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="liquid-glass rounded-3xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/50 dark:border-white/10 flex items-center gap-3">
        <img
          src={STICKER_OWL_GENIUS_IMAGE}
          alt="Yordamchi Boyqush"
          referrerPolicy="no-referrer"
          className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-white/60 shadow-sm animate-float-slow"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              Yordamchi Boyqush
            </h3>
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Shaxsiy talaba maslahatchisi · Dars, vazifa va imtihon bo‘yicha yordamchi
          </p>
        </div>
      </div>

      {/* Chat stream */}
      <div
        className={`overflow-y-auto p-4 space-y-3.5 ${
          compact ? 'max-h-[340px] min-h-[240px]' : 'max-h-[380px] min-h-[260px]'
        }`}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} space-y-1.5`}
          >
            {m.role === 'owl' && m.stickerPath && (
              <img
                src={m.stickerPath}
                alt="Boyqush stikeri"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-white/60 shadow-sm"
              />
            )}
            <div
              className={`max-w-[90%] rounded-3xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                m.role === 'user'
                  ? 'liquid-glass-azure text-white'
                  : 'liquid-glass-subtle text-slate-800 dark:text-slate-100'
              }`}
            >
              {m.text}
              <div
                className={`text-[10px] font-mono tabular-nums text-right mt-1 ${
                  m.role === 'user' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m.timestamp}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="liquid-glass-subtle rounded-2xl px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 w-fit">
            Boyqush o‘ylamoqda...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts + Input */}
      <div className="p-3.5 border-t border-white/50 dark:border-white/10 space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendQuestion(q)}
              className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 min-h-[34px] cursor-pointer hover:bg-white/80 dark:hover:bg-slate-800/70"
            >
              {q}
            </button>
          ))}
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Boyqushdan savol so‘rang..."
            className="flex-1 px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[42px]"
          />
          <button
            type="submit"
            disabled={loading}
            className="liquid-glass-azure min-h-[42px] px-4 rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            So‘rash
          </button>
        </form>
      </div>
    </div>
  );
};
