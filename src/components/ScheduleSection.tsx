import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Clock,
  FileText,
  FileUp,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  FIELD_LIMITS,
  TIME_HHMM_REGEX,
  type DayOfWeek,
  type ExtractedHomeworkDraft,
  type HomeworkPriority,
  type LessonType,
  type ScheduleItem,
} from '../types/qadam';

interface ScheduleSectionProps {
  schedules: ScheduleItem[];
  onAddSchedule: (
    item: Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onImportSchedules?: (
    items: Array<Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onImportHomeworks?: (items: ExtractedHomeworkDraft[]) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  compact?: boolean;
}

const LESSON_TYPES: LessonType[] = ["Ma'ruza", 'Amaliyot', 'Laboratoriya', 'Seminar'];

function getTodayUzbek(): DayOfWeek {
  const map: Record<number, DayOfWeek> = {
    1: 'Dushanba',
    2: 'Seshanba',
    3: 'Chorshanba',
    4: 'Payshanba',
    5: 'Juma',
    6: 'Shanba',
  };
  return map[new Date().getDay()] || 'Dushanba';
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi'));
    reader.readAsDataURL(file);
  });
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  schedules,
  onAddSchedule,
  onImportSchedules,
  onImportHomeworks,
  onDeleteSchedule,
  compact = false,
}) => {
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(getTodayUzbek);
  const [showForm, setShowForm] = useState(false);

  // Manual lesson add fields (inside selected day view)
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:20');
  const [lessonType, setLessonType] = useState<LessonType>("Ma'ruza");
  const [inlineHomework, setInlineHomework] = useState('');
  const [inlineHwPriority, setInlineHwPriority] = useState<HomeworkPriority>('Muhim');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Top Rasm / Fayl / PDF & Smart Text uploader state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showTextBox, setShowTextBox] = useState(false);
  const [smartText, setSmartText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [parsedPreview, setParsedPreview] = useState<
    Array<Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  >([]);
  const [parsedHomeworks, setParsedHomeworks] = useState<ExtractedHomeworkDraft[]>([]);

  const dayLessons = useMemo(() => {
    return schedules
      .filter((s) => s.dayOfWeek === selectedDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedules, selectedDay]);

  const nextLesson = useMemo(() => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return dayLessons.find((l) => l.endTime >= hhmm) || dayLessons[0] || null;
  }, [dayLessons]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!subject.trim() || !teacher.trim() || !room.trim()) {
      setFormError('Fan nomi, o‘qituvchi va auditoriyani to‘ldiring.');
      return;
    }
    if (!TIME_HHMM_REGEX.test(startTime) || !TIME_HHMM_REGEX.test(endTime)) {
      setFormError('Vaqt HH:MM formatida bo‘lishi kerak (masalan, 09:00).');
      return;
    }
    setSaving(true);
    try {
      const cleanSubject = subject.trim().slice(0, FIELD_LIMITS.subject);
      await onAddSchedule({
        dayOfWeek: selectedDay,
        subject: cleanSubject,
        teacher: teacher.trim().slice(0, FIELD_LIMITS.teacher),
        room: room.trim().slice(0, FIELD_LIMITS.room),
        startTime,
        endTime,
        lessonType,
      });

      if (inlineHomework.trim() && onImportHomeworks) {
        const dueDate = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
        await onImportHomeworks([
          {
            subject: cleanSubject,
            title: inlineHomework.trim().slice(0, FIELD_LIMITS.title),
            description: `${selectedDay} (${startTime}) · ${teacher.trim()}`,
            dueDate,
            priority: inlineHwPriority,
          },
        ]);
      }

      setSubject('');
      setTeacher('');
      setRoom('');
      setInlineHomework('');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const runParseRequest = async (payload: {
    fileName: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
  }) => {
    setImportError('');
    setImportStatus('');
    setImporting(true);
    setParsedPreview([]);
    setParsedHomeworks([]);
    try {
      const res = await fetch('/api/schedule/parse-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, defaultDay: selectedDay }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data?.error || 'Jadvalni o‘qib bo‘lmadi');
        return;
      }
      const items = Array.isArray(data.items) ? data.items : [];
      const homeworks = Array.isArray(data.homeworks) ? data.homeworks : [];
      if (items.length === 0 && homeworks.length === 0) {
        setImportError(
          'Fayl yoki matndan dars yoki uyga vazifa aniqlanmadi. Fan nomi (masalan: Ona tili) va kunini aniqroq yozib ko‘ring.'
        );
        return;
      }
      setParsedPreview(items);
      setParsedHomeworks(homeworks);
      setImportStatus(
        `${items.length} ta dars va ${homeworks.length} ta uyga vazifa avtomatik aniqlandi!`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Yuklashda xatolik');
    } finally {
      setImporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine && !/\.(csv|json|txt)$/i.test(file.name)) {
      setImportError(
        'Oflayn rejimda rasm/PDF tahlili vaqtincha o‘chiq — internet ulanganda ishlaydi. Oflayn holatda TXT/CSV/JSON yuklang yoki qo‘lda «Dars qo‘shish» tugmasidan foydalaning.'
      );
      e.target.value = '';
      return;
    }
    const isText =
      file.type.startsWith('text/') || /\.(csv|json|txt)$/i.test(file.name);

    await runParseRequest(
      isText
        ? {
            fileName: file.name,
            mimeType: file.type || 'text/plain',
            textContent: await file.text(),
          }
        : {
            fileName: file.name,
            mimeType: file.type || 'image/jpeg',
            base64Data: await fileToBase64(file),
          }
    );
    e.target.value = '';
  };

  const handleParseSmartText = async () => {
    if (!smartText.trim()) return;
    await runParseRequest({
      fileName: 'matn_jadval.txt',
      mimeType: 'text/plain',
      textContent: smartText,
    });
  };

  const handleConfirmImport = async () => {
    if (parsedPreview.length === 0 && parsedHomeworks.length === 0) return;
    setSaving(true);
    try {
      if (parsedPreview.length > 0) {
        if (onImportSchedules) {
          await onImportSchedules(parsedPreview);
        } else {
          for (const row of parsedPreview) {
            await onAddSchedule(row);
          }
        }
        const firstDay = parsedPreview[0]?.dayOfWeek;
        if (firstDay && DAYS_OF_WEEK.includes(firstDay)) {
          setSelectedDay(firstDay);
        }
      }
      if (parsedHomeworks.length > 0 && onImportHomeworks) {
        await onImportHomeworks(parsedHomeworks);
      }
      setParsedPreview([]);
      setParsedHomeworks([]);
      setSmartText('');
      setShowTextBox(false);
      setImportStatus('Barcha darslar, o‘qituvchilar va uyga vazifalar saqlandi!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      {/* Permanent Top Header + Rasm / Fayl / PDF Aqlli Panel */}
      <div id="jadval-import-panel" className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-4 scroll-mt-28">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Aqlli Dars &amp; Vazifa Aniqlash (Rasm / Fayl / PDF)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Dars jadvali
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Rasm, PDF yoki fayl yuklang — fan (masalan, «Ona tili»), kun, o‘qituvchi, xona va uyga vazifalarni avtomatik aniqlab qo‘shadi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.csv,.json,.txt"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="liquid-btn-violet liquid-transition inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {importing ? 'Aniqlanmoqda...' : 'Rasm / Fayl / PDF yuklash'}
            </button>
            <button
              type="button"
              onClick={() => setShowTextBox((v) => !v)}
              className="liquid-glass-subtle liquid-transition inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Matn bilan kiritish
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="liquid-glass-subtle rounded-2xl px-3 py-2 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-300 shrink-0" />
            <span>Rasm (PNG/JPG) — jadval suratidan</span>
          </div>
          <div className="liquid-glass-subtle rounded-2xl px-3 py-2 flex items-center gap-2">
            <FileUp className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0" />
            <span>PDF / TXT / CSV — kun va vaqtni o‘zi topadi</span>
          </div>
          <div className="liquid-glass-subtle rounded-2xl px-3 py-2 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>O‘qituvchi + Uyga vazifa birga qo‘shiladi</span>
          </div>
        </div>

        {showTextBox && (
          <div className="space-y-2.5 pt-1">
            <textarea
              rows={3}
              value={smartText}
              onChange={(e) => setSmartText(e.target.value)}
              placeholder="Masalan: Ona tili chorshanba 09:00 Karimova N. 205-xona uyga vazifa 14-mashq"
              className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setSmartText(
                    `${selectedDay} 09:00 Ona tili O'qituvchi: Karimova N. 204-xona uyga vazifa: 12-mashqni yozish\n${selectedDay} 10:30 Matematika O'qituvchi: Aliyev B. 308-xona`
                  )
                }
                className="text-xs font-medium text-blue-600 dark:text-blue-300 hover:underline cursor-pointer"
              >
                Namuna matnni qo‘yish
              </button>
              <button
                type="button"
                disabled={importing || !smartText.trim()}
                onClick={() => void handleParseSmartText()}
                className="liquid-btn-cyan px-4 py-2 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
              >
                {importing ? 'Tahlil qilinmoqda...' : 'Avtomatik aniqlash'}
              </button>
            </div>
          </div>
        )}

        {importError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{importError}</p>}
        {importStatus && !importError && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{importStatus}</p>
        )}

        {(parsedPreview.length > 0 || parsedHomeworks.length > 0) && (
          <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
            {parsedPreview.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  Aniqlangan darslar ({parsedPreview.length} ta):
                </div>
                <div className="liquid-glass-subtle rounded-2xl divide-y divide-slate-200/60 dark:divide-white/10 max-h-56 overflow-y-auto">
                  {parsedPreview.map((row, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {row.subject}
                        </div>
                        <div className="text-slate-600 dark:text-slate-300 font-mono truncate">
                          {row.dayOfWeek} · {row.startTime}–{row.endTime} · {row.room} · {row.teacher} · {row.lessonType}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setParsedPreview((prev) => prev.filter((_, i) => i !== idx))}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {parsedHomeworks.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Aniqlangan uyga vazifalar ({parsedHomeworks.length} ta):
                </div>
                <div className="liquid-glass-subtle rounded-2xl divide-y divide-slate-200/60 dark:divide-white/10 max-h-40 overflow-y-auto">
                  {parsedHomeworks.map((hw, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {hw.subject} — {hw.title}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 font-mono">
                          Muddat: {hw.dueDate} · {hw.priority}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setParsedHomeworks((prev) => prev.filter((_, i) => i !== idx))}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedPreview([]);
                  setParsedHomeworks([]);
                }}
                className="px-4 py-2 rounded-2xl text-xs font-medium text-slate-600 dark:text-slate-300 min-h-[40px] cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmImport()}
                className="liquid-btn-emerald inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold min-h-[40px] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Darslar va vazifalarni qo‘shish
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Horizontal Day Selector + Day Action Row */}
      <div id="jadval-kunlik-panel" className="flex flex-wrap items-center justify-between gap-3 scroll-mt-28">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {DAYS_OF_WEEK.map((day) => {
            const active = day === selectedDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`liquid-transition min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'liquid-glass-azure text-white'
                    : 'liquid-glass-subtle text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800/60'
                }`}
              >
                {compact ? day.slice(0, 4) : day}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="liquid-glass-azure liquid-transition inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {selectedDay}ga dars qo‘shish
        </button>
      </div>

      {/* Manual Add Lesson Form (Inside Selected Day View, includes Teacher & Optional Homework) */}
      {showForm && (
        <form onSubmit={(e) => void handleSubmit(e)} className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedDay} kuniga qo‘lda dars qo‘shish
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Kun: {selectedDay}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Fan nomi</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={FIELD_LIMITS.subject}
                placeholder="Masalan: Ona tili"
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">O‘qituvchi</span>
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                maxLength={FIELD_LIMITS.teacher}
                placeholder="Masalan: Karimova N."
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Auditoriya / Xona</span>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                maxLength={FIELD_LIMITS.room}
                placeholder="Masalan: 204-xona"
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Mashg‘ulot turi</span>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value as LessonType)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {LESSON_TYPES.map((t) => (
                  <option key={t} value={t} className="bg-white dark:bg-slate-900">
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Boshlanishi</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tugashi</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block sm:col-span-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Uyga vazifa (ixtiyoriy)
              </span>
              <input
                type="text"
                value={inlineHomework}
                onChange={(e) => setInlineHomework(e.target.value)}
                maxLength={FIELD_LIMITS.title}
                placeholder="Masalan: 15-mashqni yozib kelish"
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1 block sm:col-span-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Vazifa muhimligi
              </span>
              <select
                value={inlineHwPriority}
                onChange={(e) => setInlineHwPriority(e.target.value as HomeworkPriority)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Muhim" className="bg-white dark:bg-slate-900">Muhim</option>
                <option value="O'rta" className="bg-white dark:bg-slate-900">O'rta</option>
                <option value="Oddiy" className="bg-white dark:bg-slate-900">Oddiy</option>
              </select>
            </label>
          </div>

          {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-2xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 min-h-[40px] cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="liquid-glass-azure px-5 py-2 rounded-2xl text-xs font-semibold text-white min-h-[40px] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      )}

      {/* Active / Next Lesson Highlight */}
      {nextLesson && (
        <div className="liquid-glass rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-300">
              <Clock className="w-3.5 h-3.5" />
              <span>{selectedDay} · Navbatdagi dars</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {nextLesson.startTime}–{nextLesson.endTime}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              {nextLesson.subject}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {nextLesson.lessonType} · {nextLesson.room} · {nextLesson.teacher}
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Auditoriya</p>
            <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {nextLesson.room}
            </p>
          </div>
        </div>
      )}

      {/* Schedule List */}
      {dayLessons.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center space-y-2">
          <Calendar className="w-7 h-7 mx-auto text-slate-400" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {selectedDay} kuni darslar kiritilmagan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            «{selectedDay}ga dars qo‘shish» tugmasini bosing yoki tepadan rasm / PDF / fayl yuklang.
          </p>
        </div>
      ) : (
        <div className="liquid-glass rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
          {dayLessons.map((lesson) => (
            <div
              key={lesson.id}
              className="p-4 sm:px-6 sm:py-4 flex items-center justify-between gap-4 hover:bg-white/40 dark:hover:bg-white/5 liquid-transition"
            >
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="w-20 shrink-0 font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <div>{lesson.startTime}</div>
                  <div className="text-slate-400 dark:text-slate-500 font-normal">{lesson.endTime}</div>
                </div>
                <div className="min-w-0 space-y-1">
                  <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                    {lesson.subject}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    <span>{lesson.lessonType}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{lesson.room}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{lesson.teacher}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onDeleteSchedule(lesson.id)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 liquid-transition shrink-0 cursor-pointer"
                aria-label={`${lesson.subject} darsini o'chirish`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
