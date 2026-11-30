# Vaani Vantena Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by its authenticated verified owner (`request.auth.uid == userId`) or a verified admin; `uid` and `createdAt` are immutable.
2. A `SavedJourney` at `/users/{userId}/saved_journeys/{journeyId}` cannot exist without a valid parent `/users/{userId}` document (Master Gate via `exists()`), and `userId` must strictly equal `request.auth.uid` and `{userId}`.
3. A `StaffOverride` at `/staff_overrides/{overrideId}` is readable only when `resource.data.visibility == 'public'` and writable exclusively by a verified admin (`isAdmin()`).
4. An `AdminRecord` at `/admins/{adminUid}` can only be created or deleted by the bootstrapped verified admin (`spandandey961@gmail.com` with `email_verified == true`), preventing privilege escalation.
5. A `PilotMetric` at `/pilot_metrics/{metricId}` contains no PII, transcripts, or raw audio; creation requires `ownerId == request.auth.uid`, verified email, server timestamp `request.time`, and bounded numeric fields; updates are forbidden (immutable telemetry logs).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on UserProfile**: `{ uid: "u1", displayName: "Asha", preferredLanguage: "hi", role: "admin", createdAt: serverTime, updatedAt: serverTime }`
2. **Identity Spoofing on SavedJourney**: Authenticated as `u1`, creating `/users/u1/saved_journeys/j1` with `userId: "u2"`.
3. **Orphaned Subcollection Write**: Creating `/users/u1/saved_journeys/j1` when `/users/u1` does not exist.
4. **Unverified Admin Email Spoof**: Token with `email: "spandandey961@gmail.com"` and `email_verified: false` writing to `/staff_overrides/ov1`.
5. **Privilege Escalation on Admins Collection**: Non-admin `u1` creating `/admins/u1`.
6. **Cross-User PII/Profile Read**: User `u2` attempting `get` on `/users/u1`.
7. **Blanket Unfiltered List Query on Pilot Metrics**: Non-admin `u1` attempting to list `/pilot_metrics` without `where('ownerId', '==', 'u1')`.
8. **ID Poisoning Attack**: Document ID containing invalid characters or >128 chars (`../admin$inject`).
9. **Client Timestamp Tampering**: Creating `/users/u1` with a backdated `createdAt` not matching `request.time`.
10. **Immutable Field Mutation**: Updating `/users/u1` to alter `createdAt` or `uid`.
11. **Value Poisoning on Update**: Updating `/users/u1` with `preferredLanguage: "fr"` (not in `['en', 'hi', 'te']`) or a 500-char `displayName`.
12. **Immutable Telemetry Tampering**: Updating an existing `/pilot_metrics/m1` document after creation.
