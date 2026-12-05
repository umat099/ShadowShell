# Security Specification — ShadowShell Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to the authenticated user whose `request.auth.uid == userId`.
2. PII (`email`, `+380` `phone`, `fullName`, `city`) is isolated in `/users/{userId}/private/info` and strictly unreadable by any other user.
3. No user can list `/users` or enumerate other operators' profiles, preferences, or saves.
4. All document IDs (`userId`, `saveId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. `uid` and `createdAt` are immutable once created; `updatedAt` and `createdAt` must match `request.time`.
6. Every string field enforces strict `.size()` bounds; every array enforces strict `.size()` bounds.

## 2. Adversarial "Dirty Dozen" Attack Scenarios
1. Unauthenticated read/write to `/users/uid1`. -> DENIED (Master Gate + `isSignedIn()`).
2. Cross-user read of `/users/uid2/private/info` by `uid1`. -> DENIED (`isOwner(userId)`).
3. Cross-user write to `/users/uid2/private/preferences` by `uid1`. -> DENIED (`isOwner(userId)`).
4. Collection enumeration `list` on `/users` by `uid1`. -> DENIED (no `allow list`).
5. Identity spoofing: `uid1` writes `/users/uid1` with `uid: "uid2"`. -> DENIED (`incoming().uid == request.auth.uid`).
6. Shadow field injection: `uid1` adds `isAdmin: true` to `/users/uid1`. -> DENIED (`keys().hasOnly(...)`).
7. Timestamp spoofing: `uid1` passes fake past `createdAt` or `updatedAt`. -> DENIED (`== request.time`).
8. Immutable overwrite: `uid1` changes `createdAt` on update of `/users/uid1`. -> DENIED (`incoming().createdAt == existing().createdAt`).
9. Resource poisoning: `uid1` sends 5KB `username` or 1MB `bio`. -> DENIED (`.size() <= 32` / `.size() <= 240`).
10. Invalid enum injection: `uid1` sends `theme: "invalid"` or `fontSize: "huge"` in preferences. -> DENIED (`in [...]`).
11. Unbounded array poisoning: `uid1` sends 10,000 items in `completedActions` in `/saves/campaign`. -> DENIED (`.size() <= 128`).
12. Path poisoning: `uid1` creates `/users/uid1/saves/invalid$id!`. -> DENIED (`isValidId(saveId)`).
