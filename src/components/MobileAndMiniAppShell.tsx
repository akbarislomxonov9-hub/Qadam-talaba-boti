import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  Flame,
  GraduationCap,
  Home,
  LayoutGrid,
  Link2,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type {
  ExamItem,
  FlashcardItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
  StudyNoteItem,
} from '../types/qadam';
import {
  PREMIUM_STICKERS,
  STICKER_OWL_GENIUS_IMAGE,
  STICKER_STREAK_IMAGE,
} from '../data/seedData';
import { ScheduleSection } from './ScheduleSection';
import { HomeworkAndExamsSection } from './HomeworkAndExamsSection';
import { GradesAndLeaderboardSection } from './GradesAndLeaderboardSection';
import { OwlAssistantPanel } from './OwlAssistantPanel';
import { ProToolsSection } from './ProToolsSection';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileAndMiniAppProps {
  variant: 'mobile' | 'miniapp';
  studentName: string;
  studentGroup: string;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  notes: StudyNoteItem[];
  flashcards: FlashcardItem[];
  focusSessions: number;
  currentUserId: string;
  currentXp: number;
  currentGpa: number;
  telegramUsername?: string;
  profileLinked?: boolean;
  onAddSchedule: (item: Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onImportSchedules?: (items: Array<Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onAddHomework: (item: Omit<HomeworkItem, 'id' | 'ownerId' | 'status' | 'sentToTelegram' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleHomework: (hw: HomeworkItem) => Promise<void>;
  onDeleteHomework: (id: string) => Promise<void>;
  onSendHomeworkToTelegram: (hw: HomeworkItem) => Promise<void>;
  onAddExam: (item: Omit<ExamItem, 'id' | 'ownerId' | 'remindedOnTelegram' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onSendExamToTelegram: (ex: ExamItem) => Promise<void>;
  onAddGrade: (item: Omit<GradeItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
  onAddNote: (note: Omit<StudyNoteItem, 'id' | 'updatedAt'>) => void;
  onDeleteNote: (id: string) => void;
  onAddFlashcard: (card: Omit<FlashcardItem, 'id' | 'mastered'>) => void;
  onToggleFlashcardMastered: (id: string) => void;
  onDeleteFlashcard: (id: string) => void;
  onCompleteFocusSession: () => void;
  onSendStickerToTelegram?: (stickerKey: string) => Promise<void>;
  onOpenAuth?: () => void;
  onOpenLinkProfile?: () => void;
  onCloseFullScreen?: () => void;
}

type ProShellTab = 'home' | 'schedule' | 'tasks' | 'owl' | 'pro';
type ProSubView = 'hub' | 'grades' | 'focus' | 'notes' | 'stickers';

export const MobileAndMiniAppShell: React.FC<MobileAndMiniAppProps> = ({
  variant,
  studentName,
  studentGroup,
  schedules,
  homeworks,
  exams,
  grades,
  leaderboard,
  notes,
  flashcards,
  focusSessions,
  currentUserId,
  currentXp,
  currentGpa,
  telegramUsername,
  profileLinked = false,
  onAddSchedule,
  onImportSchedules,
  onDeleteSchedule,
  onAddHomework,
  onToggleHomework,
  onDeleteHomework,
  onSendHomeworkToTelegram,
  onAddExam,
  onDeleteExam,
  onSendExamToTelegram,
  onAddGrade,
  onDeleteGrade,
  onAddNote,
  onDeleteNote,
  onAddFlashcard,
  onToggleFlashcardMastered,
  onDeleteFlashcard,
  onCompleteFocusSession,
  onSendStickerToTelegram,
  onOpenAuth,
  onOpenLinkProfile,
  onCloseFullScreen,
}) => {
  const [tab, setTab] = useState<ProShellTab>('home');
  const [proView, setProView] = useState<ProSubView>('hub');
  const [proToolInit, setProToolInit] = useState<'focus' | 'notes' | 'cards' | 'gpa'>('focus');

  const completedCount = homeworks.filter((h) => h.status === 'completed').length;
  const pendingCount = homeworks.filter((h) => h.status === 'pending').length;

  const userRank = useMemo(() => {
    const sorted = [...leaderboard].sort((a, b) => b.xp - a.xp);
    const idx = sorted.findIndex((u) => u.uid === currentUserId);
    return idx >= 0 ? idx + 1 : sorted.length + 1;
  }, [leaderboard, currentUserId]);

  const nextExam = exams[0];

  const openProTool = (sub: ProSubView, toolInit: 'focus' | 'notes' | 'cards' | 'gpa' = 'focus') => {
    setProToolInit(toolInit);
    setProView(sub);
    setTab('pro');
  };

  const content = (
    <div className="flex flex-col h-full liquid-canvas text-slate-900 dark:text-slate-100">
      {/* Compact Sticky Pro App Bar */}
      <div className="sticky top-0 z-20 h-14 px-4 liquid-glass border-b border-white/50 dark:border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate flex items-center gap-1.5">
            <span>{variant === 'miniapp' ? 'Qadam Pro · Bot App' : 'Qadam Pro Ilova'}</span>
            {profileLinked && <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
            {studentName} · {studentGroup}
            {telegramUsername ? ` · ${telegramUsername}` : ''} · {currentXp} XP
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 min-h-[36px] rounded-2xl liquid-glass-azure text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              {telegramUsername || '@username kirish'}
            </button>
          )}
          {onCloseFullScreen && (
            <button
              type="button"
              onClick={onCloseFullScreen}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl liquid-glass-subtle cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body with Smooth View Transitions */}
      <div className="flex-1 overflow-y-auto p-4 pb-24">
        <AnimatePresence mode="wait">
        {/* 1. PRO HOME OVERVIEW */}
        {tab === 'home' && (
          <motion.div
            key="tab_home"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {/* Pro Student Summary Banner */}
            <div className="liquid-glass rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={STICKER_STREAK_IMAGE}
                    alt="Faol seriya"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-white/60 animate-float-slow"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Bugungi akademik holat · #{userRank} o‘rin
                    </p>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {studentName}
                    </h2>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                    {currentGpa.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">GPA</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="liquid-glass-subtle rounded-2xl py-2 px-1">
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                    {schedules.length}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Darslar</div>
                </div>
                <div className="liquid-glass-subtle rounded-2xl py-2 px-1">
                  <div className="text-sm font-bold font-mono text-amber-600 dark:text-amber-400">
                    {pendingCount}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Faol vazifa</div>
                </div>
                <div className="liquid-glass-subtle rounded-2xl py-2 px-1">
                  <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    {focusSessions}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Fokus</div>
                </div>
              </div>
            </div>

            {/* Yordamchi Boyqush Feature Card */}
            <button
              type="button"
              onClick={() => setTab('owl')}
              className="pro-btn w-full text-left liquid-glass rounded-3xl p-4 flex items-center gap-3.5 cursor-pointer"
            >
              <img
                src={STICKER_OWL_GENIUS_IMAGE}
                alt="Yordamchi Boyqush"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-white/60 shadow-sm animate-float-slow"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <span>Yordamchi Boyqush bilan suhbat</span>
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  Dars rejangiz, uyga vazifalar va imtihonlarga tayyorgarlik bo‘yicha shaxsiy yordamchi.
                </p>
              </div>
            </button>

            {/* Quick Pro Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openProTool('focus', 'focus')}
                className="liquid-glass rounded-2xl p-3.5 text-left space-y-1.5 cursor-pointer"
              >
                <Timer className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Fokus Taymer
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pomodoro · +15 XP
                </div>
              </button>

              <button
                type="button"
                onClick={() => openProTool('notes', 'notes')}
                className="liquid-glass rounded-2xl p-3.5 text-left space-y-1.5 cursor-pointer"
              >
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Konspekt & Kartalar
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {notes.length} qayd · {flashcards.length} karta
                </div>
              </button>

              <button
                type="button"
                onClick={() => openProTool('grades')}
                className="liquid-glass rounded-2xl p-3.5 text-left space-y-1.5 cursor-pointer"
              >
                <GraduationCap className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Baholar & Reyting
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  GPA {currentGpa.toFixed(2)} · #{userRank}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openProTool('stickers')}
                className="liquid-glass rounded-2xl p-3.5 text-left space-y-1.5 cursor-pointer"
              >
                <Bot className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  15 ta Stiker & Profil
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {profileLinked ? 'Profil ulangan' : 'Botga ulash'}
                </div>
              </button>
            </div>

            {/* Upcoming Exam Spotlight */}
            {nextExam && (
              <div className="liquid-glass rounded-3xl p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    Yaqinlashayotgan imtihon
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {nextExam.examDate} · {nextExam.examTime}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {nextExam.subject}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {nextExam.room} · {nextExam.format}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* 2. SCHEDULE + AI DOCUMENT IMPORT */}
        {tab === 'schedule' && (
          <motion.div
            key="tab_schedule"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <ScheduleSection
              schedules={schedules}
              onAddSchedule={onAddSchedule}
              onImportSchedules={onImportSchedules}
              onDeleteSchedule={onDeleteSchedule}
              compact
            />
          </motion.div>
        )}

        {/* 3. HOMEWORKS & EXAMS */}
        {tab === 'tasks' && (
          <motion.div
            key="tab_tasks"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <HomeworkAndExamsSection
              homeworks={homeworks}
              exams={exams}
              onAddHomework={onAddHomework}
              onToggleHomework={onToggleHomework}
              onDeleteHomework={onDeleteHomework}
              onSendHomeworkToTelegram={onSendHomeworkToTelegram}
              onAddExam={onAddExam}
              onDeleteExam={onDeleteExam}
              onSendExamToTelegram={onSendExamToTelegram}
              compact
            />
          </motion.div>
        )}

        {/* 4. YORDAMCHI BOYQUSH (HELPER OWL AI) */}
        {tab === 'owl' && (
          <motion.div
            key="tab_owl"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <OwlAssistantPanel
              studentName={studentName}
              studentGroup={studentGroup}
              currentGpa={currentGpa}
              currentXp={currentXp}
              schedules={schedules}
              homeworks={homeworks}
              exams={exams}
              grades={grades}
              compact
            />
          </motion.div>
        )}

        {/* 5. PRO+ WORKSPACE */}
        {tab === 'pro' && (
          <motion.div
            key="tab_pro"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <div className="grid grid-cols-4 gap-1.5 p-1 liquid-glass rounded-2xl">
              {(
                [
                  ['hub', 'Asosiy'],
                  ['grades', 'Baholar'],
                  ['focus', 'Pro Vosita'],
                  ['stickers', '15 Stiker'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setProView(key)}
                  className={`min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer liquid-transition ${
                    proView === key
                      ? 'liquid-glass-azure text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {proView === 'hub' && (
              <div className="space-y-3">
                <div className="liquid-glass rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Telegram Profilni Ulash (Telefon + Kod + 2FA)
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        profileLinked ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {profileLinked ? 'Ulangan' : 'Ulanmagan'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Profilingiz ulanganida keluvchi xabarlar, rasm, video, havola va QR kodlar avtomatik tekshiriladi.
                  </p>
                  {onOpenLinkProfile && (
                    <button
                      type="button"
                      onClick={onOpenLinkProfile}
                      className="w-full min-h-[42px] rounded-2xl liquid-btn-emerald text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                      {profileLinked ? 'Profil ulanishini yangilash' : 'Telefon va 2FA bilan ulash'}
                    </button>
                  )}
                </div>

                <ProToolsSection
                  notes={notes}
                  flashcards={flashcards}
                  currentGpa={currentGpa}
                  focusSessions={focusSessions}
                  onAddNote={onAddNote}
                  onDeleteNote={onDeleteNote}
                  onAddFlashcard={onAddFlashcard}
                  onToggleFlashcardMastered={onToggleFlashcardMastered}
                  onDeleteFlashcard={onDeleteFlashcard}
                  onCompleteFocusSession={onCompleteFocusSession}
                  initialSubTab={proToolInit}
                />
              </div>
            )}

            {proView === 'grades' && (
              <GradesAndLeaderboardSection
                grades={grades}
                leaderboard={leaderboard}
                currentUserId={currentUserId}
                currentUserName={studentName}
                currentUserGroup={studentGroup}
                currentXp={currentXp}
                currentGpa={currentGpa}
                completedHomeworksCount={completedCount}
                onAddGrade={onAddGrade}
                onDeleteGrade={onDeleteGrade}
              />
            )}

            {(proView === 'focus' || proView === 'notes') && (
              <ProToolsSection
                notes={notes}
                flashcards={flashcards}
                currentGpa={currentGpa}
                focusSessions={focusSessions}
                onAddNote={onAddNote}
                onDeleteNote={onDeleteNote}
                onAddFlashcard={onAddFlashcard}
                onToggleFlashcardMastered={onToggleFlashcardMastered}
                onDeleteFlashcard={onDeleteFlashcard}
                onCompleteFocusSession={onCompleteFocusSession}
                initialSubTab={proToolInit}
              />
            )}

            {proView === 'stickers' && (
              <div className="liquid-glass rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    15 ta Premium Stikerlar
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {PREMIUM_STICKERS.length} ta
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Stikerni bosing — Telegram botingizga jonli yuboriladi.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {PREMIUM_STICKERS.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => void onSendStickerToTelegram?.(st.key)}
                      className="group relative rounded-2xl overflow-hidden border border-white/60 dark:border-white/10 cursor-pointer liquid-transition hover:scale-[1.03]"
                    >
                      <img
                        src={st.src}
                        alt={st.label}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-square object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-slate-950/65 text-[10px] font-medium text-white py-0.5 px-1 truncate">
                        {st.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Thumb-Zone Bottom Tab Bar (5 Pro Sections with Smooth Sliding Pill) */}
      <nav
        className="sticky bottom-0 z-20 h-16 pb-safe px-1.5 liquid-glass border-t border-white/60 dark:border-white/10 grid grid-cols-5 items-center"
        aria-label="Mobil navigatsiya"
      >
        {(
          [
            ['home', 'Asosiy', Home],
            ['schedule', 'Jadval', Calendar],
            ['tasks', 'Vazifa', BookOpen],
            ['owl', 'Boyqush', Sparkles],
            ['pro', 'Pro+', LayoutGrid],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl liquid-transition cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileBottomTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-blue-500/12 dark:bg-blue-400/15"
                />
              )}
              <Icon className="relative z-10 w-5 h-5" />
              <span className="relative z-10 text-[10px] tracking-tight">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  if (variant === 'miniapp' && onCloseFullScreen) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-0 sm:p-6">
        <div className="w-full h-full sm:max-w-[430px] sm:h-[820px] sm:rounded-[38px] overflow-hidden shadow-2xl border border-white/40 dark:border-white/15">
          {content}
        </div>
      </div>
    );
  }

  if (variant === 'miniapp') {
    return (
      <div className="w-full h-full max-w-[520px] mx-auto overflow-hidden">
        {content}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 flex justify-center">
        <div className="w-full max-w-[410px] h-[760px] rounded-[40px] overflow-hidden shadow-2xl border-[6px] border-white/75 dark:border-slate-800/90">
          {content}
        </div>
      </div>
      <div className="lg:col-span-7 space-y-5">
        <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-4">
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Qadam Pro — To‘liq Talaba Ilovasi va Yordamchi Boyqush
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Chap tarafdagi ilova to‘liq Pro versiya bo‘lib, dars jadvali (rasm/PDF import bilan), vazifa va imtihon eslatmalari, Yordamchi Boyqush AI, Pomodoro Fokus taymer, Konspektlar, Fleshkartalar, GPA Kalkulyator, Peshqadamlar jadvali hamda 15 ta Premium stikerlarni o‘z ichiga oladi.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Yordamchi Boyqush (AI)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sizning joriy darslaringiz, vazifalaringiz va imtihonlaringizga qarab shaxsiy tayyorgarlik rejasi tuzib beradi.
              </p>
            </div>
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Fokus, Konspekt va Kartalar
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Pomodoro taymeri orqali XP yig‘ing, imtihon uchun fleshkartalar yarating va har doim saqlab boring.
              </p>
            </div>
          </div>
        </div>

        <OwlAssistantPanel
          studentName={studentName}
          studentGroup={studentGroup}
          currentGpa={currentGpa}
          currentXp={currentXp}
          schedules={schedules}
          homeworks={homeworks}
          exams={exams}
          grades={grades}
        />
      </div>
    </div>
  );
};
