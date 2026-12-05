# Firestore Security Specification

## 1. Data Invariants
1. **Owner & Collaborator Isolation**: Only the tournament creator (`ownerId`) or explicitly invited collaborator UIDs (`request.auth.uid in editorUids`, bounded `<= 10`) can read or edit private tournaments. Only the creator can delete or modify the collaborator list.
2. **Global Username Uniqueness Without PII Leaks**: `/usernames/{username}` enforces first-come-first-served creation (`!exists(...)`) with `list` disabled and zero email PII stored. `/users/{userId}` holds email PII strictly isolated to the owner.
3. **Strict Bracket & Media Boundaries**: `teamCount` is `2..32`, `bracketSize` in `[2, 4, 8, 16, 32]`, `teams` bounded `2..32`, `matches` bounded `1..31`, `matchFormat` in `['BO1', 'BO2', 'BO3', 'BO5', 'BO7']`, `arenaStyle` in `['mpl', 'premier', 'laliga', 'champions']`, `logoUrl <= 40000` chars, `teamLogos.size() <= 32`.
4. **Immutable Ownership & Temporal Integrity**: `id`, `ownerId`, and `createdAt` cannot be mutated after creation. `createdAt` and `updatedAt` must equal `request.time`.
5. **Public Spectator Read-Only Isolation**: `/public_brackets/{tournamentId}` and `/live_frames/{tournamentId}` allow `get` without login only when `isPublic == true`, prohibit `list`, and allow writes strictly from verified creator/collaborator accounts.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated List**: Signed-out `list` on `/tournaments`, `/users`, `/usernames`, `/public_brackets`, or `/live_frames`.
2. **Cross-Tenant Read**: User B attempts `get` on `/tournaments/{userATournamentId}` when not in `editorUids`.
3. **Collaborator Escalation**: Invited collaborator attempts to overwrite `ownerId`, add new `editorUids`, toggle `isPublic`, or delete the tournament.
4. **Username Hijacking**: User B attempts to claim an already-existing `/usernames/{taken}` or create a claim with `uid: userA.uid`.
5. **Shadow / Ghost Field Injection**: User A creates or updates tournament with extra field `isSuperAdmin: true`.
6. **Team Count Out-of-Bounds**: User A creates tournament with `teamCount: 64` or `teamCount: 1`.
7. **Unbounded Matches or Editors Array**: User A creates tournament with `matches` > 31 or `editorUids` > 10.
8. **ID Poisoning**: User A writes to `/tournaments/bad$id!@#` or 200-char document ID.
9. **Oversized Logo / Frame Exhaustion**: User writes `logoUrl > 40000` chars or `frameData > 65000` chars.
10. **Client Timestamp Forgery**: User creates tournament with backdated client `createdAt`.
11. **PII Blanket Scrape**: User B attempts `get` on `/users/{userAUid}` or `list` on `/users`.
12. **Unverified Write**: Unverified auth token attempts write to any collection.
