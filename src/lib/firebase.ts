import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  limit,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FIELD_LIMITS,
  ID_REGEX,
  TIME_HHMM_REGEX,
  type ExamItem,
  type GradeItem,
  type HomeworkItem,
  type LeaderboardEntry,
  type ScheduleItem,
  type UserProfile,
} from '../types/qadam';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      return false;
    }
    return true;
  }
}

void testConnection();

export function generateSafeId(prefix: string): string {
  const raw = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, FIELD_LIMITS.id);
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserProfile(profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', profile.uid));
    const safeDisplay = profile.displayName.trim().slice(0, FIELD_LIMITS.displayName) || 'Talaba';
    const safeGroup = profile.groupName.trim().slice(0, FIELD_LIMITS.groupName) || 'KI-214';

    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid: profile.uid,
        displayName: safeDisplay,
        email: profile.email.trim().slice(0, 160),
        groupName: safeGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (profile.telegramUsername) {
        payload.telegramUsername = profile.telegramUsername.trim().slice(0, FIELD_LIMITS.telegramUsername);
      }
      if (profile.telegramChatId) {
        payload.telegramChatId = profile.telegramChatId.trim().slice(0, FIELD_LIMITS.telegramChatId);
      }
      await setDoc(doc(db, 'users', profile.uid), payload);
    } else {
      const updates: Record<string, unknown> = {
        displayName: safeDisplay,
        groupName: safeGroup,
        updatedAt: serverTimestamp(),
      };
      if (profile.telegramUsername !== undefined) {
        updates.telegramUsername = profile.telegramUsername.trim().slice(0, FIELD_LIMITS.telegramUsername);
      }
      if (profile.telegramChatId !== undefined) {
        updates.telegramChatId = profile.telegramChatId.trim().slice(0, FIELD_LIMITS.telegramChatId);
      }
      await updateDoc(doc(db, 'users', profile.uid), updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LeaderboardEntry)
      .sort((a, b) => (b.xp || 0) - (a.xp || 0))
      .slice(0, 25);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncLeaderboardEntry(entry: Omit<LeaderboardEntry, 'updatedAt'>): Promise<void> {
  const path = `leaderboard/${entry.uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', entry.uid), {
      uid: entry.uid,
      displayName: entry.displayName.trim().slice(0, FIELD_LIMITS.displayName) || 'Talaba',
      groupName: entry.groupName.trim().slice(0, FIELD_LIMITS.groupName) || 'KI-214',
      xp: Math.max(0, Math.min(100000, Math.round(entry.xp))),
      gpa: Math.max(0, Math.min(5, Number(entry.gpa.toFixed(2)))),
      completedHomeworks: Math.max(0, Math.min(5000, Math.round(entry.completedHomeworks))),
      streakDays: Math.max(0, Math.min(3650, Math.round(entry.streakDays))),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserCollections(uid: string): Promise<{
  schedules: ScheduleItem[];
  homeworks: HomeworkItem[];
  exams: ExamItem[];
  grades: GradeItem[];
}> {
  const scheduleQ = query(collection(db, 'schedules'), where('ownerId', '==', uid), limit(60));
  const homeworkQ = query(collection(db, 'homeworks'), where('ownerId', '==', uid), limit(60));
  const examQ = query(collection(db, 'exams'), where('ownerId', '==', uid), limit(40));
  const gradeQ = query(collection(db, 'grades'), where('ownerId', '==', uid), limit(80));

  try {
    const [sSnap, hSnap, eSnap, gSnap] = await Promise.all([
      getDocs(scheduleQ),
      getDocs(homeworkQ),
      getDocs(examQ),
      getDocs(gradeQ),
    ]);
    return {
      schedules: sSnap.docs.map((d) => d.data() as ScheduleItem),
      homeworks: hSnap.docs.map((d) => d.data() as HomeworkItem),
      exams: eSnap.docs.map((d) => d.data() as ExamItem),
      grades: gSnap.docs.map((d) => d.data() as GradeItem),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'user-collections');
  }
}

export async function createScheduleDoc(item: Omit<ScheduleItem, 'createdAt' | 'updatedAt'>): Promise<void> {
  if (!ID_REGEX.test(item.id) || !TIME_HHMM_REGEX.test(item.startTime) || !TIME_HHMM_REGEX.test(item.endTime)) {
    throw new Error("Dars vaqti yoki identifikator formati noto'g'ri");
  }
  const path = `schedules/${item.id}`;
  try {
    await setDoc(doc(db, 'schedules', item.id), {
      ...item,
      subject: item.subject.trim().slice(0, FIELD_LIMITS.subject),
      teacher: item.teacher.trim().slice(0, FIELD_LIMITS.teacher),
      room: item.room.trim().slice(0, FIELD_LIMITS.room),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScheduleDoc(id: string): Promise<void> {
  const path = `schedules/${id}`;
  try {
    await deleteDoc(doc(db, 'schedules', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createHomeworkDoc(item: Omit<HomeworkItem, 'createdAt' | 'updatedAt'>): Promise<void> {
  if (!ID_REGEX.test(item.id)) {
    throw new Error("Vazifa identifikatori noto'g'ri");
  }
  const path = `homeworks/${item.id}`;
  try {
    await setDoc(doc(db, 'homeworks', item.id), {
      ...item,
      subject: item.subject.trim().slice(0, FIELD_LIMITS.subject),
      title: item.title.trim().slice(0, FIELD_LIMITS.title),
      description: item.description.trim().slice(0, FIELD_LIMITS.description),
      dueDate: item.dueDate.trim().slice(0, FIELD_LIMITS.date),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHomeworkStatusDoc(id: string, status: 'pending' | 'completed'): Promise<void> {
  const path = `homeworks/${id}`;
  try {
    await updateDoc(doc(db, 'homeworks', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markHomeworkTelegramDoc(id: string): Promise<void> {
  const path = `homeworks/${id}`;
  try {
    await updateDoc(doc(db, 'homeworks', id), {
      sentToTelegram: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHomeworkDoc(id: string): Promise<void> {
  const path = `homeworks/${id}`;
  try {
    await deleteDoc(doc(db, 'homeworks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createExamDoc(item: Omit<ExamItem, 'createdAt' | 'updatedAt'>): Promise<void> {
  if (!ID_REGEX.test(item.id) || !TIME_HHMM_REGEX.test(item.examTime)) {
    throw new Error("Imtihon vaqti yoki identifikatori noto'g'ri");
  }
  const path = `exams/${item.id}`;
  try {
    await setDoc(doc(db, 'exams', item.id), {
      ...item,
      subject: item.subject.trim().slice(0, FIELD_LIMITS.subject),
      examDate: item.examDate.trim().slice(0, FIELD_LIMITS.date),
      room: item.room.trim().slice(0, FIELD_LIMITS.room),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markExamRemindedDoc(id: string): Promise<void> {
  const path = `exams/${id}`;
  try {
    await updateDoc(doc(db, 'exams', id), {
      remindedOnTelegram: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExamDoc(id: string): Promise<void> {
  const path = `exams/${id}`;
  try {
    await deleteDoc(doc(db, 'exams', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGradeDoc(item: Omit<GradeItem, 'createdAt' | 'updatedAt'>): Promise<void> {
  if (!ID_REGEX.test(item.id)) {
    throw new Error("Baho identifikatori noto'g'ri");
  }
  const path = `grades/${item.id}`;
  try {
    await setDoc(doc(db, 'grades', item.id), {
      ...item,
      subject: item.subject.trim().slice(0, FIELD_LIMITS.subject),
      score: Math.max(0, Math.min(100, Number(item.score))),
      maxScore: Math.max(1, Math.min(100, Number(item.maxScore))),
      credits: Math.max(1, Math.min(10, Number(item.credits))),
      date: item.date.trim().slice(0, FIELD_LIMITS.date),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGradeDoc(id: string): Promise<void> {
  const path = `grades/${id}`;
  try {
    await deleteDoc(doc(db, 'grades', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
