import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Bot } from 'lucide-react';

export type AppPageId =
  | 'home'
  | 'schedule'
  | 'tasks'
  | 'quiz'
  | 'food'
  | 'grades'
  | 'pro'
  | 'bot';

export interface PageStat {
  label: string;
  value: string | number;
  hint?: string;
}

interface PageHeaderBannerProps {
  kicker: string;
  title: string;
  description: string;
  stats?: PageStat[];
  primaryAction?: {
    label: string;
    onClick: () => void;
    icon?: ReactNode;
  };
  onTryBot?: () => void;
  accentClass?: string;
}

export function PageHeaderBanner({
  kicker,
  title,
  description,
  stats = [],
  primaryAction,
  onTryBot,
  accentClass = 'from-blue-600/12 via-sky-500/8 to-transparent',
}: PageHeaderBannerProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`liquid-glass rounded-[32px] p-6 sm:p-10 bg-gradient-to-br ${accentClass} space-y-6`}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2.5 max-w-3xl">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">{kicker}</p>
          <h1
            className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.14]"
            style={{ textWrap: 'balance' }}
          >
            {title}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="pro-btn liquid-glass-azure inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold text-white min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </button>
          )}
          {onTryBot && (
            <button
              type="button"
              onClick={onTryBot}
              className="pro-btn liquid-glass-subtle inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/70 min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Botni sinab ko‘rish
            </button>
          )}
        </div>
      </div>

      {stats.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-slate-200/70 dark:border-white/10">
          {stats.map((st) => (
            <div key={st.label} className="space-y-0.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{st.label}</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {st.value}
              </p>
              {st.hint && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{st.hint}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </motion.section>
  );
}

export interface PageMetaItem {
  id: AppPageId;
  label: string;
  shortDesc: string;
}

export const APP_PAGES_ORDER: PageMetaItem[] = [
  { id: 'home', label: 'Bosh sahifa', shortDesc: 'Umumiy ko‘rinish va 3D Campus' },
  { id: 'schedule', label: 'Dars jadvali', shortDesc: 'Haftalik darslar va rasm/PDF import' },
  { id: 'tasks', label: 'Vazifalar', shortDesc: 'Uyga vazifalar va imtihon eslatmalari' },
  { id: 'quiz', label: 'Viktorina', shortDesc: 'Guruh/kanal va yakka bilim bellashuvi' },
  { id: 'food', label: 'Talaba Ovqat', shortDesc: 'Byudjet, 3D bozor va oshxona' },
  { id: 'grades', label: 'Baholar', shortDesc: 'GPA tahlili va peshqadamlar reytingi' },
  { id: 'pro', label: 'Boyqush & Pro', shortDesc: 'Pomodoro, ruletka va vositalar' },
  { id: 'bot', label: 'Telegram Bot', shortDesc: 'Botni saytda sinash va jonli ulash' },
];

interface PageNavFooterProps {
  currentPage: AppPageId;
  onNavigate: (page: AppPageId) => void;
}

export function PageNavFooter({ currentPage, onNavigate }: PageNavFooterProps) {
  const idx = APP_PAGES_ORDER.findIndex((p) => p.id === currentPage);
  const prev = idx > 0 ? APP_PAGES_ORDER[idx - 1] : null;
  const next = idx >= 0 && idx < APP_PAGES_ORDER.length - 1 ? APP_PAGES_ORDER[idx + 1] : null;

  return (
    <section className="pt-6 border-t border-slate-200/80 dark:border-white/10 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {prev ? (
          <button
            type="button"
            onClick={() => onNavigate(prev.id)}
            className="pro-kpi-card liquid-glass rounded-3xl p-5 text-left flex items-center gap-4 hover:border-blue-300 dark:hover:border-blue-500/40 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Oldingi sahifa
              </span>
              <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                {prev.label}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                {prev.shortDesc}
              </span>
            </span>
          </button>
        ) : (
          <div />
        )}

        {next ? (
          <button
            type="button"
            onClick={() => onNavigate(next.id)}
            className="pro-kpi-card liquid-glass rounded-3xl p-5 text-right flex items-center justify-end gap-4 hover:border-blue-300 dark:hover:border-blue-500/40 cursor-pointer"
          >
            <span className="min-w-0">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Keyingi sahifa
              </span>
              <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                {next.label}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                {next.shortDesc}
              </span>
            </span>
            <span className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        ) : (
          <div />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
        {APP_PAGES_ORDER.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              item.id === currentPage
                ? 'font-bold text-blue-700 dark:text-blue-300 underline underline-offset-4'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}
