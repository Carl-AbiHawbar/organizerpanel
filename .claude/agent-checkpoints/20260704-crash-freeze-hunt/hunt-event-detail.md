# Hunt: VendorEventDetail.tsx (3225 lines)

Task: find render-loop / unbounded-growth / listener-timer-observer leak / heavy-per-render causes of intermittent freeze+crash.

Status: IN PROGRESS - reading in chunks.

## Chunks read
- L1-800: imports, small components, main component state decls, derived useMemo chains, first mutation handlers.
- Confirmed via full-file grep: ONLY 7 `useEffect(` calls total in this 3225-line file (lines 231,233,235,240,435,489,659) — all clean:
  - 231/233/235: sync query result -> local state copy, correct single-value deps, no loop risk.
  - 240: reset local state on `id` change only.
  - 435: reset guestPage on search/filter change only.
  - 489: snap tab back to "overview" if tabKeys no longer includes current tab (tabKeys is a useMemo, guarded by `if` so no unconditional setState-every-render loop).
  - 659: debounced org search w/ setTimeout, proper `clearTimeout` cleanup, correct dep `[orgQuery]`.
- No setInterval/addEventListener/ResizeObserver/IntersectionObserver/MutationObserver calls directly in this file (grep clean). Uses useScrollAffordance/useSwipe/useActiveTabScrollIntoView/useChartInk from hooks/ dir (per task note useScrollAffordance already cleared elsewhere; will spot-check others briefly).
- No unbounded push/concat/Map.set outside of one-shot useMemo computations (pagination helpers, ticketTypes map) — all recomputed fresh from source data each time, not accumulated into refs/state across renders.
- Continuing to read L800-3225 for heavy per-render work in JSX and any other hook usage.

## L800-3225 (rest of file, full read)
- All remaining code is: mutation handlers (async functions triggered by clicks — createPrLink, toggleTicketLive, guest add/import/remove, invite/revoke co-host, media upload, publish/unpublish/archive/delete), then one big JSX return with tabs (overview/tickets/seats/installments/guestlist/pr/orders/attendees/checkin/collaborators/media/publish) and several ResponsiveModal/ResponsiveConfirm dialogs.
- Guestlist table IS paginated client-side (GUEST_PAGE_SIZE=25, guestPage state, guestPageNumbers windowed). Orders/Attendees/PrLinks/Collaborators/Scanners tables are NOT paginated but are rendered from useMemo'd filtered arrays — no accumulation, just a straight re-render of current-size list when its memo deps change (search/filter/sort keystrokes). Not a growth leak; at worst a rendering-cost concern for organizers with thousands of orders, but not a "grows every refresh" bug — confirmed via useOrganizerData/useSoftData below.
- guestPreview.entries (smart-import review table) is unpaginated but capped by `capGuestAdditions`/`capByCapacityHeadroom` before being put in state — bounded by guestlistMax/venue capacity, and it's a one-shot preview modal, not accumulated across imports (each `handleGuestImport` call replaces guestPreview wholesale via `setGuestPreview(...)`, never appends).
- No inline heavy JSON.stringify/deep-clone/sort found outside memoized computations. All `.sort()`/`.filter()`/`.map()` chains that touch full order/attendee/guest arrays live inside `useMemo` with correct primitive/array deps (recomputed only when source data or a search/filter/sort control changes, not on every render).
- Verified `useOrganizerData`/`useSoftData` (src/hooks/useOrganizerData.ts): sequence-numbered async guard against stale responses, `setData(result)` REPLACES state (never appends/merges) — orders/attendees/prLinks/scanners/analytics/collaborators data cannot accumulate across refreshes. `useSoftData`'s `wrapped` useCallback depends on `fetcher` (a new closure per render at call sites like `useSoftData(() => fetchOrganizerOrders(id), [id])`), but this only feeds `fetcherRef.current` inside `useOrganizerData` (ref write, not a dep of the fetch effect) — the actual re-fetch effect deps are the caller-supplied `deps` array (e.g. `[id]`), so no infinite refetch loop.
- Checked the 3 other hooks this file wires into scroll/swipe/tab UI (useScrollAffordance already cleared per task brief, not re-audited here):
  - `useSwipe` (src/hooks/useSwipe.ts): touchstart/touchend listeners attached once per `[enabled, threshold]` change via ref-captured node, cleanup removes the exact same function references. Clean, no leak, no state growth.
  - `useActiveTabScrollIntoView` (src/hooks/useActiveTabScrollIntoView.ts): pure DOM read + one-shot `scrollBy` inside a `useEffect([activeValue])`, no listeners, no state. Clean.
  - `useChartInk` (src/hooks/useChartInk.ts): pure `useMemo` over a theme string, static color tables, zero side effects. Clean.
- No `setInterval`, no polling, no raw `addEventListener`/`ResizeObserver`/`IntersectionObserver`/`MutationObserver` anywhere in VendorEventDetail.tsx itself.

## VERDICT
File read in full (3225 lines). Found ZERO render-loop / unbounded-growth / listener-leak / heavy-per-render issues in VendorEventDetail.tsx or the 3 small hooks it privately depends on (useSwipe, useActiveTabScrollIntoView, useChartInk). All local-state "sync from query" effects have single, correctly-scoped deps; all list computations are useMemo'd off primitive/array deps and REPLACE rather than append; the one debounced effect (org search) has proper setTimeout/clearTimeout cleanup; guestlist pagination and import-cap logic bound the only user-growable list. This file is very unlikely to be the source of the intermittent freeze/crash — the cause is more likely elsewhere (another shared hook, a different page, or a global provider/listener that persists across navigations into/out of this page).


