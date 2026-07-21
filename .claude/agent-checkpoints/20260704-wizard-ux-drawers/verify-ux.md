# verify-ux — LENS: UX/drawer-safety regressions
Run 20260704. Walking the wizard as an organizer (phone+desktop), checking:
core-path-without-drawers, required-field-hidden-with-no-forceOpen, defaultOpen
recompute on step re-entry, forceOpen-trap acceptability, nested-drawer styling.

## Core path check (title -> date/venue -> capacity -> normal tickets -> media -> submit)
Confirmed NO drawer needs opening for a first-time basic event:
- dateVenue: Start/Venue required fields are OUTSIDE the "Location details" drawer (2029-2260);
  drawer only holds address/country/pin, all optional. Clean.
- capacity: overall required OUTSIDE drawer (2266-2270). limitPerType lives INSIDE drawer
  (2280-2286) but state defaults to 6 and the input is clamped `Math.max(1, parseInt(...)||1)`
  so it can never go below the valid minimum through the UI -> fieldError("capacity","limitPerType")
  is realistically unreachable -> forceOpen for it is dead code, not a live defect (drawer never
  needs to spring open for a basic event because the field can't be made invalid without opening
  the drawer in the first place). Confirmed not exploitable.
- ticketing: ticketingMode + guestlistEnabled OUTSIDE drawer (2338-2341); passMode/tablesEnabled
  drawer (2344-2526) only matters if organizer opts in.
- tickets: name/price/capacity/liveOnSite OUTSIDE drawer (2630-2657); visibility/password/sales
  window/min/installments drawer (2674-2730) untouched for a basic ticket.
- media: 4 required flyers OUTSIDE drawer (verified render range below); gallery optional inside.
Verdict: a first-time organizer can complete a basic event end-to-end without ever opening a
drawer. No regression on the core path.

## Required-field-in-closed-drawer check
- capacity.limitPerType: see above — effectively unreachable invalid state, not a live trap.
- ticket password (visibility=password): password input lives INSIDE the same drawer as the
  visibility <select> that turns it on (2674-2721) — user is necessarily already looking at the
  open drawer when they pick "password", so it can't hide behind a closed drawer at the moment of
  selection. If they then manually collapse the drawer with password still blank and hit Next,
  tryNextStep (1417-1428) blocks navigation (stepIssues.length>0 -> toast + return, no nav) and
  marks the step visited before returning, so fieldError/advErr flip true on the same re-render and
  forceOpen (2677) reopens the drawer despite the manual close. Verified with source, no gap.
- passBundleLabel-i / passDays: only fire when passMode is true, and defaultOpen is `passMode ||
  tablesEnabled` (2346) — drawer is open at mount whenever passMode is true, and forceOpen (2347)
  also fires for any "ticketing" step issue. No hidden-required-field path found.
- guestlistCapacity/guestlistCount: FieldErr now rendered inside guestlist drawer (3047-3048),
  forceOpen covers both (3041). Fine.
Verdict: no required/validatable field found stuck behind a closed drawer with no forceOpen path.

## defaultOpen recompute on step re-entry
Confirmed: each step body is a `{current.key === "X" && (...)}` block (e.g. 1993, 2029, 2263,
2305, 2532, 2749, 2872, 3057, 3170) — switching `current.key` via nav literally unmounts the
previous step's JSX (React `&&` returns nothing, doesn't just hide via CSS) and mounts the next
step fresh. So every CollapsibleSection's `useState(() => defaultOpen)` initializer re-runs its
condition on every re-entry to a step — confirmed correct, no stale defaultOpen from a previous
step visit within the same step. (A separate agent flagged an unrelated pre-hydration-timing
version of this that isn't in my lens; not duplicating here.)

## NOTE — file is being edited concurrently (matches known org-panel gotcha)
Line numbers below were re-verified fresh against the file after noticing an earlier read and a
later read of the SAME code block disagreed by ~12-14 lines (content identical, offsets shifted).
Consistent with the standing memory note that src files in this repo get edited concurrently
mid-session. All line numbers in this report were confirmed via a final fresh read/grep pass —
re-check with a grep for the quoted snippet if this file is touched again before the fix lands.

## FINDING — PR-cap over-allocation error/forceOpen is global-per-ticket but rendered/forced on EVERY PR row, not just the offending one
File: src/pages/vendor/VendorCreateEvent.tsx
Lines: 1326-1343 (issue definition), 3092-3097 (drawer forceOpen), 3155-3158 (FieldErr render)

The `pr-cap-${t.id}` issue (1321-1329) sums PR allocation qty for a ticket type ACROSS ALL PR
rows (`prQtyByTicket` accumulates from every `p of prLinks`, 1316-1319) — it is not scoped to a
single PR row. But the new inline rendering iterates ALL `tickets` inside EVERY PR row's own
drawer body (3144-3146: `tickets.map((t) => <FieldErr .../>)` runs once per `prLinks.map` row),
and the drawer's forceOpen (3084) is `issues.some(x => x.step==="pr" && x.field.startsWith("pr-cap-"))`
— true/false for the WHOLE step, not filtered to tickets this row actually has attached
(`pr.ticketTypes`).

Concrete scenario: organizer has 3 PR links. Row A has "VIP" attached at qty 50 vs VIP capacity
40 (over by 10) — the only real problem. Rows B and C have only "GA" attached, correctly within
capacity, and the organizer has manually collapsed their drawers to reduce clutter.
- Every one of the 3 rows' drawers force-opens (3084 condition is step-wide truthy because of
  VIP's issue alone), including B and C which have nothing to do with VIP.
- Inside B's and C's now-forced-open drawers, the same "PR allocations for VIP total 50, over
  capacity 40" FieldErr renders too (3145 iterates ALL tickets, not `pr.ticketTypes` for that row),
  even though neither B nor C has VIP attached at all.
- Organizer reads the same over-capacity message under 3 different PR rows and cannot tell which
  row is actually responsible, and cannot collapse rows B/C to declutter while working on fixing A
  (forceOpen keeps all 3 pinned open) — a real instance of the "forceOpen traps an unrelated
  drawer" failure mode the review brief asked to check for, and here it is not acceptable since it
  ensnares rows uninvolved in the error.
Severity: medium (no data loss, doesn't block submit — pr-cap is a genuine blocker so the
underlying error is real — but it's a confusing/misleading presentation regression introduced by
this diff's decision to pull a checklist-only error inline per-row without scoping it to the row).
Suggested fix (not applied — out of scope for this review): scope the render/forceOpen check to
`pr.ticketTypes` entries for that row (e.g. `pr.ticketTypes.some(tt => fieldError("pr", `pr-cap-${tt.id}`))`)
rather than iterating the full `tickets` array / whole-step issue check.

## FINDING — ticketSales-<id> error is invisible on a collapsed ticket's accordion header, and the drawer fix can't reach it in accordion mode (3+ ticket types)
File: src/pages/vendor/VendorCreateEvent.tsx
Lines: 564 (`openTickets` init), 2587-2590 (accordion `open` + `ticketErrs`), 2616 (header red-dot),
1251 (`ticketSales-${tk.id}` issue push), 2680-2684 (`advErr` inside the new drawer, correctly
includes `ticketSales-${ticket.id}`).

Two stacked gaps, both concrete:

1. Header red-dot naming mismatch: `ticketErrs` (2590) is
   `issues.some(i => i.field.startsWith(\`t-${ticket.id}-\`))`. The sales-window issue this diff
   just fixed is filed as field `` `ticketSales-${tk.id}` `` (1251) — that string does NOT start
   with `` `t-${ticket.id}-` `` (e.g. "ticketSales-3" vs required prefix "t-3-"). So a ticket whose
   ONLY problem is an inverted sales window (`salesEnd` before `salesStart`) never lights the small
   red dot on its (possibly collapsed) header, even after `stepSeen("tickets")` is true. This is
   the one indicator meant to tell the organizer "look inside this specific ticket" without having
   to open every card.
2. Accordion (`tickets.length > 2`, 2587) unmounts the ENTIRE ticket body — including the new
   drawer — when a card isn't in `openTickets`, and `openTickets` only ever changes via a manual
   header click (2595/2601) or its `["1"]` initial state (564); nothing expands a card because it
   has an error. So for any event with 3+ ticket types (a very ordinary GA/VIP/Early-bird setup),
   if ticket #2 or #3 has the sales-window error and its card isn't the one currently expanded,
   neither the header dot (gap 1) nor the drawer's `forceOpen`/FieldErr (2705-2706, otherwise
   correctly wired) can surface — the card must first be manually expanded by the organizer before
   any of this diff's new error-surfacing machinery can run at all.

Concrete scenario: organizer adds GA, VIP, Early-bird (3 tickets → accordion mode, only ticket
"1"/GA in `openTickets`). On VIP they open "More options" to backdate an early sales start, sets
Sales Start after Sales End by mistake, then collapses VIP's card (or never expanded it — VIP's
card was never in `openTickets` to begin with) and clicks Next. `tryNextStep` blocks navigation
and shows a toast whose description is the raw issue message (`"VIP": sales end must be after
sales start`, from 1251) — so the organizer isn't totally stranded, the toast text names the
ticket — but VIP's card shows no red dot (gap 1) and stays fully collapsed with no inline
indication; the organizer must remember the ticket name from the toast, scroll to find it, and
manually expand the accordion card themselves before the (otherwise correctly-implemented)
`forceOpen`/red-bordered Sales End field ever becomes visible.
Severity: medium — not a silent data-loss/submit-bypass bug (the toast on Next does name the
ticket and the server mirror still blocks submit), but it measurably undercuts this diff's stated
goal of springing the exact error into view, specifically for the newly-fixed ticketSales-* class
and specifically in the very common 3+-ticket-type case.
Suggested fix (not applied): either (a) add a second startsWith/equality check for
`` `ticketSales-${ticket.id}` `` to the `ticketErrs` predicate at 2590, and/or (b) auto-add a
ticket's id to `openTickets` when `stepSeen("tickets")` flips true and that ticket has any issue
(mirroring how `forceOpen` already does this one level down for the drawer).

## Dropped suspicions (checked, not reportable)
- Double `bg-black/20` stacking (ticket-card wrapper + nested CollapsibleSection, both from
  VendorKit.tsx:851 unchanged base styling) compounds to a slightly darker recessed box. This is a
  purely cosmetic opacity-stacking effect, not a functional regression, and the drawer-in-card
  nesting pattern itself is already precedented (guestlist "Paste names" nested in a tinted card).
  Not reported — doesn't meet the "concrete failure scenario" bar and would be a style nit.
- General forceOpen-can't-be-closed-while-error-visible: intentional per VendorKit.tsx comment
  (~line 824), and every forceOpen precondition already implies defaultOpen was true at mount in
  the single-instance drawers (capacity, ticketing, per-ticket, guestlist) — not a trap there.
  Only the PR per-row case above cross-contaminates unrelated instances, which is why it's reported
  and the others aren't.
- Stale defaultOpen after async hydration on ?step= deep-link/refresh: real, but flagged already by
  a sibling verify agent (verify-jsx.md) — not duplicating.

## Verdict
Core "complete a basic event without opening any drawer" path is intact (verified across all 9
non-review steps). Two real drawer-safety regressions found and reported above (PR-row cross-
contamination; ticketSales-* invisible on collapsed accordion ticket headers). No required field
is permanently unreachable — both findings are "harder to find" UX regressions, not hard blockers
or data loss, and both come with a toast/checklist fallback path so nothing is fully hidden, just
harder to locate than the diff intends.
