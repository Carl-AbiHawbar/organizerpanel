# verify-jsx findings (JSX structure + React correctness)

## Verified OK (evidence)
- esbuild parses both files clean → all CollapsibleSection tags balanced, incl. ticketing-step drawer (open 2344, inner div 2356-2525, close 2526, container div close 2527) and per-ticket IIFE (2660-2732) inside `open && <>` fragment (2619-2734).
- VendorKit.tsx:849 `effectiveOpen = forceOpen === true || open` drives aria-expanded (855), chevron (862), content render (864). No hooks added; existing call sites unaffected (prop optional).
- No hooks inside IIFEs: 2660 (advSet/advErr consts only), 2795 (seat-day consts only). CollapsibleSection's own useState is component-level — fine.
- Hidden gallery input moved OUTSIDE drawer (3245-3255), still ref=galleryFileRef + onChange→handleGalleryUpload; drawer buttons at 3270/3274 click the ref. Ref stays mounted while drawer closed. Correct.
- Scope check: advSet/advErr only used inside their IIFE (2661-2678). stepSeen/issues/fieldError all component-scope (1362-1366), in scope at 2347, 2578, 3084. PR row map: outer index `i` (3065), issues lambda uses `x` (3084) — no shadowing; pr-cap FieldErr at 3145 uses `t.id` matching issue field `pr-cap-${t.id}` (1326).
- Unmount-on-close: all drawer children controlled from parent state (dateVenue/capacity/ticket via updateTicket/guestlistMax/prLinks/media). InstallmentConfigEditor (418-499) is fully controlled, zero internal state. VenueMapPicker controlled via lat/lng props. No data loss.
- issues refile: `ticketSales-*` now step:"tickets" (1239) and consumed only under tickets step (2671/2693/2694); no orphan "ticketing" reader. All step:"ticketing" issue fields (passDays, passBundleLabel-i) live inside the ticketing drawer which forceOpens on any ticketing issue (2347).
- Guestlist issues gated on guestlistEnabled (1335) — matches step existence (618); tickets issues gated on ticketingMode!=="seat-map" (1230) — matches (616). No dead jump targets in blockers list.
- issues useMemo deps (1360) cover all referenced state incl. guestlistEnabled, recurrenceEnabled, occurrences.
- capacity 500→0 ripple: guestSlotsLeft (1761) uses guestlistMax only, not capacity.overall; Bar max guarded (2540); addTicket uses createWizardTicket (722) not capacity.overall.

## Findings
1. LOW — stale `defaultOpen` after async hydration on edit/refresh: no loading gate before wizard render (component renders immediately; hydration is async effect). Deep-link/refresh onto a step (URL keeps ?step=) mounts the drawer BEFORE data arrives → `defaultOpen={Boolean(dateVenue.address||…)}` (2209), capacity sales-window (2274), gallery (3258), seatInstallments (2863) evaluate false → drawer stays closed even though values are set. Badge updates (computed per render) but drawer doesn't auto-open. Not data loss; user can click open. Concrete: edit event w/ address set, reload on ?step=dateVenue → "Location details" collapsed despite "Set" badge.

   Same class: per-ticket drawer for ticket id "1" — starter ticket (wizardTickets.ts:52 id "1") mounts pre-hydration on ?step=tickets refresh; hydrated ticket keeps key "1" → CollapsibleSection instance preserved → `defaultOpen={advSet > 0}` stays stale-closed even if saved ticket has salesEnd/password/etc. set (forceOpen still rescues error cases).

## tsc evidence
`npx tsc --noEmit -p tsconfig.app.json` → exactly the 5 KNOWN pre-existing errors (wizardTickets.ts TS1117, VendorCoupons.tsx x2, VendorCreateEvent.tsx:2725 InstallmentCfg optionality, organizerDemoBackend.ts materializedCode). Zero new errors.

## Suspicions raised and DROPPED (with evidence)
- "Drawer snaps shut mid-typing when error clears": every forceOpen error's precondition also makes defaultOpen true at mount (password/minPerOrder/salesWindow set → advSet>0; passDays/passBundleLabel need passMode → drawer defaultOpen; pr-cap needs attached types → defaultOpen; guestlistCount needs guestlistMax → defaultOpen), so internal open=true whenever the fix is typed inside the drawer; collapse requires a phantom header click while forced. Not reportable.
- "Can't close drawer while forceOpen": documented intent (VendorKit.tsx:824 comment).
- x/i shadowing in PR map: refuted — `x` at 3084, row `i` intact.
- guestSlotsLeft ripple from capacity 0-init: refuted — guestlistRemaining uses guestlistMax only (1760-1761).
- Hooks in IIFEs: refuted — consts only.

## Verdict
No high/medium defects. 1 low finding (stale defaultOpen after async hydration). JSX balanced (esbuild), no new tsc errors, all new prop/state references in scope, gallery input wiring intact, drawers lose no data on unmount (all controlled).
