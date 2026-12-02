# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains `email` and is readable/writable strictly by the authenticated, email-verified owner (`request.auth.uid == userId`).
2. **Opt-In Discoverability**: `/publicProfiles/{userId}` and `/liveLocations/{userId}` may only be read or listed by other signed-in users when `isDiscoverable == true` or `isSharing == true`, respectively.
3. **Strict Ownership & Immutability**: `uid`, `authorId`, `id`, and `createdAt` cannot be forged or mutated after creation.
4. **Server Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time`.
5. **Volumetric Boundaries**: All strings, coordinates (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`), and compressed media Data URLs (`<= 350000` chars) are strictly bounded to prevent 1MB document poisoning.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read on `/users/{userId}`**: `auth = null` -> DENIED.
2. **Cross-user PII read on `/users/victimUid`**: `auth.uid = 'attacker'` -> DENIED.
3. **Identity Spoofing on `/publicProfiles/victimUid`**: `auth.uid = 'attacker'`, payload `uid = 'victimUid'` -> DENIED.
4. **Shadow Field Injection on `/publicProfiles/attacker`**: `{ ..., isAdmin: true }` -> DENIED via `hasOnly`.
5. **Forged Timestamp on `/liveLocations/attacker`**: `{ ..., updatedAt: '2020-01-01T00:00:00Z' }` -> DENIED (`updatedAt != request.time`).
6. **Out-of-Bounds Coordinates on `/liveLocations/attacker`**: `{ ..., lat: 145, lng: -400 }` -> DENIED.
7. **Oversized Media Payload on `/publicProfiles/attacker`**: `{ ..., avatarDataUrl: 'x'.repeat(400000) }` -> DENIED.
8. **Blanket List Scraping on `/liveLocations` without `isSharing == true` filter**: `getDocs(collection(db, 'liveLocations'))` -> DENIED.
9. **Path ID Poisoning on `/checkIns/bad$id`**: Invalid ID characters -> DENIED by `isValidId`.
10. **Check-In Author Hijack**: Creating `/checkIns/c1` with `authorId = 'victimUid'` while signed in as `'attacker'` -> DENIED.
11. **Mutating Immutable `createdAt` on `/checkIns/c1` update**: Changing `createdAt` -> DENIED.
12. **Unverified Email Write**: Signed in with `email_verified: false` attempting write -> DENIED.
