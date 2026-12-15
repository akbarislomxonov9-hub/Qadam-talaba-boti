import type {
  ExamItem,
  GradeItem,
  HomeworkItem,
  LeaderboardEntry,
  ScheduleItem,
} from '../types/qadam';

export const HERO_GLASS_IMAGE =
  '/src/assets/images/hero_liquid_glass_campus_1797325648083.jpg';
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
export const BOT_AVATAR_IMAGE =
  '/src/assets/images/bot_profile_avatar_1797326519784.jpg';
export const BOT_DESCRIPTION_BANNER_IMAGE =
  '/src/assets/images/bot_description_banner_1797326520191.jpg';

export const PREMIUM_STICKERS = [
  { key: 'welcome', label: 'Salomlashish', src: STICKER_WELCOME_IMAGE },
  { key: 'homework', label: 'Vazifa raketasi', src: STICKER_HOMEWORK_IMAGE },
  { key: 'trophy', label: 'G‘alaba toji', src: STICKER_TROPHY_IMAGE },
  { key: 'shield', label: 'Xavfsizlik qalqoni', src: STICKER_SHIELD_IMAGE },
  { key: 'schedule', label: 'Dars soati', src: STICKER_SCHEDULE_IMAGE },
  { key: 'diploma', label: 'A’lochi yulduzi', src: STICKER_DIPLOMA_IMAGE },
] as const;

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
