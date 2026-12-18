import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckSquare,
  Clock,
  HeartPulse,
  Hourglass,
  Moon,
  Plus,
  RotateCw,
  Send,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { safeFetchJson } from '../utils/safeFetchJson';
import { RouletteWheel3D, type RouletteSpinRequest } from './RouletteWheel3D';

type ExtraTab = 'wheel' | 'sleep' | 'panic' | 'capsule';
type WheelMode = 'students' | 'conditions' | 'combo';

const DEFAULT_CONDITIONS = [
  'Guruhga issiq choy / kofe olib beradi',
  'Doskada 1-misolni yechadi',
  'Dars konspektini guruhga ulashadi',
  'Keyingi savolga birinchi javob beradi',
  'Qiziqarli fakt yoki hazil aytadi',
  'Tushlikda stol band qilib turadi',
];

interface ExtraordinaryStudentToolsProps {
  studentName: string;
  telegramChatId: string;
  onEarnXp: (points: number, reason: string) => void;
  onToolNotification?: (title: string, text: string) => void;
}

export function ExtraordinaryStudentTools({
  studentName,
  telegramChatId,
  onEarnXp,
  onToolNotification,
}: ExtraordinaryStudentToolsProps) {
  const [tab, setTab] = useState<ExtraTab>('wheel');

  // 1. Group Roulette + Random Shartlar State
  const [wheelMode, setWheelMode] = useState<WheelMode>('combo');
  const [wheelNames, setWheelNames] = useState<string[]>([
    'Madina',
    'Javohir',
    'Aziza',
    'Sardor',
    'Dilnoza',
    'Kamron',
  ]);
  const [conditions, setConditions] = useState<string[]>(DEFAULT_CONDITIONS);
  const [newName, setNewName] = useState('');
  const [newCondition, setNewCondition] = useState('');
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinRequest, setSpinRequest] = useState<RouletteSpinRequest | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [wheelWinner, setWheelWinner] = useState<string | null>(null);
  const [pickedCondition, setPickedCondition] = useState<string | null>(null);
  const [sendingWheel, setSendingWheel] = useState(false);

  const pendingResultRef = useRef<{ winner: string; condition: string | null } | null>(null);

  // Active slices shown directly on the 3D Wheel face
  const activeSlices = wheelMode === 'conditions' ? conditions : wheelNames;

  // 2. Sleep Cycles State
  const [wakeTime, setWakeTime] = useState('07:30');
  const [savingSleepReminder, setSavingSleepReminder] = useState(false);

  // 3. Exam Panic Rescue Mode
  const [breathingActive, setBreathingActive] = useState(true);
  const [breathPhaseIdx, setBreathPhaseIdx] = useState(0);
  const [panicChecks, setPanicChecks] = useState<boolean[]>([false, false, false, false]);

  // 4. Student Time Capsule
  const [capsuleMinutes, setCapsuleMinutes] = useState(60);
  const [capsuleText, setCapsuleText] = useState('');
  const [sealingCapsule, setSealingCapsule] = useState(false);
  const [sealedCapsules, setSealedCapsules] = useState<
    Array<{ id: string; text: string; minutes: number }>
  >([]);

  useEffect(() => {
    if (!breathingActive || tab !== 'panic') return;
    const id = setInterval(() => {
      setBreathPhaseIdx((i) => (i + 1) % 3);
    }, 4000);
    return () => clearInterval(id);
  }, [breathingActive, tab]);

  const sleepCycles = useMemo(() => {
    const [hh, mm] = wakeTime.split(':').map((n) => Number(n) || 0);
    const wakeTotal = hh * 60 + mm;
    const calcAt = (cycles: number) => {
      const fallAsleep = 15;
      const bedMin = (wakeTotal - cycles * 90 - fallAsleep + 1440 * 3) % 1440;
      const bh = String(Math.floor(bedMin / 60)).padStart(2, '0');
      const bm = String(bedMin % 60).padStart(2, '0');
      return {
        cycles,
        hours: ((cycles * 90) / 60).toFixed(1),
        time: `${bh}:${bm}`,
      };
    };
    return [calcAt(6), calcAt(5), calcAt(4)];
  }, [wakeTime]);

  const handleSpinWheel = () => {
    const pool = activeSlices;
    if (spinning || pool.length < 2) return;

    setSpinning(true);
    setWheelWinner(null);
    setPickedCondition(null);

    const count = pool.length;
    const sliceDeg = 360 / count;
    const winnerIdx = Math.floor(Math.random() * count);
    const jitter = (Math.random() - 0.5) * sliceDeg * 0.48;
    const targetMod = (360 - ((winnerIdx + 0.5) * sliceDeg + jitter) + 360) % 360;
    const extraSpins = 360 * (6 + Math.floor(Math.random() * 3));
    const currentMod = wheelRotation % 360;
    const delta = extraSpins + ((targetMod - currentMod + 360) % 360);
    const nextTargetDeg = wheelRotation + delta;

    const chosen = pool[winnerIdx];
    const extraCondition =
      wheelMode === 'combo' && conditions.length > 0
        ? conditions[Math.floor(Math.random() * conditions.length)]
        : null;

    pendingResultRef.current = { winner: chosen, condition: extraCondition };
    setWheelRotation(nextTargetDeg);
    setSpinRequest({
      id: Date.now(),
      targetDegrees: nextTargetDeg,
      durationSec: 4.8,
    });
  };

  const handleSpinComplete = useCallback(() => {
    const res = pendingResultRef.current;
    if (!res) {
      setSpinning(false);
      return;
    }
    setWheelWinner(res.winner);
    setPickedCondition(res.condition);
    setSpinning(false);
    onEarnXp(
      10,
      res.condition
        ? `3D Ruletka: ${res.winner} — ${res.condition}`
        : `3D Ruletka natijasi: ${res.winner}`
    );
  }, [onEarnXp]);

  const handleSendWheelWinner = async () => {
    if (!wheelWinner) return;
    setSendingWheel(true);
    try {
      const { data } = await safeFetchJson<{ post?: { title: string; text: string } }>(
        '/api/bot/send-wheel',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            names: activeSlices,
            winner: wheelWinner,
            condition: pickedCondition || undefined,
            mode: wheelMode,
            chatId: telegramChatId.trim() || undefined,
          }),
        }
      );
      if (data?.post) {
        onToolNotification?.(data.post.title, data.post.text);
      }
    } finally {
      setSendingWheel(false);
    }
  };

  const handleSaveSleepReminder = async () => {
    setSavingSleepReminder(true);
    const optimal = sleepCycles[1];
    try {
      await safeFetchJson('/api/bot/reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          minutes: 15,
          text: `😴 Bugun soat ${optimal.time} da uxlash tavsiya etiladi (${optimal.cycles} ta REM sikl = ${optimal.hours} soat tiniq uyqu).`,
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      onToolNotification?.(
        'Uyqu Ritmi Saqlandi',
        `${optimal.time} da uxlasangiz ${wakeTime} da tetik uyg‘onasiz!`
      );
    } finally {
      setSavingSleepReminder(false);
    }
  };

  const handleSealCapsule = async () => {
    const clean = capsuleText.trim();
    if (!clean) return;
    setSealingCapsule(true);
    try {
      const { data } = await safeFetchJson<{ post?: { title: string; text: string } }>(
        '/api/bot/message',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `/kapsula ${capsuleMinutes} ${clean}`,
            studentName,
            chatId: telegramChatId.trim() || undefined,
          }),
        }
      );
      setSealedCapsules((prev) => [
        { id: `cap_${Date.now()}`, text: clean, minutes: capsuleMinutes },
        ...prev,
      ]);
      setCapsuleText('');
      onEarnXp(10, 'Vaqt kapsulasi muhrlandi');
      if (data?.post) {
        onToolNotification?.(data.post.title, data.post.text);
      }
    } finally {
      setSealingCapsule(false);
    }
  };

  const breathLabels = ['Nafas oling (4s)', 'Ushlab turing (4s)', 'Chiqaring (4s)'];

  return (
    <section
      id="goyalar-bolimi"
      className="liquid-glass rounded-[32px] p-5 sm:p-8 space-y-6 scroll-mt-28 min-w-0 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" />
            G‘ayritabiiy Talaba Studiyasi
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            Astalashib to‘xtaydigan 3D Ruletka + Random Shartlar, REM uyqu sikli, imtihon najoti va Telegram Vaqt Kapsulasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['wheel', '🎡 3D Ruletka & Shart'],
              ['sleep', '😴 REM Uyqu'],
              ['panic', '🆘 Imtihon Najoti'],
              ['capsule', '⏳ Vaqt Kapsulasi'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'liquid-glass-azure text-white'
                  : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: 3D GROUP ROULETTE + RANDOM CONDITIONS */}
      {tab === 'wheel' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 flex flex-col items-center justify-center space-y-4 min-w-0">
            <RouletteWheel3D
              names={activeSlices}
              spinRequest={spinRequest}
              spinning={spinning}
              onSpinComplete={handleSpinComplete}
              subtitleLabel={
                wheelMode === 'conditions'
                  ? '3D Shartlar Barabani'
                  : wheelMode === 'combo'
                  ? '3D Talaba + Shart Barabani'
                  : '3D Ishtirokchilar Barabani'
              }
            />

            {wheelWinner && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full rounded-2xl bg-emerald-600 text-white p-3.5 shadow-lg space-y-1.5 text-center"
              >
                <div className="text-sm font-bold">
                  {wheelMode === 'conditions'
                    ? `🎯 Tanlangan shart: ${wheelWinner}`
                    : `🏆 Tanlangan talaba: ${wheelWinner}!`}
                </div>
                {pickedCondition && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/35 text-xs font-semibold text-amber-200">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>Shart: {pickedCondition}</span>
                  </div>
                )}
              </motion.div>
            )}
          </div>

          <div className="lg:col-span-6 liquid-glass-subtle rounded-3xl p-5 space-y-4 min-w-0">
            {/* Wheel Mode Selector */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Ruletka rejimi
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    ['combo', '⚡ Talaba + Shart'],
                    ['students', '👥 Faqat Talaba'],
                    ['conditions', '🎯 Faqat Shartlar'],
                  ] as const
                ).map(([mId, mLabel]) => (
                  <button
                    key={mId}
                    type="button"
                    disabled={spinning}
                    onClick={() => {
                      setWheelMode(mId);
                      setWheelWinner(null);
                      setPickedCondition(null);
                    }}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                      wheelMode === mId
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/80 dark:bg-slate-900/65 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Participants Input */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ishtirokchilar ro‘yxati ({wheelNames.length} nafar)
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newName.trim()) {
                      setWheelNames((p) => [...p, newName.trim().slice(0, 24)]);
                      setNewName('');
                    }
                  }}
                  placeholder="Talaba ismini kiriting..."
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newName.trim()) return;
                    setWheelNames((p) => [...p, newName.trim().slice(0, 24)]);
                    setNewName('');
                  }}
                  className="min-h-[42px] px-3.5 rounded-2xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Qo‘shish
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {wheelNames.map((n, i) => (
                  <span
                    key={`${n}_${i}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-slate-900/65 text-xs font-semibold text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/10"
                  >
                    {n}
                    {wheelNames.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setWheelNames((p) => p.filter((_, idx) => idx !== i))}
                        className="text-rose-500 hover:text-rose-600 cursor-pointer"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Random Conditions / Shartlar Builder */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  Random Shartlar ({conditions.length} ta)
                </h3>
                <button
                  type="button"
                  onClick={() => setConditions(DEFAULT_CONDITIONS)}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Standart shartlar
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newCondition.trim()) {
                      setConditions((p) => [...p, newCondition.trim().slice(0, 60)]);
                      setNewCondition('');
                    }
                  }}
                  placeholder="Yangi shart qo‘shing (masalan: Kofe olib beradi)..."
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCondition.trim()) return;
                    setConditions((p) => [...p, newCondition.trim().slice(0, 60)]);
                    setNewCondition('');
                  }}
                  className="min-h-[42px] px-3.5 rounded-2xl bg-amber-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Shart
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {conditions.map((cond, idx) => (
                  <span
                    key={`${cond}_${idx}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border ${
                      pickedCondition === cond || (wheelMode === 'conditions' && wheelWinner === cond)
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                        : 'bg-white/80 dark:bg-slate-900/65 text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    <span>{cond}</span>
                    {conditions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setConditions((p) => p.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:text-rose-600 cursor-pointer"
                        aria-label="Shartni o‘chirish"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                disabled={spinning || activeSlices.length < 2}
                onClick={handleSpinWheel}
                className="pro-btn liquid-glass-azure min-h-[46px] px-5 py-2.5 rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
                {spinning
                  ? '3D Baraban aylanmoqda...'
                  : wheelMode === 'conditions'
                  ? 'Shartni Aylantirish'
                  : wheelMode === 'combo'
                  ? 'Talaba + Shartni Aylantirish'
                  : 'Ruletkani Aylantirish'}
              </button>

              {wheelWinner && (
                <button
                  type="button"
                  disabled={sendingWheel}
                  onClick={() => void handleSendWheelWinner()}
                  className="pro-btn liquid-btn-emerald min-h-[46px] px-5 py-2.5 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Natijani Telegramga tashlash
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SLEEP & BRAIN RHYTHM */}
      {tab === 'sleep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 liquid-glass-subtle rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Moon className="w-5 h-5" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                90 daqiqalik REM Uyqu Kalkulyatori
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Inson miyasi har 90 daqiqada bir uyqu siklini tugatadi. Sikl o‘rtasida uyg‘onsangiz charchoq seziladi; sikl oxirida uyg‘onish uchun aniq vaqtni tanlang.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Ertalab soat nechada turishingiz kerak?
              </label>
              <input
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-white/10 text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              disabled={savingSleepReminder}
              onClick={() => void handleSaveSleepReminder()}
              className="pro-btn liquid-glass-azure w-full min-h-[46px] rounded-2xl text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Telegramga uyqu eslatmasi qo‘yish
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {sleepCycles.map((c, idx) => (
              <div
                key={c.cycles}
                className={`liquid-glass-subtle rounded-3xl p-5 space-y-2 ${
                  idx === 1 ? 'ring-2 ring-emerald-500' : ''
                }`}
              >
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  {c.cycles} ta sikl · {c.hours} soat
                </span>
                <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {c.time}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {idx === 0
                    ? 'To‘liq tiklanish (tavsiya)'
                    : idx === 1
                    ? 'Talaba uchun eng muvozanatli'
                    : 'Imtihon oldi qisqa uyqu'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EXAM PANIC RESCUE MODE */}
      {tab === 'panic' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 liquid-glass-subtle rounded-3xl space-y-4">
            <motion.div
              animate={
                breathingActive
                  ? {
                      scale: breathPhaseIdx === 0 ? 1.28 : breathPhaseIdx === 1 ? 1.28 : 0.88,
                      opacity: breathPhaseIdx === 1 ? 1 : 0.86,
                    }
                  : { scale: 1, opacity: 1 }
              }
              transition={{ duration: 3.6, ease: 'easeInOut' }}
              className="w-36 h-36 rounded-full bg-gradient-to-br from-sky-400 via-blue-500 to-emerald-500 flex flex-col items-center justify-center text-white shadow-xl text-center p-4"
            >
              <HeartPulse className="w-7 h-7 mb-1" />
              <span className="text-xs font-bold">{breathLabels[breathPhaseIdx]}</span>
            </motion.div>

            <button
              type="button"
              onClick={() => setBreathingActive((v) => !v)}
              className="min-h-[40px] px-4 rounded-xl bg-white/80 dark:bg-slate-900/70 text-xs font-semibold text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/10 cursor-pointer"
            >
              {breathingActive ? 'Nafas mashqini to‘xtatish' : 'Nafas mashqini yoqish'}
            </button>
          </div>

          <div className="lg:col-span-7 liquid-glass-subtle rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Imtihon oldi 20 daqiqalik tezkor reja
            </h3>
            {[
              '1. 5 daq: Faqat asosiy 5 ta formula va ta’rifni ko‘zdan kechiring',
              '2. 10 daq: Eng ko‘p tushadigan 3 ta misolni yechib oling',
              '3. 3 daq: Suv ichib ko‘zingizni yumib nafas ritmini rostlang',
              '4. 2 daq: Eng oson savoldan boshlashga o‘zingizni tayyorlang',
            ].map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setPanicChecks((p) => p.map((val, i) => (i === idx ? !val : val)))
                }
                className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-left text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-all ${
                  panicChecks[idx]
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/80 dark:bg-slate-900/65 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/10'
                }`}
              >
                <CheckSquare className="w-4 h-4 shrink-0" />
                <span>{item}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT TIME CAPSULE */}
      {tab === 'capsule' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 liquid-glass-subtle rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Hourglass className="w-5 h-5 text-amber-500" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Kelajakdagi O‘zingizga Xat (Vaqt Kapsulasi)
              </h3>
            </div>
            <textarea
              value={capsuleText}
              onChange={(e) => setCapsuleText(e.target.value)}
              rows={3}
              maxLength={280}
              placeholder="Masalan: Bugun qattiq tayyorlandim. Imtihondan 90+ ball olib chiqaman!"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Qachon qaytib kelsin?
              </span>
              {[1, 15, 60, 180, 720].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCapsuleMinutes(m)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-mono font-semibold cursor-pointer ${
                    capsuleMinutes === m
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/80 dark:bg-slate-900/65 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  {m >= 60 ? `${m / 60} soat` : `${m} daq`}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={sealingCapsule || !capsuleText.trim()}
              onClick={() => void handleSealCapsule()}
              className="pro-btn liquid-glass-azure min-h-[46px] px-5 py-2.5 rounded-2xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55"
            >
              <Send className="w-4 h-4" />
              {sealingCapsule ? 'Muhrlanmoqda...' : 'Kapsulani Muhrlash (+10 XP)'}
            </button>
          </div>

          <div className="lg:col-span-5 liquid-glass-subtle rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Muhrlangan kapsulalar ({sealedCapsules.length})
            </h3>
            {sealedCapsules.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                Yozilgan xat belgilangan vaqt o‘tgach 24/7 Telegram botingizga avtomatik yuboriladi.
              </p>
            ) : (
              <div className="space-y-2">
                {sealedCapsules.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 text-xs space-y-1"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">“{c.text}”</p>
                    <p className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                      ⏳ {c.minutes} daqiqadan so‘ng ochiladi
                    </p>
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
