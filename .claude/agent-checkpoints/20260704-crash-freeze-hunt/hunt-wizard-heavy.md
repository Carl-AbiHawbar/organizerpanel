# Hunt: VendorCreateEvent.tsx heavy-render / unbounded-growth / render-loop audit

Target: /home/ubuntu/root-elio/org-panel/src/pages/vendor/VendorCreateEvent.tsx (3675 lines)
Scope per assignment: (a) unbounded-growth state, (b) heavy JSON.stringify(buildWizard()) every render + seatMap size, (c) unstable `steps` array driving effect at ~714.
NOTE: 8 useEffects already cleared by prior pass - not re-auditing those directly, but WILL note if a new dependency chain issue is found.

Status: IN PROGRESS - reading file in chunks.

## Note on (c) `steps` unstable array claim
Read lines 606-718. `steps` is built via `useMemo(() => {...}, [ticketingMode, guestlistEnabled])` (line 608-621).
This IS memoized correctly — it only changes when ticketingMode or guestlistEnabled changes, NOT every render.
So the useEffect at line 715-718 (`[currentIndex, steps]`) does NOT fire every render — only on step change or mode change.
=> This is NOT a bug. Assignment's suspicion does not hold up on inspection. (confirmed via read, not speculative)

Continuing to read rest of file for unbounded-growth state and buildWizard/JSON.stringify heavy-render.

## FINDING 1 (HIGH, likely) — unmemoized JSON.stringify(buildWizard()) every render
File: src/pages/vendor/VendorCreateEvent.tsx:1074-1103

```
const buildWizard = () => ({ ...basics, dateVenue, ..., seatMap: seatMapSnapshot || undefined,
  passDaySeatMaps: ... , guestlist, media, ... });
const buildWizardRef = useRef(buildWizard);
buildWizardRef.current = buildWizard;
const wizardJson = JSON.stringify(buildWizard());   // line 1103 — NOT memoized, runs every render
```
Chain traced:
- `buildWizard()` embeds the FULL `seatMapSnapshot` (src/lib/seatMap.ts `SeatMap`: categories + elements array,
  can include `backgroundUrl` — a base64 data URI of an organizer-uploaded floor-plan reference image,
  downscaled/re-encoded by `compressBackground()` in SeatMapEditor.tsx:120-148 but still commonly hundreds of KB).
- It ALSO embeds `passDaySeatMaps` (src/lib/wizardPassMode.ts `PassDaySeatMap`) — one FULL independent SeatMap
  object PER PASS DAY, up to `PASS_MAX_DAYS = 10` (wizardPassMode.ts:71). Each can carry its own background image.
  Worst case: ~10 full seat maps w/ background images embedded = multi-MB nested object.
- `wizardJson` is a plain `const`, not `useMemo` — it re-executes `JSON.stringify` (a full recursive tree walk)
  on EVERY re-render of this single ~3600-line monolithic component. Since ALL wizard state (basics, dateVenue,
  tickets, guestlist, media, seat maps...) lives in ONE component with no child-state isolation, typing a single
  character in the Basics title/description, toggling any switch, opening/closing a ticket accordion
  (openTickets), adding a guest, etc. all trigger a full re-render → full buildWizard() → full JSON.stringify of
  the ENTIRE wizard blob, including any seat maps configured in an earlier, unrelated step.
- Compounding: the autosave debounce effect (line 1586-1591) has `wizardJson` in its dep array, so this effect's
  cleanup (`clearTimeout`) + re-arm (`setTimeout`) also fires on every single render/keystroke (expected for
  debounce, but confirms the churn is on the hot path of every keystroke, not just meaningful edits).
- Net effect: once an organizer reaches the seat-map / multi-day-pass step and attaches floor-plan background
  images, every subsequent keystroke ANYWHERE in the wizard re-serializes multi-MB of JSON synchronously on the
  main thread. Sustained typing (e.g. in the description textarea) can queue this cost per character, which
  matches the reported "clicks stop registering (main thread saturated)" → eventual browser
  unresponsive-page/crash symptom exactly.
- Assessed: NOT unbounded growth (bounded by number of pass days / image sizes, doesn't get worse purely with
  session time) — it's a constant-but-large per-render cost that compounds only as MORE seat-map/background data
  is configured, and fires on EVERY render regardless of which field changed.

Fix (maintenance-mode, smallest change): wrap `wizardJson` in `useMemo` keyed on the actual buildWizard() inputs
(same field list already used by the `issues` useMemo at line 1360 is a decent proxy), or on `JSON.stringify`
of individual sub-pieces gated by real dependencies — so an edit to `basics.title` doesn't force re-serializing
`seatMapSnapshot`/`passDaySeatMaps` that haven't changed. No behavior change; purely wraps existing computation.

Confidence: likely (mechanism fully traced in code; exact freeze/crash threshold not measured live).

## FINDING 2 (LOW, likely) — openTickets accumulates orphaned ticket ids (real unbounded growth, small footprint)
File: src/pages/vendor/VendorCreateEvent.tsx:564 (state), 725 & 801 (append on add/duplicate), 804-818 (removeTicket)

`removeTicket` (804-818) does `setTickets(tickets.filter(...))` but NEVER calls `setOpenTickets` to drop the
removed ticket's id. `addTicket` (722-726) and `duplicateTicket` (798-802) both append the new id to
`openTickets` via `setOpenTickets((prev) => [...prev, t.id])`. Only two places replace `openTickets` wholesale:
hydration (line 937, on load of an existing event) and the toggle handler at line 2583 (which only
adds/removes the CURRENTLY-clicked id, doesn't prune ids of tickets that no longer exist).
=> Every add-ticket-then-remove-ticket cycle within a single wizard session (e.g. an organizer iterating on
ticket-type configs) leaves one orphaned string id in `openTickets` forever, for the life of that mount. This is
a genuine "array that only ever grows" bug (category 2), but each entry is a tiny id string, and `openTickets`
is only read via `.includes()` (line 2576) / toggle (2583) over the CURRENTLY RENDERED tickets — cost is O(open
Tickets.length) per rendered ticket per render. Would need very heavy repeated add/remove cycles (hundreds+) in
one sitting to matter measurably; unlikely to be the primary cause of a progressive freeze/crash by itself, but
is a real bug matching the requested growth pattern and costs ~nothing to fix.

Fix (maintenance-mode, smallest change): in `removeTicket`, also do
`setOpenTickets((prev) => prev.filter((x) => x !== id));` right after `setTickets(...)`.

Confidence: likely (mechanism fully traced; impact scale not measured).

## Other candidates checked and ruled out (within (a)/(b)/(c) scope)
- (c) `steps` useMemo (line 608-621) IS correctly memoized on [ticketingMode, guestlistEnabled] — the
  scrollIntoView effect at 715-718 does NOT fire every render. Not a bug (see earlier note above).
- occurrences (RecurrenceOccurrenceDraft[]): only appended via explicit user click (addOccurrence) or replaced
  wholesale (quickFillDates, capped at 52 via `Math.min(52, ...)` at line 1030). Not unbounded.
- guestlist: both single-add (line 1783) and bulk-import (line 1811) paths are gated by
  `guestSlotsLeft`/`capGuestAdditions(..., guestMax)` before appending — properly capped, not a leak.
- media.gallery: user-driven append (line 1748) with explicit remove-by-index UI (line 3296); URLs are server-
  hosted strings (uploadMedia), not base64 — small, bounded by user uploads. Not a leak.
- previousEditionMedia: set ONLY once via hydration effect (replace, not append); read-only afterward in JSX.
  Not a growth issue.
- passDaySeatMaps: trimPassDays (called from onPassDaysChange, line 760-764) fully REPLACES the map
  (`setPassDaySeatMaps(trimmed.seatMaps)`), correctly dropping entries for removed days. Not a leak.
- issues/blockers/ticketSections useMemo all have complete, correct dependency arrays — not recomputed every
  render, not a heavy-render issue.
- No setState calls found at the top level of the component body (outside effects/handlers) — no direct
  render-loop / setState-during-render pattern found beyond the 8 already-cleared effects.
- No setInterval/setTimeout found outside the two debounce effects (autosave, auto-create) and the one 60s
  "Saved Xm ago" ticker interval (line 1644-1647) — all have matching cleanup, already covered by "8 effects
  cleared" per assignment.

STATUS: DONE — full file read (3675 lines) in 400-line chunks + supporting lib/seatMap.ts, lib/guestList.ts,
lib/wizardPassMode.ts, SeatMapEditor.tsx spot checks. Two real findings reported above.

