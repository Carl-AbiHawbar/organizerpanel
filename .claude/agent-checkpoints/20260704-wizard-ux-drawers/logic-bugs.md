# Logic-bug hunt — VendorCreateEvent wizard (2026-07-04)

Working notes, appended incrementally.

## Confirmed so far (line-verified)

### B1. Per-ticket sales-window blocker: wrong step + no FieldErr + fires in seat-map mode (client-only block)
- VendorCreateEvent.tsx:1166-1174 — loop over `tickets` state pushes `{ step: "ticketing", field: `ticketSales-${tk.id}` }`.
- The salesStart/salesEnd inputs live in the ticket editor on the **tickets** step (need line refs, ~2590s), not "ticketing".
- grep confirms NO `fieldError(... "ticketSales-...")` / FieldErr render anywhere → inline error never shown.
- Loop is OUTSIDE the `ticketingMode !== "seat-map"` guard (guard starts 1237), and runs on local `tickets` state; buildWizard (1088) sends `tickets: []` in seat-map mode → server mirror (server/src/wizardPublishBlockers.js:150-158) iterates empty array = no blocker. Client blocks submit (submitForApproval 1519-1529 gates on blockers), server would allow → client-only phantom blocker, unfixable from the flagged step in seat-map mode (tickets step absent, steps list 607-620).
- tryNextStep (1407-1419): on the "ticketing" step, the sales-window issue counts as a "ticketing" step issue → user stuck on Ticketing Setup step with a toast about a field that isn't on that step.

### B2. Guestlist blockers pushed with step:"guestlist" even when guestlistEnabled===false
- issues useMemo 1327-1348: `guestlistCount` (1328-1334) + `guestlistCapacity` (1338-1348) never check `guestlistEnabled`.
- steps array 617: `if (guestlistEnabled) list.push({ key: "guestlist" ... })` → step absent when disabled.
- goToKey (642-645): `findIndex` returns -1 → silent no-op → checklist jump button dead.
- buildWizard 1093-1094 sends `guestlist` + `guestlistMax` UNCONDITIONALLY (stale data even when toggle off).
- fieldError("guestlist","guestlistCount") rendered at 2947 (inside guestlist step UI — invisible when step hidden). `guestlistCapacity` has NO FieldErr render at all (grep).
- Server mirror deliberately skips guestlist checks (comment lines 11-12 of the TS lib) → client-only block.

### Mirror drift (client issues useMemo vs wizardPublishBlockers.ts/js)
- D1: recurrence — client waives startDate/startTime when `recurringWithDates` (1126-1130) and waives past-start when `recurrenceEnabled` (1142); server mirror ALWAYS requires startDate/startTime (lib 81-82) and past-start (lib 90-92). → recurring event w/ blank or past base start: client shows 0 blockers, server submit rejects.
- D2: recurrence occurrence rules (1146-1163: ≥1 date, empty rows, dup dates, all-past) exist ONLY client-side → list/bulk-submit or API bypass can publish recurring event with all-past/dup occurrences.
- D3: guestlist count/capacity rules client-only (see B2).

### FieldErr coverage gaps (grep of fieldError call sites)
- `ticketSales-<id>`: none (B1).
- `guestlistCapacity`: none (B2).
- `limitPerType` (issue at 1176): no fieldError("capacity","limitPerType") render — verify input.
- `sellableInventory`, `passGroup-<g>`, `pr-cap-<id>`, `seatMapCapacity`, `passDayMapCap-<n>`: no inline render — check if step banners cover them.

## TODO
- Read 1800-3555 (UI steps + review checklist render, nav buttons).
- Check demo backend + real server call sites of eventPublishBlockers (allowPastStart), enforceGuestlistLimits.
- Stale-data toggles: seatMapId/seatMap sent when ticketingMode==="normal" (1090-1092); recurrence prices keyed to dead tier ids.
- Elio read side: guestlist when disabled; recurrence removal cleanup.
