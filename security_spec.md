# KasKu Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`cards`, `transactions`, `bills`, `budgets`, `goals`, `assets`) belongs strictly to `userId` (`ownerId == request.auth.uid`).
2. Users cannot read, list, create, update, or delete another user's financial data or profile.
3. All `create` and `update` operations require `request.auth != null` and `request.auth.token.email_verified == true`.
4. `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.
5. All string fields enforce bounded `.size()` limits and all IDs match `^[a-zA-Z0-9_\\-]+$`.
6. Subcollection writes verify parent `/users/{userId}` existence via `exists(...)` (Master Gate).

## 2. Adversarial Payloads (Dirty Dozen)
1. Unauthenticated read on `/users/u1/transactions/tx1` -> `PERMISSION_DENIED`
2. Cross-user read on `/users/victim/cards/c1` by `attacker` -> `PERMISSION_DENIED`
3. Cross-user list on `/users/victim/transactions` -> `PERMISSION_DENIED`
4. Spoofed `ownerId` on create (`/users/attacker/cards/c1` with `ownerId: "victim"`) -> `PERMISSION_DENIED`
5. Shadow field injection (`isAdmin: true`) on user profile create -> `PERMISSION_DENIED`
6. Unverified email (`email_verified: false`) writing transaction -> `PERMISSION_DENIED`
7. Oversized `title` (> 120 chars) on transaction create -> `PERMISSION_DENIED`
8. Invalid path variable ID (`../../evil`) -> `PERMISSION_DENIED`
9. Client-forged `createdAt` timestamp (`!= request.time`) -> `PERMISSION_DENIED`
10. Mutating `ownerId` or `createdAt` on bill update -> `PERMISSION_DENIED`
11. Invalid enum value (`type: "crypto_hack"`) on card create -> `PERMISSION_DENIED`
12. Unbound `update` adding an unknown shadow field `hacked: true` -> `PERMISSION_DENIED`
