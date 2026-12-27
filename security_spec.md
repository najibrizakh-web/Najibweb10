# Security Specification — Najib Razzak APK Store (Option B: Starter Tier)

## Phase 0: Core Invariants
1. **Default Deny**: Root catch-all `match /{document=**} { allow read, write: if false; }` blocks every unmatched path.
2. **Public Catalog Read, Verified Owner Write**:
   - Storefront visitors may `get` and `list` documents in `/apps/{appId}` (no private user PII is stored in app documents).
   - Only a Google-authenticated user with `email_verified == true` AND `email == 'najibrazakh113@gmail.com'` (`isVerifiedOwner()`) may `create`, `update`, or `delete` documents in `/apps/{appId}` or access `/system_config/migration_meta`.
3. **Strict Schema Enforcement**:
   - Every `/apps/{appId}` write enforces `hasAll(...)` and `hasOnly(...)` exact key allowlists, matching `firebase-blueprint.json` field names, types, max lengths, category enum, rating range `[1, 5]`, `sortOrder` bounds, and safe `https?://` URL regex (rejecting `javascript:` / `data:` URIs).
   - `id` inside the document must match the Firestore path `{appId}`, validated by `^[A-Za-z0-9_-]{1,120}$`.
4. **Temporal & Ownership Integrity**:
   - On `create`: `createdBy == request.auth.uid`, `createdAt == request.time`, `updatedAt == request.time`.
   - On `update`: `createdBy`, `createdAt`, and `id` are immutable; `updatedAt == request.time`; `affectedKeys().hasOnly(...)` restricts updatable keys.
5. **One-Time Migration Sentinel**:
   - `/system_config/migration_meta` can only be read or created by `isVerifiedOwner()`; updates and deletes are denied so the sentinel cannot be wiped to force re-migration from the client.
6. **Health Probe Isolation**:
   - `/test/connection` permits `get` only (no `list`, no writes) so startup connectivity checks pass without opening any data path.

## Express Backend Safeguards
1. Zero hardcoded default admin passwords or derived session secrets.
2. Salted `scrypt` password hashing with `crypto.timingSafeEqual`.
3. Optional one-time first-run admin setup locked permanently once env vars or a claimed hash exist.
4. Per-IP rate limiting on `/api/admin/login` and `/api/admin/setup`.
5. Admin Bearer token stored strictly in React memory (never `localStorage` or `sessionStorage`).
6. Cloudflare R2 credentials (`R2_*`) stay server-side only; presigned `.apk` PUT URLs expire in 5 minutes and restrict key prefix to `apks/`.
7. Storage deletion validates keys strictly against `^(icons|apks)/[A-Za-z0-9._-]+$` and verifies resolved local paths stay inside `data/uploads/`.

## Dirty Dozen Payloads (Self-Audit)
1. Unauthenticated `create` on `/apps/evil` -> DENIED (`isVerifiedOwner()` is false).
2. Authenticated non-owner (`other@gmail.com`, verified) `create` / `update` / `delete` on `/apps/{id}` -> DENIED (`email != 'najibrazakh113@gmail.com'`).
3. Spoofed unverified owner (`email == 'najibrazakh113@gmail.com'`, `email_verified == false`) write -> DENIED (`email_verified == true` required).
4. `javascript:alert(1)` in `downloadUrl` or `iconImage` -> DENIED (regex requires `^https?://.+` or `/uploads/...`).
5. Extra unexpected field (`isAdmin: true`) injected on `/apps/{id}` create -> DENIED (`hasOnly` rejects unknown keys).
6. Oversized `description` (> 1500 chars) or `name` (> 100 chars) -> DENIED (`size()` check).
7. Rating outside `[1, 5]` (e.g. `99` or `-1`) -> DENIED.
8. Forged `createdAt` or `updatedAt` timestamp != `request.time` -> DENIED.
9. Overwriting immutable `createdBy` or `createdAt` during `update` -> DENIED.
10. Mismatched `id` field vs `{appId}` path segment -> DENIED.
11. Deleting or overwriting `/system_config/migration_meta` after migration -> DENIED (`allow update, delete: if false;`).
12. `list` or `write` against `/test/connection` or unknown collection `/secrets/keys` -> DENIED.
