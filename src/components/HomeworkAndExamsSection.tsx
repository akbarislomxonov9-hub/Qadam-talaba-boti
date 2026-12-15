import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Circle,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  TIME_HHMM_REGEX,
  type ExamFormat,
  type ExamItem,
  type HomeworkItem,
  type HomeworkPriority,
} from '../types/qadam';

interface HomeworkAndExamsProps {
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  onAddHomework: (item: Omit<HomeworkItem, 'id' | 'ownerId' | 'status' | 'sentToTelegram' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleHomework: (hw: HomeworkItem) => Promise<void>;
  onDeleteHomework: (id: string) => Promise<void>;
  onSendHomeworkToTelegram: (hw: HomeworkItem) => Promise<void>;
  onAddExam: (item: Omit<ExamItem, 'id' | 'ownerId' | 'remindedOnTelegram' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onSendExamToTelegram: (ex: ExamItem) => Promise<void>;
  compact?: boolean;
}

const PRIORITIES: HomeworkPriority[] = ['Muhim', "O'rta", 'Oddiy'];
const EXAM_FORMATS: ExamFormat[] = ['Yozma', 'Test', "Og'zaki", 'Amaliy'];

function getDaysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const HomeworkAndExamsSection: React.FC<HomeworkAndExamsProps> = ({
  homeworks,
  exams,
  onAddHomework,
  onToggleHomework,
  onDeleteHomework,
  onSendHomeworkToTelegram,
  onAddExam,
  onDeleteExam,
  onSendExamToTelegram,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<'homework' | 'exams'>('homework');
  const [hwFilter, setHwFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [showHwForm, setShowHwForm] = useState(false);
  const [showExamForm, setShowExamForm] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  // Homework form
  const [hwSubject, setHwSubject] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState('2026-12-20');
  const [hwPriority, setHwPriority] = useState<HomeworkPriority>('Muhim');
  const [hwError, setHwError] = useState('');

  // Exam form
  const [exSubject, setExSubject] = useState('');
  const [exDate, setExDate] = useState('2026-12-24');
  const [exTime, setExTime] = useState('09:00');
  const [exRoom, setExRoom] = useState('');
  const [exFormat, setExFormat] = useState<ExamFormat>('Test');
  const [exError, setExError] = useState('');

  const filteredHomeworks = useMemo(() => {
    return homeworks
      .filter((hw) => (hwFilter === 'all' ? true : hw.status === hwFilter))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [homeworks, hwFilter]);

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [exams]);

  const submitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    setHwError('');
    if (!hwSubject.trim() || !hwTitle.trim() || !hwDueDate) {
      setHwError('Fan, vazifa sarlavhasi va muddatni kiriting.');
      return;
    }
    await onAddHomework({
      subject: hwSubject.trim().slice(0, FIELD_LIMITS.subject),
      title: hwTitle.trim().slice(0, FIELD_LIMITS.title),
      description: hwDesc.trim().slice(0, FIELD_LIMITS.description),
      dueDate: hwDueDate,
      priority: hwPriority,
    });
    setHwSubject('');
    setHwTitle('');
    setHwDesc('');
    setShowHwForm(false);
  };

  const submitExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setExError('');
    if (!exSubject.trim() || !exDate || !exRoom.trim() || !TIME_HHMM_REGEX.test(exTime)) {
      setExError('Imtihon fani, sanasi, vaqti va xonasini to‘g‘ri kiriting.');
      return;
    }
    await onAddExam({
      subject: exSubject.trim().slice(0, FIELD_LIMITS.subject),
      examDate: exDate,
      examTime: exTime,
      room: exRoom.trim().slice(0, FIELD_LIMITS.room),
      format: exFormat,
    });
    setExSubject('');
    setExRoom('');
    setShowExamForm(false);
  };

  const handleDispatchHw = async (hw: HomeworkItem) => {
    setDispatchingId(hw.id);
    try {
      await onSendHomeworkToTelegram(hw);
    } finally {
      setDispatchingId(null);
    }
  };

  const handleDispatchExam = async (ex: ExamItem) => {
    setDispatchingId(ex.id);
    try {
      await onSendExamToTelegram(ex);
    } finally {
      setDispatchingId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 liquid-glass-subtle rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('homework')}
            className={`liquid-transition min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'homework'
                ? 'liquid-glass-azure text-white'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            Uyga vazifalar ({homeworks.filter((h) => h.status === 'pending').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('exams')}
            className={`liquid-transition min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'exams'
                ? 'liquid-glass-azure text-white'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            Imtihon kunlari ({exams.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            activeTab === 'homework'
              ? setShowHwForm((v) => !v)
              : setShowExamForm((v) => !v)
          }
          className="liquid-glass-azure liquid-transition inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {activeTab === 'homework' ? 'Vazifa qo‘shish' : 'Imtihon qo‘shish'}
        </button>
      </div>

      {activeTab === 'homework' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'Barchasi'],
                ['pending', 'Bajarilmagan'],
                ['completed', 'Bajarilgan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHwFilter(key)}
                className={`liquid-transition px-3.5 py-2 rounded-xl text-xs font-medium min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer ${
                  hwFilter === key
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'liquid-glass-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {showHwForm && (
            <form onSubmit={(e) => void submitHomework(e)} className="liquid-glass rounded-3xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Fan</span>
                  <input
                    type="text"
                    value={hwSubject}
                    onChange={(e) => setHwSubject(e.target.value)}
                    placeholder="Algoritmlar"
                    maxLength={FIELD_LIMITS.subject}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Topshiriq nomi</span>
                  <input
                    type="text"
                    value={hwTitle}
                    onChange={(e) => setHwTitle(e.target.value)}
                    placeholder="5-laboratoriya hisoboti"
                    maxLength={FIELD_LIMITS.title}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Topshirish muddati</span>
                  <input
                    type="date"
                    value={hwDueDate}
                    onChange={(e) => setHwDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Muhimlik darajasi</span>
                  <select
                    value={hwPriority}
                    onChange={(e) => setHwPriority(e.target.value as HomeworkPriority)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p} className="bg-white dark:bg-slate-900">
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Izoh</span>
                <textarea
                  value={hwDesc}
                  onChange={(e) => setHwDesc(e.target.value)}
                  rows={2}
                  maxLength={FIELD_LIMITS.description}
                  placeholder="Vazifa tafsilotlari..."
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
              {hwError && <p className="text-xs text-rose-600 dark:text-rose-400">{hwError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHwForm(false)}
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

          <div className="space-y-3">
            {filteredHomeworks.length === 0 ? (
              <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                Ushbu bo‘limda hozircha uyga vazifalar yo‘q.
              </div>
            ) : (
              filteredHomeworks.map((hw) => {
                const daysLeft = getDaysUntil(hw.dueDate);
                const done = hw.status === 'completed';
                return (
                  <div
                    key={hw.id}
                    className="liquid-glass rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => void onToggleHomework(hw)}
                        className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-2xl text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 cursor-pointer shrink-0"
                        aria-label={done ? 'Bajarilmagan deb belgilash' : 'Bajarildi deb belgilash'}
                      >
                        {done ? (
                          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="w-6 h-6" />
                        )}
                      </button>
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-slate-700 dark:text-slate-200">{hw.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{hw.dueDate}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              hw.priority === 'Muhim'
                                ? 'text-rose-600 dark:text-rose-400 font-medium'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            {hw.priority}
                          </span>
                          {!done && daysLeft <= 2 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {daysLeft <= 0 ? 'Bugun muddat' : `${daysLeft} kun qoldi`}
                              </span>
                            </>
                          )}
                        </div>
                        <h3
                          className={`text-sm sm:text-base font-semibold ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {hw.title}
                        </h3>
                        {!compact && hw.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {hw.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        disabled={dispatchingId === hw.id}
                        onClick={() => void handleDispatchHw(hw)}
                        className="liquid-glass-subtle liquid-transition inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-500/10 min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {dispatchingId === hw.id
                          ? 'Yuborilmoqda...'
                          : hw.sentToTelegram
                          ? 'Yana yuborish'
                          : 'Telegramga yuborish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteHomework(hw.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Vazifani o'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === 'exams' && (
        <div className="space-y-4">
          {showExamForm && (
            <form onSubmit={(e) => void submitExam(e)} className="liquid-glass rounded-3xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Fan</span>
                  <input
                    type="text"
                    value={exSubject}
                    onChange={(e) => setExSubject(e.target.value)}
                    placeholder="Sun'iy intellekt asoslari"
                    maxLength={FIELD_LIMITS.subject}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Auditoriya</span>
                  <input
                    type="text"
                    value={exRoom}
                    onChange={(e) => setExRoom(e.target.value)}
                    placeholder="101-zal"
                    maxLength={FIELD_LIMITS.room}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Imtihon sanasi</span>
                  <input
                    type="date"
                    value={exDate}
                    onChange={(e) => setExDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Soati</span>
                    <input
                      type="time"
                      value={exTime}
                      onChange={(e) => setExTime(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Format</span>
                    <select
                      value={exFormat}
                      onChange={(e) => setExFormat(e.target.value as ExamFormat)}
                      className="w-full px-3 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {EXAM_FORMATS.map((f) => (
                        <option key={f} value={f} className="bg-white dark:bg-slate-900">
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              {exError && <p className="text-xs text-rose-600 dark:text-rose-400">{exError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExamForm(false)}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedExams.map((ex) => {
              const days = getDaysUntil(ex.examDate);
              return (
                <div key={ex.id} className="liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-blue-700 dark:text-blue-300 font-mono tabular-nums">
                        {days <= 0 ? 'Bugun' : `${days} kun qoldi`}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteExam(ex.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        aria-label="Imtihonni o'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {ex.subject}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                      {ex.examDate} · {ex.examTime} · {ex.room} · {ex.format}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={dispatchingId === ex.id}
                    onClick={() => void handleDispatchExam(ex)}
                    className="liquid-glass-subtle liquid-transition w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-blue-500/10 min-h-[44px] cursor-pointer"
                  >
                    <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    {dispatchingId === ex.id
                      ? 'Yuborilmoqda...'
                      : ex.remindedOnTelegram
                      ? 'Telegramga qayta eslatish'
                      : 'Telegram eslatma yuborish'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
