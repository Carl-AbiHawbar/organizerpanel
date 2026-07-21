# Leak Hunt — org-panel src/ — 2026-07-04

Task: find every addEventListener/setInterval/setTimeout/Observer/subscribe/etc.
that is added on mount but not cleaned up on unmount, in
/home/ubuntu/root-elio/org-panel/src. Counts given: 44 addEventListener vs 36
removeEventListener (8 unmatched) — hunting those + all other primitives.

Status: IN PROGRESS (writing incrementally as I go)

---

## Working notes (raw grep inventory, to be triaged below)

Grep tallies confirm: 44 `addEventListener(` call sites, 36 `removeEventListener(`
call sites in src/**/*.{ts,tsx}. The 8 "unmatched" (no removeEventListener text
anywhere in the same file) are, file:line:
- main.tsx:27 `load` — `{ once: true }`, self-removing.
- main.tsx:29 `pageshow` — no cleanup, BUT this is module-level code in main.tsx
  that runs exactly once when the tab boots (before `createRoot(...).render`),
  not inside any React component. It is never re-added, so it does not
  accumulate across page navigations. Not a leak (by design: meant to live for
  the whole tab).
- lib/hideLinkStatus.ts:49,59,71,72,74 (5 listeners: mouseover/mouseout/mousedown/
  touchstart/focusin) — `installHideLinkStatus()` is guarded by a module-level
  `installed` boolean and called exactly once from main.tsx:8, also outside
  React. Never re-invoked, so these 5 also do not accumulate. Not a leak (by
  design, global for the tab's lifetime).
- hooks/useCinematicBack.ts:47 `animationend` — `{ once: true }`, self-removing;
  paired with a `window.setTimeout(finish, LEAVE_MS+80)` fallback (line 49) that
  is never stored/cleared, but `finish()` is idempotent (`done` flag) and the
  timeout always fires and completes within ~340ms on its own — not tied to
  useEffect, called per-click (not per-mount), does not accumulate.

CONCLUSION on the literal 44 vs 36 mismatch: all 8 are one-time/self-cleaning
installs, not the freeze/crash cause. **The real leak must be hiding among the
36 "matched" pairs** — i.e. cases where add+remove text both appear in a file
but the cleanup is wrong (stale ref, wrong effect scope, conditional path that
skips cleanup, effect deps that skip removal, listener added outside any
effect, etc). Continuing the file-by-file audit below.

---

## FILE: components/vendor/VendorLayout.tsx (1627 lines) — wraps EVERY /vendor/* page — mounts ONCE per app session (parent Route element, not remounted per inner-page nav)

Read in full (offsets 1-500, 500-950, 1355-1405, plus targeted greps for all
useEffect/useState/useRef/setTimeout/setInterval/addEventListener occurrences).

Important structural fact: in App.tsx, `<Route path="/vendor/*" element={<RequireOrganizerAuth><VendorLayout/></RequireOrganizerAuth>}>` wraps ALL inner vendor pages (dashboard/events/orders/...). React Router keeps a matched parent route's element mounted across child (`<Outlet/>`) transitions — so **VendorLayout itself does NOT remount when the organizer clicks between pages**; only the routed child page component does. So a VendorLayout leak would come from an effect that RE-RUNS on every `location.pathname` change (its deps include pathname in several places) with broken cleanup — checked every one below:

- L132-154 notif-bell poll: `setInterval(refresh,60_000)` + `addEventListener("focus",refresh)` + `addEventListener(NOTIF_CHANGED_EVENT,refresh)`, deps `[location.pathname]` (so it DOES re-run every navigation). Cleanup at L148-153 clears the interval and removes both listeners using the SAME `refresh` reference declared in the same closure. Correct — cleanup runs before every re-invocation, so at most one interval + one pair of listeners exist at a time. **Not a leak.**
- L119 unmount-only cleanup for `navTapTimers.current` (array of setTimeout ids from the mobile nav-tap flash, pushed/cleared correctly in `flashNav()` at L111-118 which clears all previous ids before storing 2 new ones each call). **Not a leak.**
- L218-220, L223-225, L242-247, L490-492: state-only effects (no listeners/timers). Fine.
- L228-236 (`moreOpen` sheet scroll-lock): sets `el.style.overflow`, cleanup restores previous value. Fine.
- L252-263 (idle-time route prefetch warm-up): uses `requestIdleCallback`/`cancelIdleCallback` OR `setTimeout`/`clearTimeout` fallback; cleanup correctly matches whichever branch ran. Deps `[can]` — `can` comes from `useOrganizer()`; if not memoized this effect could re-fire every render, but cleanup still always fires first, so no accumulation — at most a perf/churn nit, not a crash-causing leak.
- L277-458 (mobile scroll/touch "rust glow" direction tracker): adds `scrollEl` "scroll" + window touchstart/touchmove/touchend/touchcancel (all `{passive:true}`), deps `[isMobile]` only (not pathname, so this does NOT re-run per navigation). Cleanup at L447-457 removes all 5 listeners by the SAME function references (`onScroll`,`onTouchStart`,`onTouchMove`,`onTouchEnd` — note `onTouchEnd` is intentionally reused for both `touchend` and `touchcancel`, removed once for each event type — correct) and clears all 4 internal timeout vars (`idle`,`navOff`,`hold`,`headerOff`) which are `let`-scoped inside the SAME effect closure (so cleanup always sees the latest value, no stale-ref issue). **Not a leak.**
- L464-477 (mobile route-change pulse animation): deps `[location.pathname, isMobile]` (re-runs every navigation) — 2 setTimeout ids, cleanup clears both by reference before the next run. **Not a leak.**
- L1372-1379 (`AccountMenuOverlay` nested component, mobile full-screen account sheet): `requestAnimationFrame`/`cancelAnimationFrame`, deps `[isOpen]`, properly cleaned. **Not a leak.**
- L1382-1389 (same nested component, dismiss-on-scroll): re-queries `document.querySelector('[data-vendor-main-scroll]')` fresh each run, adds "scroll", cleanup removes the SAME `onScroll`/`scrollEl` refs from the same closure. Deps `[isOpen, onClose]` — if `onClose` prop isn't memoized by the caller this re-fires more than strictly needed, but cleanup always fires first — no accumulation, just churn. **Not a leak** (minor perf nit only).

**VERDICT for VendorLayout.tsx: every addEventListener/setInterval/setTimeout/rAF
in this file has a correctly-scoped, correctly-referenced cleanup. Despite being
the #1 prime suspect (mounts once, huge, wraps every page), it is CLEAN.** Moving
to the other prime suspects and then sweeping remaining components/pages.

---

## Prime suspects, batch 2 — ALL CLEAN (checked in detail, no accumulating leak found)

- **components/OrganizerSessionSync.tsx** (mounted once at App.tsx top level,
  never remounts) — `setInterval(tick,30_000)` deps `[]`, `clearInterval` in
  cleanup. Clean.
- **components/RequireOrganizerAuth.tsx** (wraps `/vendor/*` and `/pr`, mounts
  once per route-tree entry) — 3 window listeners (SESSION_STARTED,
  SESSION_EXPIRED, storage), deps `[]`, all 3 removed in cleanup by the same
  `sync` ref. Clean.
- **contexts/OrganizerContext.tsx** (`OrganizerProvider`, mounts once) — 2
  effects: SESSION_STARTED listener (deps `[refresh]`, `refresh` is
  `useCallback` with deps `[]` so stable) and `visibilitychange` listener (deps
  `[refresh]`). Both removed correctly. Clean.
- **contexts/ThemeContext.tsx** (`ThemeProvider`, mounts once) — `storage`
  listener deps `[]`, removed correctly. Clean.
- **contexts/LanguageContext.tsx, VendorScopeContext.tsx, VenuesContext.tsx,
  EventsContext.tsx** — grepped for addEventListener/setInterval/setTimeout/
  Observer/subscribe/matchMedia/BroadcastChannel/EventSource/WebSocket: **zero
  hits** in all four. Nothing to leak.
- **hooks/useScrollAffordance.ts** (shared by 4 horizontal-scroll strips) —
  node-mirroring effect (deps-less, converges via `!==` guard, no listeners);
  main effect (deps `[node, measure]`) adds scroll listener + ResizeObserver +
  MutationObserver + window resize listener + one `document.fonts.ready.then()`
  callback; cleanup disconnects/removes all 4 recurring subscriptions using the
  same refs. The `.then()` is a one-shot promise callback guarded by a
  `cancelled` flag, not a recurring subscription — does not accumulate even
  though a new `.then()` is attached each time the effect re-runs. Clean.
- **components/vendor/RowActions.tsx** (`LongPressMenu`/`RowActionsButton` —
  render PER TABLE ROW, so any leak here would multiply hugely) —
  `useLongPress`'s only timer is cleared via `React.useEffect(() => clear, [clear])`
  (idiomatic "run `clear` as the cleanup" — not a bug, just terse: the effect
  body returns the `clear` function reference itself, which React then invokes
  as the cleanup on unmount/dep-change). `FloatingMenu` (the popup) has 3
  window listeners (scroll/resize/keydown) deps `[onClose]`; cleanup removes
  all 3 with the same refs. NOTE: `LongPressMenu` passes `onClose={() => setAt(null)}`
  as a fresh inline arrow on every render, so while the floating menu is open,
  every parent re-render tears down + re-adds those 3 listeners (thrash, not
  accumulation — cleanup always fires first). Not a leak, but flagged as a
  fragility nit (see Non-leak findings below).
- **hooks/useMediaQuery.ts** (`useIsMobile`, called from many components) —
  `matchMedia(query).addEventListener("change", onChange)`, deps `[query]`,
  removed correctly. Clean.
- **hooks/useSwipe.ts** — touchstart/touchend on the ref'd node, deps
  `[enabled, threshold]`, callbacks held in a ref so the listener doesn't
  rebind on every parent render; cleanup removes both by the same refs. Clean.
- **hooks/useDismissOnScroll.ts** (mounts while a Radix overlay is open) — 4
  window listeners (touchstart/touchmove/scroll/wheel) with a shared `opts`
  object (`{passive:true,capture:true}`), deps `[]`; cleanup removes all 4
  passing the same `opts` (capture flag matches, which is what
  `removeEventListener` actually keys on — passive/once are ignored for
  matching). Clean.
- **components/vendor/AssistantWidget.tsx** (need to confirm mount site, likely
  inside VendorLayout — see below) — the mobile-anchor-position effect
  (L79-140) is the most complex: deps `[isMobile, dockTop, location.pathname]`
  so it **re-runs on every navigation**, and each run creates a self-clearing
  `setInterval` (stops itself once the anchor element is found or after 30
  tries × 80ms = 2.4s), a `ResizeObserver` guarded by a local `ro` closure var,
  a `resize` listener, and a `document.fonts.ready.then()` one-shot. Cleanup
  (L134-139) clears the interval, removes the resize listener, and disconnects
  `ro` — all same refs, all correctly scoped per effect instance, so React
  tears the old instance down before building the new one on every pathname
  change. The `fonts.ready.then()` doesn't accumulate for the same reason as
  useScrollAffordance's (one-shot, guarded by `cancelled`). Escape-key effect
  (L162-169) and focus-composer effect (L154-159) also correctly paired.
  **Clean** — despite re-initializing on every single page navigation, it always
  cleans up the previous instance first.

Still to check: components/vendor/QrScannerOverlay.tsx, VenueMapPicker.tsx,
SeatMap{Editor,Canvas,Chat}.tsx (event-creation wizard — explicitly named in the
crash symptom), VendorCreateEvent.tsx, VendorAttendees.tsx (Map-keyed per-row
timers), VendorCheckin.tsx, VendorAccount.tsx, VendorKit.tsx, VendorSettings.tsx,
VendorSeatMaps.tsx, VendorEventDetail.tsx, VendorFinance.tsx, VendorUsers.tsx,
hooks/useBodyScrollLock.ts, hooks/useActiveTabScrollIntoView.ts, hooks/use-toast.ts.


