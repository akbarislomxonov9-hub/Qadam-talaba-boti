import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  GraduationCap,
  X,
} from 'lucide-react';
import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
} from '../types/qadam';
import { ScheduleSection } from './ScheduleSection';
import { HomeworkAndExamsSection } from './HomeworkAndExamsSection';
import { GradesAndLeaderboardSection } from './GradesAndLeaderboardSection';

interface MobileAndMiniAppProps {
  variant: 'mobile' | 'miniapp';
  studentName: string;
  studentGroup: string;
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentUserId: string;
  currentXp: number;
  currentGpa: number;
  telegramUsername?: string;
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
  onOpenAuth?: () => void;
  onCloseFullScreen?: () => void;
}

export const MobileAndMiniAppShell: React.FC<MobileAndMiniAppProps> = ({
  variant,
  studentName,
  studentGroup,
  schedules,
  homeworks,
  exams,
  grades,
  leaderboard,
  currentUserId,
  currentXp,
  currentGpa,
  telegramUsername,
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
  onOpenAuth,
  onCloseFullScreen,
}) => {
  const [tab, setTab] = useState<'schedule' | 'tasks' | 'grades' | 'leaderboard'>('schedule');
  const completedCount = homeworks.filter((h) => h.status === 'completed').length;

  const content = (
    <div className="flex flex-col h-full liquid-canvas text-slate-900 dark:text-slate-100">
      {/* Compact Sticky App Bar (<= 56px) */}
      <div className="sticky top-0 z-20 h-14 px-4 liquid-glass border-b border-white/50 dark:border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">
            {variant === 'miniapp' ? 'Qadam · Telegram Bot App' : 'Qadam Mobil Ilova'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
            {studentName} · {studentGroup}
            {telegramUsername ? ` · ${telegramUsername}` : ''} · {currentXp} XP
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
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

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-5">
        {tab === 'schedule' && (
          <ScheduleSection
            schedules={schedules}
            onAddSchedule={onAddSchedule}
            onImportSchedules={onImportSchedules}
            onDeleteSchedule={onDeleteSchedule}
            compact
          />
        )}
        {tab === 'tasks' && (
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
        )}
        {(tab === 'grades' || tab === 'leaderboard') && (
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
      </div>

      {/* Thumb-Zone Bottom Tab Bar */}
      <nav
        className="sticky bottom-0 z-20 h-16 pb-safe px-2 liquid-glass border-t border-white/60 dark:border-white/10 grid grid-cols-4 items-center"
        aria-label="Mobil navigatsiya"
      >
        {(
          [
            ['schedule', 'Jadval', Calendar],
            ['tasks', 'Vazifa', BookOpen],
            ['grades', 'Baholar', GraduationCap],
            ['leaderboard', 'Reyting', Award],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl liquid-transition cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] tracking-tight">{label}</span>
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 flex justify-center">
        <div className="w-full max-w-[410px] h-[740px] rounded-[40px] overflow-hidden shadow-2xl border-[6px] border-white/75 dark:border-slate-800/90">
          {content}
        </div>
      </div>
      <div className="lg:col-span-7 space-y-5">
        <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-4">
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
            iOS 18 Liquid Glass Mobil Ilova va Telegram Bot Appi
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Chap tarafdagi telefon ekrani to‘liq ishlaydigan ilova bo‘lib, barcha o‘zgarishlar (yangi dars, bajarilgan vazifa, baho va Telegram eslatmalari) veb-sayt, PWA mobil ilova va Telegram Mini App o‘rtasida bir zumda sinxronlanadi.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Bosh barmoq zonasi ergonomikasi
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Barcha asosiy tugmalar ekranning pastki qismida kamida 44px bosish maydoni bilan joylashtirilgan.
              </p>
            </div>
            <div className="liquid-glass-subtle rounded-2xl p-4 space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Oflayn PWA qo‘llab-quvvatlash
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ilovani iPhone va Android bosh ekraniga o‘rnatib, internetsiz ham dars jadvalini ko‘rish mumkin.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
