# FINAL PLAN — pre-publish storefront preview URL

## Feature
Organizer gets a **temporary shareable URL** to preview the Tazaker-Elio storefront rendering of an event **before publish/approval**. Storefront only serves public `events` (post admin-approval) → Elio must render a not-yet-public event, gated by a temporary token.

## Chosen mechanism (grounded in existing code)
**DB-backed opaque token** (no shared HMAC secret exists between repos; every token in the platform is opaque + DB-backed + expiry-checked — org_/buy_ sessions, private-event codes, transfer codes). This IS the platform's "presigned URL" equivalent. Token prefix `prev_` (mirrors org_/buy_ prefix-guard convention).

**Snapshot, not Elio-side transform:** org-panel computes the public-events-row-equivalent (reusing ITS OWN wizard→public helpers — avoids a THIRD copy of syncEventToPublic, the T18 drift footgun) and stores it as JSON in the token row. Elio just `JSON.parse`s it → feeds the EXISTING GET /events/:id assembly. Re-minted on each Preview click (persist draft → recompute → refresh) so it's always current; one token row per event (UNIQUE event_id) keeps the shared URL stable.

Elio still reads LIVE `organizer_events.wizard_json` for enrichment (seatMap/passMode/prePurchase/ticketRules) exactly as it already does today (index.js:1416) — so seat maps/passes are fresh.

## Three-lens
- Organizer: Preview button after wizard (Review step) + on event detail/list → temp URL.
- Buyer: preview is view-only (buy CTAs gated), token-scoped (not in search/home), banner "not published". Server is the real guard: no public `events` row ⇒ POST /buyer/orders can't complete.
- Admin: approval flow 100% untouched; NOTHING written to public `events`; token table additive + org-panel-owned. tazaker-admin not involved.

## Files / edits
### org-panel (mint side)
1. `server/src/migrations/0007_event_preview_tokens.sql` — CREATE TABLE IF NOT EXISTS event_preview_tokens (token PK, event_id UNIQUE, org_id, created_by_user_id, preview_json LONGTEXT, expires_at, revoked_at, created_at).
2. `server/src/organizerRoutes.js` — add `buildPreviewPublicRow(ev, orgId)` (pure; reuses publicTicketTypes()/eventMediaFromWizard()/categoryForPublic()/eventCountry()/venueCoordsFromWizard()/publicPreviousEditionMedia()/absolutizeImage — all already in file; available=capacity via empty maps). Add route `POST /organizer/events/:id/preview-link` (loadSession + requireModule('events','view') + getViewerCollab gate) → upsert token, return {url,token,expiresAt}. TTL env EVENT_PREVIEW_TTL_MINUTES default 10080 (7d). URL = `${PUBLIC_SITE_ORIGIN}/events/${id}?pt=${token}`.
3. `src/services/organizerApi.ts` — `createEventPreviewLink(id)` → POST.
4. `src/pages/vendor/VendorCreateEvent.tsx` — Review step: "Preview on storefront" btn → persistEvent() (saves draft, returns id) → createEventPreviewLink → open + copy.
5. `src/pages/vendor/VendorEventDetail.tsx` — header/more-actions "Preview storefront" (any non-live event).
6. (opt) `src/pages/vendor/VendorEvents.tsx` — row action "Preview".

### Tazaker-Elio (render side)
7. `server/src/migrations/0018_event_preview_tokens.sql` — same CREATE TABLE IF NOT EXISTS (defensive mirror; reader-ensures-shared-table precedent = admin_badge_requests).
8. `server/src/index.js` GET /events/:id — accept `?pt=`; if valid (token match + event_id + not expired + not revoked, prefix prev_), `row = JSON.parse(preview_json)`, skip 404/hidden guard, set isPreview; add `preview:true` to response. Token lookup try/catch (table-missing tolerant).
9. `src/App.tsx` EventDetailRoute — thread `pt` into dispatcher fetch.
10. `src/pages/TicketDetails.tsx` + `src/pages/MapDetails.tsx` — read `pt`, append to event fetch; `previewMode` → sticky banner + gate handleBuyNow/handlePeekBuyNow/openCheckout + skip ?buy/?resume auto-open + disable checkout bar.

## Status: DONE (2026-07-04) — all 10 edits applied; servers pass node --check; frontends NOT built (box OOM risk). Memory updated (Shared DB / Integration Contracts Flow H / Key Decisions / auto-memory). Deploy = restart 3 node services (runs migrations) + rebuild both frontends.
