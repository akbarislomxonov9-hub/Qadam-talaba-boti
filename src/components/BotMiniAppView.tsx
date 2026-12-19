import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChefHat,
  Circle,
  ExternalLink,
  GraduationCap,
  Plus,
  RotateCw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { DAYS_OF_WEEK } from '../types/qadam';
import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
} from '../types/qadam';
import type { AppPageId } from './PageShell';

export type MiniAppTab = 'schedule' | 'tasks' | 'quiz' | 'food' | 'grades' | 'wheel';

interface BotMiniAppViewProps {
  activeTab: MiniAppTab;
  onChangeTab: (tab: MiniAppTab) => void;
  onClose: () => void;
  onOpenFullPage: (page: AppPageId) => void;
  onPostToChat: (text: string) => void;
  studentName: string;
  studentGroup: string;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentGpa: number;
  currentXp: number;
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
}

const MINI_QUIZ_QUESTIONS = [
  {
    q: 'O‘zbekiston Respublikasi Konstitutsiyasi qachon qabul qilingan?',
    options: ['1991-yil 1-sentabr', '1992-yil 8-dekabr', '1993-yil 2-mart', '1990-yil 20-iyun'],
    correct: 1,
  },
  {
    q: 'Kvadrat tenglama diskriminanti formulasi qaysi?',
    options: ['b² + 4ac', 'b² - 4ac', '2b - 4ac', 'a² - 4bc'],
    correct: 1,
  },
  {
    q: 'HTTP protokolida muvaffaqiyatli javob kodi qaysi?',
    options: ['404', '500', '200', '302'],
    correct: 2,
  },
  {
    q: 'Suvning kimyoviy formulasi qaysi?',
    options: ['CO₂', 'NaCl', 'H₂O', 'O₂'],
    correct: 2,
  },
  {
    q: 'Eng tez dasturlash tili sifatida ko‘p ishlatiladigan tizimli til?',
    options: ['C++', 'HTML', 'CSS', 'JSON'],
    correct: 0,
  },
];

const MINI_FOODS = [
  { id: 'tuxum', name: 'Pomidorli tuxum', price: 12000, mins: 8, items: 'Tuxum, pomidor, piyoz, tuz' },
  { id: 'makaron', name: 'Talaba makaron', price: 14000, mins: 12, items: 'Makaron, tomat, moy, ziravor' },
  { id: 'lavash', name: 'Uy lavashi', price: 19000, mins: 10, items: 'Lavash, tovuq, bodring, pomidor' },
  { id: 'lagmon', name: 'Student lag‘mon', price: 22000, mins: 18, items: 'Xamir, sabzavot, go‘sht, ko‘kat' },
  { id: 'ovsiyanka', name: 'Bananli suli', price: 9000, mins: 5, items: 'Suli yormasi, sut, banan, asal' },
  { id: 'osh', name: 'Tezkor osh', price: 24000, mins: 25, items: 'Guruch, sabzi, piyoz, go‘sht' },
];

const WHEEL_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

export function BotMiniAppView({
  activeTab,
  onChangeTab,
  onClose,
  onOpenFullPage,
  onPostToChat,
  studentName,
  studentGroup,
  schedules,
  homeworks,
  exams,
  grades,
  leaderboard,
  currentGpa,
  currentXp,
  onAddQuickLesson,
  onDeleteSchedule,
  onAddQuickHomework,
  onToggleHomework,
  onDeleteHomework,
  onAddQuickGrade,
  onEarnXp,
}: BotMiniAppViewProps) {
  // Schedule state
  const [selectedDay, setSelectedDay] = useState<ScheduleItem['dayOfWeek']>('Dushanba');
  const [lessonSubject, setLessonSubject] = useState('');
  const [lessonTime, setLessonTime] = useState('09:00');
  const [lessonRoom, setLessonRoom] = useState('204-xona');

  // Homework state
  const [hwSubject, setHwSubject] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDue, setHwDue] = useState('Ertaga');

  // Grade state
  const [gradeSubject, setGradeSubject] = useState('');
  const [gradeScore, setGradeScore] = useState('88');

  // Live Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [qTimer, setQTimer] = useState(15);
  const [qPicked, setQPicked] = useState<number | null>(null);
  const [qScore, setQScore] = useState(0);
  const [qFinished, setQFinished] = useState(false);

  // Food state
  const [budget, setBudget] = useState('50000');
  const [cookingId, setCookingId] = useState<string | null>(null);
  const [cookProgress, setCookProgress] = useState(0);

  // Wheel state
  const [wheelNamesRaw, setWheelNamesRaw] = useState('Ali, Madina, Sardor, Aziza, Javohir');
  const [wheelCondRaw, setWheelCondRaw] = useState('Savolga javob beradi, Choy olib keladi, Konspekt beradi');
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState<string | null>(null);

  const dayLessons = useMemo(
    () => schedules.filter((s) => s.dayOfWeek === selectedDay),
    [schedules, selectedDay]
  );

  // Live circular quiz countdown when quiz tab is active
  useEffect(() => {
    if (activeTab !== 'quiz' || qFinished || qPicked !== null) return;
    const id = window.setInterval(() => {
      setQTimer((prev) => {
        if (prev <= 1) {
          setQPicked(-1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTab, qFinished, qPicked, qIdx]);

  // Cooking progress animation inside Mini App
  useEffect(() => {
    if (!cookingId) return;
    const id = window.setInterval(() => {
      setCookProgress((p) => {
        if (p >= 100) {
          const meal = MINI_FOODS.find((f) => f.id === cookingId);
          window.clearInterval(id);
          if (meal) {
            onEarnXp?.(20, `${meal.name} tayyorlandi`);
            onPostToChat(`Mini App · Talaba Ovqat: "${meal.name}" (${meal.price.toLocaleString('uz-UZ')} so‘m) tayyor bo‘ldi! Masalliqlar: ${meal.items}.`);
          }
          setCookingId(null);
          return 100;
        }
        return p + 12;
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [cookingId, onEarnXp, onPostToChat]);

  const handleAnswerQuiz = (optIdx: number) => {
    if (qPicked !== null) return;
    setQPicked(optIdx);
    const isCorrect = optIdx === MINI_QUIZ_QUESTIONS[qIdx].correct;
    if (isCorrect) {
      setQScore((s) => s + 1);
      onEarnXp?.(15, 'Viktorina to‘g‘ri javob');
    }
  };

  const handleNextQuiz = () => {
    if (qIdx + 1 >= MINI_QUIZ_QUESTIONS.length) {
      setQFinished(true);
      onPostToChat(
        `Mini App · Viktorina yakuni: ${studentName} ${MINI_QUIZ_QUESTIONS.length} ta savoldan ${qScore} tasiga to‘g‘ri javob berdi!`
      );
    } else {
      setQIdx((i) => i + 1);
      setQPicked(null);
      setQTimer(15);
    }
  };

  const restartQuiz = () => {
    setQIdx(0);
    setQPicked(null);
    setQScore(0);
    setQTimer(15);
    setQFinished(false);
  };

  const wheelNames = useMemo(() => {
    const arr = wheelNamesRaw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return arr.length >= 2 ? arr.slice(0, 8) : ['Ali', 'Madina', 'Sardor', 'Aziza'];
  }, [wheelNamesRaw]);

  const handleSpinWheel = () => {
    if (wheelSpinning) return;
    setWheelSpinning(true);
    setWheelResult(null);
    const winIdx = Math.floor(Math.random() * wheelNames.length);
    const seg = 360 / wheelNames.length;
    const targetMod = 360 - (winIdx + 0.5) * seg;
    const nextAngle = wheelAngle + 1800 + ((targetMod - (wheelAngle % 360) + 360) % 360);
    setWheelAngle(nextAngle);
    const conds = wheelCondRaw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const pickedCond = conds.length > 0 ? conds[Math.floor(Math.random() * conds.length)] : '';
    window.setTimeout(() => {
      const winner = wheelNames[winIdx];
      const text = pickedCond ? `${winner} — Shart: ${pickedCond}` : winner;
      setWheelResult(text);
      setWheelSpinning(false);
      onPostToChat(`Mini App · Ruletka natijasi: ${text}`);
      onEarnXp?.(10, 'Ruletka aylantirildi');
    }, 3200);
  };

  const tabs: Array<{ id: MiniAppTab; label: string; icon: typeof Calendar; fullPage: AppPageId }> = [
    { id: 'schedule', label: 'Jadval', icon: Calendar, fullPage: 'schedule' },
    { id: 'tasks', label: 'Vazifa', icon: BookOpen, fullPage: 'tasks' },
    { id: 'quiz', label: 'Viktorina', icon: Trophy, fullPage: 'quiz' },
    { id: 'food', label: 'Ovqat', icon: ChefHat, fullPage: 'food' },
    { id: 'grades', label: 'Baholar', icon: GraduationCap, fullPage: 'grades' },
    { id: 'wheel', label: 'Ruletka', icon: RotateCw, fullPage: 'pro' },
  ];

  const currentTabMeta = tabs.find((t) => t.id === activeTab) || tabs[0];
  const parsedBudget = Math.max(0, Number(budget.replace(/\D/g, '')) || 0);

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-950 text-slate-100">
      {/* Telegram Mini App Top Sheet Header */}
      <div className="shrink-0 px-3.5 py-2.5 bg-[#17212b] border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          Chatga qaytish
        </button>
        <p className="text-xs font-bold text-white truncate">
          open Mini App · {currentTabMeta.label}
        </p>
        <button
          type="button"
          onClick={() => onOpenFullPage(currentTabMeta.fullPage)}
          className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
          title="To‘liq sahifada ochish"
        >
          <ExternalLink className="w-3 h-3" />
          Katta
        </button>
      </div>

      {/* Mini App Section Switcher Bar */}
      <div className="shrink-0 px-2.5 py-2 bg-[#111924] border-b border-white/10 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inner App Viewport (ONLY this scrolls; outer frame NEVER moves) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3">
        {/* SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {DAYS_OF_WEEK.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedDay === day
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {day.slice(0, 4)}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!lessonSubject.trim()) return;
                onAddQuickLesson?.({
                  dayOfWeek: selectedDay,
                  subject: lessonSubject.trim(),
                  startTime: lessonTime || '09:00',
                  room: lessonRoom.trim() || '204-xona',
                });
                onPostToChat(
                  `Mini App · Jadvalga qo‘shildi: ${selectedDay} ${lessonTime} — ${lessonSubject.trim()} (${lessonRoom.trim() || '204-xona'})`
                );
                setLessonSubject('');
              }}
              className="grid grid-cols-12 gap-1.5"
            >
              <input
                type="text"
                value={lessonSubject}
                onChange={(e) => setLessonSubject(e.target.value)}
                placeholder="Fan nomi (masalan Ona tili)"
                className="col-span-6 px-2.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white placeholder:text-slate-400"
              />
              <input
                type="time"
                value={lessonTime}
                onChange={(e) => setLessonTime(e.target.value)}
                className="col-span-3 px-1.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white"
              />
              <button
                type="submit"
                className="col-span-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Qo‘sh
              </button>
              <input
                type="text"
                value={lessonRoom}
                onChange={(e) => setLessonRoom(e.target.value)}
                placeholder="Xona (ixtiyoriy)"
                className="col-span-12 px-2.5 py-1.5 rounded-lg bg-[#17212b] border border-white/10 text-[11px] text-slate-200 placeholder:text-slate-500"
              />
            </form>

            <div className="space-y-2">
              {dayLessons.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center bg-white/5 rounded-xl">
                  {selectedDay} kuni darslar yo‘q. Yuqoridan qo‘shing.
                </p>
              ) : (
                dayLessons.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[#182533] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{s.subject}</p>
                      <p className="text-[11px] text-sky-300 font-mono tabular-nums">
                        {s.startTime}–{s.endTime} · {s.room} · {s.teacher}
                      </p>
                    </div>
                    {onDeleteSchedule && (
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(s.id)}
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer shrink-0"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TASKS & EXAMS */}
        {activeTab === 'tasks' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!hwTitle.trim()) return;
                onAddQuickHomework?.({
                  subject: hwSubject.trim() || 'Umumiy fan',
                  title: hwTitle.trim(),
                  dueDate: hwDue.trim() || 'Ertaga',
                });
                onPostToChat(`Mini App · Yangi vazifa: ${hwSubject.trim() || 'Umumiy fan'} — ${hwTitle.trim()}`);
                setHwTitle('');
              }}
              className="space-y-1.5"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={hwSubject}
                  onChange={(e) => setHwSubject(e.target.value)}
                  placeholder="Fan (Matematika)"
                  className="px-2.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white placeholder:text-slate-400"
                />
                <input
                  type="text"
                  value={hwDue}
                  onChange={(e) => setHwDue(e.target.value)}
                  placeholder="Muddat"
                  className="px-2.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white placeholder:text-slate-400"
                />
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={hwTitle}
                  onChange={(e) => setHwTitle(e.target.value)}
                  placeholder="Vazifa matni..."
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                >
                  Qo‘shish
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              {homeworks.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-xl bg-[#182533] border border-white/10 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleHomework?.(h.id)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer flex-1"
                  >
                    {h.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold truncate ${
                          h.status === 'completed' ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        {h.title}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {h.subject} · {h.dueDate}
                      </p>
                    </div>
                  </button>
                  {onDeleteHomework && (
                    <button
                      type="button"
                      onClick={() => onDeleteHomework(h.id)}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer shrink-0"
                      aria-label="Vazifani o‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {exams.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <p className="text-[11px] font-semibold text-amber-300">Yaqin imtihonlar</p>
                {exams.map((ex) => (
                  <div key={ex.id} className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/20 text-xs">
                    <p className="font-bold text-amber-100">{ex.subject}</p>
                    <p className="text-[11px] text-amber-200/80 font-mono">
                      {ex.examDate} · {ex.examTime} · {ex.room}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* LIVE QUIZ */}
        {activeTab === 'quiz' && (
          <div className="space-y-3">
            {qFinished ? (
              <div className="p-5 rounded-2xl bg-[#182533] border border-white/10 text-center space-y-3">
                <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                <p className="text-base font-bold text-white">
                  Natija: {qScore} / {MINI_QUIZ_QUESTIONS.length}
                </p>
                <p className="text-xs text-slate-300">
                  Natijangiz Telegram Bot chatiga yuborildi va XP hisobingizga qo‘shildi.
                </p>
                <button
                  type="button"
                  onClick={restartQuiz}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Qaytadan o‘ynash
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-300 font-mono tabular-nums">
                    Savol {qIdx + 1}/{MINI_QUIZ_QUESTIONS.length} · Ball: {qScore}
                  </div>
                  <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 44 44" className="w-11 h-11 -rotate-90">
                      <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke={qTimer <= 5 ? '#ef4444' : '#38bdf8'}
                        strokeWidth="4"
                        strokeDasharray={113}
                        strokeDashoffset={113 * (1 - qTimer / 15)}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-[11px] font-mono font-bold tabular-nums text-white">
                      {qTimer}s
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#182533] border border-white/10">
                  <p className="text-xs sm:text-sm font-semibold text-white leading-relaxed">
                    {MINI_QUIZ_QUESTIONS[qIdx].q}
                  </p>
                </div>

                <div className="space-y-1.5">
                  {MINI_QUIZ_QUESTIONS[qIdx].options.map((opt, idx) => {
                    const isCorrect = idx === MINI_QUIZ_QUESTIONS[qIdx].correct;
                    const chosen = qPicked === idx;
                    let cls = 'bg-[#17212b] hover:bg-[#223142] border-white/10 text-slate-100';
                    if (qPicked !== null) {
                      if (isCorrect) cls = 'bg-emerald-600/35 border-emerald-400 text-emerald-100';
                      else if (chosen) cls = 'bg-rose-600/35 border-rose-400 text-rose-100';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAnswerQuiz(idx)}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left text-xs font-medium cursor-pointer transition-colors ${cls}`}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </button>
                    );
                  })}
                </div>

                {qPicked !== null && (
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {qIdx + 1 >= MINI_QUIZ_QUESTIONS.length ? 'Natijani ko‘rish' : 'Keyingi savol →'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* STUDENT FOOD */}
        {activeTab === 'food' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300 shrink-0">Byudjet (so‘m):</label>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#17212b] border border-white/10 text-xs font-mono tabular-nums text-white"
              />
            </div>

            {cookingId && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 space-y-1.5">
                <p className="text-xs font-semibold text-amber-200">
                  Pishirilmoqda... {Math.min(100, cookProgress)}%
                </p>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, cookProgress)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              {MINI_FOODS.map((meal) => {
                const canAfford = parsedBudget >= meal.price;
                return (
                  <div
                    key={meal.id}
                    className="p-3 rounded-xl bg-[#182533] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{meal.name}</p>
                      <p className="text-[10px] text-slate-300 truncate">{meal.items}</p>
                      <p className="text-[10px] font-mono tabular-nums text-amber-300">
                        {meal.price.toLocaleString('uz-UZ')} so‘m · {meal.mins} daq
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(cookingId) || !canAfford}
                      onClick={() => {
                        setCookProgress(10);
                        setCookingId(meal.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
                    >
                      {canAfford ? 'Pishirish' : 'Kam'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* GRADES & LEADERBOARD */}
        {activeTab === 'grades' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-[#182533] border border-white/10 text-center">
                <p className="text-[10px] text-slate-400">GPA</p>
                <p className="text-base font-bold font-mono tabular-nums text-sky-300">
                  {currentGpa.toFixed(2)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#182533] border border-white/10 text-center">
                <p className="text-[10px] text-slate-400">XP</p>
                <p className="text-base font-bold font-mono tabular-nums text-emerald-300">
                  {currentXp}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#182533] border border-white/10 text-center">
                <p className="text-[10px] text-slate-400">Guruh</p>
                <p className="text-xs font-bold font-mono text-white mt-1 truncate">
                  {studentGroup}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!gradeSubject.trim()) return;
                const sc = Math.max(0, Math.min(100, Number(gradeScore) || 85));
                onAddQuickGrade?.({
                  subject: gradeSubject.trim(),
                  score: sc,
                  maxScore: 100,
                  credits: 4,
                });
                onPostToChat(`Mini App · Yangi baho qo‘shildi: ${gradeSubject.trim()} — ${sc}/100`);
                setGradeSubject('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={gradeSubject}
                onChange={(e) => setGradeSubject(e.target.value)}
                placeholder="Fan nomi"
                className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white placeholder:text-slate-400"
              />
              <input
                type="number"
                value={gradeScore}
                onChange={(e) => setGradeScore(e.target.value)}
                min={0}
                max={100}
                className="w-16 px-2 py-2 rounded-lg bg-[#17212b] border border-white/10 text-xs font-mono text-white"
              />
              <button
                type="submit"
                className="px-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs cursor-pointer shrink-0"
              >
                +
              </button>
            </form>

            <div className="space-y-1.5">
              {grades.slice(0, 5).map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-xl bg-[#182533] border border-white/10 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-white truncate">{g.subject}</span>
                  <span className="font-mono tabular-nums text-sky-300 font-bold shrink-0">
                    {g.score}/{g.maxScore}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <p className="text-[11px] font-semibold text-amber-300">Peshqadamlar (Top 3)</p>
              {leaderboard.slice(0, 3).map((l, i) => (
                <div key={l.uid} className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-white/5">
                  <span className="truncate text-slate-200">
                    {i + 1}. {l.displayName}
                  </span>
                  <span className="font-mono tabular-nums text-emerald-300">{l.xp} XP</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* INTERACTIVE WHEEL */}
        {activeTab === 'wheel' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-1.5">
              <input
                type="text"
                value={wheelNamesRaw}
                onChange={(e) => setWheelNamesRaw(e.target.value)}
                placeholder="Ismlar (vergul bilan)"
                className="px-2.5 py-1.5 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white"
              />
              <input
                type="text"
                value={wheelCondRaw}
                onChange={(e) => setWheelCondRaw(e.target.value)}
                placeholder="Random shartlar (vergul bilan)"
                className="px-2.5 py-1.5 rounded-lg bg-[#17212b] border border-white/10 text-xs text-white"
              />
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <div className="relative w-44 h-44">
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[13px] border-t-rose-500" />
                <svg
                  viewBox="0 0 200 200"
                  className="w-44 h-44 drop-shadow-lg"
                  style={{
                    transform: `rotate(${wheelAngle}deg)`,
                    transition: wheelSpinning
                      ? 'transform 3.1s cubic-bezier(0.12, 0.85, 0.16, 1)'
                      : 'none',
                  }}
                >
                  {wheelNames.map((name, i) => {
                    const count = wheelNames.length;
                    const a1 = ((i * 360) / count - 90) * (Math.PI / 180);
                    const a2 = (((i + 1) * 360) / count - 90) * (Math.PI / 180);
                    const x1 = 100 + 92 * Math.cos(a1);
                    const y1 = 100 + 92 * Math.sin(a1);
                    const x2 = 100 + 92 * Math.cos(a2);
                    const y2 = 100 + 92 * Math.sin(a2);
                    const largeArc = 360 / count > 180 ? 1 : 0;
                    const midDeg = (i + 0.5) * (360 / count) - 90;
                    return (
                      <g key={`${name}_${i}`}>
                        <path
                          d={`M100,100 L${x1},${y1} A92,92 0 ${largeArc},1 ${x2},${y2} Z`}
                          fill={WHEEL_COLORS[i % WHEEL_COLORS.length]}
                          stroke="rgba(255,255,255,0.65)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="100"
                          y="100"
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="700"
                          textAnchor="end"
                          dominantBaseline="middle"
                          transform={`rotate(${midDeg} 100 100) translate(82 0)`}
                        >
                          {name.slice(0, 10)}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="100" cy="100" r="14" fill="#f59e0b" stroke="#fef3c7" strokeWidth="2.5" />
                </svg>
              </div>

              <button
                type="button"
                disabled={wheelSpinning}
                onClick={handleSpinWheel}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {wheelSpinning ? 'Aylanmoqda...' : 'Aylantirish'}
              </button>

              {wheelResult && (
                <p className="text-xs font-semibold text-emerald-300 text-center bg-emerald-500/15 border border-emerald-400/25 rounded-xl px-3 py-2 w-full">
                  G‘olib: {wheelResult}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
