export type DayOfWeek =
  | 'Dushanba'
  | 'Seshanba'
  | 'Chorshanba'
  | 'Payshanba'
  | 'Juma'
  | 'Shanba';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
];

export type LessonType = "Ma'ruza" | 'Amaliyot' | 'Laboratoriya' | 'Seminar';
export type HomeworkPriority = 'Muhim' | "O'rta" | 'Oddiy';
export type HomeworkStatus = 'pending' | 'completed';
export type ExamFormat = 'Yozma' | 'Test' | "Og'zaki" | 'Amaliy';
export type AssessmentType =
  | 'Oraliq nazorat'
  | 'Yakuniy nazorat'
  | 'Joriy baho'
  | 'Amaliy ish';

export type AppSurfaceMode = 'web' | 'bot';

export type ButtonColorVariant =
  | 'azure'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'cyan';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  groupName: string;
  telegramUsername?: string;
  telegramChatId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TelegramSessionUser {
  id: string;
  username: string;
  displayName: string;
  groupName: string;
  telegramId?: string;
  phone?: string;
  profileLinked: boolean;
  userbotConnected?: boolean;
  codeLength: 6 | 8;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  groupName: string;
  xp: number;
  gpa: number;
  completedHomeworks: number;
  streakDays: number;
  isPublic: boolean;
  updatedAt?: unknown;
}

export interface ScheduleItem {
  id: string;
  ownerId: string;
  dayOfWeek: DayOfWeek;
  subject: string;
  teacher: string;
  room: string;
  startTime: string;
  endTime: string;
  lessonType: LessonType;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HomeworkItem {
  id: string;
  ownerId: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  priority: HomeworkPriority;
  status: HomeworkStatus;
  sentToTelegram: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamItem {
  id: string;
  ownerId: string;
  subject: string;
  examDate: string;
  examTime: string;
  room: string;
  format: ExamFormat;
  remindedOnTelegram: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GradeItem {
  id: string;
  ownerId: string;
  subject: string;
  assessmentType: AssessmentType;
  score: number;
  maxScore: number;
  credits: number;
  date: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InlineButtonSpec {
  text: string;
  callbackData?: string;
  webAppUrl?: string;
  color?: ButtonColorVariant;
}

export type SecurityVerdict = 'safe' | 'suspicious' | 'dangerous';

export interface SecurityScanReport {
  kind: 'link' | 'qr' | 'file' | 'image' | 'message';
  verdict: SecurityVerdict;
  score: number;
  title: string;
  summary: string;
  reasons: string[];
  extractedTarget?: string;
  sha256?: string;
  detectedType?: string;
}

export interface IncomingSenderInfo {
  fullName: string;
  telegramId: string;
  username?: string;
  phone?: string;
  contentType: 'matn' | 'rasm' | 'video' | 'audio' | 'fayl' | 'qr';
  previewText?: string;
  fileName?: string;
}

export interface MediaPreviewPayload {
  kind: 'photo' | 'video' | 'audio' | 'document';
  fileName?: string;
  mimeType?: string;
  mediaUrl?: string;
  dataUrl?: string;
}

export interface ExtractedHomeworkDraft {
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  priority: HomeworkPriority;
}

export interface BotMessage {
  id: string;
  sender: 'user' | 'bot';
  command?: string;
  title?: string;
  text: string;
  stickerPath?: string;
  mediaPreview?: MediaPreviewPayload;
  buttons?: InlineButtonSpec[][];
  securityReport?: SecurityScanReport;
  senderGuard?: IncomingSenderInfo;
  sentLive?: boolean;
  timestamp: string;
}

export interface StudyNoteItem {
  id: string;
  subject: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface FlashcardItem {
  id: string;
  subject: string;
  question: string;
  answer: string;
  mastered: boolean;
}

export interface OwlChatMessage {
  id: string;
  role: 'user' | 'owl';
  text: string;
  stickerPath?: string;
  timestamp: string;
}

export const FIELD_LIMITS = {
  id: 128,
  displayName: 80,
  groupName: 40,
  subject: 100,
  teacher: 80,
  room: 40,
  title: 160,
  description: 1000,
  date: 32,
  telegramUsername: 64,
  telegramChatId: 32,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
