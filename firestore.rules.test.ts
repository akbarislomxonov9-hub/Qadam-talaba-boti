// Security verification test suite specification for Dirty Dozen payloads
// Verifies Identity, Integrity, and State constraints against firestore.rules

export interface DirtyDozenCase {
  id: string;
  description: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update';
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 'DD-01', description: 'Unauthenticated read on /users/u1', collection: 'users', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', description: 'Cross-user PII read on /users/other', collection: 'users', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', description: 'Unverified email write on /schedules/s1', collection: 'schedules', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', description: 'Identity spoofing ownerId != auth.uid on /homeworks/h1', collection: 'homeworks', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', description: 'Shadow field injection (isAdmin: true) on /grades/g1', collection: 'grades', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', description: 'ID Poisoning (>128 chars) on /schedules', collection: 'schedules', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', description: 'Owner mutation on update in /exams/e1', collection: 'exams', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', description: 'Timestamp forgery (createdAt != request.time) on /homeworks/h1', collection: 'homeworks', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', description: 'Blanket list query without ownerId == auth.uid on /schedules', collection: 'schedules', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', description: 'Leaderboard XP overflow (xp > 100000) on /leaderboard/u1', collection: 'leaderboard', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', description: 'Invalid homework status enum on /homeworks/h1', collection: 'homeworks', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', description: 'Immutable uid mutation on /users/u1', collection: 'users', operation: 'update', expected: 'PERMISSION_DENIED' },
];
