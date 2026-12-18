import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, Bot, Sparkles } from 'lucide-react';

interface OnboardingTourModalProps {
  open: boolean;
  onFinish: () => void;
  onFocusStepTarget: (targetElementId: string, surfaceTarget?: 'web' | 'bot') => void;
  onJumpToSection?: (target: 'web' | 'bot' | 'link') => void;
}

interface TourStep {
  id: string;
  targetElementId: string;
  surfaceTarget: 'web' | 'bot';
  badgeLabel: string;
  title: string;
  description: string;
  actionLabel?: string;
  jumpTarget?: 'web' | 'bot' | 'link';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'student-card',
    targetElementId: 'hero-kpi-card',
    surfaceTarget: 'web',
    badgeLabel: 'Asosiy ko‘rsatkichlar',
    title: 'Talaba kartasi va jonli ko‘rsatkichlar',
    description:
      'Bugungi darslar soni, faol vazifalar, yaqin imtihonlar va GPA hamda XP reytingingiz shu yerda ko‘rinadi.',
  },
  {
    id: 'schedule-import',
    targetElementId: 'jadval-bolimi',
    surfaceTarget: 'web',
    badgeLabel: 'Aqlli Dars Jadvali',
    title: 'Rasm / PDF import va kunlik qo‘lda kiritish',
    description:
      'Yuqoridan jadval rasmi yoki PDF yuklang — darslar, kunlar, o‘qituvchi va uyga vazifalar avtomatik ajratiladi. Yoki kunni tanlab qo‘lda dars qo‘shing.',
  },
  {
    id: 'tasks-exams',
    targetElementId: 'vazifalar-bolimi',
    surfaceTarget: 'web',
    badgeLabel: 'Vazifa va Imtihon',
    title: 'Uyga vazifalar va imtihon eslatmalari',
    description:
      'Topshiriq va imtihonlarni kiriting — bitta bosish bilan Telegram botingizga eslatma yuboriladi va har bir bajarilgan vazifa XP ball beradi.',
  },
  {
    id: 'owl-pro',
    targetElementId: 'pro-boyqush-bolimi',
    surfaceTarget: 'web',
    badgeLabel: 'Boyqush AI & Pro',
    title: 'Yordamchi Boyqush va Pro vositalar',
    description:
      'AI Boyqushdan dars rejasi so‘rang, Pomodoro taymer, konspektlar, fleshkartalar va GPA maqsad kalkulyatoridan foydalaning.',
  },
  {
    id: 'telegram-guard',
    targetElementId: 'telegram-bot-bolimi',
    surfaceTarget: 'web',
    badgeLabel: '24/7 Bot Studio',
    title: 'Tezkor Bot, Viktorina, Admin va Audio/Video',
    description:
      'Profilingizni ulang — kimdir rasm, video, ovozli xabar, fayl, link yoki QR kod yuborsa, bot uning o‘zini ko‘rsatib xavfli bo‘lsa ogohlantiradi.',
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
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const getHeaderHeight = () => {
    const header = document.querySelector('header');
    return header ? Math.ceil(header.getBoundingClientRect().height) : 108;
  };

  const measureTarget = useCallback((elementId: string) => {
    const mobile = window.innerWidth < 640;
    setIsMobileViewport(mobile);

    const el = document.getElementById(elementId);
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const headerH = getHeaderHeight();
    const pad = mobile ? 6 : 8;
    const minTop = headerH + 6;
    const rawTop = r.top - pad;
    const clampedTop = Math.max(minTop, Math.min(rawTop, window.innerHeight - 280));
    const clampedLeft = Math.max(8, r.left - pad);
    const maxWidth = Math.min(window.innerWidth - 16, r.width + pad * 2);

    // Keep clear breathing room above the bottom mobile guide sheet so target is never hidden behind it
    const maxAllowedHeight = mobile
      ? Math.max(116, Math.min(245, window.innerHeight - clampedTop - 270))
      : Math.max(120, Math.min(window.innerHeight * 0.46, window.innerHeight - clampedTop - 32));

    const targetHeight = Math.max(108, Math.min(r.height + pad * 2, maxAllowedHeight));

    setRect({
      top: clampedTop,
      left: clampedLeft,
      width: Math.max(140, maxWidth),
      height: targetHeight,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const current = TOUR_STEPS[stepIndex];
    onFocusStepTarget(current.targetElementId, current.surfaceTarget);

    let rafId = 0;
    let stopRafAt = 0;

    const trackFrames = () => {
      measureTarget(current.targetElementId);
      if (performance.now() < stopRafAt) {
        rafId = requestAnimationFrame(trackFrames);
      }
    };

    const scrollToTarget = () => {
      const el = document.getElementById(current.targetElementId);
      if (el) {
        const headerH = getHeaderHeight();
        const r = el.getBoundingClientRect();
        const targetScrollY = Math.max(0, window.scrollY + r.top - headerH - 12);
        window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
      }
      stopRafAt = performance.now() + 850;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(trackFrames);
    };

    const t1 = setTimeout(scrollToTarget, 80);
    const onViewportChange = () => measureTarget(current.targetElementId);

    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange);

    let observer: ResizeObserver | null = null;
    const el = document.getElementById(current.targetElementId);
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onViewportChange);
      observer.observe(el);
    }

    return () => {
      clearTimeout(t1);
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onViewportChange);
      window.removeEventListener('resize', onViewportChange);
      observer?.disconnect();
    };
  }, [open, stepIndex, onFocusStepTarget, measureTarget]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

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

  // On desktop, avoid overlapping lower targets by moving sheet up; on mobile, target sits right under header so sheet stays pinned cleanly at bottom
  const placeSheetAtTop =
    !isMobileViewport && rect ? rect.top > window.innerHeight * 0.52 : false;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="open platforma bo‘limlari bo‘yicha tanishtiruv"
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
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          className="fixed rounded-[26px] border-2 border-blue-500 shadow-[0_0_0_9999px_rgba(15,23,42,0.56)] pointer-events-none"
        >
          {/* Floating Spotlight Pointer Badge */}
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-3.5 left-4 px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-semibold shadow-lg inline-flex items-center gap-1.5 border border-blue-400/50"
          >
            <Sparkles className="w-3 h-3" />
            <span>{step.badgeLabel}</span>
            <ArrowDown className="w-3 h-3" />
          </motion.div>
        </motion.div>
      ) : (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] pointer-events-none" />
      )}

      {/* Compact Guide Card Anchored Away from Highlighted Target */}
      <div
        className={`fixed inset-x-0 px-3 sm:px-6 flex justify-center pointer-events-none ${
          placeSheetAtTop ? 'top-4 sm:top-6' : 'bottom-3 sm:bottom-6'
        }`}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="pointer-events-auto w-full max-w-[430px] rounded-[26px] bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-slate-700/80 shadow-2xl p-4 sm:p-5 space-y-3 backdrop-blur-xl"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`body_${step.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                <span>
                  {stepIndex + 1} / {TOUR_STEPS.length}
                </span>
                <span className="font-sans font-semibold text-blue-600 dark:text-blue-400">
                  {step.badgeLabel}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {step.title}
              </h3>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.description}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Animated Step Indicator Dots */}
          <div className="flex items-center gap-1.5">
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
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="pro-btn px-3 min-h-[42px] rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Orqaga
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="pro-btn px-5 min-h-[42px] rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-slate-900/20 dark:shadow-blue-600/30 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isLast ? 'Boshlash' : 'Keyingi'}</span>
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
              {step.jumpTarget && onJumpToSection && (
                <button
                  type="button"
                  onClick={() => {
                    onFinish();
                    onJumpToSection(step.jumpTarget!);
                  }}
                  className="pro-btn px-3 min-h-[42px] rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  {step.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[38px] px-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer liquid-transition"
            >
              O‘tkazib yuborish
            </button>
          </div>

          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            @QadamTalabaBot · open
          </div>
        </motion.div>
      </div>
    </div>
  );
};
