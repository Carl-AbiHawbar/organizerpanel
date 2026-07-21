# DONE — server-side publish gate (org-panel event creation)

## Problem (verified real + reachable)
DRAFT was correctly lenient (only a title to save). But PUBLISH was only gated client-side.
Server submit endpoints checked ONLY `hasSellableInventory`. The events LIST (row + bulk
"Submit for approval") and raw API hit those endpoints directly, bypassing the wizard blockers.
So an event with tickets but no flyers / no venue / no or past date could reach `pending` →
admin approve re-validates NOTHING (adminRoutes.js:2246) → live & broken for buyers:
Elio renders NULL date as "Jan 01 1970" (TicketDetails.tsx:909) and it's still buyable
(buyer-account.js:1594); empty venue strips location/directions.

## Fix (org-panel only — the sole producer of `pending` events, so this closes the reachable path)
New validator `eventPublishBlockers(wizard, {now, allowPastStart})` — faithful mirror of the
client `issues`/`blockers` useMemo (VendorCreateEvent.tsx ~1015-1232), deduped to string[].
Draft stays lenient; publish blocked until every required field is set. allowPastStart=true only
when re-submitting an already-live event (near-date re-approval not wrongly blocked).

Files:
- NEW server/src/wizardPublishBlockers.js (ESM, self-contained; ports pure helpers from
  wizardPassMode.ts + seatMap.ts). Guestlist omitted — enforceGuestlistLimits already throws on
  every save.
- NEW src/lib/wizardPublishBlockers.ts (canonical TS twin; reuses client libs; used by demo).
- organizerRoutes.js: gated all 3 pending-transitions — publish-flow submit (~3138), bulk submit
  (~2817), update handler forceStatus/live-edit→pending (~3009). Create stays status='draft'.
- organizerDemoBackend.ts: same 3 gates (bulk submit, publishFlow submit, applyEventUpdate).

## Verified
- node --check both server files OK.
- 13-case functional test (empty/complete/missing-flyers/past-date x2/seat-map x2/end<start/
  cap-over/no-live/pass x2/seatmap-over-cap) — ALL PASS.
- Isolated tsc on the new TS lib — 0 errors (only pre-existing wizardTickets.ts:47 dup-key,
  untouched). Full build deferred (box OOM risk; needs server restart to take effect).

## Follow-up FLAGGED (not built — pure defense-in-depth, out of user's org-panel scope)
tazaker-admin approve handler (adminRoutes.js:2246) → syncEventToPublic re-validates nothing.
A matching date/venue/media completeness re-check there is a belt-and-suspenders backstop; not
required to close the reachable hole (org-panel is the only path to `pending`).
