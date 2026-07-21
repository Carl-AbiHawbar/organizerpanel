# verify-validation — LENS: validation consistency — FINAL

Status: DONE
Compared: VendorCreateEvent.tsx issues useMemo (1123-1360) vs src/lib/wizardPublishBlockers.ts vs server/src/wizardPublishBlockers.js, plus server/src/organizerRoutes.js (enforceGuestlistLimits 757-778, create 3026-3030, update 3074/3122-3135, submit 2882), server/src/recurrence.js, VendorKit.tsx CollapsibleSection 809-867, all step renders.

## REFUTED (verified safe)
- Per-ticket sales-window moved inside ticketingMode!=="seat-map": SAFE — buildWizard line 1089 sends tickets:[] in seat-map mode and server normalizeWizardTicketing (793) strips them on every save; persistEvent re-saves before submit, so the server's unconditional loop is a no-op. Legacy-stored junk tickets get stripped by the pre-submit save.
- startDate/startTime always required + recurrence: matches both mirrors (81-82 / 135-136); fixes the old recurring dead-end. nextOccurrenceDate (recurrence.js 62-72) reads ONLY recurrence.occurrences, never dv.startDate — requiring Start breaks nothing Elio-side; start_at pinning unaffected.
- Orphaned jump targets: NONE. tickets issues gated ticketingMode!=="seat-map" (step exists then, steps 616); seatMap gated !=="normal" (617); guestlist gated guestlistEnabled (618); ticketing/basics/dateVenue/capacity/pr/media always exist. All modes × passMode × guestlistEnabled checked.
- overall 500→0 init: old drafts hydrate stored number (891); missing capacity → 0 → client AND server both block "Overall capacity must be at least 1" (resolvable, consistent). Server create/update clamp is Math.max(0,…) — stores 0 fine for drafts. limitPerType default 6 matches new copy.
- Field visibility enumeration (all fieldError fields have a visible input):
  basics.title ✓(2004); dateVenue start/end/venue/recurrence/occ-* all OUTSIDE the location drawer ✓(2041-2201, 2122, 2156); capacity.overall outside ✓(2267), limitPerType+salesWindowEnd in drawer WITH forceOpen ✓(2275); ticketing passDays+passBundleLabel-* in drawer, forceOpen = any ticketing issue ✓(2347,2406,2459); tickets t-*-name/price/capacity outside drawer ✓, password/minPerOrder/ticketSales in drawer, forceOpen covers all three ✓(2668-2677), ticketCapTotal ✓(2558); seatMap seatMapLink ✓(2847), passDayMap-N active-day-only (pre-existing tab UX), passDayMapCap inline destructive text (pre-existing); guestlist Count+Capacity in drawer WITH forceOpen ✓(3041-3048); pr name/commission outside ✓(3069,3073), pr-cap-* in drawer with matching forceOpen ✓(3084,3145); media 4 flyer FieldErrs outside drawer ✓(3187-3225); galleryFileRef outside drawer ✓(3245).
- CollapsibleSection forceOpen: effectiveOpen drives header aria/chevron and content render consistently; no render bug (toggle-while-forced is a cosmetic nuance only).
- Mirror line-by-line: every other client check byte-equivalent to both mirrors under identical gates. sellableInventory has no FieldErr but that's pre-existing checklist-only.

## CONFIRMED FINDINGS

### F1 (medium-high) Guestlist gated on guestlistEnabled client-side, but server enforces entries unconditionally → false "Ready to submit", 400 dead-end, entries unreachable
- VendorCreateEvent.tsx:1335 gates guestlistCount/guestlistCapacity behind guestlistEnabled; buildWizard:1094 ALWAYS sends guestlist; toggle (2340) does NOT clear entries; hydration (939) loads entries regardless of flag.
- server organizerRoutes.js:757-778 enforceGuestlistLimits has NO guestlistEnabled gate and throws 400 on EVERY create (3026) and update (3074).
- Scenario: enable guestlist → add 30 guests (fits) → disable guestlist (step disappears from steps:618) → raise ticket caps / lower overall so guests+tickets > overall → client shows zero issues, Review says "Ready to submit" → submit → persistEvent PUT 400 "Guestlist (30 incl. plus-ones) plus ticket capacity (…) exceeds the event's overall capacity …". Autosave also 400s forever. Organizer has NO guestlist step to remove entries and no checklist item. Pre-change the issue was at least visible (dead jump); post-change it's invisible + falsely Ready.
- Fix direction: gate the two client checks on entries existing (guestlist.length > 0) instead of / in addition to guestlistEnabled, or clear/omit entries when disabled (server-matching semantics).

### F2 (medium) Past-start now flags LIVE recurring events the server explicitly tolerates (allowPastStart)
- Client 1144-1146 blocks past start unconditionally; server submit (2882) and live-edit resubmit (3131) pass allowPastStart when status==='live'. Removing the recurring waiver makes "start in the past" the NORMAL mid-run state for a live recurring event (first show passed, future occurrences remain; hydration never advances dv.startDate — start_at pinning is server-side only).
- Scenario: live weekly event, first show last week; organizer opens wizard (edit mode marks all steps visited:1001) → red "Event date can't be in the past" on a healthy event; edits a price → Submit blocked client-side ("Fix 1 issue") though the server would accept. Resolvable only by manually bumping Start.
- Fix direction: mirror the server's waiver client-side — skip the past-start issue when serverEvent?.status === "live" (matches opts.allowPastStart), or for recurring when a future occurrence exists.

### F3 (low) Collapsed ticket-card error dot misses ticketSales-<id> → invisible error behind TWO layers
- 2578: ticketErrs = field.startsWith(`t-${ticket.id}-`) — does not match the new `ticketSales-${ticket.id}` field. Card content incl. the forceOpen drawer only renders when the accordion card is open (2619), so forceOpen (2671) can't rescue it.
- Scenario: 4 ticket types (accordion active), collapsed ticket has salesEnd <= salesStart as its only error → tickets step shows no dot, no field, nothing; only the global checklist names it.
- Fix direction: include `ticketSales-${ticket.id}` in the 2578 predicate (dot + would also open the drawer once the card is opened).
