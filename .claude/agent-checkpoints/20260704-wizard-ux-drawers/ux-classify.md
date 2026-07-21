# Wizard UX classify — CORE vs ADVANCED per step (Ticketmaster-engineer lens)
Run: 20260704. Source: src/pages/vendor/VendorCreateEvent.tsx (3555 lines, read in full),
plus src/lib/wizardTickets.ts, src/lib/wizardPublishBlockers.ts, VendorKit CollapsibleSection (line 809).
Status: COMPLETE.

## Structure
Steps (dynamic): basics, dateVenue, capacity, ticketing, tickets (mode != seat-map), seatMap (mode != normal),
guestlist (only if guestlistEnabled), pr, media, review.
CollapsibleSection API: { title, children, defaultOpen=false, storageKey, className, badge } — supports an error
badge + defaultOpen, and localStorage persistence via storageKey. Already used once in the wizard
(guestlist "Paste names", storageKey "wizard-guest-bulk") — so the drawer pattern is precedented in-step.

## Classification per step

### 1. basics (render ~1983-2015)
CORE: basics.title (required), basics.category (storefront discovery filter — every event needs one),
basics.description (the only marketing text; organizers fill it on nearly every event).
ADVANCED: none. Step is already minimal; do not add a drawer here.
Copy note: category is optional with no validation; uncategorized events fall to the server's
categoryForPublic default bucket. Cheap nudge: keep optional but consider a "helps buyers find you" hint.

### 2. dateVenue (render ~2018-2234)
CORE: dateVenue.startDate, dateVenue.startTime, dateVenue.endDate, dateVenue.endTime (End is optional but
paired visually with Start — leave the block), dateVenue.venue (WizardResourceSelect + custom input).
ADVANCED (→ "More options" drawer, e.g. "Location details & repeats"):
- dateVenue.address — auto-fills from saved venue via pickVenue; per-event retyping is rare at scale.
- dateVenue.country — ISO-2, blank = platform default; set-once per organizer in practice. READ SIDE: the
  public site filters listings by it (T14) — collapsing is fine, dropping/auto-clearing is NOT.
- dateVenue.lat/lng (VenueMapPicker pin) — auto-filled by venue/place select; manual pinning is a power move.
- recurrence.* (recurrenceEnabled toggle + occurrences[] + recurGen quick-fill + per-occurrence
  capacity/priceOverrides) — genuine power feature (Design C); the whole "Repeats on multiple dates" card
  belongs in the drawer. It already self-collapses per-occurrence prices.
Flow note: occurrence rows use raw <Input type="datetime-local"> while the main flow uses
ClearableDateInput + TimeSelect — inconsistent input affordance (note only, maintenance mode).

### 3. capacity (render ~2238-2264)
CORE: capacity.overall.
ADVANCED (→ drawer "Purchase rules & sales window"):
- capacity.limitPerType — has a working default (6); most organizers accept platform default buyer limits.
- capacity.salesWindowStart / capacity.salesWindowEnd — event-level scheduled on-sale/close; explicitly a
  power feature here (most events sell publish→event start).
FLAGS:
- capacity.overall defaults to 500 — a fabricated prefill that silently becomes the publish cap and drives
  the "Over/Under by N" reconciliation against tickets the organizer hasn't thought about. Ticketmaster norm:
  empty + required (or derived from allocations). Small allowed fix: initial state "" and force entry;
  validation `overall > 0` already exists to catch empty.
- COPY BUG: limitPerType helper says "Default is 1." but the coded default is 6 (state line 541). Fix copy
  to match (or change default) — one-liner.

### 4. ticketing (render ~2267-2474)
CORE: ticketingMode (normal / seat-map / both cards — the point of the step), guestlistEnabled
(keep visible: it gates a whole step; burying it kills discoverability of the Guestlist module, heavily
used in this platform's nightlife market).
ADVANCED (→ drawer, e.g. "More options: multi-day passes & tables"):
- passMode toggle + passDays (+/- stepper + "Use N days from dates"), passDayModeLabel (buyer-facing label
  customization — textbook advanced), passBundleTypes[] (add/rename/remove custom pass bundles),
  passSticky.tickets / passSticky.seats / passSticky.tables + "All sticky" button.
- tablesEnabled — niche module toggle.
Copy note: "Standard ticket groupings with waves" — "waves" is trade jargon that appears nowhere else in the
wizard; "tiers" or "price levels" matches the rest of the product.
Logic note: passDays/passBundleLabel validation errors live on this step — if pass config moves into a
drawer, the drawer needs the error badge / defaultOpen-when-error, else red fields become unfindable.

### 5. tickets (render ~2477-2656)
CORE (per ticket card): ticket.name, ticket.price, ticket.capacity, ticket.liveOnSite ("Show on live site"
switch — see flag), plus the capacity reconciliation strip (ticketCapTotal vs capacity.overall) and
add/duplicate/remove controls.
ADVANCED (→ per-ticket drawer "More options" inside each card):
- ticket.visibility (public/hidden/password) + ticket.password (only shown for password visibility — move
  together), ticket.salesStart, ticket.salesEnd, ticket.minPerOrder, ticket.description,
  ticket.installments (InstallmentConfigEditor block).
FLAGS:
- MISROUTED ERROR: the per-ticket sales-window inversion check pushes
  { step: "ticketing", field: `ticketSales-${tk.id}` } (line ~1171) but the salesStart/salesEnd inputs live
  on the "tickets" step and NO element renders fieldError for `ticketSales-*`. Result: the error only shows
  in the submit checklist and its jump button goes to Ticketing Setup — the wrong step, with nothing
  highlighted. Small fix: step: "tickets", render FieldErr under the Sales End input. Server mirror
  (wizardPublishBlockers) carries only messages, no step — client-only fix, keep messages byte-identical.
- createWizardTicket defaults liveOnSite:false → every ADDED ticket type is silently off-storefront (only
  the starter GA is live). Publish gate only blocks when NO type is live. Keeping the switch CORE-visible
  is the mitigation; do not move it into the drawer.
- If salesStart/salesEnd/password/minPerOrder move into the drawer, the drawer MUST badge + open when one of
  their `t-${id}-*` issues fires (CollapsibleSection badge prop + defaultOpen computed from ticketErrs).
- Accordion behavior (tickets.length > 2) stays as-is; drawer nests inside the open card.

### 6. seatMap (render ~2659-2773)
CORE: seatMapId link select (single map) / passDaySeatMaps per-day selects + day pills (pass mode),
"Open Seat Map Studio" button — the step's entire purpose, and publish-gated.
ADVANCED (→ drawer "Payment options"):
- seatInstallments (event-level InstallmentConfigEditor for seats/tables deposits).
Note: seat-map link errors (seatMapLink, passDayMap-N, capacity overflow) must stay visible — never drawer.

### 7. guestlist (render ~2776-2950)
CORE: Smart import block (file import + sample), manual add row (guestName, guestEmail, guestType,
guestPlusOnes, Add to List), the guestlist preview table with inline type/plus-ones editing.
ADVANCED (→ drawer):
- guestlistMax ("Max Guestlist Count") — explicitly a cap power-knob; the guestlistCount/guestlistCapacity
  errors reference it, so surface FieldErr next to the drawer or badge it.
- bulkText "Paste names" is ALREADY inside a CollapsibleSection (storageKey wizard-guest-bulk) — leave as-is.

### 8. pr (render ~2953-3053)
CORE (of this step — the step itself is opt-in/empty by default): Add PR Link, pr.name, pr.commission,
remove row.
ADVANCED (→ per-row drawer): pr.ticketTypes[] allocation block ("Ticket types this PR can sell" checkboxes +
qty inputs + badges) — allocation-based PR selling is the power layer; a PR row works as a tracked
commission link without it. pr-cap-* over-allocation errors must badge/open the drawer.
Copy note: footer copy correctly defers code generation to the PR module post-publish — keep.

### 9. media (render ~3056-3214)
CORE: media.cardDesktop, media.cardMobile, media.bannerDesktop, media.bannerMobile — all four are publish
blockers; NEVER collapse a required upload.
ADVANCED (→ drawer "Additional photos"):
- media.gallery ("Additional Photos" dropzone + thumbnails) — optional, "for your records".
- previousEditionMedia — display-only, new-edition mode only; can live in the same drawer or stay (it only
  renders when relevant).

### 10. review (render ~3218-3458)
CORE: all ReviewCards, publish-blockers checklist with step-jump buttons, Save Draft / Preview / Submit.
ADVANCED: none — a summary must not hide anything. No drawer.

## Cross-cutting rules for the drawer work
1. NEVER move a publish-gated required field (title, start date/time, venue, ticket name/price/capacity,
   seat map link, 4 flyers) into a drawer.
2. Every drawer that hosts validated fields needs: error badge (CollapsibleSection `badge`) + auto-open when
   one of its fields has an active issue (compute from `issues` like ticketErrs does). Otherwise errCls red
   borders are invisible and organizers get stuck on submit.
3. storageKey per drawer (e.g. wizard-tickets-more, wizard-datevenue-more) so power users keep them open.
4. wizardPublishBlockers.ts / server/src/wizardPublishBlockers.js / organizerDemoBackend.ts stay untouched —
   drawer-collapsing is presentation-only. Only the misrouted ticketSales-* step attribution is a client-side
   `issues` change (messages stay byte-identical to the mirrors).
5. Maintenance mode: no reordering of steps (capacity-before-tickets ordering is noted, not to be changed),
   no restyle; drawers reuse existing CollapsibleSection styling.

## Ordering/flow/copy problems flagged (no redesign proposed)
- capacity.overall = 500 fabricated default (fix: empty + required).
- limitPerType copy "Default is 1." vs actual default 6 (fix copy).
- ticketSales-* inversion error attributed to wrong step + never rendered inline (fix step + FieldErr).
- New tickets default liveOnSite:false — silent off-storefront trap; keep switch prominent (flag only).
- "waves" jargon on Normal Tickets card (copy).
- Category optional with storefront default-bucket fallback (copy nudge only).
- Step order tickets-after-capacity is backwards vs industry (NOTE ONLY — maintenance mode, do not reorder).
- Recurrence rows use raw datetime-local vs ClearableDateInput/TimeSelect elsewhere (note only).
