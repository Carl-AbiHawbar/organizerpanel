# Explore agent findings — org-panel + Elio organizer auth/session map

(Full findings — see orchestrator summary; key facts below for quick reference.)

## Architecture correction vs stale memory
Root-elio memory ("no UI login page, bounces to Elio") is STALE. org-panel is now self-contained:
`RequireOrganizerAuth.tsx:11-13` — "org-panel is self-contained and mints its own sessions, so we
no longer bounce to Elio's external auth page." Elio's `/organizer/auth` is now reached ONLY via
`PrLayout.tsx:18` for the PR-portal gate. BOTH org-panel and Elio mint identical `org_<48hex>`
tokens into the SAME shared `organizer_sessions` table, independently, both flat 7-day, zero role
awareness. Must fix duration calc in BOTH repos or the Elio path stays an insecure bypass.

## Mint sites (flat, no role awareness)
- Elio: `Tazaker-Elio/server/src/index.js:130-148` `SESSION_MINUTES` const (7d default) +
  `createSession`/`grantOrganizerSession`. Login `index.js:569-639`, Google `:788-845`, Apple `:873-940`.
- org-panel: `organizerRoutes.js:47` `SESSION_MINUTES` const (same 7d default, `ORG_SESSION_MINUTES`
  env alias). `/auth/login` `:2356-2412` → `startSessionForOrganizerUser` `:2159-2177` →
  `createSessionToken` `:628-632`.
- `organizer_sessions` schema: Elio `seed.js:51-59` (token PK, organizer_user_id, expires_at,
  created_at; NO revoked column). org-panel migration `0002_ensure_organizer_identity_tables.sql:19-25`
  guarantees it exists at boot (Elio's is a manual seed script, not run on boot — boot-order hazard
  already called out in that migration's own header comment).

## loadSession (org-panel/server/src/organizerRoutes.js:2645-2695)
Reads `Authorization: Bearer org_...` ONLY (no cookie support at all today). Joins
organizer_sessions+organizer_users+organizer_orgs, checks `expires_at < now()` (401), disabled/suspended
(403), populates `req.user.isRoot`/`role`/`prAccountId`, `req.perms` via `getPermissions`.

## Cookie usage today: NONE for session
Only short-TTL OAuth CSRF-state cookies exist (`oauth_csrf`/`oauth_return_to`/`oauth_state`,
`organizerRoutes.js:87-137`, mirrored in Elio `index.js:181-235`). No `cookie-parser` package —
cookies parsed by hand (`parseCookies`). Session token lives in `localStorage` (`organizerToken`,
`organizerSessionExpiresAt`) — `org-panel/src/services/api.ts:60-135` — attached as
`Authorization: Bearer` on every call, `org-panel/src/services/organizerApi.ts:28-58`
(`organizerFetch`). Fragment-handoff consumption: `src/lib/organizerAuth.ts:154-185`
(`consumeSessionFromUrl`, hash-only, nonce-gated H12, never touch — that's the Elio cross-origin leg).

## Role/permission model — NO clean single "staff" flag
- `organizer_users.is_root` (TINYINT) = the OWNER/root of the org. Grants unconditional 'edit' on
  every module (`requireModule` organizerRoutes.js:2697-2707, `GET /organizer/me` :2865-2867).
- `organizer_users.role` VARCHAR default 'organizer'; only other live value is `'pr'` — external
  PR-portal-only accounts, minted by `createPrPortalUser` (`prHelpers.js:42-77`), hard-gated to the
  PR portal only (`PR_PORTAL_ONLY` check, organizerRoutes.js:2697-2707 and :6732).
- Internal "Door staff"/"Box office"/"Marketing"/"Finance"/"Manager" are CLIENT-ONLY presets
  (`VendorUsers.tsx:77-92`, `TEMPLATES`) — backend `POST /organizer/team` (:7357-7389) ALWAYS inserts
  `role='organizer', is_root=0` regardless of preset; distinction lives only in per-module
  `organizer_permissions` rows (e.g. checkin='edit' for door staff). No row-level "staff_type" column
  exists.
- Cross-org collaborators (`organizer_event_collaborators`) are a per-event org-to-org grant, not a
  user/session concept — irrelevant to session duration.

=> Duration policy must be: is_root=1 → root tier; role='pr' OR organizer_permissions.checkin='edit'
   → staff tier (PR + door-checkin, matches user's "staff PR and door checking"); everyone else
   (regular team members / solo organizers) → other/default tier.

## Expiry enforcement: real, server-side
`organizerRoutes.js:2663`: `if (new Date(row.expires_at) < new Date()) return 401`. This runs on
every `/organizer/*` request via loadSession middleware — the DB row is the actual authority, not
just a client-side check. Client `isSessionExpired()` (api.ts:113-122) is UX-only pre-check.
Elio never re-validates a session after minting (no equivalent check) — org-panel's loadSession is
the only enforcement point today, which matters for the cross-repo fix.

## Logout: hard DELETE, no revoked flag
`POST /auth/logout` organizerRoutes.js:2469-2484 — `DELETE FROM organizer_sessions WHERE token=?`.
Session mgmt UI: `GET/DELETE /organizer/account/sessions[...]` (:7785-7813). Password change also
revokes all other sessions (:7539-7553). Elio has NO logout endpoint at all.

## Duration constants (grep, both repos)
- `Tazaker-Elio/server/src/index.js:133` `SESSION_MINUTES = ORGANIZER_SESSION_MINUTES || 60*24*7`
- `org-panel/server/src/organizerRoutes.js:47` same pattern + `ORG_SESSION_MINUTES` alias
- `org-panel/src/lib/organizerAuth.ts:40` `FALLBACK_TTL_MS = 7*24*60*60*1000` (client mirror)
- Both `.env.example` document the knob but neither live `.env`/`.env.production` sets it — both
  actually running on the hardcoded 7-day default today.
- No existing role-based duration logic anywhere in either repo (confirmed absence, not just unread).

## Status: COMPLETE — read-only recon, no code changed.
