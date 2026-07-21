# org-panel Phase 3 settings wiring — progress notes

(Note: task said "append to `undefined/orgpanel-wiring.md`" — that path looks like an
unsubstituted template var from the orchestrator. Writing here instead:
`org-panel/orgpanel-wiring.md`.)

## Done
1. Built `server/src/settingsClient.js` — mirror of Tazaker-Elio's, same shape
   (`warmSettingsCache`/`getSettingRaw`/`getSettingNumber`/`getSettingBool`/`getSettingJSON`,
   60s in-process cache, fail-soft), using this repo's own `db.js` `query()`.
2. Updated `server/src/installmentMath.js` — added `warmInstallmentBounds()` +
   `getInstallmentBounds()` reading `installments.cadence_days_min/max` and
   `installments.grace_days_min/max` via settingsClient, defaults 1/90/0/30 (byte-identical to
   prior hardcoded clamp). `depositPct`/`count` stay hardcoded (Q62/Q63), untouched.
3. **Found: this file's `sanitizeInstallmentConfig` is dead code server-side** — nothing in
   org-panel imports `installmentMath.js` at runtime. `organizerRoutes.js` has its own
   independent local `sanitizeInstallmentConfig` (line ~565) with its own
   `INSTALLMENT_DEFAULTS` (note: `graceDays: 5` there vs `0` in installmentMath.js — pre-existing,
   out of scope, default value not a clamp bound) that actually executes at runtime. Wiring only
   the mirror file would have been cosmetic and defeated the point of this task (settings changes
   would never affect real installment clamps). Root-cause fix: wired the SAME
   `getInstallmentBounds()` cache into `organizerRoutes.js`'s own sanitizer's `cadenceDays`/
   `graceDays` clamp args (its `depositPct`/`count` bounds, 5-95 / 1-12, untouched — not in the
   canonical key list).
4. `organizerRoutes.js`: added import of `warmInstallmentBounds`/`getInstallmentBounds` from
   `installmentMath.js` and `getSettingNumber` from `settingsClient.js`. Added one line inside the
   shared `wrap()` handler wrapper: `await warmInstallmentBounds().catch(() => {})` — warms the
   settings cache once per request (60s TTL, cheap) so every settings-backed read in that
   request's handler (installment bounds, session TTL) is live, without scattering warm-calls
   across the 5+ call sites of `sanitizeInstallmentConfig`/`publicTicketTypes`/etc.
5. `SESSION_MINUTES` → renamed to `SESSION_MINUTES_ENV_DEFAULT` (still `ORG_SESSION_MINUTES` env,
   still 43200 default = 30 days). `createSessionToken()` now reads
   `auth.organizer_session_minutes` via `getSettingNumber(..., SESSION_MINUTES_ENV_DEFAULT)` —
   env var is now fallback-of-fallback only, exactly per spec. All 5 call sites of
   `startSessionForOrganizerUser` run inside `wrap(...)`-wrapped handlers so the cache is warm
   before `createSessionToken()` runs.
6. Added `GET /organizer/config` (loadSession only, no module gate — same pattern as
   `/organizer/me`) returning `{ installmentCadenceDaysMin, installmentCadenceDaysMax,
   installmentGraceDaysMin, installmentGraceDaysMax }` from `getInstallmentBounds()`. Defaults
   match today's hardcoded 1/90/0/30.
7. Checked `org-panel/src` for a client-side mirror of these bounds:
   **exists** — `src/lib/installmentMath.ts` has its own hardcoded `clampInt(...,1,90)`/
   `(...,0,30)` (frontend TS, used e.g. by `VendorCreateEvent.tsx`). Per task guardrail, **left
   it hardcoded, did not wire it to the new endpoint** — registering the backend capability was
   the required part; a frontend change risked scope creep and wasn't asked for.
8. `node --check` passed clean on all 3 edited/created files. No `npm`/`vite` build run, no
   service restart (per rule) — **not live until `org-panel-api` restarts**.

## Files changed
- `server/src/settingsClient.js` (new)
- `server/src/installmentMath.js` (bounds wiring, mirrors Elio's copy exactly on the 4 canonical
  keys; also exports `getInstallmentBounds()` for organizerRoutes.js reuse)
- `server/src/organizerRoutes.js` (import + `wrap()` warm call + local sanitizer bounds +
  `SESSION_MINUTES` → settings-backed + new `GET /organizer/config`)

## Settings keys wired (org-panel side)
- `installments.cadence_days_min` (default 1)
- `installments.cadence_days_max` (default 90)
- `installments.grace_days_min` (default 0)
- `installments.grace_days_max` (default 30)
- `auth.organizer_session_minutes` (default 43200)

Verified letter-for-letter identical to Tazaker-Elio's `installmentMath.js` on the 4 installment
keys (`diff` + grep side by side, see final summary).
