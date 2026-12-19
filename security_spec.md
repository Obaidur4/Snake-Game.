# Snake Arena — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every write to `/players/{userId}`, `/players/{userId}/private/{docId}`, `/leaderboard_best/{entryId}`, and `/scores/{scoreId}` must come from an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`) whose `request.auth.uid` matches the record's `userId`.
2. **PII Isolation**: Email addresses live strictly under `/players/{userId}/private/account`, readable and writable only by `userId == request.auth.uid` (no `list`, no public read). Public `/players/{userId}`, `/leaderboard_best/{entryId}`, and `/scores/{scoreId}` documents never contain email, phone, or address fields.
3. **Anti-Cheat Score Plausibility**:
   - `foodCollected >= 1 && foodCollected <= 600`
   - `bonusFoodCollected >= 0 && bonusFoodCollected <= 200`
   - `score >= foodCollected && score <= foodCollected + bonusFoodCollected * 2 && score <= 1000`
   - `durationMs >= foodCollected * 60 && durationMs <= 3600000`
   - For `time_challenge`: `durationMs <= 63000`
4. **Temporal & Immutability Integrity**:
   - `createdAt == request.time` on creation and immutable on update.
   - `updatedAt == request.time` on every update.
   - `/scores/{scoreId}` entries are strictly immutable (no updates or deletes by any client).
   - `/leaderboard_best/{entryId}` IDs must equal `mode + '_' + request.auth.uid`, and score updates can only strictly increase or keep the existing score unchanged (never lower or alter another player's score).
5. **Strict Key Allowlists**: Every `create` verifies both `hasAll` and `hasOnly`. Every `update` invokes `isValid[Entity](incoming())` and strictly restricts `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Score**: User A posts `/scores/s1` with `userId: "user_B"`. → `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: User A creates `/players/user_A` adding `"isAdmin": true`. → `PERMISSION_DENIED`.
3. **Impossible Score Math**: User A submits `score: 999, foodCollected: 2, bonusFoodCollected: 0`. → `PERMISSION_DENIED`.
4. **Speed-Hack Duration**: User A submits `foodCollected: 50, durationMs: 200`. → `PERMISSION_DENIED`.
5. **Time Challenge Overtime**: User A submits `mode: "time_challenge", durationMs: 120000`. → `PERMISSION_DENIED`.
6. **PII Leak Attempt**: User B reads `/players/user_A/private/account`. → `PERMISSION_DENIED`.
7. **Cross-User Profile Tamper**: User B updates `/players/user_A` username. → `PERMISSION_DENIED`.
8. **Score Tamper / Update**: User A attempts to update `/scores/s1` to raise `score`. → `PERMISSION_DENIED`.
9. **Leaderboard ID Poisoning**: User A writes `/leaderboard_best/classic_user_B` or a 500-char ID. → `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User A writes `createdAt: Timestamp(2020-01-01)`. → `PERMISSION_DENIED`.
11. **Unverified Email Write**: Auth token with `email_verified: false` attempts write. → `PERMISSION_DENIED`.
12. **Unbounded Achievements Array**: User A writes `achievements` with 25 items. → `PERMISSION_DENIED`.
