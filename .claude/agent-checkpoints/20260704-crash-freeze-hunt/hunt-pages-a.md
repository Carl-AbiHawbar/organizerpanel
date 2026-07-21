# Hunt: VendorAttendees.tsx, VendorCheckin.tsx, VendorSeatMaps.tsx

Status: starting. Reading files fully in chunks.

## VendorAttendees.tsx (835 lines) — reviewed fully

Checked:
- Auto-refresh interval (218-231): setInterval + visibilitychange listener, cleanup clears both (clearInterval + removeEventListener). `refresh` dep is a stable useCallback (useOrganizerData.ts:39-59, empty dep array) so effect doesn't re-fire on every render. CLEAN.
- flashTimers Map (162-180, per-row duplicate-scan flash): unmount cleanup clears all pending timeouts (163-166). Same-id re-flash clears the old timeout before setting new one (169) so no dup timers accumulate per id; keys are bounded by attendee ids currently flashed then deleted after firing (2500ms). CLEAN.
- sortHoldRef / sortHoldTimers Maps (183-215, 346-351): entries added on toggleCheckIn, cleared either by scheduled release (50ms later) or by the catch-block revert (373-376). Self-cleaning, bounded by concurrently-busy rows. Unmount cleanup for sortHoldTimers present (186-189). CLEAN.
- attendees state (138-151): fully replaced from attendeesData each fetch (not appended); only busy rows keep optimistic fields. Bounded by server payload size. CLEAN.
- useIncrementalList (src/hooks/useIncrementalList.ts): `shown` resets via resetKey effect, page-only growth capped by items.length via hasMore. CLEAN.
- useOrganizerData (src/hooks/useOrganizerData.ts): refresh is a stable useCallback (empty deps), no render loop risk from its effect (deps array is fetch-scope deps only, e.g. [eventId]).

No render loop, no unbounded growth, no listener/timer leak found in this file. All useMemo/useCallback dependency arrays look correctly derived (byStatus/byTicket close over primitive filter values, not new closures depending on unstable objects).

VERDICT: VendorAttendees.tsx is clean. No findings.

---

## VendorCheckin.tsx (1074 lines) — reviewed fully

Checked:
- Only one useEffect in the whole file: the 15s recent-checkins poll (410-415). setInterval + clearInterval on unmount, dep is `recentRefresh` which is `recentState.refresh` — a stable useCallback (empty deps, per useOrganizerData.ts:39-59) so the effect never re-fires needlessly. CLEAN.
- `AttendeeFinder` subcomponent (69-239): calls `useSoftData(() => fetchOrganizerAttendees(...), [eventId, refreshSignal])` with an inline fetcher recreated every render. Traced through useSoftData -> useOrganizerData: the wrapped-fetcher useCallback identity changing every render does NOT retrigger the fetch effect, because that effect's dep array is `[...deps, enabled]` (the caller-supplied deps), not the fetcher itself; fetcher access goes through a ref (fetcherRef.current = fetcher, no re-render). So no render loop despite the unstable inline fetcher. CLEAN (traced).
- `busy` Set in AttendeeFinder (90, 101-118): entries added per check-in tap, removed in `finally` — self-clearing, bounded by concurrently in-flight taps. CLEAN.
- One-off `window.setTimeout(...50)` at line 335 to refocus the scan input after a non-camera submit: no cleanup/ref stored, but it's a single short-lived timeout per submit call (not recurring/self-scheduling) — worst case with very rapid repeat submits is a handful of harmless stacked focus() calls, not unbounded growth. Not a crash contributor.
- `outcome`/`recentState.data`/`scannersData` etc. are all replace-on-fetch state, never appended to. No accumulating arrays.
- `submitCode`, `handleUndo`, `handleCameraScan`, `handleScanUndo`, `handleAttendeeCheckin` all useCallback with correct, stable dependency arrays (recentRefresh/eventsRefresh/toast/activeScanner/outcome/undoing) — no unstable-object deps that would cause effect churn (there's no effect depending on them here anyway; they're only used as event handlers / passed to children).
- No JSON.stringify, deep clone, or heavy sort inside render body — `filteredScanners`/`statusCounts`/`progress`/`recentScoped` are all useMemo'd over small in-memory arrays (scanner accounts, recent check-ins list), not per-render heavy work.

VERDICT: VendorCheckin.tsx is clean. No findings. (Note: `QrScannerOverlay` and `GuestlistDoorCheckin` are separate component files this component renders but are out of the assigned scope — they own their own camera-stream/scan-loop lifecycle per the code comment at line 270-271 and were not audited here.)

---

## VendorSeatMaps.tsx (381 lines) — reviewed fully

Checked:
- `SEAT_MAPS_SCOPE_EVENT` listener (188-192): `window.addEventListener(SEAT_MAPS_SCOPE_EVENT, onScope)` with matching `removeEventListener(SEAT_MAPS_SCOPE_EVENT, onScope)` in cleanup, same closure reference, empty dep array so registered exactly once per mount of this page. CLEAN — correctly paired.
- Stale-map redirect effect (201-209): `useEffect(() => { if (editId && !getSeatMap(editId)) { …setParams(next, {replace:true})… } }, [editId])`. Traced: fires once per distinct `editId` when the map is missing; `setParams` removes the `map` query param, which changes `editId` to `null` on next render, effect re-runs, guard `if (editId && …)` now false → stops. Not a loop, self-terminating in at most 2 passes. CLEAN.
- `maps` state (184): lazy-initialized once from `loadSeatMaps()` (localStorage), and `reload()` always *replaces* state with a fresh `loadSeatMaps()` call rather than appending — bounded by whatever is in localStorage, never grows in-memory beyond that. CLEAN.
- `Thumbnail` component (51-92): `box` bounding-box computed via `useMemo` keyed on `map.elements` (correct dep), not recomputed every render. Drawing is plain SVG from a memoized array, not a canvas/mousemove-driven heavy path. CLEAN.
- No setInterval/setTimeout anywhere in this file. No unbounded array/Map/Set. No render-loop pattern (no setState-in-render, no effect with an unstable object/array/function literal as its sole dep that also sets state feeding back into that same literal).

VERDICT: VendorSeatMaps.tsx (the library/list page itself) is clean. No findings.

IMPORTANT SCOPE NOTE: This file is a thin shell — when `?map=<id>` is set it renders `<SeatMapEditor key={editingMap.id} initialMap={editingMap} onBack={close} autoChat={...} />` (line 276) from `src/components/vendor/seatmap/SeatMapEditor.tsx` (1387 lines) and pulls helpers from `src/lib/seatMap.ts` (1508 lines). SeatMapEditor is the actual interactive canvas "studio" (drag/zoom/pan, hover states, multiple `useEffect`s with several `window.setTimeout` calls at lines 359, 395, 616, 637, 643, plus `keydown`/`keyup` window listeners at 739-743 that are cleaned up). This is exactly the kind of heavy, continuously-interactive canvas surface the crash mechanisms describe (per-mousemove work, hover timers, autosave debounce), but it was NOT in my assigned file list, so I did not do a full trace — only a grep pass. Flagging as a recommended follow-up target for another pass of this hunt, since the task's own framing ("VendorSeatMaps hosts the seat-map studio — the editor") suggests the editor is the higher-risk surface and this list page is mostly a wrapper around it.

---

## Overall summary for this batch (VendorAttendees.tsx, VendorCheckin.tsx, VendorSeatMaps.tsx)

All three assigned files are clean: every setInterval/setTimeout/addEventListener has a matching, correctly-scoped cleanup; every Map/Set used for timer-bookkeeping is self-clearing (add-then-delete on the same key, plus unmount cleanup); every state array is replace-on-fetch rather than append-on-fetch; useMemo/useCallback dependency arrays are correctly derived from primitives, not recreated-every-render object/array literals. No render loop, no unbounded growth, no listener/timer leak, no heavy-per-render work found in these three files.

Best next place to look for the freeze/crash (not in scope here, flagged for follow-up): `src/components/vendor/seatmap/SeatMapEditor.tsx` — the actual seat-map canvas studio, which VendorSeatMaps.tsx merely hosts.

