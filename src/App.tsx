import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bot,
  Database,
  LogIn,
  LogOut,
  Moon,
  Sparkles,
  Sun,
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
  SAMPLE_EXAMS,
  SAMPLE_GRADES,
  SAMPLE_HOMEWORKS,
  SAMPLE_SCHEDULES,
  STICKER_HOMEWORK_IMAGE,
  STICKER_TROPHY_IMAGE,
  STICKER_WELCOME_IMAGE,
} from './data/seedData';
import type {
  AppSurfaceMode,
  BotMessage,
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
  TelegramSessionUser,
} from './types/qadam';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ScheduleSection } from './components/ScheduleSection';
import { HomeworkAndExamsSection } from './components/HomeworkAndExamsSection';
import { GradesAndLeaderboardSection } from './components/GradesAndLeaderboardSection';
import { TelegramBotStudio } from './components/TelegramBotStudio';
import { MobileAndMiniAppShell } from './components/MobileAndMiniAppShell';
import { TelegramAuthModal } from './components/TelegramAuthModal';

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
  const isTelegramMiniAppParam = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'miniapp';
  }, []);

  const [surface, setSurface] = useState<AppSurfaceMode>(
    isTelegramMiniAppParam ? 'miniapp' : 'web'
  );
  const [miniAppOpen, setMiniAppOpen] = useState(isTelegramMiniAppParam);
  const [darkMode, setDarkMode] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [telegramToken, setTelegramToken] = useState<string | null>(null);
  const [telegramSession, setTelegramSession] = useState<TelegramSessionUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalPurpose, setAuthModalPurpose] = useState<'login' | 'link'>('login');

  const [groupName, setGroupName] = useState('KI-214');
  const [telegramChatId, setTelegramChatId] = useState('');

  const [schedules, setSchedules] = useState<ScheduleItem[]>(SAMPLE_SCHEDULES);
  const [homeworks, setHomeworks] = useState<HomeworkItem[]>(SAMPLE_HOMEWORKS);
  const [exams, setExams] = useState<ExamItem[]>(SAMPLE_EXAMS);
  const [grades, setGrades] = useState<GradeItem[]>(SAMPLE_GRADES);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(COMMUNITY_LEADERBOARD_SEED);

  const [bonusXp, setBonusXp] = useState(120);
  const [toast, setToast] = useState<string | null>(null);
  const [heroImageError, setHeroImageError] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [botMessages, setBotMessages] = useState<BotMessage[]>([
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
        [{ text: '✨ Qadam Bot Appni ochish', webAppUrl: '/?mode=miniapp', color: 'azure' }],
      ],
      timestamp: '09:00',
    },
  ]);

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
        if (payload?.post) {
          setBotMessages((prev) => [
            ...prev,
            {
              id: payload.post.id,
              sender: 'bot',
              command: payload.post.command || '/auto_guard',
              title: payload.post.title,
              text: payload.post.text,
              stickerPath: payload.post.stickerPath,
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
    const res = await fetch('/api/bot/send-homework', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject: hw.subject,
        title: hw.title,
        description: hw.description,
        dueDate: hw.dueDate,
        priority: hw.priority,
        chatId: telegramChatId.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (data?.post) {
      setBotMessages((prev) => [
        ...prev,
        {
          id: data.post.id,
          sender: 'bot',
          command: '/vazifalar',
          title: data.post.title,
          text: data.post.text,
          stickerPath: data.post.stickerPath || STICKER_HOMEWORK_IMAGE,
          buttons: data.post.buttons,
          sentLive: data.post.sentLive,
          timestamp: new Date().toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setHomeworks((prev) =>
        prev.map((h) => (h.id === hw.id ? { ...h, sentToTelegram: true } : h))
      );
      if (user) await markHomeworkTelegramDoc(hw.id);
      setBonusXp((x) => x + 10);
      showToast('Uyga vazifa stiker bilan Telegram botga yuborildi · +10 XP');
    }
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
    const res = await fetch('/api/bot/send-exam', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject: ex.subject,
        examDate: ex.examDate,
        examTime: ex.examTime,
        room: ex.room,
        format: ex.format,
        chatId: telegramChatId.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (data?.post) {
      setBotMessages((prev) => [
        ...prev,
        {
          id: data.post.id,
          sender: 'bot',
          command: '/imtihonlar',
          title: data.post.title,
          text: data.post.text,
          stickerPath: data.post.stickerPath || STICKER_TROPHY_IMAGE,
          buttons: data.post.buttons,
          sentLive: data.post.sentLive,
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
      if (user) await markExamRemindedDoc(ex.id);
      setBonusXp((x) => x + 10);
      showToast('Imtihon eslatmasi Telegram botga yuborildi · +10 XP');
    }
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

  // Dedicated standalone Telegram Mini App route (?mode=miniapp)
  if (isTelegramMiniAppParam && miniAppOpen) {
    return (
      <div className="min-h-screen h-screen liquid-canvas">
        <MobileAndMiniAppShell
          variant="miniapp"
          studentName={studentName}
          studentGroup={effectiveGroupName}
          telegramUsername={telegramSession?.username}
          schedules={schedules}
          homeworks={homeworks}
          exams={exams}
          grades={grades}
          leaderboard={leaderboard}
          currentUserId={currentUserId}
          currentXp={currentXp}
          currentGpa={currentGpa}
          onAddSchedule={handleAddSchedule}
          onImportSchedules={handleImportSchedules}
          onDeleteSchedule={handleDeleteSchedule}
          onAddHomework={handleAddHomework}
          onToggleHomework={handleToggleHomework}
          onDeleteHomework={handleDeleteHomework}
          onSendHomeworkToTelegram={handleSendHomeworkToTelegram}
          onAddExam={handleAddExam}
          onDeleteExam={handleDeleteExam}
          onSendExamToTelegram={handleSendExamToTelegram}
          onAddGrade={handleAddGrade}
          onDeleteGrade={handleDeleteGrade}
          onOpenAuth={() => openAuthModal('login')}
        />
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
      </div>
    );
  }

  const pendingHomeworkCount = homeworks.filter((h) => h.status === 'pending').length;

  return (
    <div className="min-h-screen liquid-canvas text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 liquid-glass border-b border-white/60 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSurface('web');
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Qadam
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setSurface('web')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                surface === 'web'
                  ? 'text-blue-600 dark:text-blue-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Sayt
            </button>
            <button
              type="button"
              onClick={() => setSurface('mobile')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                surface === 'mobile'
                  ? 'text-blue-600 dark:text-blue-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Mobil ilova
            </button>
            <button
              type="button"
              onClick={() => setSurface('bot')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                surface === 'bot'
                  ? 'text-blue-600 dark:text-blue-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Telegram Bot
            </button>
            <a
              href="#reyting"
              onClick={() => setSurface('web')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Reyting
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void handleAuthAction()}
              className="liquid-glass-azure liquid-transition inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-semibold text-white min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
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
      </header>

      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-10 pb-24">
        {/* Workspace Toolbar (Mode tabs for mobile + Theme toggle + PWA Install + Seed) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden">
            {(
              [
                ['web', 'Sayt'],
                ['mobile', 'Ilova'],
                ['bot', 'Bot'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSurface(key)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                  surface === key
                    ? 'liquid-glass-azure text-white'
                    : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 hidden md:block">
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
                className="liquid-btn-emerald inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Profilni ulash
              </button>
            )}
            {user && schedules.length === 0 && !loadingCloud && (
              <button
                type="button"
                onClick={() => void handleSeedCloudData()}
                className="liquid-glass-subtle inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold text-blue-700 dark:text-blue-300 min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                Namuna jadvalni yuklash
              </button>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="liquid-glass-subtle min-h-[40px] min-w-[40px] px-3 rounded-2xl flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label={darkMode ? 'Yorug‘ rejim' : 'Tungi rejim'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* WEB PLATFORM VIEW */}
        {surface === 'web' && (
          <div className="space-y-12">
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
                    <button
                      type="button"
                      onClick={() => setSurface('bot')}
                      className="liquid-glass-azure liquid-transition inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold text-white min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bot className="w-4 h-4" />
                      Telegram Bot (/start)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMiniAppOpen(true)}
                      className="liquid-glass-subtle liquid-transition inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/70 min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Bot Appni ochish
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 relative rounded-[32px] overflow-hidden liquid-glass min-h-[260px]">
                  {!heroImageError ? (
                    <img
                      src={HERO_GLASS_IMAGE}
                      alt="iOS 18 Liquid Glass shaffof shisha to‘lqinlar fon rasmi"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImageError(true)}
                      className="w-full h-full lg:h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-sky-200 via-blue-300 to-indigo-400 dark:from-slate-800 dark:to-blue-950" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex flex-col justify-end p-6 text-white">
                    <p className="text-xs font-mono text-sky-200">
                      iOS 18 Liquid Glass · Sinxronlangan muhit
                    </p>
                    <p className="text-lg font-semibold mt-1">
                      Veb-sayt, Mobil ilova va Telegram Mini App bir xil tezkor interfeysda
                    </p>
                  </div>
                </div>
              </div>

              {/* 4-Column Full-Width KPI Strip Below Hero */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="liquid-glass rounded-3xl p-5 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Haftalik darslar</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {schedules.length}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">6 kunlik jadval</p>
                </div>
                <div className="liquid-glass rounded-3xl p-5 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Faol vazifalar</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {pendingHomeworkCount}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {completedCount} ta bajarildi
                  </p>
                </div>
                <div className="liquid-glass rounded-3xl p-5 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Yaqin imtihonlar</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {exams.length}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Telegram eslatma tayyor</p>
                </div>
                <div className="liquid-glass rounded-3xl p-5 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">GPA va Reyting</p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {currentGpa.toFixed(2)}
                  </p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 font-mono tabular-nums font-medium">
                    {currentXp} XP ball
                  </p>
                </div>
              </div>
            </section>

            {/* Timetable + Homework & Exams */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <div className="xl:col-span-6">
                <ScheduleSection
                  schedules={schedules}
                  onAddSchedule={handleAddSchedule}
                  onImportSchedules={handleImportSchedules}
                  onDeleteSchedule={handleDeleteSchedule}
                />
              </div>
              <div className="xl:col-span-6">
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
            <div id="reyting" className="scroll-mt-24">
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

            {/* Embedded Telegram Bot Studio */}
            <section className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Ulangan Telegram Bot, Xavfsizlik va Oynali Menyu
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  /start buyrug‘ini bosing, profilni 6/8 xonali kod bilan ulang hamda link, QR kod va fayllarni tekshiring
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
                onOpenMiniApp={() => setMiniAppOpen(true)}
                onOpenAuthModal={openAuthModal}
                telegramChatId={telegramChatId}
                onChangeTelegramChatId={setTelegramChatId}
              />
            </section>
          </div>
        )}

        {/* MOBILE APP VIEW */}
        {surface === 'mobile' && (
          <MobileAndMiniAppShell
            variant="mobile"
            studentName={studentName}
            studentGroup={effectiveGroupName}
            telegramUsername={telegramSession?.username}
            schedules={schedules}
            homeworks={homeworks}
            exams={exams}
            grades={grades}
            leaderboard={leaderboard}
            currentUserId={currentUserId}
            currentXp={currentXp}
            currentGpa={currentGpa}
            onAddSchedule={handleAddSchedule}
            onImportSchedules={handleImportSchedules}
            onDeleteSchedule={handleDeleteSchedule}
            onAddHomework={handleAddHomework}
            onToggleHomework={handleToggleHomework}
            onDeleteHomework={handleDeleteHomework}
            onSendHomeworkToTelegram={handleSendHomeworkToTelegram}
            onAddExam={handleAddExam}
            onDeleteExam={handleDeleteExam}
            onSendExamToTelegram={handleSendExamToTelegram}
            onAddGrade={handleAddGrade}
            onDeleteGrade={handleDeleteGrade}
            onOpenAuth={() => openAuthModal('login')}
          />
        )}

        {/* TELEGRAM BOT FULL STUDIO VIEW */}
        {surface === 'bot' && (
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
            onOpenMiniApp={() => setMiniAppOpen(true)}
            onOpenAuthModal={openAuthModal}
            telegramChatId={telegramChatId}
            onChangeTelegramChatId={setTelegramChatId}
          />
        )}
      </main>

      {/* Mini App Overlay Modal */}
      {miniAppOpen && !isTelegramMiniAppParam && (
        <MobileAndMiniAppShell
          variant="miniapp"
          studentName={studentName}
          studentGroup={effectiveGroupName}
          telegramUsername={telegramSession?.username}
          schedules={schedules}
          homeworks={homeworks}
          exams={exams}
          grades={grades}
          leaderboard={leaderboard}
          currentUserId={currentUserId}
          currentXp={currentXp}
          currentGpa={currentGpa}
          onAddSchedule={handleAddSchedule}
          onImportSchedules={handleImportSchedules}
          onDeleteSchedule={handleDeleteSchedule}
          onAddHomework={handleAddHomework}
          onToggleHomework={handleToggleHomework}
          onDeleteHomework={handleDeleteHomework}
          onSendHomeworkToTelegram={handleSendHomeworkToTelegram}
          onAddExam={handleAddExam}
          onDeleteExam={handleDeleteExam}
          onSendExamToTelegram={handleSendExamToTelegram}
          onAddGrade={handleAddGrade}
          onDeleteGrade={handleDeleteGrade}
          onOpenAuth={() => openAuthModal('login')}
          onCloseFullScreen={() => setMiniAppOpen(false)}
        />
      )}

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

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 liquid-glass px-4 py-3 rounded-2xl text-xs font-semibold text-slate-900 dark:text-white shadow-xl"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />

      <footer className="border-t border-white/50 dark:border-white/10 py-6 px-4 sm:px-8 text-center text-xs text-slate-500 dark:text-slate-400">
        Qadam · Talabalar dars jadvali, Telegram bot va baholar platformasi
      </footer>
    </div>
  );
}
