# FINAL — wizard UX drawers + logic pass (2026-07-04)

## Status: DONE (source only — vite build deliberately deferred, OOM gotcha)

## Files changed
- src/components/vendor/VendorKit.tsx — CollapsibleSection: additive `forceOpen?: boolean` prop (held open while a contained field has a visible error).
- src/pages/vendor/VendorCreateEvent.tsx — drawers + validation fixes (details below).

## Drawers added (all reuse CollapsibleSection; badge shows configured state; forceOpen on contained errors; key includes hydrationTick so defaultOpen re-evaluates after edit-mode hydration)
| step | stays visible | moved into drawer |
|---|---|---|
| dateVenue | start/end, venue name, recurrence toggle card | address, country, map pin |
| capacity | overall (now starts EMPTY, was fabricated 500) | limitPerType, sales window |
| ticketing | mode cards, Guestlist toggle (moved above drawer) | passMode + days + day-label + pass types + Tables + sticky flags |
| tickets | name/price/capacity, live-on-site switch | visibility, per-ticket sales window (+NEW inline FieldErr), minPerOrder, password, description, installments; badge "N set" |
| seatMap | map linking (publish-gated) | event-level installments |
| guestlist | import/add/table | max count (+NEW guestlistCapacity FieldErr) |
| pr | name/commission | per-row ticket allocation (+NEW pr-cap FieldErrs, row-scoped) |
| media | 4 required flyers | additional photos (hidden input kept outside drawer) |

## Logic fixes (issues useMemo)
1. startDate/startTime ALWAYS required + past-start always checked — removed recurring waiver that let client show "Ready" while all 3 wizardPublishBlockers mirrors would refuse. Past-start now waived when serverEvent.status==="live" (client twin of server allowPastStart) — also unflags live recurring series mid-run.
2. Per-ticket sales-window issue refiled step "ticketing"→"tickets" (fields live there), gated out of seat-map mode (server sees tickets:[] there), inline FieldErr added.
3. Guestlist count/capacity checks now run whenever entries EXIST (server enforceGuestlistLimits rejects saves regardless of toggle); filed on "ticketing" step with explainer when the module is off (was: hidden entirely when off → false Ready + unrecoverable 400 — caught by verify round).
4. Ticket accordion card with visible errors stays expanded + red dot now also matches ticketSales-<id> (was unreachable double-collapse).
5. Copy: "Default is 1"→"Default is 6" (matched code), "waves"→"price tiers", category hint, sales-window blank hint, recurrence "keep Start set" hint.

## Verification
- Workflow wf_65a35516-251 (analysis: ux-classify OK; logic-bugs+drawer-safety agents hit session limit → done inline by main thread).
- Workflow wf_f784a515-e13 (adversarial verify, 3 lenses) → 6 findings, ALL fixed in round 2 (guestlist dead-end HIGH, live past-start MED, PR row scoping MED, ticketSales dot/reachability MED, defaultOpen pre-hydration LOW).
- tsc: only the same pre-existing errors as baseline (wizardTickets dup-id, VendorCoupons x2, demoBackend, VendorCreateEvent installments-optionality). SeatMapChat errors = concurrent session's file, not this run.
- eslint on both files: 0 errors, 7 pre-existing-pattern warnings.
- NOT verified live in browser: build deferred per OOM gotcha (vite build ships everything + outward-facing).

## Sync notes
- wizardPublishBlockers mirrors (TS lib / server JS / demo) deliberately UNTOUCHED — all changes client-presentation or client-side alignment TOWARD the mirrors.
- wizard_json shape unchanged (purely additive product; no schema/DB work; admin + Elio unaffected).
