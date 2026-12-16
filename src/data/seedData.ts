import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
} from '../types/qadam';

export const HERO_GLASS_IMAGE =
  '/src/assets/images/hero_owl_teacher_1797415061281.jpg';
export const STICKER_WELCOME_IMAGE =
  '/src/assets/images/sticker_welcome_owl_1797325647498.jpg';
export const STICKER_HOMEWORK_IMAGE =
  '/src/assets/images/sticker_homework_rocket_1797325648036.jpg';
export const STICKER_TROPHY_IMAGE =
  '/src/assets/images/sticker_trophy_crown_1797325647298.jpg';
export const STICKER_SHIELD_IMAGE =
  '/src/assets/images/sticker_shield_guard_1797327761167.jpg';
export const STICKER_SCHEDULE_IMAGE =
  '/src/assets/images/sticker_schedule_clock_1797327761272.jpg';
export const STICKER_DIPLOMA_IMAGE =
  '/src/assets/images/sticker_diploma_star_1797327760159.jpg';
export const STICKER_OWL_GENIUS_IMAGE =
  '/src/assets/images/sticker_owl_genius_1797337444290.jpg';
export const STICKER_FOCUS_IMAGE =
  '/src/assets/images/sticker_focus_crystal_1797337444318.jpg';
export const STICKER_NOTES_IMAGE =
  '/src/assets/images/sticker_notes_book_1797337443259.jpg';
export const STICKER_MEDAL_IMAGE =
  '/src/assets/images/sticker_exam_medal_1797337448244.jpg';
export const STICKER_COFFEE_IMAGE =
  '/src/assets/images/sticker_coffee_break_1797337443724.jpg';
export const STICKER_STREAK_IMAGE =
  '/src/assets/images/sticker_streak_fire_1797337465858.jpg';
export const STICKER_IDEA_IMAGE =
  '/src/assets/images/sticker_brain_bulb_1797337465696.jpg';
export const STICKER_KEY_IMAGE =
  '/src/assets/images/sticker_campus_key_1797337465858.jpg';
export const STICKER_GIFT_IMAGE =
  '/src/assets/images/sticker_celebrate_gift_1797337466867.jpg';
export const BOT_AVATAR_IMAGE =
  '/src/assets/images/bot_profile_avatar_1797326519784.jpg';
export const BOT_DESCRIPTION_BANNER_IMAGE =
  '/src/assets/images/bot_description_pro_banner_1797337819521.jpg';

export const PREMIUM_STICKERS = [
  { key: 'welcome', label: 'Salomlashish', src: STICKER_WELCOME_IMAGE },
  { key: 'owl_genius', label: 'Boyqush AI', src: STICKER_OWL_GENIUS_IMAGE },
  { key: 'homework', label: 'Vazifa raketasi', src: STICKER_HOMEWORK_IMAGE },
  { key: 'trophy', label: 'G‘alaba toji', src: STICKER_TROPHY_IMAGE },
  { key: 'shield', label: 'Xavfsizlik qalqoni', src: STICKER_SHIELD_IMAGE },
  { key: 'schedule', label: 'Dars soati', src: STICKER_SCHEDULE_IMAGE },
  { key: 'diploma', label: 'A’lochi yulduzi', src: STICKER_DIPLOMA_IMAGE },
  { key: 'focus', label: 'Fokus qumsoati', src: STICKER_FOCUS_IMAGE },
  { key: 'notes', label: 'Konspekt kitobi', src: STICKER_NOTES_IMAGE },
  { key: 'medal', label: 'Imtihon medali', src: STICKER_MEDAL_IMAGE },
  { key: 'coffee', label: 'Tanaffus qahvasi', src: STICKER_COFFEE_IMAGE },
  { key: 'streak', label: 'Kunlik olov', src: STICKER_STREAK_IMAGE },
  { key: 'idea', label: 'Yorqin g‘oya', src: STICKER_IDEA_IMAGE },
  { key: 'key', label: 'Profil kaliti', src: STICKER_KEY_IMAGE },
  { key: 'gift', label: 'Bayram sovg‘asi', src: STICKER_GIFT_IMAGE },
] as const;

export const SAMPLE_STUDY_NOTES = [
  {
    id: 'note_1',
    subject: 'Algoritmlar va ma’lumotlar tuzilmasi',
    title: 'Dijkstra vs A* qisqa yo‘l algoritmlari',
    content:
      'Dijkstra manfiy vaznsiz barcha qirralarni kengaytiradi (O((V+E) log V)). A* esa evristika h(n) yordamida maqsadga yaqin tugunlarni ustuvor tekshiradi.',
    updatedAt: '2026-12-14',
  },
  {
    id: 'note_2',
    subject: 'Ma’lumotlar bazasi tizimlari',
    title: '3NF Normalizatsiya qoidalari',
    content:
      '1NF: atomar qiymatlar. 2NF: to‘liq funksional bog‘liqlik. 3NF: tranzitiv bog‘liqliklar yo‘q.',
    updatedAt: '2026-12-13',
  },
];

export const SAMPLE_FLASHCARDS = [
  {
    id: 'fc_1',
    subject: 'Algoritmlar',
    question: 'Binary Search vaqt murakkabligi qanday?',
    answer: 'O(log n) — saralangan massivda har qadamda qidiruv maydoni 2 barobar qisqaradi.',
    mastered: false,
  },
  {
    id: 'fc_2',
    subject: 'Ma’lumotlar bazasi',
    question: 'ACID qisqartmasi nimani anglatadi?',
    answer: 'Atomicity, Consistency, Isolation, Durability — tranzaksiya kafolatlari.',
    mastered: true,
  },
  {
    id: 'fc_3',
    subject: 'Kompyuter tarmoqlari',
    question: 'HTTPS qaysi standart portdan foydalanadi?',
    answer: 'TCP 443 porti (TLS shifrlash qatlami bilan).',
    mastered: false,
  },
];

export const SAMPLE_SCHEDULES: ScheduleItem[] = [
  {
    id: 'sch_1',
    ownerId: 'demo',
    dayOfWeek: 'Dushanba',
    subject: 'Algoritmlar va ma’lumotlar tuzilmasi',
    teacher: 'Prof. Rustamov A.',
    room: 'A-304',
    startTime: '08:30',
    endTime: '09:50',
    lessonType: "Ma'ruza",
  },
  {
    id: 'sch_2',
    ownerId: 'demo',
    dayOfWeek: 'Dushanba',
    subject: 'Sun’iy intellekt asoslari',
    teacher: 'Dots. Karimova M.',
    room: 'B-212',
    startTime: '10:00',
    endTime: '11:20',
    lessonType: 'Amaliyot',
  },
  {
    id: 'sch_3',
    ownerId: 'demo',
    dayOfWeek: 'Dushanba',
    subject: 'Veb dasturlash texnologiyalari',
    teacher: 'Tursunov J.',
    room: 'Lab-401',
    startTime: '11:30',
    endTime: '12:50',
    lessonType: 'Laboratoriya',
  },
  {
    id: 'sch_4',
    ownerId: 'demo',
    dayOfWeek: 'Seshanba',
    subject: 'Ma’lumotlar bazasi tizimlari',
    teacher: 'Dots. Alimov B.',
    room: 'A-208',
    startTime: '09:00',
    endTime: '10:20',
    lessonType: "Ma'ruza",
  },
  {
    id: 'sch_5',
    ownerId: 'demo',
    dayOfWeek: 'Seshanba',
    subject: 'Diskret matematika',
    teacher: 'Nazarova D.',
    room: 'C-115',
    startTime: '10:30',
    endTime: '11:50',
    lessonType: 'Seminar',
  },
  {
    id: 'sch_6',
    ownerId: 'demo',
    dayOfWeek: 'Chorshanba',
    subject: 'Kompyuter tarmoqlari',
    teacher: 'Qodirov S.',
    room: 'Lab-305',
    startTime: '08:30',
    endTime: '09:50',
    lessonType: 'Laboratoriya',
  },
  {
    id: 'sch_7',
    ownerId: 'demo',
    dayOfWeek: 'Payshanba',
    subject: 'Sun’iy intellekt asoslari',
    teacher: 'Dots. Karimova M.',
    room: 'A-402',
    startTime: '10:00',
    endTime: '11:20',
    lessonType: "Ma'ruza",
  },
  {
    id: 'sch_8',
    ownerId: 'demo',
    dayOfWeek: 'Juma',
    subject: 'Akademik ingliz tili',
    teacher: 'Usmonova Z.',
    room: 'C-210',
    startTime: '09:00',
    endTime: '10:20',
    lessonType: 'Amaliyot',
  },
];

export const SAMPLE_HOMEWORKS: HomeworkItem[] = [
  {
    id: 'hw_1',
    ownerId: 'demo',
    subject: 'Algoritmlar va ma’lumotlar tuzilmasi',
    title: 'Dijkstra va A* algoritmlarini TypeScriptda amalga oshirish',
    description: 'Grafning eng qisqa yo‘lini topish funksiyasi va vaqt murakkabligi tahlili.',
    dueDate: '2026-12-17',
    priority: 'Muhim',
    status: 'pending',
    sentToTelegram: true,
  },
  {
    id: 'hw_2',
    ownerId: 'demo',
    subject: 'Ma’lumotlar bazasi tizimlari',
    title: '3NF normalizatsiya va murakkab JOIN so‘rovlari',
    description: 'Talabalar tizimi uchun ER-diagramma va 10 ta optimallashtirilgan SQL so‘rov.',
    dueDate: '2026-12-19',
    priority: "O'rta",
    status: 'pending',
    sentToTelegram: false,
  },
  {
    id: 'hw_3',
    ownerId: 'demo',
    subject: 'Veb dasturlash texnologiyalari',
    title: 'Liquid Glass komponentlar kutubxonasi',
    description: 'Responsive mobil va desktop interfeys maketini yaratish.',
    dueDate: '2026-12-15',
    priority: 'Oddiy',
    status: 'completed',
    sentToTelegram: true,
  },
];

export const SAMPLE_EXAMS: ExamItem[] = [
  {
    id: 'ex_1',
    ownerId: 'demo',
    subject: 'Algoritmlar va ma’lumotlar tuzilmasi',
    examDate: '2026-12-22',
    examTime: '09:00',
    room: 'Bosh bino · 101-zal',
    format: 'Yozma',
    remindedOnTelegram: true,
  },
  {
    id: 'ex_2',
    ownerId: 'demo',
    subject: 'Sun’iy intellekt asoslari',
    examDate: '2026-12-26',
    examTime: '14:00',
    room: 'Test markazi · 3-xona',
    format: 'Test',
    remindedOnTelegram: false,
  },
  {
    id: 'ex_3',
    ownerId: 'demo',
    subject: 'Ma’lumotlar bazasi tizimlari',
    examDate: '2026-12-29',
    examTime: '10:30',
    room: 'A-208',
    format: 'Amaliy',
    remindedOnTelegram: false,
  },
];

export const SAMPLE_GRADES: GradeItem[] = [
  {
    id: 'gr_1',
    ownerId: 'demo',
    subject: 'Algoritmlar va ma’lumotlar tuzilmasi',
    assessmentType: 'Oraliq nazorat',
    score: 94,
    maxScore: 100,
    credits: 6,
    date: '2026-12-02',
  },
  {
    id: 'gr_2',
    ownerId: 'demo',
    subject: 'Sun’iy intellekt asoslari',
    assessmentType: 'Amaliy ish',
    score: 91,
    maxScore: 100,
    credits: 5,
    date: '2026-12-06',
  },
  {
    id: 'gr_3',
    ownerId: 'demo',
    subject: 'Ma’lumotlar bazasi tizimlari',
    assessmentType: 'Oraliq nazorat',
    score: 88,
    maxScore: 100,
    credits: 5,
    date: '2026-12-09',
  },
  {
    id: 'gr_4',
    ownerId: 'demo',
    subject: 'Veb dasturlash texnologiyalari',
    assessmentType: 'Joriy baho',
    score: 97,
    maxScore: 100,
    credits: 4,
    date: '2026-12-12',
  },
];

export const COMMUNITY_LEADERBOARD_SEED: LeaderboardEntry[] = [
  {
    uid: 'peer_madina',
    displayName: 'Madina Karimova',
    groupName: 'KI-214',
    xp: 1840,
    gpa: 4.92,
    completedHomeworks: 28,
    streakDays: 19,
    isPublic: true,
  },
  {
    uid: 'peer_javohir',
    displayName: 'Javohir Rakhimov',
    groupName: 'SE-302',
    xp: 1690,
    gpa: 4.81,
    completedHomeworks: 25,
    streakDays: 14,
    isPublic: true,
  },
  {
    uid: 'peer_aziza',
    displayName: 'Aziza Toshmatova',
    groupName: 'AI-105',
    xp: 1520,
    gpa: 4.74,
    completedHomeworks: 22,
    streakDays: 12,
    isPublic: true,
  },
  {
    uid: 'peer_sardor',
    displayName: 'Sardorbek Aliyev',
    groupName: 'KI-214',
    xp: 1380,
    gpa: 4.55,
    completedHomeworks: 19,
    streakDays: 9,
    isPublic: true,
  },
];
