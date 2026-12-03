/**
 * Payload-First Security TDD specification verifying that all Dirty Dozen
 * adversarial payloads violate the Firestore security rules invariants.
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when available.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'delete';
  path: string;
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin on Signup',
    operation: 'create',
    path: '/users/attacker_1',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker_1',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      role: 'admin',
      masteredWordIds: [],
      notificationsEnabled: false,
      reminderTime: '18:00',
      monthlyGoalXp: 1000,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "incoming().role == 'learner'",
  },
  {
    id: 2,
    name: 'PII Cross-Read',
    operation: 'get',
    path: '/users/victim_1',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    operation: 'update',
    path: '/publicProfiles/user_1',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { isVerified: true, xp: 100 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidPublicProfile() hasOnly check',
  },
  {
    id: 4,
    name: 'Admin Email Spoofing (Unverified)',
    operation: 'create',
    path: '/vocabulary/word_spoof',
    actor: { uid: 'spoof_1', email: 'magyar.orsolya1@gmail.com', email_verified: false },
    payload: { english: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Forum Post',
    operation: 'create',
    path: '/forumPosts/post_spoof',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { authorId: 'user_2', title: 'Hello', content: 'Spoofing another author' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().authorId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Non-Admin Vocabulary Tampering',
    operation: 'create',
    path: '/vocabulary/word_hack',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { english: 'Hacked', chapter: 'daily' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow create: if isAdmin()',
  },
  {
    id: 7,
    name: 'ID Poisoning with Oversized/Invalid Path Variable',
    operation: 'create',
    path: '/forumPosts/' + 'a!@#'.repeat(60),
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { authorId: 'user_1', title: 'Bad ID', content: 'Testing ID guard' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isValidId(postId) regex & <= 128 size",
  },
  {
    id: 8,
    name: 'Unbounded Array Exhaustion',
    operation: 'update',
    path: '/users/user_1',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { masteredWordIds: Array.from({ length: 250 }, (_, i) => `w_${i}`) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.masteredWordIds.size() <= 200',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/forumPosts/post_time',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 10,
    name: 'Desynchronized Like Counter',
    operation: 'update',
    path: '/forumPosts/post_1',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { likesCount: 9999 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'likesCount == existing().likesCount + 1 && existsAfter(.../likes/{uid})',
  },
  {
    id: 11,
    name: 'Orphaned Reply Creation',
    operation: 'create',
    path: '/forumPosts/missing_post/replies/reply_1',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { postId: 'missing_post', authorId: 'user_1', content: 'Orphan' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/forumPosts/$(postId))',
  },
  {
    id: 12,
    name: 'Value Poisoning on Allowed Update Field',
    operation: 'update',
    path: '/publicProfiles/user_1',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { xp: -5000 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidPublicProfile() enforces data.xp >= 0',
  },
];
