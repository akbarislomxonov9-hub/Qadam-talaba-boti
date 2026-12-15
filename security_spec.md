# Security Specification & Invariants

## 1. Data Invariants
1. A private user profile in `/users/{userId}` can only be read, created, or updated by the authenticated owner whose `request.auth.uid == userId` and `email_verified == true`.
2. Public leaderboard entries in `/leaderboard/{userId}` contain zero PII (`email`, `telegramChatId` are excluded) and must satisfy `isPublic == true`, `xp` in `[0, 100000]`, `gpa` in `[0, 5]`.
3. Every record in `/schedules/{scheduleId}`, `/homeworks/{homeworkId}`, `/exams/{examId}`, and `/grades/{gradeId}` MUST carry `ownerId == request.auth.uid` on creation, preserve `ownerId` and `createdAt` immutably on update, and restrict `get`, `list`, `update`, and `delete` strictly to `resource.data.ownerId == request.auth.uid`.
4. All document IDs (`userId`, `scheduleId`, `homeworkId`, `examId`, `gradeId`) must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.
5. All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected PERMISSION_DENIED)
1. **Unauthenticated read on `/users/{uid}`**: `auth = null` -> DENIED.
2. **Cross-user PII read on `/users/otherUid`**: `auth.uid = 'user1'` -> DENIED.
3. **Unverified email write on `/schedules/{id}`**: `email_verified = false` -> DENIED.
4. **Identity spoofing on `/homeworks/{id}`**: `ownerId = 'victimUid'` while `auth.uid = 'attackerUid'` -> DENIED.
5. **Shadow field injection ("ghost field")**: creating `/grades/{id}` with extra field `isAdmin: true` -> DENIED.
6. **ID Poisoning**: creating `/schedules/<1500_char_string>` -> DENIED.
7. **Owner mutation on update**: updating `/exams/{id}` to change `ownerId` -> DENIED.
8. **Timestamp forgery**: creating `/homeworks/{id}` with client-chosen `createdAt` != `request.time` -> DENIED.
9. **Blanket list scraping on `/schedules`**: listing `/schedules` without `ownerId == request.auth.uid` filter -> DENIED.
10. **Leaderboard score overflow**: setting `xp: 9999999` or `gpa: 99` on `/leaderboard/{uid}` -> DENIED.
11. **Terminal homework status tampering**: changing `status` to invalid enum `'hacked'` -> DENIED.
12. **Unallowed update key on `/users/{uid}`**: attempting to mutate `uid` or `createdAt` -> DENIED.
