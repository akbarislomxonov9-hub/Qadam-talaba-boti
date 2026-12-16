import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bot } from 'lucide-react';

interface OnboardingTourModalProps {
  open: boolean;
  onFinish: () => void;
  onFocusStepTarget: (
    targetElementId: string,
    surfaceTarget?: 'web' | 'bot' | 'mobile'
  ) => void;
  onJumpToSection?: (target: 'web' | 'bot' | 'mobile' | 'link') => void;
}

interface TourStep {
  id: string;
  targetElementId: string;
  surfaceTarget: 'web' | 'bot' | 'mobile';
  title: string;
  description: string;
  actionLabel?: string;
  jumpTarget?: 'web' | 'bot' | 'mobile' | 'link';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'student-card',
    targetElementId: 'hero-kpi-card',
    surfaceTarget: 'web',
    title: 'Talaba kartasi va ko‘rsatkichlar',
    description:
      'Bugungi darslar soni, faol vazifalar, yaqin imtihonlar va GPA ko‘rsatkichlaringiz shu yerda. Har bir bo‘limga qarab tezkor nazorat qilasiz.',
  },
  {
    id: 'schedule-import',
    targetElementId: 'jadval-bolimi',
    surfaceTarget: 'web',
    title: 'Dars jadvali va rasm / PDF import',
    description:
      'Darslarni qo‘lda qo‘shing yoki jadval rasmi / PDF hujjatini yuklang — Qadam barcha fan va vaqtlarni avtomatik joylab chiqadi.',
  },
  {
    id: 'tasks-exams',
    targetElementId: 'vazifalar-bolimi',
    surfaceTarget: 'web',
    title: 'Uyga vazifalar va imtihon eslatmalari',
    description:
      'Vazifa va imtihonlarni kiriting — bitta bosish bilan Telegram botingizga eslatma yuboriladi va bajarilgan vazifalar XP ball beradi.',
  },
  {
    id: 'owl-pro',
    targetElementId: 'pro-boyqush-bolimi',
    surfaceTarget: 'web',
    title: 'Yordamchi Boyqush va Pro Vositalar',
    description:
      'AI Boyqushdan dars reja va maslahat so‘rang, Pomodoro fokus taymeri, konspektlar, fleshkartalar hamda Telegram eslatmalardan foydalaning.',
  },
  {
    id: 'telegram-guard',
    targetElementId: 'telegram-bot-bolimi',
    surfaceTarget: 'web',
    title: '24/7 Bot va Profil Xavfsizligi',
    description:
      'Profilingizni ulang — kimdir rasm, video, audio, fayl, link yoki QR kod yuborsa, bot uning o‘zini ko‘rsatib, xavfli bo‘lsa «OCHMANG» deb ogohlantiradi.',
    actionLabel: 'Profilni ulash',
    jumpTarget: 'link',
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OnboardingTourModal: React.FC<OnboardingTourModalProps> = ({
  open,
  onFinish,
  onFocusStepTarget,
  onJumpToSection,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  const measureTarget = useCallback((elementId: string) => {
    const el = document.getElementById(elementId);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    const clampedTop = Math.max(8, r.top - pad);
    const clampedLeft = Math.max(8, r.left - pad);
    const maxWidth = Math.min(window.innerWidth - 16, r.width + pad * 2);
    const maxHeight = Math.min(window.innerHeight - 16, r.height + pad * 2);
    setRect({
      top: clampedTop,
      left: clampedLeft,
      width: Math.max(120, maxWidth),
      height: Math.max(80, Math.min(maxHeight, window.innerHeight * 0.48)),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const current = TOUR_STEPS[stepIndex];
    onFocusStepTarget(current.targetElementId, current.surfaceTarget);

    // Wait briefly for surface switch + smooth scroll, then measure live element rect
    const scrollAndMeasure = () => {
      const el = document.getElementById(current.targetElementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      measureTarget(current.targetElementId);
    };

    const t1 = setTimeout(scrollAndMeasure, 90);
    const t2 = setTimeout(() => measureTarget(current.targetElementId), 480);
    const t3 = setTimeout(() => measureTarget(current.targetElementId), 850);

    const onViewportChange = () => measureTarget(current.targetElementId);
    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('scroll', onViewportChange);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [open, stepIndex, onFocusStepTarget, measureTarget]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      setStepIndex(0);
      onFinish();
    } else {
      setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
    }
  };

  const handleSkip = () => {
    setStepIndex(0);
    onFinish();
  };

  // Position tooltip sheet cleanly in the opposite half of viewport so the spotlighted section stays clearly visible
  const placeSheetAtTop = rect ? rect.top > window.innerHeight * 0.52 : false;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Qadam Pro bo‘limlar bo‘yicha tanishtiruv"
    >
      {/* Interactive Spotlight Cutout Ring around the real DOM section */}
      {rect ? (
        <motion.div
          animate={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="fixed rounded-[28px] border-2 border-blue-500 shadow-[0_0_0_9999px_rgba(15,23,42,0.52)] pointer-events-none"
        />
      ) : (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] pointer-events-none" />
      )}

      {/* Compact Guide Card Anchored Away from Highlighted Target */}
      <div
        className={`fixed inset-x-0 px-3 sm:px-6 flex justify-center pointer-events-none ${
          placeSheetAtTop ? 'top-4 sm:top-6' : 'bottom-4 sm:bottom-6'
        }`}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="pointer-events-auto w-full max-w-[420px] rounded-[28px] bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-slate-700/80 shadow-2xl p-5 sm:p-6 space-y-4 backdrop-blur-xl"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`body_${step.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-2"
            >
              <div className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {stepIndex + 1} / {TOUR_STEPS.length}
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {step.title}
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.description}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Animated Step Indicator Dots */}
          <div className="flex items-center gap-1.5 pt-0.5">
            {TOUR_STEPS.map((item, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`${idx + 1}-qadamga o‘tish`}
                  className="py-1 cursor-pointer focus:outline-none"
                >
                  <motion.div
                    animate={{
                      width: active ? 22 : 7,
                      backgroundColor: active ? '#1d4ed8' : 'rgba(148, 163, 184, 0.45)',
                    }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="h-[7px] rounded-full"
                  />
                </button>
              );
            })}
          </div>

          {/* Primary Actions Row */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNext}
                className="pro-btn px-6 min-h-[44px] rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold shadow-lg shadow-slate-900/20 dark:shadow-blue-600/30 cursor-pointer"
              >
                {isLast ? 'Boshlash' : 'Keyingi'}
              </button>
              {step.jumpTarget && onJumpToSection && (
                <button
                  type="button"
                  onClick={() => {
                    onFinish();
                    onJumpToSection(step.jumpTarget!);
                  }}
                  className="pro-btn px-3.5 min-h-[44px] rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  {step.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[40px] px-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer liquid-transition"
            >
              O‘tkazib yuborish
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            @QadamTalabaBot
          </div>
        </motion.div>
      </div>
    </div>
  );
};
