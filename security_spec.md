# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` holds email and personal settings and is readable/writable ONLY by `userId == request.auth.uid` or `isAdmin()`. Public leaderboard data lives separately in `/publicProfiles/{userId}` without any email or PII.
2. **No Self-Assigned Admin Roles**: On `/users/{userId}` creation, `role` MUST be `'learner'`. Non-admins cannot alter `role`, `uid`, `email`, or `createdAt` on updates.
3. **Master Gate Enforcement**:
   - `/users/{userId}/dailyStats/{dateKey}` requires parent `/users/{userId}` to exist.
   - `/forumPosts/{postId}/replies/{replyId}` and `/forumPosts/{postId}/likes/{userId}` require parent `/forumPosts/{postId}` to exist.
4. **Atomic Like & Reply Counters**:
   - Creating a like at `/forumPosts/{postId}/likes/{uid}` requires `getAfter(/forumPosts/{postId}).data.likesCount == existingLikes + 1` in the same batch.
   - Updating `likesCount` on `/forumPosts/{postId}` requires the corresponding like doc to exist/disappear via `existsAfter()`.
5. **Admin-Only Vocabulary Writes**: Only verified admins (`magyar.orsolya1@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create, update, or delete `/vocabulary/{wordId}`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps MUST equal `request.time`. `createdAt` is immutable on update.
7. **Verified Users Only**: All write operations mandate `request.auth.token.email_verified == true`.
8. **Strict Key & Size Enforcement**: Every string has `.size()` caps, every ID matches `^[a-zA-Z0-9_\-]+$`, `masteredWordIds` is bounded `<= 200`, and no shadow/unknown keys are allowed.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Self-Assigned Admin on Signup**: Create `/users/attacker` with `{ role: "admin", ... }`.
2. **PII Cross-Read**: Authenticated user `u2` attempts `get` on `/users/u1`.
3. **Shadow Field Injection**: Update `/publicProfiles/u1` adding ghost key `{ isVerified: true }`.
4. **Email Spoofing (Unverified)**: Request with `token.email == "magyar.orsolya1@gmail.com"` and `email_verified: false` creating `/vocabulary/w1`.
5. **Identity Spoofing on Forum Post**: User `u1` creates `/forumPosts/p1` with `authorId: "u2"`.
6. **Non-Admin Vocabulary Tampering**: Regular learner `u1` attempts to create/update `/vocabulary/w1`.
7. **ID Poisoning**: Create `/forumPosts/<1500-char-invalid-id!@#>` with oversized/illegal ID.
8. **Unbounded Array / Resource Exhaustion**: Update `/users/u1` with `masteredWordIds` containing 250 entries.
9. **Client Timestamp Forgery**: Create `/forumPosts/p1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Desynchronized Like Counter**: Update `/forumPosts/p1` setting `likesCount: 9999` without atomic like doc in `/likes/{uid}`.
11. **Orphaned Reply Creation**: Create `/forumPosts/nonexistent/replies/r1` when parent post does not exist.
12. **Value Poisoning on Allowed Update Field**: Update `/publicProfiles/u1` setting `xp: -5000` or `displayName: "<500 chars>"`.
