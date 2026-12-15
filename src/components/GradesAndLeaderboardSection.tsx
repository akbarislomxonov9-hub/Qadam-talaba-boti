import React, { useMemo, useState } from 'react';
import { Award, Plus, Trash2, Trophy } from 'lucide-react';
import {
  FIELD_LIMITS,
  type AssessmentType,
  type GradeItem,
  type LeaderboardEntry,
} from '../types/qadam';

interface GradesAndLeaderboardProps {
  grades: GradeItem[];
  leaderboard: LeaderboardEntry[];
  currentUserId: string;
  currentUserName: string;
  currentUserGroup: string;
  currentXp: number;
  currentGpa: number;
  completedHomeworksCount: number;
  onAddGrade: (item: Omit<GradeItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
}

const ASSESSMENT_TYPES: AssessmentType[] = [
  'Oraliq nazorat',
  'Yakuniy nazorat',
  'Joriy baho',
  'Amaliy ish',
];

export const GradesAndLeaderboardSection: React.FC<GradesAndLeaderboardProps> = ({
  grades,
  leaderboard,
  currentUserId,
  currentUserName,
  currentUserGroup,
  currentXp,
  currentGpa,
  completedHomeworksCount,
  onAddGrade,
  onDeleteGrade,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('Oraliq nazorat');
  const [score, setScore] = useState('90');
  const [credits, setCredits] = useState('5');
  const [date, setDate] = useState('2026-12-15');
  const [formError, setFormError] = useState('');

  const averageScore = useMemo(() => {
    if (grades.length === 0) return 0;
    const total = grades.reduce((acc, g) => acc + (g.score / g.maxScore) * 100, 0);
    return Math.round(total / grades.length);
  }, [grades]);

  const rankedLeaderboard = useMemo(() => {
    const merged = [...leaderboard.filter((e) => e.uid !== currentUserId)];
    merged.push({
      uid: currentUserId,
      displayName: currentUserName,
      groupName: currentUserGroup,
      xp: currentXp,
      gpa: currentGpa,
      completedHomeworks: completedHomeworksCount,
      streakDays: 7,
      isPublic: true,
    });
    return merged.sort((a, b) => b.xp - a.xp || b.gpa - a.gpa);
  }, [
    leaderboard,
    currentUserId,
    currentUserName,
    currentUserGroup,
    currentXp,
    currentGpa,
    completedHomeworksCount,
  ]);

  const myRank = rankedLeaderboard.findIndex((item) => item.uid === currentUserId) + 1;

  const submitGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numScore = Number(score);
    const numCredits = Number(credits);
    if (!subject.trim() || Number.isNaN(numScore) || numScore < 0 || numScore > 100) {
      setFormError('Fan nomi va 0 dan 100 gacha bo‘lgan ballni kiriting.');
      return;
    }
    await onAddGrade({
      subject: subject.trim().slice(0, FIELD_LIMITS.subject),
      assessmentType,
      score: numScore,
      maxScore: 100,
      credits: Math.max(1, Math.min(10, Number.isNaN(numCredits) ? 4 : numCredits)),
      date,
    });
    setSubject('');
    setScore('90');
    setShowForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Grades */}
      <section className="lg:col-span-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Baholar nazorati
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 font-mono tabular-nums">
              O‘rtacha ball: {averageScore}/100 · GPA: {currentGpa.toFixed(2)} / 5.00
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="liquid-glass-azure liquid-transition inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Baho qo‘shish
          </button>
        </div>

        {/* Summary Gauge Card */}
        <div className="liquid-glass rounded-3xl p-5 flex items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Semestr o‘zlashtirish ko‘rsatkichi
            </p>
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {currentGpa.toFixed(2)} <span className="text-base font-normal text-slate-500">/ 5.00 GPA</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {grades.length} ta baho · Umumiy reytingda {myRank}-o‘rin
            </p>
          </div>

          <svg className="w-20 h-20 shrink-0 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-slate-200/70 dark:text-slate-700/60"
            />
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="#0A84FF"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 32}
              strokeDashoffset={2 * Math.PI * 32 * (1 - Math.min(1, averageScore / 100))}
            />
          </svg>
        </div>

        {showForm && (
          <form onSubmit={(e) => void submitGrade(e)} className="liquid-glass rounded-3xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Fan</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={FIELD_LIMITS.subject}
                  placeholder="Diskret matematika"
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Nazorat turi</span>
                <select
                  value={assessmentType}
                  onChange={(e) => setAssessmentType(e.target.value as AssessmentType)}
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {ASSESSMENT_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-white dark:bg-slate-900">
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Ball (0–100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Kredit</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={credits}
                    onChange={(e) => setCredits(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sana</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
              </div>
            </div>
            {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-2xl text-xs font-medium text-slate-600 dark:text-slate-300 min-h-[40px] cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="liquid-glass-azure px-5 py-2 rounded-2xl text-xs font-semibold text-white min-h-[40px] cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>
        )}

        <div className="liquid-glass rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
          {grades.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Hozircha baholar kiritilmagan.
            </div>
          ) : (
            grades.map((grade) => {
              const pct = Math.round((grade.score / grade.maxScore) * 100);
              return (
                <div
                  key={grade.id}
                  className="p-4 sm:px-6 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {grade.subject}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {grade.assessmentType} · {grade.credits} kredit ·{' '}
                      <span className="font-mono tabular-nums">{grade.date}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <span
                        className={`text-base font-bold ${
                          pct >= 86
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : pct >= 71
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {grade.score}
                      </span>
                      <span className="text-xs text-slate-400">/{grade.maxScore}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteGrade(grade.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      aria-label="Bahoni o'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right 5 cols: Peshqadamlar jadvali (Leaderboard) */}
      <section className="lg:col-span-5 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Peshqadamlar jadvali
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Vazifalar va yuqori baholar orqali XP to‘plang
            </p>
          </div>
          <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
        </div>

        <div className="liquid-glass rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
          {rankedLeaderboard.map((entry, idx) => {
            const isMe = entry.uid === currentUserId;
            return (
              <div
                key={entry.uid}
                className={`p-4 flex items-center justify-between gap-3 ${
                  isMe ? 'bg-blue-500/12 dark:bg-blue-500/15' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-bold tabular-nums shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : idx === 1
                        ? 'bg-slate-400/25 text-slate-700 dark:text-slate-200'
                        : idx === 2
                        ? 'bg-orange-500/20 text-orange-700 dark:text-orange-300'
                        : 'bg-slate-200/60 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {entry.displayName}
                      </p>
                      {isMe && (
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0">
                          (Siz)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {entry.groupName} · GPA{' '}
                      <span className="font-mono tabular-nums">{entry.gpa.toFixed(2)}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 font-mono tabular-nums">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {entry.xp} XP
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {entry.completedHomeworks} vazifa
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="liquid-glass-subtle rounded-3xl p-4 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <Award className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>
            Har bir bajarilgan uyga vazifa uchun <strong>+25 XP</strong>, Telegramga yuborilgan eslatma uchun <strong>+10 XP</strong> qo‘shiladi.
          </span>
        </div>
      </section>
    </div>
  );
};
