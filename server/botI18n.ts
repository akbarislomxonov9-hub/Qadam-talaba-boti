export type BotLangCode =
  | 'uz'
  | 'ru'
  | 'en'
  | 'tr'
  | 'kk'
  | 'ky'
  | 'tg'
  | 'ar'
  | 'de'
  | 'ko';

export interface BotLanguageInfo {
  code: BotLangCode;
  flag: string;
  label: string;
  nativeName: string;
}

export const BOT_LANGUAGES: BotLanguageInfo[] = [
  { code: 'uz', flag: '🇺🇿', label: "🇺🇿 O'zbekcha", nativeName: "O'zbekcha" },
  { code: 'ru', flag: '🇷🇺', label: '🇷🇺 Русский', nativeName: 'Русский' },
  { code: 'en', flag: '🇬🇧', label: '🇬🇧 English', nativeName: 'English' },
  { code: 'tr', flag: '🇹🇷', label: '🇹🇷 Türkçe', nativeName: 'Türkçe' },
  { code: 'kk', flag: '🇰🇿', label: '🇰🇿 Қазақша', nativeName: 'Қазақша' },
  { code: 'ky', flag: '🇰🇬', label: '🇰🇬 Кыргызча', nativeName: 'Кыргызча' },
  { code: 'tg', flag: '🇹🇯', label: '🇹🇯 Тоҷикӣ', nativeName: 'Тоҷикӣ' },
  { code: 'ar', flag: '🇸🇦', label: '🇸🇦 العربية', nativeName: 'العربية' },
  { code: 'de', flag: '🇩🇪', label: '🇩🇪 Deutsch', nativeName: 'Deutsch' },
  { code: 'ko', flag: '🇰🇷', label: '🇰🇷 한국어', nativeName: '한국어' },
];

export function isValidBotLang(code: unknown): code is BotLangCode {
  return typeof code === 'string' && BOT_LANGUAGES.some((l) => l.code === code);
}

export interface BotLocaleStrings {
  langSelectTitle: string;
  langSelectText: string;
  langSavedTitle: string;
  langSavedText: string;
  welcomeGreeting: (name: string) => string;
  welcomeIntro: string;
  btnSchedule: string;
  btnHomeworks: string;
  btnQuiz: string;
  btnFood: string;
  btnGame: string;
  btnFlashcards: string;
  btnOwl: string;
  btnWheel: string;
  btnSleep: string;
  btnPanic: string;
  btnExams: string;
  btnLeaderboard: string;
  btnStickers: string;
  btnSecurity: string;
  btnLinkProfile: string;
  btnMotivation: string;
  btnLanguage: string;
  quizMenuTitle: string;
  quizMenuDesc: string;
  quizQuestionHeader: (topic: string, idx: number, total: number, seconds: number) => string;
  quizTimerHint: (seconds: number) => string;
  quizGroupLaunched: (target: string, count: number, seconds: number) => string;
  quizLeaderboardTitle: string;
  quizNoParticipants: string;
  quizCorrectReply: (score: number, streak: number) => string;
  quizWrongReply: (correctText: string, score: number) => string;
  quizAlreadyAnswered: string;
  quizFinishBtn: string;
  quizNextBtn: string;
  foodTitle: string;
  foodIntro: string;
  wheelTitle: string;
  wheelIntro: string;
  sleepTitle: string;
  sleepIntro: string;
  panicTitle: string;
  panicIntro: string;
  helpTitle: string;
}

const UZ: BotLocaleStrings = {
  langSelectTitle: '🌐 Tilni tanlang · Choose Language',
  langSelectText: [
    'Assalomu alaykum! open botiga xush kelibsiz.',
    'Davom etish uchun o‘zingizga qulay tilni tanlang (10 ta til mavjud):',
  ].join('\n'),
  langSavedTitle: '✅ Til saqlandi: O‘zbekcha',
  langSavedText: 'Barcha menyular, viktorina, talaba ovqatlari va bot javoblari o‘zbek tilida ishlaydi.',
  welcomeGreeting: (name) => `Assalomu alaykum, ${name}!`,
  welcomeIntro:
    'open — tezkor talaba ekotizimiga xush kelibsiz! Dars jadvali, guruh/kanal viktorinasi, arzon talaba taomlari, aql charxi, uyqu sikllari va 24/7 xavfsizlik himoyasini boshqaring.',
  btnSchedule: '📅 Dars jadvali',
  btnHomeworks: '📚 Uyga vazifalar',
  btnQuiz: '🧠 Viktorina (Guruh/Solo)',
  btnFood: '🍽️ Talaba Ovqat',
  btnGame: '🎮 Aql charxi',
  btnFlashcards: '🃏 Fleshkartalar',
  btnOwl: '🦉 Yordamchi Boyqush',
  btnWheel: '🎡 Guruh ruletkasi',
  btnSleep: '😴 Uyqu ritmi',
  btnPanic: '🆘 Imtihon najoti',
  btnExams: '📝 Imtihonlar & GPA',
  btnLeaderboard: '🏆 Peshqadamlar',
  btnStickers: '✨ 15 ta Stiker',
  btnSecurity: '🛡️ Xavfsizlik / QR',
  btnLinkProfile: '🔗 Profilni ulash',
  btnMotivation: '🔥 Motivatsiya',
  btnLanguage: '🌐 Til / Language',
  quizMenuTitle: '🧠 Interaktiv Viktorina Konstruktori',
  quizMenuDesc: [
    'Savol turini, limitini va vaqtini tanlang yoki guruh/kanalda do‘stlar bilan o‘ynang!',
    'Oxirida bot kim nechta topganini avtomatik hisoblab kanal/guruhga yuboradi.',
  ].join('\n'),
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Viktorina (${idx}/${total}) · ${topic} · ⏱️ ${seconds}s`,
  quizTimerHint: (seconds) => `⏳ Dumaloq taymer: ${seconds} soniya ichida javob bering!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Viktorina ${target} ga yuborildi! Jami ${count} ta savol, har biri ${seconds} soniyadan. Yakunda natijalar jadvali shu yerga tashlanadi.`,
  quizLeaderboardTitle: '🏆 Viktorina Yakunlandi — Kim nechta topdi?',
  quizNoParticipants: 'Bu turda hali hech kim javob belgilamadi.',
  quizCorrectReply: (score, streak) => `✅ To‘g‘ri! Jami ball: ${score} · Seriya: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Noto‘g‘ri. To‘g‘ri javob: ${correctText} · Ball: ${score}`,
  quizAlreadyAnswered: 'Siz bu savolga allaqachon javob bergansiz!',
  quizFinishBtn: '🏁 Yakunlash & Natijani chiqarish',
  quizNextBtn: '➡️ Keyingi savol',
  foodTitle: '🍽️ Talaba Ovqat — Arzon va Mazali Retseptlar',
  foodIntro: 'Talaba byudjetiga mos tezkor taomlar va narxlari (animatsiyali pishirish open ilovasida!):',
  wheelTitle: '🎡 Adolatli Guruh Ruletkasi',
  wheelIntro: 'Doskaga chiqish yoki navbat tanlash uchun /ruletka Ali, Vali, Madina, Sardor deb yozing:',
  sleepTitle: '😴 Uyqu & Miya Ritmi (90 daqiqa REM)',
  sleepIntro: 'Dars vaqtiga qarab charchamasdan uyg‘onish uchun eng ideal uxlash soatlari:',
  panicTitle: '🆘 Imtihon Omon Qolish Rejimi',
  panicIntro: 'Vaqtingiz oz qoldimi? Xavotir olmang — mana 20 daqiqalik tezkor najot rejasi:',
  helpTitle: '🚀 open Bot — Barcha Foydali Imkoniyatlar',
};

const RU: BotLocaleStrings = {
  langSelectTitle: '🌐 Выберите язык · Tilni tanlang',
  langSelectText: [
    'Здравствуйте! Добро пожаловать в бот open.',
    'Выберите удобный язык для работы (доступно 10 языков):',
  ].join('\n'),
  langSavedTitle: '✅ Язык сохранён: Русский',
  langSavedText: 'Все меню, викторина для групп, студенческая еда и ответы бота переключены на русский язык.',
  welcomeGreeting: (name) => `Привет, ${name}!`,
  welcomeIntro:
    'open — быстрая студенческая платформа! Расписание, командная викторина для групп и каналов, недорогие рецепты, циклы сна и 24/7 защита.',
  btnSchedule: '📅 Расписание',
  btnHomeworks: '📚 Задания',
  btnQuiz: '🧠 Викторина (Группа)',
  btnFood: '🍽️ Еда студента',
  btnGame: '🎮 Блиц-игра',
  btnFlashcards: '🃏 Флеш-карты',
  btnOwl: '🦉 Умная Сова',
  btnWheel: '🎡 Рулетка группы',
  btnSleep: '😴 Циклы сна',
  btnPanic: '🆘 Спасение перед экзаменом',
  btnExams: '📝 Экзамены & GPA',
  btnLeaderboard: '🏆 Рейтинг',
  btnStickers: '✨ 15 Стикеров',
  btnSecurity: '🛡️ Безопасность / QR',
  btnLinkProfile: '🔗 Привязать профиль',
  btnMotivation: '🔥 Мотивация',
  btnLanguage: '🌐 Язык / Til',
  quizMenuTitle: '🧠 Конструктор Викторины',
  quizMenuDesc:
    'Выберите тип вопросов, лимит (3–20) и таймер с обратным отсчётом! Бот отправит итоговую таблицу «кто сколько угадал» прямо в группу или канал.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Викторина (${idx}/${total}) · ${topic} · ⏱️ ${seconds}с`,
  quizTimerHint: (seconds) => `⏳ Круговой таймер: успейте ответить за ${seconds} сек!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Викторина отправлена в ${target}! Вопросов: ${count}, по ${seconds} сек на каждый. Итоги придут автоматически.`,
  quizLeaderboardTitle: '🏆 Итоги Викторины — Кто сколько угадал',
  quizNoParticipants: 'В этом раунде пока никто не ответил.',
  quizCorrectReply: (score, streak) => `✅ Верно! Баллы: ${score} · Серия: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Неверно. Правильный ответ: ${correctText} · Баллы: ${score}`,
  quizAlreadyAnswered: 'Вы уже ответили на этот вопрос!',
  quizFinishBtn: '🏁 Завершить и подвести итоги',
  quizNextBtn: '➡️ Следующий вопрос',
  foodTitle: '🍽️ Студенческая Кухня — Бюджетные блюда',
  foodIntro: 'Вкусные и дешёвые блюда для студентов (интерактивная готовка с анимацией — в приложении open!):',
  wheelTitle: '🎡 Справедливая рулетка группы',
  wheelIntro: 'Напишите имена через запятую, например: /ruletka Алина, Тимур, Сардор:',
  sleepTitle: '😴 Калькулятор циклов сна (90 мин REM)',
  sleepIntro: 'Идеальное время отхода ко сну, чтобы проснуться бодрым к первой паре:',
  panicTitle: '🆘 Экстренный план перед экзаменом',
  panicIntro: 'Мало времени до экзамена? Вот чёткий антистресс-план на 20 минут:',
  helpTitle: '🚀 open Бот — Все возможности',
};

const EN: BotLocaleStrings = {
  langSelectTitle: '🌐 Choose Your Language',
  langSelectText: [
    'Hello! Welcome to the open student bot.',
    'Select your preferred language below (10 languages supported):',
  ].join('\n'),
  langSavedTitle: '✅ Language saved: English',
  langSavedText: 'All menus, group/channel quiz battles, student meals, and tools are now in English.',
  welcomeGreeting: (name) => `Hello, ${name}!`,
  welcomeIntro:
    'Welcome to open — your fast student ecosystem! Schedule, group/channel live quiz, budget student recipes, brain games, sleep calculator, and 24/7 guard.',
  btnSchedule: '📅 Schedule',
  btnHomeworks: '📚 Homework',
  btnQuiz: '🧠 Quiz Arena',
  btnFood: '🍽️ Student Food',
  btnGame: '🎮 Brain Blitz',
  btnFlashcards: '🃏 Flashcards',
  btnOwl: '🦉 Helper Owl AI',
  btnWheel: '🎡 Random Wheel',
  btnSleep: '😴 Sleep Cycles',
  btnPanic: '🆘 Exam Rescue',
  btnExams: '📝 Exams & GPA',
  btnLeaderboard: '🏆 Leaderboard',
  btnStickers: '✨ 15 Stickers',
  btnSecurity: '🛡️ Security / QR',
  btnLinkProfile: '🔗 Link Profile',
  btnMotivation: '🔥 Motivation',
  btnLanguage: '🌐 Language',
  quizMenuTitle: '🧠 Live Quiz Builder & Arena',
  quizMenuDesc:
    'Pick question type, question limit, and countdown timer! Post to any Telegram group or channel — the bot automatically posts who scored what at the end.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Quiz (${idx}/${total}) · ${topic} · ⏱️ ${seconds}s`,
  quizTimerHint: (seconds) => `⏳ Circular timer: answer within ${seconds} seconds!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Quiz launched to ${target}! ${count} questions, ${seconds}s each. Final results will be posted automatically.`,
  quizLeaderboardTitle: '🏆 Final Quiz Results — Scores',
  quizNoParticipants: 'No answers recorded yet in this round.',
  quizCorrectReply: (score, streak) => `✅ Correct! Score: ${score} · Streak: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Wrong. Correct: ${correctText} · Score: ${score}`,
  quizAlreadyAnswered: 'You already answered this question!',
  quizFinishBtn: '🏁 Finish & Post Leaderboard',
  quizNextBtn: '➡️ Next Question',
  foodTitle: '🍽️ Student Food — Budget Recipes',
  foodIntro: 'Affordable, fast student meals (interactive animated cooking simulator inside open!):',
  wheelTitle: '🎡 Fair Class Random Wheel',
  wheelIntro: 'Send names separated by commas, e.g. /ruletka Alex, Mia, Sam:',
  sleepTitle: '😴 Smart REM Sleep Calculator',
  sleepIntro: 'Best bedtimes calculated in 90-minute cycles so you wake up refreshed:',
  panicTitle: '🆘 Exam Survival Mode',
  panicIntro: 'Short on time before an exam? Follow this rapid 20-minute focus protocol:',
  helpTitle: '🚀 open Bot — All Features',
};

const TR: BotLocaleStrings = {
  langSelectTitle: '🌐 Dil Seçin · Dil Tercihi',
  langSelectText: [
    'Merhaba! open öğrenci botuna hoş geldiniz.',
    'Devam etmek için dilinizi seçin (10 dil desteklenir):',
  ].join('\n'),
  langSavedTitle: '✅ Dil kaydedildi: Türkçe',
  langSavedText: 'Menüler, grup yarışması, öğrenci yemekleri ve tüm bot araçları artık Türkçe.',
  welcomeGreeting: (name) => `Merhaba, ${name}!`,
  welcomeIntro:
    'open — hızlı öğrenci ekosistemine hoş geldiniz! Ders programı, grup/kanal bilgi yarışması, ucuz öğrenci yemekleri, uyku ritmi ve 7/24 güvenlik.',
  btnSchedule: '📅 Ders Programı',
  btnHomeworks: '📚 Ödevler',
  btnQuiz: '🧠 Bilgi Yarışması',
  btnFood: '🍽️ Öğrenci Mutfağı',
  btnGame: '🎮 Zeka Oyunu',
  btnFlashcards: '🃏 Bilgi Kartları',
  btnOwl: '🦉 Akıllı Baykuş',
  btnWheel: '🎡 Grup Çarkı',
  btnSleep: '😴 Uyku Döngüsü',
  btnPanic: '🆘 Sınav Kurtarma',
  btnExams: '📝 Sınavlar & GPA',
  btnLeaderboard: '🏆 Lider Tablosu',
  btnStickers: '✨ 15 Çıkartma',
  btnSecurity: '🛡️ Güvenlik / QR',
  btnLinkProfile: '🔗 Profil Bağla',
  btnMotivation: '🔥 Motivasyon',
  btnLanguage: '🌐 Dil / Language',
  quizMenuTitle: '🧠 Bilgi Yarışması Kurucusu',
  quizMenuDesc:
    'Soru türünü, limitini ve dairesel sayacı seçin! Grup veya kanalda başlatın — bot kimin kaç doğru bildiğini sonunda otomatik yayınlar.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Yarışma (${idx}/${total}) · ${topic} · ⏱️ ${seconds}sn`,
  quizTimerHint: (seconds) => `⏳ Sayaç: ${seconds} saniye içinde yanıtlayın!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Yarışma ${target} hedefine gönderildi! ${count} soru, her biri ${seconds}sn.`,
  quizLeaderboardTitle: '🏆 Yarışma Sonucu — Kim Kaç Bildi?',
  quizNoParticipants: 'Bu turda henüz cevap veren olmadı.',
  quizCorrectReply: (score, streak) => `✅ Doğru! Puan: ${score} · Seri: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Yanlış. Doğru: ${correctText} · Puan: ${score}`,
  quizAlreadyAnswered: 'Bu soruyu zaten yanıtladınız!',
  quizFinishBtn: '🏁 Bitir ve Sonucu Yayınla',
  quizNextBtn: '➡️ Sonraki Soru',
  foodTitle: '🍽️ Öğrenci Mutfağı — Ekonomik Tarifler',
  foodIntro: 'Ucuz ve pratik öğrenci yemekleri (animasyonlu pişirme open uygulamasında!):',
  wheelTitle: '🎡 Adil Sınıf Çarkı',
  wheelIntro: 'İsimleri virgülle yazın: /ruletka Ahmet, Ayşe, Mehmet',
  sleepTitle: '😴 Uyku ve REM Hesaplayıcı',
  sleepIntro: 'Sabah dinç uyanmak için 90 dakikalık ideal uyku saatleri:',
  panicTitle: '🆘 Sınav Acil Kurtarma Planı',
  panicIntro: 'Sınava az kaldıysa işte 20 dakikalık hızlı odak planı:',
  helpTitle: '🚀 open Bot — Tüm Özellikler',
};

const KK: BotLocaleStrings = {
  langSelectTitle: '🌐 Тілді таңдаңыз',
  langSelectText: [
    'Сәлем! open студенттік ботына қош келдіңіз.',
    'Жалғастыру үшін тілді таңдаңыз (10 тіл қолжетімді):',
  ].join('\n'),
  langSavedTitle: '✅ Тіл сақталды: Қазақша',
  langSavedText: 'Барлық мәзірлер, викторина және студенттік тағамдар қазақ тілінде жұмыс істейді.',
  welcomeGreeting: (name) => `Сәлем, ${name}!`,
  welcomeIntro:
    'open — студенттерге арналған жылдам платформа! Сабақ кестесі, топтық викторина, арзан тағамдар, ұйқы ырғағы және 24/7 қауіпсіздік.',
  btnSchedule: '📅 Сабақ кестесі',
  btnHomeworks: '📚 Тапсырмалар',
  btnQuiz: '🧠 Викторина',
  btnFood: '🍽️ Студент Тағамы',
  btnGame: '🎮 Жылдам ойын',
  btnFlashcards: '🃏 Флешкарталар',
  btnOwl: '🦉 Көмекші Үкі',
  btnWheel: '🎡 Топ рулеткасы',
  btnSleep: '😴 Ұйқы циклі',
  btnPanic: '🆘 Емтихан жоспары',
  btnExams: '📝 Емтихан & GPA',
  btnLeaderboard: '🏆 Рейтинг',
  btnStickers: '✨ 15 Стикер',
  btnSecurity: '🛡️ Қауіпсіздік / QR',
  btnLinkProfile: '🔗 Профильді қосу',
  btnMotivation: '🔥 Мотивация',
  btnLanguage: '🌐 Тіл / Language',
  quizMenuTitle: '🧠 Викторина Құрастырушы',
  quizMenuDesc:
    'Сұрақ түрін, санын және таймерді таңдаңыз! Топқа немесе арнаға жіберіңіз — соңында кім қанша тапқанын бот өзі шығарады.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Викторина (${idx}/${total}) · ${topic} · ⏱️ ${seconds}с`,
  quizTimerHint: (seconds) => `⏳ Уақыт: ${seconds} секунд ішінде жауап беріңіз!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Викторина ${target} чатына жіберілді! ${count} сұрақ, әрқайсысы ${seconds}с.`,
  quizLeaderboardTitle: '🏆 Қорытынды — Кім қанша дұрыс тапты?',
  quizNoParticipants: 'Әзірге ешкім жауап бермеді.',
  quizCorrectReply: (score, streak) => `✅ Дұрыс! Ұпай: ${score} · Серия: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Қате. Дұрысы: ${correctText} · Ұпай: ${score}`,
  quizAlreadyAnswered: 'Сіз бұл сұраққа жауап бердіңіз!',
  quizFinishBtn: '🏁 Аяқтау & Нәтижені жіберу',
  quizNextBtn: '➡️ Келесі сұрақ',
  foodTitle: '🍽️ Студент Тағамы — Арзан мәзір',
  foodIntro: 'Студенттік бюджетке сай дәмді тағамдар (анимациялық пісіру open қосымшасында!):',
  wheelTitle: '🎡 Топ рулеткасы',
  wheelIntro: 'Есімдерді жазыңыз: /ruletka Әли, Айдана, Нұрлан',
  sleepTitle: '😴 Ұйқы циклі (90 мин REM)',
  sleepIntro: 'Таңертең сергек ояну үшін ең тиімді ұйықтау уақыты:',
  panicTitle: '🆘 Емтихан алдындағы шұғыл жоспар',
  panicIntro: 'Уақыт аз болса, мына 20 минуттық жылдам дайындық жоспарын қолданыңыз:',
  helpTitle: '🚀 open Бот — Барлық мүмкіндіктер',
};

const KY: BotLocaleStrings = {
  langSelectTitle: '🌐 Тилди тандаңыз',
  langSelectText: [
    'Салам! open студенттик ботуна кош келиңиз.',
    'Улантуу үчүн тилди тандаңыз (10 тил бар):',
  ].join('\n'),
  langSavedTitle: '✅ Тил сакталды: Кыргызча',
  langSavedText: 'Бардык менюлар, викторина жана студенттик тамактар кыргыз тилине которулду.',
  welcomeGreeting: (name) => `Салам, ${name}!`,
  welcomeIntro:
    'open — студенттер үчүн тез платформа! Сабак жадыбалы, тайпалык викторина, арзан тамактар, уйку цикли жана 24/7 коопсуздук.',
  btnSchedule: '📅 Сабак жадыбалы',
  btnHomeworks: '📚 Тапшырмалар',
  btnQuiz: '🧠 Викторина',
  btnFood: '🍽️ Студент Тамагы',
  btnGame: '🎮 Тез оюн',
  btnFlashcards: '🃏 Флешкарталар',
  btnOwl: '🦉 Акылдуу Үкү',
  btnWheel: '🎡 Тайпа рулеткасы',
  btnSleep: '😴 Уйку ритми',
  btnPanic: '🆘 Сынак куткаруу',
  btnExams: '📝 Сынак & GPA',
  btnLeaderboard: '🏆 Рейтинг',
  btnStickers: '✨ 15 Стикер',
  btnSecurity: '🛡️ Коопсуздук / QR',
  btnLinkProfile: '🔗 Профиль кошуу',
  btnMotivation: '🔥 Мотивация',
  btnLanguage: '🌐 Тил / Language',
  quizMenuTitle: '🧠 Викторина Түзүүчү',
  quizMenuDesc:
    'Суроо түрүн, санын жана убакытты тандаңыз! Тайпага же каналга жөнөтүңүз — аягында ким канча тапканын бот өзү чыгарат.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Викторина (${idx}/${total}) · ${topic} · ⏱️ ${seconds}с`,
  quizTimerHint: (seconds) => `⏳ Убакыт: ${seconds} секунд ичинде жооп бериңиз!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Викторина ${target} жакка жөнөтүлдү! ${count} суроо, ар бири ${seconds}с.`,
  quizLeaderboardTitle: '🏆 Жыйынтык — Ким канча туура тапты?',
  quizNoParticipants: 'Азырынча эч ким жооп бере элек.',
  quizCorrectReply: (score, streak) => `✅ Туура! Упай: ${score} · Серия: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Туура эмес. Туурасы: ${correctText} · Упай: ${score}`,
  quizAlreadyAnswered: 'Бул суроого жооп бергенсиз!',
  quizFinishBtn: '🏁 Аяктоо & Жыйынтык',
  quizNextBtn: '➡️ Кийинки суроо',
  foodTitle: '🍽️ Студент Тамагы — Арзан рецепттер',
  foodIntro: 'Студенттик бюджетке ылайыктуу даамдуу тамактар (анимациялуу бышыруу open тиркемесинде!):',
  wheelTitle: '🎡 Тайпа рулеткасы',
  wheelIntro: 'Аттарды жазыңыз: /ruletka Азамат, Айгерим, Бектур',
  sleepTitle: '😴 Уйку цикли (90 мүнөт REM)',
  sleepIntro: 'Сабакка сергек туруу үчүн эң туура уктоо убакыттары:',
  panicTitle: '🆘 Сынак алдындагы тез план',
  panicIntro: 'Убакыт аз калса, 20 мүнөттүк тез даярдануу планы:',
  helpTitle: '🚀 open Бот — Бардык мүмкүнчүлүктөр',
};

const TG: BotLocaleStrings = {
  langSelectTitle: '🌐 Забонро интихоб кунед',
  langSelectText: [
    'Салом! Ба боти донишҷӯёнаи open хуш омадед.',
    'Забони дилхоҳро интихоб кунед (10 забон дастрас аст):',
  ].join('\n'),
  langSavedTitle: '✅ Забон сабт шуд: Тоҷикӣ',
  langSavedText: 'Ҳамаи менюҳо, викторина, хӯрокҳои донишҷӯён ва бот ба забони тоҷикӣ кор мекунанд.',
  welcomeGreeting: (name) => `Салом, ${name}!`,
  welcomeIntro:
    'open — платформаи тез барои донишҷӯён! Ҷадвали дарсҳо, викторинаи гурӯҳӣ, таомҳои арзон, ҳисоби хоб ва амнияти 24/7.',
  btnSchedule: '📅 Ҷадвал',
  btnHomeworks: '📚 Вазифаҳо',
  btnQuiz: '🧠 Викторина',
  btnFood: '🍽️ Хӯроки донишҷӯ',
  btnGame: '🎮 Бозии ақл',
  btnFlashcards: '🃏 Флешкортҳо',
  btnOwl: '🦉 Буми доно',
  btnWheel: '🎡 Рулетка',
  btnSleep: '😴 Давраи хоб',
  btnPanic: '🆘 Нақшаи имтиҳон',
  btnExams: '📝 Имтиҳон & GPA',
  btnLeaderboard: '🏆 Пешсафон',
  btnStickers: '✨ 15 Стикер',
  btnSecurity: '🛡️ Амният / QR',
  btnLinkProfile: '🔗 Пайвасти профил',
  btnMotivation: '🔥 Ҳавасмандӣ',
  btnLanguage: '🌐 Забон / Language',
  quizMenuTitle: '🧠 Созандаи Викторина',
  quizMenuDesc:
    'Навъи савол, миқдор ва вақтро интихоб кунед! Дар гурӯҳ ё канал оғоз кунед — бот кӣ чандто ёфт худаш мефиристад.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Викторина (${idx}/${total}) · ${topic} · ⏱️ ${seconds}с`,
  quizTimerHint: (seconds) => `⏳ Таймер: дар ${seconds} сония ҷавоб диҳед!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Викторина ба ${target} фиристода шуд! ${count} савол, ҳар кадом ${seconds}с.`,
  quizLeaderboardTitle: '🏆 Натиҷаи Викторина — Кӣ чандто ёфт?',
  quizNoParticipants: 'Ҳоло касе ҷавоб надодааст.',
  quizCorrectReply: (score, streak) => `✅ Дуруст! Хол: ${score} · Силсила: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Нодуруст. Дуруст: ${correctText} · Хол: ${score}`,
  quizAlreadyAnswered: 'Шумо аллакай ба ин савол ҷавоб додед!',
  quizFinishBtn: '🏁 Анҷом ва фиристодани натиҷа',
  quizNextBtn: '➡️ Саволи навбатӣ',
  foodTitle: '🍽️ Хӯроки донишҷӯ — Таомҳои арзон',
  foodIntro: 'Таомҳои болаззат ва арзон (пухтупази аниматсионӣ дар барномаи open!):',
  wheelTitle: '🎡 Рулеткаи гурӯҳ',
  wheelIntro: 'Номҳоро нависед: /ruletka Алӣ, Мадина, Суҳроб',
  sleepTitle: '😴 Ҳисобкунаки хоб (90 дақ REM)',
  sleepIntro: 'Беҳтарин вақти хоб барои бедоршавии бардам:',
  panicTitle: '🆘 Реҷаи наҷоти имтиҳон',
  panicIntro: 'Вақт кам монд? Ин нақшаи тези 20-дақиқаро иҷро кунед:',
  helpTitle: '🚀 open Бот — Ҳамаи имкониятҳо',
};

const AR: BotLocaleStrings = {
  langSelectTitle: '🌐 اختر اللغة · Choose Language',
  langSelectText: [
    'أهلاً بك في بوت open للطلاب!',
    'يرجى اختيار لغتك المفضلة للمتابعة (يتوفر 10 لغات):',
  ].join('\n'),
  langSavedTitle: '✅ تم حفظ اللغة: العربية',
  langSavedText: 'تم تحويل القوائم والمسابقات ووصفات الطلاب إلى اللغة العربية.',
  welcomeGreeting: (name) => `مرحباً، ${name}!`,
  welcomeIntro:
    'منصة open للطلاب! جدول الدروس، مسابقة القنوات والمجموعات، وجبات الطلاب الاقتصادية، حاسبة النوم والأمان على مدار الساعة.',
  btnSchedule: '📅 الجدول',
  btnHomeworks: '📚 الواجبات',
  btnQuiz: '🧠 المسابقة (مجموعات)',
  btnFood: '🍽️ طعام الطالب',
  btnGame: '🎮 تحدي العقل',
  btnFlashcards: '🃏 البطاقات',
  btnOwl: '🦉 البومة الذكية',
  btnWheel: '🎡 عجلة الحظ',
  btnSleep: '😴 دورات النوم',
  btnPanic: '🆘 خطة الامتحان',
  btnExams: '📝 الامتحانات',
  btnLeaderboard: '🏆 المتصدرون',
  btnStickers: '✨ 15 ملصقاً',
  btnSecurity: '🛡️ الأمان / QR',
  btnLinkProfile: '🔗 ربط الحساب',
  btnMotivation: '🔥 تحفيز',
  btnLanguage: '🌐 اللغة / Language',
  quizMenuTitle: '🧠 منشئ المسابقات المباشرة',
  quizMenuDesc:
    'اختر نوع الأسئلة والعدد والمؤقت الدائري! أرسلها إلى مجموعتك أو قناتك وسيعلن البوت عن الفائزين تلقائياً.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 مسابقة (${idx}/${total}) · ${topic} · ⏱️ ${seconds}ث`,
  quizTimerHint: (seconds) => `⏳ مؤقت دائري: أجب خلال ${seconds} ثانية!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ تم إرسال المسابقة إلى ${target}! ${count} أسئلة، ${seconds}ث لكل سؤال.`,
  quizLeaderboardTitle: '🏆 النتائج النهائية للمسابقة',
  quizNoParticipants: 'لم يُسجل أي مشارك في هذه الجولة بعد.',
  quizCorrectReply: (score, streak) => `✅ إجابة صحيحة! نقاطك: ${score} · السلسلة: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ خطأ. الصحيح: ${correctText} · نقاطك: ${score}`,
  quizAlreadyAnswered: 'لقد أجبت على هذا السؤال بالفعل!',
  quizFinishBtn: '🏁 إنهاء وإرسال النتائج',
  quizNextBtn: '➡️ السؤال التالي',
  foodTitle: '🍽️ طعام الطالب — وصفات اقتصادية',
  foodIntro: 'وجبات سريعة ورخيصة للطلاب (الطبخ المتحرك متاح داخل تطبيق open!):',
  wheelTitle: '🎡 عجلة الاختيار العشوائي',
  wheelIntro: 'أرسل الأسماء مفصولة بفاصلة: /ruletka علي, سارة, كريم',
  sleepTitle: '😴 حاسبة دورات النوم (90 دقيقة)',
  sleepIntro: 'أفضل أوقات النوم لتستيقظ بنشاط قبل محاضرتك:',
  panicTitle: '🆘 خطة الطوارئ للامتحان',
  panicIntro: 'الوقت ضيق؟ اتبع خطة المراجعة السريعة لمدة 20 دقيقة:',
  helpTitle: '🚀 بوت open — جميع الميزات',
};

const DE: BotLocaleStrings = {
  langSelectTitle: '🌐 Sprache wählen',
  langSelectText: [
    'Hallo! Willkommen beim open Studenten-Bot.',
    'Bitte wähle deine bevorzugte Sprache (10 Sprachen verfügbar):',
  ].join('\n'),
  langSavedTitle: '✅ Sprache gespeichert: Deutsch',
  langSavedText: 'Alle Menüs, Gruppen-Quizze, günstige Studentengerichte und Tools sind jetzt auf Deutsch.',
  welcomeGreeting: (name) => `Hallo, ${name}!`,
  welcomeIntro:
    'Willkommen bei open — deiner schnellen Studenten-App! Stundenplan, Gruppen-Quiz mit Timer, günstige Rezepte, Schlafrechner und 24/7 Schutz.',
  btnSchedule: '📅 Stundenplan',
  btnHomeworks: '📚 Aufgaben',
  btnQuiz: '🧠 Live-Quiz',
  btnFood: '🍽️ Mensa & Rezepte',
  btnGame: '🎮 Denkspiel',
  btnFlashcards: '🃏 Lernkarten',
  btnOwl: '🦉 Schlaue Eule',
  btnWheel: '🎡 Glücksrad',
  btnSleep: '😴 Schlafzyklen',
  btnPanic: '🆘 Prüfungs-Notfall',
  btnExams: '📝 Prüfungen',
  btnLeaderboard: '🏆 Rangliste',
  btnStickers: '✨ 15 Sticker',
  btnSecurity: '🛡️ Sicherheit / QR',
  btnLinkProfile: '🔗 Profil verknüpfen',
  btnMotivation: '🔥 Motivation',
  btnLanguage: '🌐 Sprache / Language',
  quizMenuTitle: '🧠 Quiz-Konfigurator & Arena',
  quizMenuDesc:
    'Fragetyp, Fragenlimit & runden Countdown wählen! Im Kanal oder in der Gruppe starten — Ergebnisse kommen automatisch.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 Quiz (${idx}/${total}) · ${topic} · ⏱️ ${seconds}s`,
  quizTimerHint: (seconds) => `⏳ Runder Timer: Antworte in ${seconds} Sekunden!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ Quiz an ${target} gesendet! ${count} Fragen, je ${seconds}s.`,
  quizLeaderboardTitle: '🏆 Endergebnis — Wer hat wie viel gewusst?',
  quizNoParticipants: 'Noch keine Antworten in dieser Runde.',
  quizCorrectReply: (score, streak) => `✅ Richtig! Punkte: ${score} · Serie: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ Falsch. Richtig: ${correctText} · Punkte: ${score}`,
  quizAlreadyAnswered: 'Du hast diese Frage schon beantwortet!',
  quizFinishBtn: '🏁 Beenden & Ergebnisse posten',
  quizNextBtn: '➡️ Nächste Frage',
  foodTitle: '🍽️ Günstige Studenten-Gerichte',
  foodIntro: 'Preiswerte & schnelle Rezepte (animiertes Kochen in der open App!):',
  wheelTitle: '🎡 Faires Gruppen-Rad',
  wheelIntro: 'Namen mit Komma senden: /ruletka Lukas, Mia, Noah',
  sleepTitle: '😴 REM-Schlafphasen-Rechner',
  sleepIntro: 'Optimale Schlafzeiten in 90-Minuten-Zyklen:',
  panicTitle: '🆘 Last-Minute Prüfungsplan',
  panicIntro: 'Wenig Zeit vor der Klausur? Hier ist dein 20-Minuten-Fokusplan:',
  helpTitle: '🚀 open Bot — Alle Funktionen',
};

const KO: BotLocaleStrings = {
  langSelectTitle: '🌐 언어 선택 · Language',
  langSelectText: [
    '안녕하세요! open 대학생 봇에 오신 것을 환영합니다.',
    '계속하려면 언어를 선택하세요 (10개 언어 지원):',
  ].join('\n'),
  langSavedTitle: '✅ 언어가 저장되었습니다: 한국어',
  langSavedText: '모든 메뉴, 그룹 퀴즈, 자취생 가성비 요리, 수면 계산기가 한국어로 설정되었습니다.',
  welcomeGreeting: (name) => `안녕하세요, ${name}님!`,
  welcomeIntro:
    'open — 빠른 대학생 플랫폼! 시간표, 채널/그룹 라이브 퀴즈, 가성비 자취 요리, 수면 주기 계산기 및 24시간 보안.',
  btnSchedule: '📅 시간표',
  btnHomeworks: '📚 과제',
  btnQuiz: '🧠 퀴즈 배틀',
  btnFood: '🍽️ 자취생 요리',
  btnGame: '🎮 두뇌 게임',
  btnFlashcards: '🃏 플래시카드',
  btnOwl: '🦉 도우미 부엉이',
  btnWheel: '🎡 랜덤 룰렛',
  btnSleep: '😴 수면 사이클',
  btnPanic: '🆘 시험 긴급 구조',
  btnExams: '📝 시험 & GPA',
  btnLeaderboard: '🏆 리더보드',
  btnStickers: '✨ 스티커 15종',
  btnSecurity: '🛡️ 보안 / QR',
  btnLinkProfile: '🔗 프로필 연결',
  btnMotivation: '🔥 동기부여',
  btnLanguage: '🌐 언어 / Language',
  quizMenuTitle: '🧠 라이브 퀴즈 빌더',
  quizMenuDesc:
    '문제 유형, 개수 제한, 원형 타이머를 선택하세요! 그룹이나 채널에서 진행하면 종료 시 순위가 자동 전송됩니다.',
  quizQuestionHeader: (topic, idx, total, seconds) =>
    `🧠 퀴즈 (${idx}/${total}) · ${topic} · ⏱️ ${seconds}초`,
  quizTimerHint: (seconds) => `⏳ 원형 타이머: ${seconds}초 안에 정답을 고르세요!`,
  quizGroupLaunched: (target, count, seconds) =>
    `✅ ${target}에 퀴즈가 전송되었습니다! 총 ${count}문제, 각 ${seconds}초.`,
  quizLeaderboardTitle: '🏆 최종 퀴즈 순위',
  quizNoParticipants: '아직 참여한 사람이 없습니다.',
  quizCorrectReply: (score, streak) => `✅ 정답! 점수: ${score} · 연속: ${streak}`,
  quizWrongReply: (correctText, score) => `❌ 오답. 정답: ${correctText} · 점수: ${score}`,
  quizAlreadyAnswered: '이미 이 문제에 답하셨습니다!',
  quizFinishBtn: '🏁 종료 및 결과 전송',
  quizNextBtn: '➡️ 다음 문제',
  foodTitle: '🍽️ 가성비 자취생 레시피',
  foodIntro: '저렴하고 빠른 대학생 메뉴 (open 앱에서 애니메이션 요리 체험 가능!):',
  wheelTitle: '🎡 공정한 랜덤 룰렛',
  wheelIntro: '이름을 쉼표로 입력: /ruletka 민수, 지수, 현우',
  sleepTitle: '😴 90분 렘(REM) 수면 계산기',
  sleepIntro: '수업 시간에 개운하게 일어나기 위한 최적 취침 시간:',
  panicTitle: '🆘 시험 직전 긴급 생존 플랜',
  panicIntro: '시험이 코앞인가요? 20분 초집중 요약 플랜을 따라해 보세요:',
  helpTitle: '🚀 open 봇 — 전체 기능',
};

const LOCALE_MAP: Record<BotLangCode, BotLocaleStrings> = {
  uz: UZ,
  ru: RU,
  en: EN,
  tr: TR,
  kk: KK,
  ky: KY,
  tg: TG,
  ar: AR,
  de: DE,
  ko: KO,
};

export function getBotStrings(lang?: BotLangCode | string): BotLocaleStrings {
  if (isValidBotLang(lang)) {
    return LOCALE_MAP[lang];
  }
  return UZ;
}
