import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Bot,
  Brain,
  Calendar,
  ChefHat,
  Database,
  GraduationCap,
  HelpCircle,
  Home,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  auth,
  createExamDoc,
  createGradeDoc,
  createHomeworkDoc,
  createScheduleDoc,
  deleteExamDoc,
  deleteGradeDoc,
  deleteHomeworkDoc,
  deleteScheduleDoc,
  fetchLeaderboard,
  fetchUserCollections,
  generateSafeId,
  loadUserProfile,
  markExamRemindedDoc,
  markHomeworkTelegramDoc,
  signOutUser,
  syncLeaderboardEntry,
  updateHomeworkStatusDoc,
  upsertUserProfile,
} from './lib/firebase';
import {
  COMMUNITY_LEADERBOARD_SEED,
  HERO_GLASS_IMAGE,
  PREMIUM_STICKERS,
  SAMPLE_EXAMS,
  SAMPLE_FLASHCARDS,
  SAMPLE_GRADES,
  SAMPLE_HOMEWORKS,
  SAMPLE_SCHEDULES,
  SAMPLE_STUDY_NOTES,
  STICKER_HOMEWORK_IMAGE,
  STICKER_TROPHY_IMAGE,
  STICKER_WELCOME_IMAGE,
} from './data/seedData';
import type {
  AppSurfaceMode,
  BotMessage,
  ExamItem,
  ExtractedHomeworkDraft,
  FlashcardItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
  StudyNoteItem,
  TelegramSessionUser,
} from './types/qadam';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ScheduleSection } from './components/ScheduleSection';
import { HomeworkAndExamsSection } from './components/HomeworkAndExamsSection';
import { GradesAndLeaderboardSection } from './components/GradesAndLeaderboardSection';
import { TelegramBotStudio } from './components/TelegramBotStudio';
import { TelegramAuthModal } from './components/TelegramAuthModal';
import { OwlAssistantPanel } from './components/OwlAssistantPanel';
import { ProToolsSection } from './components/ProToolsSection';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { QuizArenaSection } from './components/QuizArenaSection';
import { StudentFoodSection } from './components/StudentFoodSection';
import { ExtraordinaryStudentTools } from './components/ExtraordinaryStudentTools';
import {
  enqueueOfflineAction,
  flushOfflineOutbox,
  warmOfflineCache,
} from './lib/offlineSync';

function computeGpa(grades: GradeItem[]): number {
  if (grades.length === 0) return 4.6;
  let weightedSum = 0;
  let totalCredits = 0;
  for (const g of grades) {
    const pct = (g.score / g.maxScore) * 100;
    const gpa5 = Math.max(2.0, Math.min(5.0, (pct / 100) * 5));
    weightedSum += gpa5 * g.credits;
    totalCredits += g.credits;
  }
  return totalCredits > 0 ? Number((weightedSum / totalCredits).toFixed(2)) : 4.6;
}

export default function App() {
  const [surface, setSurface] = useState<AppSurfaceMode>('web');
  const [darkMode, setDarkMode] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [telegramToken, setTelegramToken] = useState<string | null>(null);
  const [telegramSession, setTelegramSession] = useState<TelegramSessionUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalPurpose, setAuthModalPurpose] = useState<'login' | 'link'>('login');
  const [activeNavId, setActiveNavId] = useState<
    'home' | 'schedule' | 'tasks' | 'quiz' | 'food' | 'grades' | 'pro' | 'bot'
  >('home');
  const [tourDeepDefault, setTourDeepDefault] = useState<boolean>(() => {
    try {
      return localStorage.getItem('open_tour_offer_deep_v1') === '1';
    } catch {
      return false;
    }
  });
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('qadam_onboarding_seen_v1');
    } catch {
      return true;
    }
  });

  const handleReachedEndStandardPrompt = useCallback(() => {
    setTourDeepDefault(true);
    try {
      localStorage.setItem('open_tour_offer_deep_v1', '1');
    } catch {
      // ignore storage error
    }
  }, []);

  const closeOnboardingTour = (modeCompleted?: 'standard' | 'deep') => {
    setTourOpen(false);
    if (modeCompleted === 'deep') {
      setTourDeepDefault(false);
      try {
        localStorage.removeItem('open_tour_offer_deep_v1');
      } catch {
        // ignore storage error
      }
    }
    try {
      localStorage.setItem('qadam_onboarding_seen_v1', '1');
    } catch {
      // ignore storage error
    }
  };

  const handleFocusTourTarget = useCallback(
    (targetId: string, surf?: 'web' | 'bot') => {
      setSurface(surf || 'web');
      if (surf === 'bot' || targetId === 'bot-full-studio-view') setActiveNavId('bot');
      else if (targetId === 'telegram-bot-bolimi') setActiveNavId('bot');
      else if (
        targetId === 'pro-boyqush-bolimi' ||
        targetId === 'owl-assistant-panel' ||
        targetId === 'pro-tools-panel'
      )
        setActiveNavId('pro');
      else if (targetId === 'viktorina-bolimi') setActiveNavId('quiz');
      else if (targetId === 'ovqat-bolimi') setActiveNavId('food');
      else if (targetId === 'reyting') setActiveNavId('grades');
      else if (targetId === 'vazifalar-bolimi') setActiveNavId('tasks');
      else if (
        targetId === 'jadval-bolimi' ||
        targetId === 'jadval-import-panel' ||
        targetId === 'jadval-kunlik-panel'
      )
        setActiveNavId('schedule');
      else setActiveNavId('home');
    },
    []
  );

  const [groupName, setGroupName] = useState<string>(() => {
    try {
      return localStorage.getItem('qadam_group_v1') || 'KI-214';
    } catch {
      return 'KI-214';
    }
  });
  const [telegramChatId, setTelegramChatId] = useState<string>(() => {
    try {
      return localStorage.getItem('qadam_tg_chat_v1') || '';
    } catch {
      return '';
    }
  });

  const [schedules, setSchedules] = useState<ScheduleItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_schedules_v1');
      if (saved) return JSON.parse(saved) as ScheduleItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_SCHEDULES;
  });
  const [homeworks, setHomeworks] = useState<HomeworkItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_homeworks_v1');
      if (saved) return JSON.parse(saved) as HomeworkItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_HOMEWORKS;
  });
  const [exams, setExams] = useState<ExamItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_exams_v1');
      if (saved) return JSON.parse(saved) as ExamItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_EXAMS;
  });
  const [grades, setGrades] = useState<GradeItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_grades_v1');
      if (saved) return JSON.parse(saved) as GradeItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_GRADES;
  });
  const [notes, setNotes] = useState<StudyNoteItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_notes_v1');
      if (saved) return JSON.parse(saved) as StudyNoteItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_STUDY_NOTES;
  });
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_flashcards_v1');
      if (saved) return JSON.parse(saved) as FlashcardItem[];
    } catch {
      // Ignore storage error
    }
    return SAMPLE_FLASHCARDS;
  });
  const [focusSessions, setFocusSessions] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('qadam_focus_v1');
      if (saved) return Number(saved) || 2;
    } catch {
      // Ignore storage error
    }
    return 2;
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(COMMUNITY_LEADERBOARD_SEED);

  const [bonusXp, setBonusXp] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('qadam_bonus_xp_v1');
      if (saved) return Number(saved) || 120;
    } catch {
      // Ignore storage error
    }
    return 120;
  });
  const [toast, setToast] = useState<string | null>(null);
  const [heroImageError, setHeroImageError] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [botMessages, setBotMessages] = useState<BotMessage[]>(() => {
    try {
      const saved = localStorage.getItem('qadam_bot_messages_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as BotMessage[];
      }
    } catch {
      // Ignore storage error
    }
    return [
      {
        id: 'init_bot_msg',
        sender: 'bot',
        command: '/start',
        title: 'Qadam Talaba Yordamchisi',
        text: 'Salom! Men Qadam botiman. /start tugmasini bosing — sizga premium stiker, rangli oynali menyu, profil ulash va link/QR/fayl xavfsizlik nazoratini yuboraman.',
        stickerPath: STICKER_WELCOME_IMAGE,
        buttons: [
          [
            { text: '📅 Dars jadvali', callbackData: 'menu_schedule', color: 'azure' },
            { text: '📚 Uyga vazifalar', callbackData: 'menu_homeworks', color: 'emerald' },
          ],
          [
            { text: '📝 Imtihon kunlari', callbackData: 'menu_exams', color: 'amber' },
            { text: '🏆 Peshqadamlar', callbackData: 'menu_leaderboard', color: 'cyan' },
          ],
          [
            { text: '🛡️ Xavfsizlik / QR / Link', callbackData: 'menu_security', color: 'rose' },
            { text: '🔗 Profilni ulash', callbackData: 'menu_profile_link', color: 'emerald' },
          ],
          [
            { text: '❓ Profil ulash nimaga kerak?', callbackData: 'menu_why_link', color: 'violet' },
          ],
          [
            { text: '🧠 Viktorina (+XP)', callbackData: 'menu_quiz', color: 'violet' },
            { text: '🎮 O‘yin (+XP)', callbackData: 'menu_game', color: 'cyan' },
          ],
          [{ text: 'open', webAppUrl: '/', color: 'azure' }],
        ],
        timestamp: '09:00',
      },
    ];
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Auto-open & authenticate with Telegram WebApp user when launched inside Telegram Mini App
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            ready?: () => void;
            expand?: () => void;
            initDataUnsafe?: {
              user?: {
                id?: number;
                username?: string;
                first_name?: string;
                last_name?: string;
              };
            };
          };
        };
      }
    ).Telegram?.WebApp;

    if (!tg) return;
    tg.ready?.();
    tg.expand?.();

    const tgUser = tg.initDataUnsafe?.user;
    if (!tgUser?.id) return;

    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim();
    const handle = tgUser.username ? `@${tgUser.username}` : `@tg_${tgUser.id}`;

    void fetch('/api/auth/telegram/instant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: handle,
        displayName: fullName || undefined,
        telegramId: String(tgUser.id),
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.token && data?.session) {
          setTelegramToken(data.token);
          setTelegramSession(data.session);
          setGroupName(data.session.groupName || 'KI-214');
          setTelegramChatId(String(tgUser.id));
        }
      })
      .catch(() => null);
  }, []);

  // Subscribe to real-time automatic incoming Telegram message alerts via SSE
  useEffect(() => {
    if (!telegramToken) return;
    const es = new EventSource(`/api/bot/events?token=${encodeURIComponent(telegramToken)}`);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload?.type === 'userbot_linked' && payload?.session) {
          setTelegramSession(payload.session);
          if (payload.session.groupName) setGroupName(payload.session.groupName);
          if (payload.session.telegramId) setTelegramChatId(String(payload.session.telegramId));
          showToast(
            `${payload.session.username} profili bot ichidan muvaffaqiyatli ulandi`
          );
        }
        if (payload?.post) {
          setBotMessages((prev) => [
            ...prev,
            {
              id: payload.post.id,
              sender: 'bot',
              command: payload.post.command || '/auto_guard',
              title: payload.post.title,
              text: payload.post.text,
              stickerPath: payload.post.stickerPath ? payload.post.stickerPath : undefined,
              mediaPreview: payload.mediaPreview || undefined,
              buttons: payload.post.buttons,
              securityReport: payload.report || undefined,
              senderGuard: payload.senderGuard,
              sentLive: payload.post.sentLive,
              timestamp: new Date().toLocaleTimeString('uz-UZ', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ]);
          showToast(`Yangi kelgan xabar botga tushdi: ${payload.senderGuard?.fullName || 'Telegram'}`);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };
    return () => {
      es.close();
    };
  }, [telegramToken, showToast]);

  // Warm offline asset cache & automatically sync queued offline actions when online
  useEffect(() => {
    void warmOfflineCache();
    const syncNow = () => {
      void flushOfflineOutbox().then(({ synced }) => {
        if (synced > 0) {
          showToast(`Internet tiklandi — ${synced} ta oflayn harakat Telegramga yuborildi`);
        }
      });
    };
    if (navigator.onLine) syncNow();
    window.addEventListener('online', syncNow);
    return () => window.removeEventListener('online', syncNow);
  }, [showToast]);

  // Persist complete workspace data locally so full app works seamlessly offline
  useEffect(() => {
    try {
      localStorage.setItem('qadam_schedules_v1', JSON.stringify(schedules));
      localStorage.setItem('qadam_homeworks_v1', JSON.stringify(homeworks));
      localStorage.setItem('qadam_exams_v1', JSON.stringify(exams));
      localStorage.setItem('qadam_grades_v1', JSON.stringify(grades));
      localStorage.setItem('qadam_notes_v1', JSON.stringify(notes));
      localStorage.setItem('qadam_flashcards_v1', JSON.stringify(flashcards));
      localStorage.setItem('qadam_focus_v1', String(focusSessions));
      localStorage.setItem('qadam_bonus_xp_v1', String(bonusXp));
      localStorage.setItem('qadam_group_v1', groupName);
      if (telegramChatId) localStorage.setItem('qadam_tg_chat_v1', telegramChatId);

      // Keep recent bot messages offline (omit oversized base64 media payloads to protect quota)
      const compactMsgs = botMessages.slice(-25).map((m) =>
        m.mediaPreview?.dataUrl && m.mediaPreview.dataUrl.length > 120_000
          ? { ...m, mediaPreview: { ...m.mediaPreview, dataUrl: '' } }
          : m
      );
      localStorage.setItem('qadam_bot_messages_v1', JSON.stringify(compactMsgs));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    schedules,
    homeworks,
    exams,
    grades,
    notes,
    flashcards,
    focusSessions,
    bonusXp,
    groupName,
    telegramChatId,
    botMessages,
  ]);

  // Load leaderboard publicly & user collections when authenticated
  useEffect(() => {
    if (!authReady) return;

    void fetchLeaderboard()
      .then((rows) => {
        if (rows.length > 0) {
          const merged = [...rows];
          for (const seed of COMMUNITY_LEADERBOARD_SEED) {
            if (!merged.some((r) => r.uid === seed.uid)) {
              merged.push(seed);
            }
          }
          setLeaderboard(merged);
        }
      })
      .catch(() => null);

    if (!user) return;

    setLoadingCloud(true);
    void (async () => {
      try {
        const profile = await loadUserProfile(user.uid);
        if (!profile) {
          await upsertUserProfile({
            uid: user.uid,
            displayName: user.displayName || 'Talaba',
            email: user.email || 'student@example.com',
            groupName: 'KI-214',
          });
        } else {
          setGroupName(profile.groupName || 'KI-214');
          setTelegramChatId(profile.telegramChatId || '');
        }

        const data = await fetchUserCollections(user.uid);
        setSchedules(data.schedules);
        setHomeworks(data.homeworks);
        setExams(data.exams);
        setGrades(data.grades);
      } finally {
        setLoadingCloud(false);
      }
    })();
  }, [authReady, user]);

  const studentName =
    telegramSession?.displayName || user?.displayName || 'Alisher Navoiy (Namuna)';
  const effectiveGroupName = telegramSession?.groupName || groupName;
  const currentUserId = telegramSession?.id || user?.uid || 'local_student';
  const completedCount = useMemo(
    () => homeworks.filter((h) => h.status === 'completed').length,
    [homeworks]
  );
  const currentGpa = useMemo(() => computeGpa(grades), [grades]);
  const currentXp = useMemo(
    () => 1280 + completedCount * 25 + grades.length * 15 + bonusXp,
    [completedCount, grades.length, bonusXp]
  );

  // Sync leaderboard when authenticated user stats change
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      void syncLeaderboardEntry({
        uid: user.uid,
        displayName: user.displayName || 'Talaba',
        groupName,
        xp: currentXp,
        gpa: currentGpa,
        completedHomeworks: completedCount,
        streakDays: 7,
        isPublic: true,
      }).catch(() => null);
    }, 1000);
    return () => clearTimeout(timer);
  }, [user, groupName, currentXp, currentGpa, completedCount]);

  const handleSeedCloudData = async () => {
    if (!user) return;
    setLoadingCloud(true);
    try {
      const schProms = SAMPLE_SCHEDULES.slice(0, 5).map((s) => {
        const id = generateSafeId('sch');
        const item: ScheduleItem = { ...s, id, ownerId: user.uid };
        return createScheduleDoc(item).then(() => item);
      });
      const hwProms = SAMPLE_HOMEWORKS.map((h) => {
        const id = generateSafeId('hw');
        const item: HomeworkItem = { ...h, id, ownerId: user.uid };
        return createHomeworkDoc(item).then(() => item);
      });
      const exProms = SAMPLE_EXAMS.slice(0, 2).map((ex) => {
        const id = generateSafeId('ex');
        const item: ExamItem = { ...ex, id, ownerId: user.uid };
        return createExamDoc(item).then(() => item);
      });
      const grProms = SAMPLE_GRADES.slice(0, 3).map((gr) => {
        const id = generateSafeId('gr');
        const item: GradeItem = { ...gr, id, ownerId: user.uid };
        return createGradeDoc(item).then(() => item);
      });

      const [newS, newH, newE, newG] = await Promise.all([
        Promise.all(schProms),
        Promise.all(hwProms),
        Promise.all(exProms),
        Promise.all(grProms),
      ]);
      setSchedules((prev) => [...prev, ...newS]);
      setHomeworks((prev) => [...prev, ...newH]);
      setExams((prev) => [...prev, ...newE]);
      setGrades((prev) => [...prev, ...newG]);
      showToast('Namuna dars jadvali va vazifalar bulutga saqlandi');
    } finally {
      setLoadingCloud(false);
    }
  };

  // CRUD Handlers
  const handleAddSchedule = async (
    item: Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const newItem: ScheduleItem = {
      ...item,
      id: generateSafeId('sch'),
      ownerId: currentUserId,
    };
    setSchedules((prev) => [...prev, newItem]);
    if (user) await createScheduleDoc(newItem);
    showToast(`${newItem.subject} darsi qo‘shildi`);
  };

  const handleImportSchedules = async (
    items: Array<Omit<ScheduleItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const newItems: ScheduleItem[] = items.map((item) => ({
      ...item,
      id: generateSafeId('sch'),
      ownerId: currentUserId,
    }));
    setSchedules((prev) => [...prev, ...newItems]);
    if (user) {
      await Promise.all(newItems.map((it) => createScheduleDoc(it)));
    }
    showToast(`${newItems.length} ta dars jadvalga qo‘shildi`);
  };

  const handleImportHomeworks = async (items: ExtractedHomeworkDraft[]) => {
    if (items.length === 0) return;
    const newItems: HomeworkItem[] = items.map((item) => ({
      id: generateSafeId('hw'),
      ownerId: currentUserId,
      subject: item.subject,
      title: item.title,
      description: item.description,
      dueDate: item.dueDate,
      priority: item.priority,
      status: 'pending',
      sentToTelegram: false,
    }));
    setHomeworks((prev) => [...prev, ...newItems]);
    if (user) {
      await Promise.all(newItems.map((it) => createHomeworkDoc(it)));
    }
    showToast(`${newItems.length} ta uyga vazifa avtomatik qo‘shildi`);
  };

  const handleDeleteSchedule = async (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    if (user) await deleteScheduleDoc(id);
  };

  const handleAddHomework = async (
    item: Omit<HomeworkItem, 'id' | 'ownerId' | 'status' | 'sentToTelegram' | 'createdAt' | 'updatedAt'>
  ) => {
    const newItem: HomeworkItem = {
      ...item,
      id: generateSafeId('hw'),
      ownerId: currentUserId,
      status: 'pending',
      sentToTelegram: false,
    };
    setHomeworks((prev) => [...prev, newItem]);
    if (user) await createHomeworkDoc(newItem);
    showToast('Yangi uyga vazifa qo‘shildi');
  };

  const handleToggleHomework = async (hw: HomeworkItem) => {
    const nextStatus = hw.status === 'completed' ? 'pending' : 'completed';
    setHomeworks((prev) =>
      prev.map((h) => (h.id === hw.id ? { ...h, status: nextStatus } : h))
    );
    if (user) await updateHomeworkStatusDoc(hw.id, nextStatus);
    if (nextStatus === 'completed') {
      showToast('Vazifa bajarildi · +25 XP');
    }
  };

  const handleDeleteHomework = async (id: string) => {
    setHomeworks((prev) => prev.filter((h) => h.id !== id));
    if (user) await deleteHomeworkDoc(id);
  };

  const handleSendHomeworkToTelegram = async (hw: HomeworkItem) => {
    const body = {
      subject: hw.subject,
      title: hw.title,
      description: hw.description,
      dueDate: hw.dueDate,
      priority: hw.priority,
      chatId: telegramChatId.trim() || undefined,
    };

    const appendLocalHomeworkMsg = (sentLive: boolean, id?: string, title?: string, text?: string, stickerPath?: string, buttons?: BotMessage['buttons']) => {
      setBotMessages((prev) => [
        ...prev,
        {
          id: id || `hw_off_${Date.now()}`,
          sender: 'bot',
          command: '/vazifalar',
          title: title || `Uyga Vazifa: ${hw.subject}`,
          text:
            text ||
            `Topshiriq: ${hw.title}\nMuddat: ${hw.dueDate} · Muhimlik: ${hw.priority}${
              sentLive ? '' : '\n\n(Oflayn navbatga olindi — internet ulanganda Telegramga yuboriladi)'
            }`,
          stickerPath: stickerPath || STICKER_HOMEWORK_IMAGE,
          buttons,
          sentLive,
          timestamp: new Date().toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setHomeworks((prev) =>
        prev.map((h) => (h.id === hw.id ? { ...h, sentToTelegram: true } : h))
      );
      if (user && navigator.onLine) {
        void markHomeworkTelegramDoc(hw.id).catch(() => null);
      }
      setBonusXp((x) => x + 10);
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('offline');
      }
      const res = await fetch('/api/bot/send-homework', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data?.post) {
        appendLocalHomeworkMsg(
          Boolean(data.post.sentLive),
          data.post.id,
          data.post.title,
          data.post.text,
          data.post.stickerPath,
          data.post.buttons
        );
        showToast('Uyga vazifa stiker bilan Telegram botga yuborildi · +10 XP');
        return;
      }
    } catch {
      // Fallback to offline queue
    }

    enqueueOfflineAction({
      endpoint: '/api/bot/send-homework',
      body,
      label: `Uyga vazifa: ${hw.subject}`,
    });
    appendLocalHomeworkMsg(false);
    showToast('Oflayn saqlandi — internet ulanganda Telegramga yuboriladi · +10 XP');
  };

  const handleAddExam = async (
    item: Omit<ExamItem, 'id' | 'ownerId' | 'remindedOnTelegram' | 'createdAt' | 'updatedAt'>
  ) => {
    const newItem: ExamItem = {
      ...item,
      id: generateSafeId('ex'),
      ownerId: currentUserId,
      remindedOnTelegram: false,
    };
    setExams((prev) => [...prev, newItem]);
    if (user) await createExamDoc(newItem);
    showToast('Imtihon kuni jadvalga kiritildi');
  };

  const handleDeleteExam = async (id: string) => {
    setExams((prev) => prev.filter((e) => e.id !== id));
    if (user) await deleteExamDoc(id);
  };

  const handleSendExamToTelegram = async (ex: ExamItem) => {
    const body = {
      subject: ex.subject,
      examDate: ex.examDate,
      examTime: ex.examTime,
      room: ex.room,
      format: ex.format,
      chatId: telegramChatId.trim() || undefined,
    };

    const appendLocalExamMsg = (sentLive: boolean, id?: string, title?: string, text?: string, stickerPath?: string, buttons?: BotMessage['buttons']) => {
      setBotMessages((prev) => [
        ...prev,
        {
          id: id || `ex_off_${Date.now()}`,
          sender: 'bot',
          command: '/imtihonlar',
          title: title || `Imtihon Eslatmasi: ${ex.subject}`,
          text:
            text ||
            `Sana: ${ex.examDate} · Soat: ${ex.examTime}\nAuditoriya: ${ex.room} · Format: ${ex.format}${
              sentLive ? '' : '\n\n(Oflayn navbatga olindi — internet ulanganda Telegramga yuboriladi)'
            }`,
          stickerPath: stickerPath || STICKER_TROPHY_IMAGE,
          buttons,
          sentLive,
          timestamp: new Date().toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setExams((prev) =>
        prev.map((item) =>
          item.id === ex.id ? { ...item, remindedOnTelegram: true } : item
        )
      );
      if (user && navigator.onLine) {
        void markExamRemindedDoc(ex.id).catch(() => null);
      }
      setBonusXp((x) => x + 10);
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('offline');
      }
      const res = await fetch('/api/bot/send-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data?.post) {
        appendLocalExamMsg(
          Boolean(data.post.sentLive),
          data.post.id,
          data.post.title,
          data.post.text,
          data.post.stickerPath,
          data.post.buttons
        );
        showToast('Imtihon eslatmasi Telegram botga yuborildi · +10 XP');
        return;
      }
    } catch {
      // Fallback to offline queue
    }

    enqueueOfflineAction({
      endpoint: '/api/bot/send-exam',
      body,
      label: `Imtihon: ${ex.subject}`,
    });
    appendLocalExamMsg(false);
    showToast('Oflayn saqlandi — internet ulanganda Telegramga yuboriladi · +10 XP');
  };

  const handleAddGrade = async (
    item: Omit<GradeItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const newItem: GradeItem = {
      ...item,
      id: generateSafeId('gr'),
      ownerId: currentUserId,
    };
    setGrades((prev) => [...prev, newItem]);
    if (user) await createGradeDoc(newItem);
    showToast('Yangi baho qo‘shildi');
  };

  const handleDeleteGrade = async (id: string) => {
    setGrades((prev) => prev.filter((g) => g.id !== id));
    if (user) await deleteGradeDoc(id);
  };

  const handleAddNote = (note: Omit<StudyNoteItem, 'id' | 'updatedAt'>) => {
    const newNote: StudyNoteItem = {
      ...note,
      id: generateSafeId('note'),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setNotes((prev) => [newNote, ...prev]);
    setBonusXp((x) => x + 5);
    showToast('Konspekt saqlandi · +5 XP');
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleAddFlashcard = (card: Omit<FlashcardItem, 'id' | 'mastered'>) => {
    const newCard: FlashcardItem = {
      ...card,
      id: generateSafeId('fc'),
      mastered: false,
    };
    setFlashcards((prev) => [newCard, ...prev]);
    showToast('Yangi fleshkarta qo‘shildi');
  };

  const handleToggleFlashcardMastered = (id: string) => {
    setFlashcards((prev) =>
      prev.map((fc) => (fc.id === id ? { ...fc, mastered: !fc.mastered } : fc))
    );
  };

  const handleDeleteFlashcard = (id: string) => {
    setFlashcards((prev) => prev.filter((fc) => fc.id !== id));
  };

  const handleCompleteFocusSession = () => {
    setFocusSessions((c) => c + 1);
    setBonusXp((x) => x + 15);
    showToast('Fokus sessiya yakunlandi · +15 XP');
  };

  const handleSendStickerToTelegram = async (stickerKey: string) => {
    const matched = PREMIUM_STICKERS.find((s) => s.key === stickerKey);
    const body = {
      stickerKey,
      chatId: telegramChatId.trim() || undefined,
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('offline');
      }
      const res = await fetch('/api/bot/send-sticker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data?.post) {
        setBotMessages((prev) => [
          ...prev,
          {
            id: data.post.id,
            sender: 'bot',
            command: '/stikerlar',
            title: data.post.title,
            text: data.post.text,
            stickerPath: data.post.stickerPath || matched?.src,
            buttons: data.post.buttons,
            sentLive: data.post.sentLive,
            timestamp: new Date().toLocaleTimeString('uz-UZ', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      }
      showToast(
        data?.sentLive
          ? `${matched?.label || 'Premium'} stikeri Telegram botga yuborildi`
          : `${matched?.label || 'Premium'} stikeri bot oynasiga joylandi`
      );
      return;
    } catch {
      enqueueOfflineAction({
        endpoint: '/api/bot/send-sticker',
        body,
        label: `Stiker: ${matched?.label || stickerKey}`,
      });
      setBotMessages((prev) => [
        ...prev,
        {
          id: `st_off_${Date.now()}_${stickerKey}`,
          sender: 'bot',
          command: '/stikerlar',
          title: `Premium Stiker · ${matched?.label || 'Qadam'}`,
          text: `${matched?.label || 'Premium'} stikeri oflayn oynaga qo‘shildi (internet ulanganda Telegramga ham yuboriladi).`,
          stickerPath: matched?.src || STICKER_WELCOME_IMAGE,
          sentLive: false,
          timestamp: new Date().toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      showToast(`${matched?.label || 'Premium'} stikeri oflayn oynaga joylandi`);
    }
  };

  const openAuthModal = (purpose: 'login' | 'link') => {
    setAuthModalPurpose(purpose);
    setAuthModalOpen(true);
  };

  const handleAuthAction = async () => {
    if (telegramSession || user) {
      if (telegramToken) {
        await fetch('/api/userbot/disconnect', {
          method: 'POST',
          headers: { Authorization: `Bearer ${telegramToken}` },
        }).catch(() => null);
      }
      setTelegramToken(null);
      setTelegramSession(null);
      if (user) {
        await signOutUser();
        setSchedules(SAMPLE_SCHEDULES);
        setHomeworks(SAMPLE_HOMEWORKS);
        setExams(SAMPLE_EXAMS);
        setGrades(SAMPLE_GRADES);
      }
      showToast('Hisobdan chiqildi');
    } else {
      openAuthModal('login');
    }
  };

  const handleTelegramAuthenticated = (token: string, session: TelegramSessionUser) => {
    setTelegramToken(token);
    setTelegramSession(session);
    setGroupName(session.groupName);
    if (session.telegramId && /^-?\d{5,20}$/.test(session.telegramId)) {
      setTelegramChatId(session.telegramId);
    }
    if (user) {
      void upsertUserProfile({
        uid: user.uid,
        displayName: session.displayName || user.displayName || 'Talaba',
        email: user.email || 'student@example.com',
        groupName: session.groupName,
        telegramUsername: session.username,
        telegramChatId: session.telegramId || telegramChatId,
      }).catch(() => null);
    }
    showToast(
      session.profileLinked
        ? `${session.username} profili muvaffaqiyatli ulandi`
        : `${session.username} orqali muvaffaqiyatli kirdingiz`
    );
  };

  const pendingHomeworkCount = homeworks.filter((h) => h.status === 'pending').length;

  const handleProNavSelect = (
    id: 'home' | 'schedule' | 'tasks' | 'quiz' | 'food' | 'grades' | 'pro' | 'bot'
  ) => {
    setActiveNavId(id);
    if (id === 'bot') {
      setSurface('bot');
      return;
    }
    setSurface('web');
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const anchorMap: Record<string, string> = {
      schedule: 'jadval-bolimi',
      tasks: 'vazifalar-bolimi',
      quiz: 'viktorina-bolimi',
      food: 'ovqat-bolimi',
      grades: 'reyting',
      pro: 'pro-boyqush-bolimi',
    };
    const targetId = anchorMap[id];
    if (targetId) {
      setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  return (
    <div className="min-h-screen liquid-canvas text-slate-900 dark:text-slate-100 relative overflow-x-clip">
      {/* Subtle Ambient Floating Glass Orbs (Living Background) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="animate-orb-drift absolute -top-24 -left-20 w-[340px] h-[340px] rounded-full bg-sky-300/25 dark:bg-blue-600/15 blur-3xl" />
        <div
          className="animate-orb-drift absolute top-[38%] -right-24 w-[320px] h-[320px] rounded-full bg-indigo-300/20 dark:bg-cyan-500/10 blur-3xl"
          style={{ animationDelay: '-6s' }}
        />
      </div>

      {/* Pro Sky Header + Smooth Sliding Pill Tab Bar */}
      <header id="header-nav-strip" className="sticky top-0 z-30 pro-header-sky border-b border-white/70 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-3 pb-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            {/* Brand Wordmark + Square Pro Icon */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                handleProNavSelect('home');
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
            >
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-500/30 border border-yellow-200/60 pro-btn">
                <svg viewBox="0 0 512 512" className="w-6 h-6" fill="none" aria-hidden="true">
                  <path
                    d="M164 148C144 108 164 92 200 124C218 117 236 113 256 113C276 113 294 117 312 124C348 92 368 108 348 148C374 176 386 216 384 264C381 344 330 398 256 414C182 398 131 344 128 264C126 216 138 176 164 148Z"
                    fill="#FFFFFF"
                  />
                  <circle cx="204" cy="216" r="40" fill="#B45309" />
                  <circle cx="308" cy="216" r="40" fill="#B45309" />
                  <circle cx="204" cy="216" r="24" fill="#FFFFFF" />
                  <circle cx="308" cy="216" r="24" fill="#FFFFFF" />
                  <circle cx="207" cy="218" r="13" fill="#78350F" />
                  <circle cx="305" cy="218" r="13" fill="#78350F" />
                  <circle cx="214" cy="208" r="5" fill="#FFFFFF" />
                  <circle cx="312" cy="208" r="5" fill="#FFFFFF" />
                  <path d="M256 234L238 262L256 286L274 262Z" fill="#D97706" />
                </svg>
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-lg font-bold tracking-tight lowercase text-slate-900 dark:text-white">
                  open
                </span>
                <span className="text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
                  Talaba Ekotizimi
                </span>
              </span>
            </a>

            {/* Primary Auth CTA */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/70 min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span className="hidden sm:inline">
                  {tourDeepDefault ? 'Yana bosing · Chuqur' : 'Qo‘llanma'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleAuthAction()}
                className="pro-btn liquid-glass-azure inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-semibold text-white min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {telegramSession || user ? (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    {telegramSession ? `${telegramSession.username} · Chiqish` : 'Chiqish'}
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5" />
                    Telegram bilan kirish
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Sliding Pro Tab Strip (AvtoPrava-style white pill + smooth bottom blue underline) */}
          <nav
            className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            aria-label="Asosiy Pro navigatsiya"
          >
            {(
              [
                ['home', 'Bosh sahifa', Home],
                ['schedule', 'Dars jadvali', Calendar],
                ['tasks', 'Vazifalar', BookOpen],
                ['quiz', 'Viktorina', Trophy],
                ['food', 'Talaba Ovqat', ChefHat],
                ['grades', 'Baholar', GraduationCap],
                ['pro', 'Boyqush & Pro', Sparkles],
                ['bot', 'Telegram Bot', Bot],
              ] as const
            ).map(([id, label, Icon]) => {
              const active =
                (surface === 'bot' && id === 'bot') ||
                (surface === 'web' && activeNavId === id);

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleProNavSelect(id)}
                  className={`relative px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer liquid-transition ${
                    active
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="proNavPillBg"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white dark:bg-slate-800/95 shadow-sm border border-blue-200/70 dark:border-blue-500/30"
                    />
                  )}
                  {active && (
                    <motion.span
                      layoutId="proNavUnderline"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      className="absolute left-3 right-3 -bottom-0.5 h-[3px] rounded-full bg-blue-600 dark:bg-blue-400"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-10 pb-24">
        {/* Workspace Toolbar (Account Info + Link + Theme toggle + PWA Install + Seed) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {telegramSession ? (
              <span>
                Hisob:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {telegramSession.displayName}
                </strong>{' '}
                · {telegramSession.username} · {effectiveGroupName} ·{' '}
                {telegramSession.profileLinked ? 'Profil ulangan' : '6/8 kod bilan kirilgan'}
                {telegramToken ? ' · Faol sessiya' : ''}
              </span>
            ) : user ? (
              <span>
                Hisob: <strong className="text-slate-900 dark:text-white">{user.displayName}</strong> ·{' '}
                {effectiveGroupName} · Bulut sinxronizatsiyasi yoqilgan
              </span>
            ) : (
              <span>
                Namuna rejim · Telegram username va 6/8 xonali kod bilan kirib profilingizni ulang
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {!telegramSession?.profileLinked && (
              <button
                type="button"
                onClick={() => openAuthModal('link')}
                className="pro-btn liquid-btn-emerald inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Profilni ulash
              </button>
            )}
            {user && schedules.length === 0 && !loadingCloud && (
              <button
                type="button"
                onClick={() => void handleSeedCloudData()}
                className="pro-btn liquid-glass-subtle inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold text-blue-700 dark:text-blue-300 min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                Namuna jadvalni yuklash
              </button>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="pro-btn liquid-glass-subtle min-h-[40px] min-w-[40px] px-3 rounded-2xl flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label={darkMode ? 'Yorug‘ rejim' : 'Tungi rejim'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* SMOOTH ANIMATED SURFACE SWITCHER */}
        <AnimatePresence mode="wait">
          {/* WEB PLATFORM VIEW */}
          {surface === 'web' && (
            <motion.div
              key="surface_web"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-12"
            >
              {/* Hero 2-Column Split + Full-Width 4-Col KPI Strip Below */}
              <section className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7 liquid-glass rounded-[32px] p-6 sm:p-10 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                        Talabalar jadvali · Telegram Bot · Mobil PWA · Reyting
                      </p>
                      <h1
                        className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1]"
                        style={{ textWrap: 'balance' }}
                      >
                        Dars jadvali, vazifalar va imtihonlar bitta shisha ekotizimda
                      </h1>
                      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                        Darslaringizni rejalashtiring, uyga vazifa va imtihon eslatmalarini stikerlar bilan Telegram botingizga yuboring hamda baholaringiz orqali peshqadamlar jadvalida yetakchiga aylaning.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <motion.button
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => handleProNavSelect('bot')}
                        className="pro-btn liquid-glass-azure inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold text-white min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Bot className="w-4 h-4" />
                        Telegram Bot (/start)
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => handleProNavSelect('schedule')}
                        className="pro-btn liquid-glass-subtle inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/70 min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Dars jadvali &amp; Rasm import
                      </motion.button>
                    </div>
                  </div>

                  <motion.div
                    whileHover={{ scale: 1.01 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                    className="lg:col-span-5 relative rounded-[32px] overflow-hidden liquid-glass min-h-[280px]"
                  >
                    {!heroImageError ? (
                      <img
                        src={HERO_GLASS_IMAGE}
                        alt="Foydali Boyqush o‘qituvchi dars jadvali va shaffof kitoblarni ko‘rsatmoqda"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImageError(true)}
                        className="w-full h-full lg:h-full object-cover object-center animate-soft-breath"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-sky-200 via-blue-300 to-indigo-400 dark:from-slate-800 dark:to-blue-950" />
                    )}

                    {/* Animated Moving Liquid Glass Floating Widgets */}
                    <div className="pointer-events-none absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2 z-10">
                      <motion.div
                        animate={{ y: [0, -6, 0], rotate: [0, -1, 0] }}
                        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                        className="px-3 py-1.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-md border border-white/80 dark:border-white/15 shadow-lg inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-white"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        24/7 Tezkor Bot
                      </motion.div>
                      <motion.div
                        animate={{ y: [0, 6, 0], x: [0, -4, 0] }}
                        transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                        className="px-3 py-1.5 rounded-2xl bg-blue-600/90 text-white backdrop-blur-md border border-blue-400/50 shadow-lg inline-flex items-center gap-1.5 text-[11px] font-semibold"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        Viktorina · O‘yin +XP
                      </motion.div>
                    </div>

                    <motion.div
                      animate={{ x: [0, 6, 0], y: [0, -4, 0] }}
                      transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                      className="pointer-events-none absolute right-4 bottom-24 z-10 px-3 py-1.5 rounded-2xl bg-emerald-600/90 text-white backdrop-blur-md border border-emerald-400/40 shadow-lg inline-flex items-center gap-1.5 text-[11px] font-semibold"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Audio · Video · QR Guard
                    </motion.div>

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-6 text-white">
                      <p className="text-xs font-mono text-sky-200">
                        open · iOS 18 Liquid Glass · Sinxronlangan muhit
                      </p>
                      <p className="text-lg font-semibold mt-1">
                        Aqlli Jadval, Yordamchi Boyqush va 24/7 Tezkor Telegram Bot
                      </p>
                    </div>
                  </motion.div>
                </div>

                {/* 4-Column Full-Width KPI Strip Below Hero */}
                <div id="hero-kpi-card" className="grid grid-cols-2 lg:grid-cols-4 gap-4 scroll-mt-28">
                  {[
                    {
                      label: 'Haftalik darslar',
                      value: schedules.length,
                      sub: '6 kunlik jadval',
                      accent: false,
                    },
                    {
                      label: 'Faol vazifalar',
                      value: pendingHomeworkCount,
                      sub: `${completedCount} ta bajarildi`,
                      accent: false,
                    },
                    {
                      label: 'Yaqin imtihonlar',
                      value: exams.length,
                      sub: 'Telegram eslatma tayyor',
                      accent: false,
                    },
                    {
                      label: 'GPA va Reyting',
                      value: currentGpa.toFixed(2),
                      sub: `${currentXp} XP ball`,
                      accent: true,
                    },
                  ].map((kpi) => (
                    <motion.div
                      key={kpi.label}
                      whileHover={{ y: -3 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                      className="liquid-glass rounded-3xl p-5 space-y-1 cursor-default"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {kpi.value}
                      </p>
                      <p
                        className={`text-xs ${
                          kpi.accent
                            ? 'text-blue-600 dark:text-blue-400 font-mono tabular-nums font-medium'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {kpi.sub}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </section>

              {/* Timetable + Homework & Exams */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <div id="jadval-bolimi" className="xl:col-span-6 scroll-mt-28">
                  <ScheduleSection
                    schedules={schedules}
                    onAddSchedule={handleAddSchedule}
                    onImportSchedules={handleImportSchedules}
                    onImportHomeworks={handleImportHomeworks}
                    onDeleteSchedule={handleDeleteSchedule}
                  />
                </div>
                <div id="vazifalar-bolimi" className="xl:col-span-6 scroll-mt-28">
                  <HomeworkAndExamsSection
                    homeworks={homeworks}
                    exams={exams}
                    onAddHomework={handleAddHomework}
                    onToggleHomework={handleToggleHomework}
                    onDeleteHomework={handleDeleteHomework}
                    onSendHomeworkToTelegram={handleSendHomeworkToTelegram}
                    onAddExam={handleAddExam}
                    onDeleteExam={handleDeleteExam}
                    onSendExamToTelegram={handleSendExamToTelegram}
                  />
                </div>
              </div>

              {/* Grades & Leaderboard */}
              <div id="reyting" className="scroll-mt-28">
                <GradesAndLeaderboardSection
                  grades={grades}
                  leaderboard={leaderboard}
                  currentUserId={currentUserId}
                  currentUserName={studentName}
                  currentUserGroup={effectiveGroupName}
                  currentXp={currentXp}
                  currentGpa={currentGpa}
                  completedHomeworksCount={completedCount}
                  onAddGrade={handleAddGrade}
                  onDeleteGrade={handleDeleteGrade}
                />
              </div>

              {/* Pro Vositalar va Yordamchi Boyqush */}
              <section id="pro-boyqush-bolimi" className="space-y-4 scroll-mt-28">
                <div>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    Pro Vositalar va Yordamchi Boyqush
                  </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  AI Yordamchi Boyqush bilan tayyorlaning, Pomodoro taymer, konspektlar, fleshkartalar va GPA maqsad kalkulyatoridan foydalaning
                </p>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <div id="owl-assistant-panel" className="xl:col-span-5 scroll-mt-28">
                  <OwlAssistantPanel
                    studentName={studentName}
                    studentGroup={effectiveGroupName}
                    currentGpa={currentGpa}
                    currentXp={currentXp}
                    schedules={schedules}
                    homeworks={homeworks}
                    exams={exams}
                    grades={grades}
                  />
                </div>
                <div id="pro-tools-panel" className="xl:col-span-7 scroll-mt-28">
                  <ProToolsSection
                    notes={notes}
                    flashcards={flashcards}
                    currentGpa={currentGpa}
                    focusSessions={focusSessions}
                    onAddNote={handleAddNote}
                    onDeleteNote={handleDeleteNote}
                    onAddFlashcard={handleAddFlashcard}
                    onToggleFlashcardMastered={handleToggleFlashcardMastered}
                    onDeleteFlashcard={handleDeleteFlashcard}
                    onCompleteFocusSession={handleCompleteFocusSession}
                  />
                </div>
              </div>
            </section>

            {/* Viktorina Arenasi (Kanal / Guruh / Creator / Circular Timer) */}
            <QuizArenaSection
              studentName={studentName}
              telegramChatId={telegramChatId}
              onChangeTelegramChatId={setTelegramChatId}
              onEarnXp={(pts, msg) => {
                setBonusXp((x) => x + pts);
                showToast(`${msg} · +${pts} XP`);
              }}
              onDispatchMessageToBotChat={({ title, text }) => {
                setBotMessages((prev) => [
                  ...prev,
                  {
                    id: `qz_res_${Date.now()}`,
                    sender: 'bot',
                    command: '/viktorina',
                    title,
                    text,
                    stickerPath: STICKER_TROPHY_IMAGE,
                    sentLive: true,
                    timestamp: new Date().toLocaleTimeString('uz-UZ', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  },
                ]);
                showToast('Viktorina natijalari Telegram guruh/kanalga yuborildi');
              }}
            />

            {/* Talaba Ovqat & Jonli Oshxona Studiyasi */}
            <StudentFoodSection
              telegramChatId={telegramChatId}
              onEarnXp={(pts, msg) => {
                setBonusXp((x) => x + pts);
                showToast(`${msg} · +${pts} XP`);
              }}
              onRecipeSentToBot={(title, text, sentLive) => {
                setBotMessages((prev) => [
                  ...prev,
                  {
                    id: `food_ui_${Date.now()}`,
                    sender: 'bot',
                    command: '/ovqat',
                    title: `🍽️ ${title}`,
                    text,
                    stickerPath: STICKER_WELCOME_IMAGE,
                    sentLive,
                    timestamp: new Date().toLocaleTimeString('uz-UZ', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  },
                ]);
                showToast(
                  sentLive
                    ? 'Retsept Telegram botingizga yuborildi'
                    : 'Retsept bot oynasiga joylandi'
                );
              }}
            />

            {/* G'ayritabiiy Talaba Studiyasi (Ruletka, REM Uyqu, Najot, Vaqt Kapsulasi) */}
            <ExtraordinaryStudentTools
              studentName={studentName}
              telegramChatId={telegramChatId}
              onEarnXp={(pts, msg) => {
                setBonusXp((x) => x + pts);
                showToast(`${msg} · +${pts} XP`);
              }}
              onToolNotification={(title, text) => {
                setBotMessages((prev) => [
                  ...prev,
                  {
                    id: `tool_ui_${Date.now()}`,
                    sender: 'bot',
                    command: '/pro',
                    title,
                    text,
                    stickerPath: STICKER_WELCOME_IMAGE,
                    sentLive: false,
                    timestamp: new Date().toLocaleTimeString('uz-UZ', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  },
                ]);
                showToast(title);
              }}
            />

            {/* Embedded Telegram Bot Studio */}
            <section id="telegram-bot-bolimi" className="space-y-4 scroll-mt-28">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Ulangan Telegram Bot, Xavfsizlik va 15 ta Premium Stiker
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  /start yoki /profil buyrug‘ini bosing, botning o‘zida telefon raqam + kod + 2FA orqali profilingizni ulang va 15 ta stiker yuboring
                </p>
              </div>
              <TelegramBotStudio
                studentName={studentName}
                studentGroup={effectiveGroupName}
                telegramSession={telegramSession}
                schedules={schedules}
                homeworks={homeworks}
                exams={exams}
                grades={grades}
                leaderboard={leaderboard}
                currentXp={currentXp}
                currentGpa={currentGpa}
                messages={botMessages}
                onAppendMessage={(msg) => setBotMessages((prev) => [...prev, msg])}
                onNavigateToSection={(sectionId) => {
                  setSurface('web');
                  setActiveNavId(
                    sectionId === 'jadval-bolimi'
                      ? 'schedule'
                      : sectionId === 'vazifalar-bolimi'
                      ? 'tasks'
                      : sectionId === 'reyting'
                      ? 'grades'
                      : 'pro'
                  );
                  setTimeout(() => {
                    document
                      .getElementById(sectionId)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 70);
                }}
                onOpenAuthModal={openAuthModal}
                onSessionConnected={handleTelegramAuthenticated}
                telegramChatId={telegramChatId}
                onChangeTelegramChatId={setTelegramChatId}
              />
            </section>
          </motion.div>
        )}

        {/* TELEGRAM BOT FULL STUDIO VIEW */}
        {surface === 'bot' && (
          <motion.div
            id="bot-full-studio-view"
            key="surface_bot"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="scroll-mt-28"
          >
            <TelegramBotStudio
              studentName={studentName}
              studentGroup={effectiveGroupName}
              telegramSession={telegramSession}
              schedules={schedules}
              homeworks={homeworks}
              exams={exams}
              grades={grades}
              leaderboard={leaderboard}
              currentXp={currentXp}
              currentGpa={currentGpa}
              messages={botMessages}
              onAppendMessage={(msg) => setBotMessages((prev) => [...prev, msg])}
              onNavigateToSection={(sectionId) => {
                setSurface('web');
                setActiveNavId(
                  sectionId === 'jadval-bolimi'
                    ? 'schedule'
                    : sectionId === 'vazifalar-bolimi'
                    ? 'tasks'
                    : sectionId === 'reyting'
                    ? 'grades'
                    : 'pro'
                );
                setTimeout(() => {
                  document
                    .getElementById(sectionId)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 70);
              }}
              onOpenAuthModal={openAuthModal}
              onSessionConnected={handleTelegramAuthenticated}
              telegramChatId={telegramChatId}
              onChangeTelegramChatId={setTelegramChatId}
            />
          </motion.div>
        )}
        </AnimatePresence>
      </main>

      {/* Telegram Username + 6/8-digit Code Auth & Profile Linking Modal */}
      {authModalOpen && (
        <TelegramAuthModal
          key={`${authModalPurpose}_${String(authModalOpen)}`}
          open={authModalOpen}
          initialPurpose={authModalPurpose}
          initialUsername={telegramSession?.username || ''}
          telegramChatId={telegramChatId}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleTelegramAuthenticated}
          onAppendBotMessage={(msg) => setBotMessages((prev) => [...prev, msg])}
        />
      )}

      {/* Interactive Onboarding Tour (9 Standard + 16 Deep Dive) */}
      <AnimatePresence>
        {tourOpen && (
          <OnboardingTourModal
            open={tourOpen}
            initialDeepMode={tourDeepDefault}
            onReachedEndStandardPrompt={handleReachedEndStandardPrompt}
            onFinish={closeOnboardingTour}
            onFocusStepTarget={handleFocusTourTarget}
            onJumpToSection={(target) => {
              if (target === 'link') openAuthModal('link');
              else if (target === 'bot') handleProNavSelect('bot');
              else handleProNavSelect('home');
            }}
          />
        )}
      </AnimatePresence>

      {/* Subtle Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            role="status"
            className="fixed bottom-6 right-6 z-50 liquid-glass px-4 py-3 rounded-2xl text-xs font-semibold text-slate-900 dark:text-white shadow-xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />

      <footer className="border-t border-white/50 dark:border-white/10 py-6 px-4 sm:px-8 text-center text-xs text-slate-500 dark:text-slate-400">
        open · Talabalar dars jadvali, Telegram bot va baholar platformasi
      </footer>
    </div>
  );
}
