import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  BookMarked,
  Calculator,
  CheckCircle2,
  Flame,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import { STICKER_COFFEE_IMAGE, STICKER_FOCUS_IMAGE, STICKER_NOTES_IMAGE } from '../data/seedData';
import { safePostJson } from '../lib/safeFetch';
import { enqueueOfflineAction } from '../lib/offlineSync';
import type { FlashcardItem, StudyNoteItem } from '../types/qadam';

interface ProToolsSectionProps {
  notes: StudyNoteItem[];
  flashcards: FlashcardItem[];
  currentGpa: number;
  focusSessions: number;
  onAddNote: (note: Omit<StudyNoteItem, 'id' | 'updatedAt'>) => void;
  onDeleteNote: (id: string) => void;
  onAddFlashcard: (card: Omit<FlashcardItem, 'id' | 'mastered'>) => void;
  onToggleFlashcardMastered: (id: string) => void;
  onDeleteFlashcard: (id: string) => void;
  onCompleteFocusSession: () => void;
  initialSubTab?: 'focus' | 'notes' | 'cards' | 'gpa';
}

export const ProToolsSection: React.FC<ProToolsSectionProps> = ({
  notes,
  flashcards,
  currentGpa,
  focusSessions,
  onAddNote,
  onDeleteNote,
  onAddFlashcard,
  onToggleFlashcardMastered,
  onDeleteFlashcard,
  onCompleteFocusSession,
  initialSubTab = 'focus',
}) => {
  const [subTab, setSubTab] = useState<'focus' | 'notes' | 'cards' | 'gpa'>(initialSubTab);

  // Pomodoro timer state
  const [modeMinutes, setModeMinutes] = useState<25 | 50 | 5>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  // Study Notes form state
  const [noteSubject, setNoteSubject] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Flashcards form & flip state
  const [cardSubject, setCardSubject] = useState('');
  const [cardQuestion, setCardQuestion] = useState('');
  const [cardAnswer, setCardAnswer] = useState('');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  // GPA Simulator state
  const [targetGpa, setTargetGpa] = useState('4.80');
  const [plannedCredits, setPlannedCredits] = useState('20');
  const [completedCredits, setCompletedCredits] = useState('40');

  // Telegram Quick Reminder state
  const [reminderMinutes, setReminderMinutes] = useState('15');
  const [reminderText, setReminderText] = useState('Dars tayyorgarligini boshlash');
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const [reminderSending, setReminderSending] = useState(false);

  const handleScheduleReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderText.trim() || reminderSending) return;
    setReminderSending(true);
    setReminderStatus(null);
    const minsNum = Math.max(1, Math.min(1440, Number(reminderMinutes) || 15));
    const body = {
      minutes: minsNum,
      text: reminderText.trim(),
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineAction({
        endpoint: '/api/bot/reminder',
        body,
        label: `Eslatma: ${body.text}`,
      });
      setReminderSending(false);
      setReminderStatus(
        'Oflayn rejimda saqlandi — internet ulanganda Telegram botingizga avtomatik yuboriladi.'
      );
      setReminderText('');
      return;
    }
    const res = await safePostJson<any>('/api/bot/reminder', body);
    setReminderSending(false);
    if (res.ok && res.data?.ok) {
      setReminderStatus(
        `${minsNum} daqiqadan so‘ng Telegram botingizga eslatma yuboriladi.`
      );
      setReminderText('');
    } else if (res.status === 0) {
      enqueueOfflineAction({
        endpoint: '/api/bot/reminder',
        body,
        label: `Eslatma: ${body.text}`,
      });
      setReminderStatus(
        'Aloqa vaqtincha uzildi — oflayn navbatga olindi, qayta ulanganda yuboriladi.'
      );
      setReminderText('');
    } else {
      setReminderStatus(res.error || 'Eslatmani saqlab bo‘lmadi.');
    }
  };

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (modeMinutes !== 5) {
            onCompleteFocusSession();
          }
          return modeMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, modeMinutes, onCompleteFocusSession]);

  const switchTimerMode = (mins: 25 | 50 | 5) => {
    setRunning(false);
    setModeMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Target GPA needed score computation
  const tGpa = Math.max(2, Math.min(5, Number(targetGpa) || 4.8));
  const cCred = Math.max(1, Number(completedCredits) || 40);
  const pCred = Math.max(1, Number(plannedCredits) || 20);
  const requiredNewGpa = (tGpa * (cCred + pCred) - currentGpa * cCred) / pCred;
  const requiredPct = Math.round((requiredNewGpa / 5) * 100);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 liquid-glass rounded-2xl">
        {(
          [
            ['focus', 'Fokus Taymer', Timer],
            ['notes', 'Konspektlar', BookMarked],
            ['cards', 'Fleshkartalar', Layers],
            ['gpa', 'GPA Reja', Calculator],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`relative min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer liquid-transition ${
                active ? 'text-white' : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="proToolsTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl liquid-glass-azure"
                />
              )}
              <Icon className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
      {/* 1. POMODORO FOCUS PRO */}
      {subTab === 'focus' && (
        <motion.div
          key="sub_focus"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="liquid-glass rounded-3xl p-5 space-y-5 text-center"
        >
          <div className="flex items-center justify-between gap-2 text-left">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Pomodoro Fokus Pro
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Har yakunlangan sessiya uchun +15 XP
              </p>
            </div>
            <div className="liquid-glass-subtle px-3 py-1.5 rounded-2xl inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
              <Flame className="w-4 h-4" />
              {focusSessions} sessiya
            </div>
          </div>

          <div className="flex justify-center">
            <img
              src={modeMinutes === 5 ? STICKER_COFFEE_IMAGE : STICKER_FOCUS_IMAGE}
              alt="Fokus stikeri"
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-3xl object-cover border border-white/60 shadow-md animate-float-slow"
            />
          </div>

          <div className="text-5xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
            {formattedTime}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                [25, '25 daq Fokus'],
                [50, '50 daq Chuqur'],
                [5, '5 daq Tanaffus'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => switchTimerMode(m)}
                className={`min-h-[38px] rounded-2xl text-xs font-semibold cursor-pointer ${
                  modeMinutes === m
                    ? 'liquid-btn-emerald'
                    : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((v) => !v)}
              className="liquid-glass-azure px-6 min-h-[46px] rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'To‘xtatish' : 'Boshlash'}
            </button>
            <button
              type="button"
              onClick={() => switchTimerMode(modeMinutes)}
              className="liquid-glass-subtle px-4 min-h-[46px] rounded-2xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Qayta
            </button>
          </div>

          <form
            onSubmit={handleScheduleReminder}
            className="pt-4 border-t border-slate-200/60 dark:border-white/10 text-left space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <BellRing className="w-4 h-4 text-amber-500" />
              <span>Telegram Eslatma Rejalashtirish (24/7 Server)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="number"
                min="1"
                max="1440"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(e.target.value)}
                placeholder="Daqiqa"
                className="px-3 py-2 rounded-2xl liquid-glass-subtle text-xs font-mono text-slate-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={reminderText}
                onChange={(e) => setReminderText(e.target.value)}
                placeholder="Nimani eslatish kerak?"
                className="sm:col-span-2 px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={reminderSending}
                className="liquid-btn-amber px-3 min-h-[38px] rounded-2xl text-xs font-semibold cursor-pointer"
              >
                {reminderSending ? 'Saqlanmoqda...' : 'Eslatma qo‘yish'}
              </button>
            </div>
            {reminderStatus && (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {reminderStatus}
              </p>
            )}
          </form>
        </motion.div>
      )}

      {/* 2. STUDY NOTES */}
      {subTab === 'notes' && (
        <motion.div
          key="sub_notes"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteTitle.trim() || !noteContent.trim()) return;
              onAddNote({
                subject: noteSubject.trim() || 'Umumiy fan',
                title: noteTitle.trim(),
                content: noteContent.trim(),
              });
              setNoteTitle('');
              setNoteContent('');
            }}
            className="liquid-glass rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <img
                src={STICKER_NOTES_IMAGE}
                alt="Konspekt"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-xl object-cover shrink-0"
              />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Tezkor Konspekt Qo‘shish
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                placeholder="Fan nomi"
                className="px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Mavzu sarlavhasi"
                className="px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
              />
            </div>
            <textarea
              rows={2}
              required
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Asosiy formulalar, ta’riflar yoki eslatma..."
              className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="liquid-glass-azure px-4 min-h-[40px] rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Konspekt saqlash
            </button>
          </form>

          <div className="space-y-2.5">
            {notes.map((n) => (
              <div key={n.id} className="liquid-glass rounded-2xl p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                      {n.subject} · {n.updatedAt}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="O‘chirish"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* 3. INTERACTIVE FLASHCARDS */}
      {subTab === 'cards' && (
        <motion.div
          key="sub_cards"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cardQuestion.trim() || !cardAnswer.trim()) return;
              onAddFlashcard({
                subject: cardSubject.trim() || 'Imtihon tayyorlov',
                question: cardQuestion.trim(),
                answer: cardAnswer.trim(),
              });
              setCardQuestion('');
              setCardAnswer('');
            }}
            className="liquid-glass rounded-3xl p-4 space-y-2.5"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Yangi Fleshkarta (Savol ↔ Javob)
            </h3>
            <input
              type="text"
              value={cardSubject}
              onChange={(e) => setCardSubject(e.target.value)}
              placeholder="Fan (masalan: Algoritmlar)"
              className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={cardQuestion}
                onChange={(e) => setCardQuestion(e.target.value)}
                placeholder="Savol"
                className="px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={cardAnswer}
                onChange={(e) => setCardAnswer(e.target.value)}
                placeholder="Javob"
                className="px-3 py-2 rounded-2xl liquid-glass-subtle text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="liquid-btn-violet px-4 min-h-[40px] rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Kartani qo‘shish
            </button>
          </form>

          <div className="space-y-2.5">
            {flashcards.map((c) => {
              const flipped = Boolean(flippedIds[c.id]);
              return (
                <div key={c.id} className="liquid-glass rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
                      {c.subject}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleFlashcardMastered(c.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                          c.mastered
                            ? 'liquid-btn-emerald'
                            : 'liquid-glass-subtle text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {c.mastered ? 'Yodlandi' : 'Takrorlash'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFlashcard(c.id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFlippedIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                    }
                    className="w-full text-left liquid-glass-subtle rounded-2xl p-3.5 cursor-pointer space-y-1"
                  >
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {flipped ? 'JAVOB (yopish uchun bosing)' : 'SAVOL (javobni ko‘rish uchun bosing)'}
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                      {flipped ? c.answer : c.question}
                    </p>
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* 4. TARGET GPA SIMULATOR */}
      {subTab === 'gpa' && (
        <motion.div
          key="sub_gpa"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="liquid-glass rounded-3xl p-5 space-y-4"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Pro GPA Maqsad Kalkulyatori
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Joriy GPA: <strong className="font-mono">{currentGpa.toFixed(2)}</strong> — ko‘zlangan GPAga yetish uchun keyingi fanlardan qancha o‘rtacha ball kerakligini hisoblang.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Maqsad GPA (2.0–5.0)
              </span>
              <input
                type="number"
                step="0.05"
                min="2"
                max="5"
                value={targetGpa}
                onChange={(e) => setTargetGpa(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                O‘tilgan kreditlar
              </span>
              <input
                type="number"
                min="1"
                value={completedCredits}
                onChange={(e) => setCompletedCredits(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Keyingi kreditlar
              </span>
              <input
                type="number"
                min="1"
                value={plannedCredits}
                onChange={(e) => setPlannedCredits(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white"
              />
            </label>
          </div>
          <div className="liquid-glass-subtle rounded-2xl p-4 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Kerakli o‘rtacha natija:
            </div>
            {requiredNewGpa > 5 ? (
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                Ushbu kredit hajmi bilan GPA {tGpa.toFixed(2)} ga chiqish uchun 5.0 dan yuqori ({requiredNewGpa.toFixed(2)}) kerak. Kredit hajmini ko‘paytiring yoki maqsadni moslang.
              </p>
            ) : (
              <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300">
                {Math.max(2, requiredNewGpa).toFixed(2)} GPA (~{Math.max(55, Math.min(100, requiredPct))} ball / 100)
              </p>
            )}
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
