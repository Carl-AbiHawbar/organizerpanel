# Final synthesis — organizer session security overhaul

## What was wrong
`SESSION_MINUTES` was one flat 7-day duration applied to every `organizer_users` row regardless of
role, in BOTH org-panel (`organizerRoutes.js`) and Tazaker-Elio (`index.js`) — they mint identical
`org_<hex>` tokens into the same shared `organizer_sessions` table independently. No cookie existed
for the session at all (only short-lived OAuth CSRF-state cookies); the session token lived in
`localStorage` + `Authorization: Bearer` header only.

## Architecture correction (discovered mid-investigation)
Root-elio's combined memory claimed org-panel "has no UI login page" and bounces to Elio for auth.
This was stale: org-panel grew its own native `/auth/signup|login|login/2fa` + Google/Apple OAuth
(P10) and mints its own sessions; `RequireOrganizerAuth.tsx`'s own comment confirms it. Elio's
`/organizer/auth` today is reached only via the PR-portal gate (`PrLayout.tsx`) + marketing CTAs.
Corrected in root-elio's `Integration Contracts.md` + `Cross-Project Gotchas.md` (#3, new #26) and
org-panel's own `Key Decisions.md`/`Gotchas.md`.

## What shipped
**Role-based session duration** (`sessionMinutesForUser`, mirrored in both repos, same env var
names):
- Root/owner (`is_root=1`, or `org_id` still NULL — about to become root via `ensureUserOrg`'s lazy
  promotion): **12h**, hard-capped 24h (`ORGANIZER_ROOT_SESSION_MINUTES`).
- PR-portal + door/checkin staff (`role='pr'` OR `organizer_permissions.checkin`/`pr`='edit'):
  **5 days** (`ORGANIZER_STAFF_SESSION_MINUTES`).
- Everyone else: **3 days**, hard-capped regardless of env override (`ORGANIZER_SESSION_MINUTES`).

**Real session cookie** (org-panel only — Elio doesn't need one, wrong origin): `organizer_session`,
httpOnly, SameSite=Lax, Secure when HTTPS, Max-Age always re-derived from the DB row's real
`expires_at`. Set at every mint point (signup ×2 branches, login, 2FA-complete, auto, OAuth) and via
a new `POST /auth/session/cookie` (mirrors an already-minted Bearer token into the cookie for the
fragment-delivered cases — Elio handoff + this app's own OAuth redirect). `loadSession` now accepts
EITHER the Bearer header or the cookie. Frontend: `establishOrganizerSession` (`services/api.ts`)
fires the sync call after persisting the token.

## Files touched
- `org-panel/server/src/organizerRoutes.js` — constants, `sessionMinutesForUser`, `createSessionToken`,
  cookie helpers, `loadSession`, 6 mint-site call sites, new `/auth/session/cookie` route, logout
  cookie-clear.
- `Tazaker-Elio/server/src/index.js` — constants, `sessionMinutesForUser`, `createSession`/
  `grantOrganizerSession` signature change, signup/login SELECTs enriched, Google/Apple
  find-or-create enriched, 4 call sites updated.
- `org-panel/src/services/api.ts` — `syncSessionCookie` + hook into `establishOrganizerSession`.

## Verification (adversarial, not just "it compiles")
- `node --check` both edited server files: clean.
- `tsc --noEmit` on the edited frontend project: zero errors in the 2 touched files (pre-existing
  unrelated errors in 5 other files, confirmed NOT introduced by this change).
- Restarted `org-panel-api` + `tazaker-api`; confirmed `ActiveEnterTimestamp` postdates both edited
  files' mtimes (proof the new code is actually running, not just saved to disk).
- Live curl verification against both services (test accounts created then deleted):
  - Fresh signup (org-panel): `Set-Cookie: ...Max-Age=43199...Secure` + body `expiresAt` = signup
    time + 12h exactly, `isRoot:true`.
  - Door/checkin team member login: `Max-Age=431999` (5 days exactly).
  - Regular team member (finance-only) login: `Max-Age=259199` (3 days exactly).
  - `GET /organizer/me` with ONLY the cookie (no Authorization header): 200 OK — cookie genuinely
    authenticates, not decorative.
  - No credentials at all: 401.
  - `/auth/session/cookie` with a valid Bearer token: sets the mirrored cookie with the DB row's
    real remaining time; with a garbage token: 401.
  - Elio signup (fresh, `org_id` NULL): `expiresAt` = signup time + 12h exactly (root heuristic
    correct pre-org-assignment).
  - Elio login again AFTER org-panel's `loadSession` lazily resolved `org_id`/`is_root=1`: still
    ~12h — no discontinuity across the lazy-promotion boundary.
- Test data (4 organizer_users rows, 2 orgs, related sessions/permissions) deleted post-verification.

## What's NOT live yet
The org-panel frontend edit (`api.ts`) is source-only — needs the user's own `vite build` before
production picks it up (per this project's no-build-for-me rule, no build was run). The backend
halves (org-panel + Elio) are live now, verified via the restart-timestamp proof above.

## Reporting
Roadmap changelog **CL80** posted (`status: partial` — accurately reflects backend-live/frontend-
pending-build, not a blanket "live"). Memory updated in 4 files (org-panel ×2, root-elio ×2) plus
this session's own auto-memory index.
