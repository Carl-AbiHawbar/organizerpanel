# Shell Hunter — App Shell Deep Dive — 2026-07-04

Task: deep-dive VendorLayout.tsx (wraps every /vendor/* page), App.tsx/main.tsx,
contexts/*, and menu primitives (dropdown/select/command/popover, tz-menu-pop
stagger) for the mechanism behind intermittent app-wide tab freeze -> crash.

Status: IN PROGRESS (writing incrementally)

---

## Plan
1. VendorLayout.tsx full read (1627 lines) — every useEffect/useState/useMemo/useCallback/useRef/custom hook.
2. App.tsx / main.tsx — providers, error boundary, routing.
3. src/contexts/*
4. Menu primitives (dropdown-menu, select, command, popover) + index.css tz-menu-pop keyframe.

---

## VendorLayout.tsx — read pass 1 (lines 1-1072 of 1628)

Hooks inventory found in VendorLayoutInner (starts line 75):
- L79-110: useState x9 (sidebarOpen, moreOpen, globalSearch, notifUnread, accountMenuOpen, bootstrapped, navGlow, headerGlow, pagePulse, releasing, navTap) + useRef x3 (langSwitcherRef, firstRouteRef, navTapTimers, mainScrollRef)
- L119: `useEffect(() => () => navTapTimers.current.forEach(clearTimeout), [])` — cleanup-only effect for flashNav's timers. OK, fine, runs once.
- L132-154: notif poll effect, deps `[location.pathname]`. `setInterval(refresh, 60_000)` at **L144** (the flagged line). Cleanup on L148-153 correctly: `cancelled=true`, `clearInterval(id)`, removes `focus` + `NOTIF_CHANGED_EVENT` listeners. Because deps include `location.pathname`, this whole effect tears down + recreates **on every navigation** (React runs cleanup before next effect), so no stacking of intervals — verified NOT a leak as long as React's own cleanup-before-rerun contract holds (it does, this isn't StrictMode-double-invoke territory in prod). Cost: one extra `fetchOrganizerNotifications()` network call fires on every route change (immediate `refresh()` at L143) — wasteful but not a freeze mechanism by itself.
- L218-220, L223-225, L228-236, L242-247: small effects on `location.pathname`/`moreOpen`/`accountMenuOpen` — all trivial, cleanup correct where needed (moreOpen scroll-lock restores prior overflow).
- L252-263: prefetch-warm effect, deps `[can]`. **`can` comes from `useOrganizer()` (OrganizerContext) — its identity stability is the key question, checking OrganizerContext.tsx next.** If `can` is a new function every Provider render, this effect (idle callback / setTimeout(1500)) re-arms every time the layout re-renders, which combined with frequent re-renders (see notif poll causing setState every 60s + on focus/nav) could re-schedule a lot of idle callbacks. Each callback body does `sidebarLinks.forEach` + `can()` checks + potential `prefetchByModule[...]()` calls (dynamic `import()` — cached after first load, so repeat calls should be cheap no-ops via module cache, NOT re-downloading, but still allocates a new promise chain / microtask each time it re-fires).
- L277-458: BIG mobile touch/scroll glow effect, deps `[isMobile]` only — so it does NOT re-subscribe on every navigation, just once per isMobile flip. Adds: `scrollEl.addEventListener('scroll', passive)`, `window.addEventListener('touchstart'|'touchmove'|'touchend'|'touchcancel', passive)`. Cleanup (L447-457) removes all 5 listeners + clears 4 timeout handles (idle, navOff, hold, headerOff). Looks fully symmetric — 5 add / 5 remove, 4 timeout vars all cleared. No leak found here on close read (this was flagged as "partially vetted" by the Opus thread — clearing it: correctly scoped to `[isMobile]`, not `[location.pathname]`, so it does NOT re-subscribe per nav).
- L464-477: pagePulse mobile route-flash effect, deps `[location.pathname, isMobile]`. Sets 2 timeouts, cleans both up on every re-run. Fine — every nav does 1 extra clear+set pair, trivial.
- L490-492: bootstrapped effect on `[meLoading]`. Trivial.

Computed-on-every-render (not memoized, no useMemo): `allowedLinks` (L194, filters sidebarLinks calling `can()` per link), `navLinks`/`seatStudioLink`/`utilityLinks`/`moreGridLinks`/`mobileTabs` (all derived filters/maps over a short array), `searchPool` (L486-488, filters allowedLinks + calls `smartMatch` per link only when `globalSearch` non-empty), `navGlowClass`/`headerGlowClass` (string ternaries, trivial). Array is short (~10-15 sidebar links) so unmemoized filtering is not itself expensive per render — not a smoking gun by itself, but if parent re-renders very frequently (see below) this adds up.

NEXT: check OrganizerContext for `can`/`me`/`refresh` identity stability (does it memoize the context value object + callbacks, or create a new object every render → re-renders every consumer incl. this whole huge layout tree on every tick).

Continuing read to line 1628, then App.tsx/main.tsx, then contexts, then menu primitives.

---

## VendorLayout.tsx — read pass 2 (lines 1073-1628, rest of file)

- L1332-1561 `AccountMenuOverlay` (mobile full-screen account menu, only mounted when `isMobile` true, rendered conditionally at L1143-1158 in parent):
  - L1372-1379: rAF effect on `[isOpen]`, cleans up via `cancelAnimationFrame`. Fine.
  - L1382-1389: scroll-dismiss effect, deps **`[isOpen, onClose]`**. `onClose` prop is passed from parent as `onClose={() => setAccountMenuOpen(false)}` (VendorLayout.tsx L1146) — a **new inline function every VendorLayoutInner render**. So while the overlay is open, every parent re-render tears down + re-adds the one `scroll` listener on `[data-vendor-main-scroll]`. Cheap per-occurrence (1 listener), but a code smell — should be reworked to not depend on onClose identity (e.g. wrap parent's onClose in useCallback, or drop `onClose` from the deps array since it's stable in behavior). Not itself freeze-causing (bounded to when the mobile account sheet is open), but noted per instructions to flag any effect keyed on a value that changes every render.
- L1563-1613 `MobileTab`: no hooks besides `useLanguage()`/`useTheme()` context reads — pure render, fine.
- L1615-1627: `export default VendorLayout` wraps `VendorLayoutInner` in 4 providers: `OrganizerProvider > EventsProvider > VendorScopeProvider > VenuesProvider`. All 4 mount/remount together with the layout (i.e., on every full VendorLayout mount — see App.tsx routing note below for when that happens).

VendorLayout.tsx verdict so far: notification-poll interval (L144) is correctly scoped/cleaned per the `location.pathname` dep and does NOT stack. The big touch/scroll effect (L277-458) is fully symmetric (5 listeners added/removed, 4 timers cleared) and scoped to `[isMobile]` only, so it does not re-subscribe per navigation either — this clears the two mechanisms the task asked to specifically verify. No infinite-loop setState-in-render found in this file. One real smell (AccountMenuOverlay onClose dep) noted above, low severity/impact.

**Moving upstream: since nothing inside VendorLayout.tsx itself loops or leaks, the progressive-freeze mechanism must be either (a) a context provider up the tree re-rendering this entire (visually heavy, many effects) subtree far more often than necessary, or (b) something in the menu primitives. Checking context providers next.**

---

## OrganizerContext.tsx (156 lines) — CLEAN

- `refresh` = `useCallback(..., [])` — stable identity forever.
- `can` = `useCallback(..., [me])` — stable unless `me` changes.
- `value` = `useMemo(() => ({ me, loading, error, refresh, can }), [me, loading, error, refresh, can])` (L92) — **properly memoized**. Consumers (incl. all of VendorLayoutInner) only re-render when `me`/`loading`/`error` actually change, not on every OrganizerProvider render.
- Effects: mount+`ORGANIZER_SESSION_STARTED_EVENT` listener (deps `[refresh]`, stable → runs once, cleans up on unmount); `visibilitychange` listener throttled to 60s (deps `[refresh]`, runs once, cleans up); `setSeatMapOrganizerScope` on `me?.org.id` change (trivial). All symmetric, no leaks, no loop.
- This context is NOT the source of the re-render storm / freeze. Ruling it out.

---

## App.tsx (152 lines) + main.tsx (39 lines)

- `queryClient = new QueryClient(...)` instantiated ONCE at module scope (L61) — correct, not re-created per render.
- Provider nesting: `ThemeProvider > QueryClientProvider > LanguageProvider > TooltipProvider > BrowserRouter > ScrollToTop + RoutedErrorBoundary(OrganizerSessionSync + Suspense + Routes)`.
- `ScrollToTop` (L42-53): effect on `[pathname, navigationType]`, no listeners added, no cleanup needed — fine, just 3 synchronous scrollTop writes per nav.
- `RoutedErrorBoundary` (L56-59): wraps `AppErrorBoundary` with `resetKey={pathname}` — re-keys the boundary per path so a crash clears on nav. Need to check `AppErrorBoundary.tsx` for what `resetKey` does (does changing it just reset internal error state, or literally remount the whole subtree incl. VendorLayout on EVERY navigation — that would be extremely expensive: tearing down + remounting all 4 vendor providers + the whole layout + re-running the `/organizer/me` fetch on every click-through). Checking AppErrorBoundary next — high priority.
- Routing (L98-138): `/vendor/*` renders `<RequireOrganizerAuth><VendorLayout/></RequireOrganizerAuth>` ONCE at the `/vendor/*` parent route; individual pages (`dashboard`, `events`, etc.) are **child routes** rendered via VendorLayout's own `<Outlet/>` — so VendorLayout itself does NOT remount when navigating between vendor pages (React Router keeps the parent route element mounted across child-route navigation). Good — that means the 4 providers + VendorLayoutInner mount once per session (not per nav), UNLESS something else forces a remount (e.g. a changing `key` prop upstream, or the AppErrorBoundary resetKey remounting its subtree — checking now).
- main.tsx: single `createRoot(...).render(<App/>)` call, a `load` listener with `{once:true}` (self-removing, not a leak), a persistent `pageshow` listener (intentionally permanent for app lifetime, expected, not a "leak" since there's only ever one root). No issues.

NEXT: AppErrorBoundary.tsx (does resetKey remount children on every nav?), OrganizerSessionSync.tsx, then EventsContext/VendorScopeContext/VenuesContext/LanguageContext for the same "new object every render" check that already caught something in ThemeContext (see below).

---

## ThemeContext.tsx (99 lines) — FOUND: unmemoized provider value (real bug, matches task's explicit ask)

`src/contexts/ThemeContext.tsx:88`:
```tsx
return (
  <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
    {children}
  </ThemeContext.Provider>
);
```
`toggleTheme`/`setTheme` are individually `useCallback`-wrapped with stable deps (fine), **but the `value` object itself is a brand-new object literal on every `ThemeProvider` render** — no `useMemo` wrapping `{ theme, toggleTheme, setTheme }`. Any consumer of `useTheme()` (VendorLayoutInner, MobileTab, AccountMenuOverlay, ThemeToggle, and likely many page-level components) re-renders whenever ThemeProvider re-renders, even when `theme` itself hasn't changed.

Severity/impact assessment: `ThemeProvider` sits at the very outermost layer in App.tsx (wraps literally everything), and it has no parent re-render source above it (App() itself never re-renders — nothing above `createRoot(<App/>)` changes). So ThemeProvider itself only re-renders when: (1) its own `theme` state changes (user toggles / storage event from another tab) — infrequent, user-initiated, legitimate — or (2) `preloadOrgEmblems()` effect / mount. Under normal conditions this alone won't cause a *runaway* re-render loop, so it is likely NOT the primary freeze mechanism by itself, but it IS a genuine correctness bug matching exactly what the task asked to hunt for ("a provider whose value is a new object every render, causing all consumers to re-render") and it **multiplies the cost of any other re-render source** — e.g. if anything else (menu primitives, another context) is causing repeated top-level re-renders, every one of them now also forces every `useTheme()` consumer across the whole app to re-render, because App.tsx nests ThemeProvider ABOVE everything (including BrowserRouter/Routes) — so a ThemeProvider re-render re-renders the entire routed app tree, not just VendorLayout.

Fix (smallest, behavior-preserving): wrap the value in `useMemo`:
```tsx
const value = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme, toggleTheme, setTheme]);
return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
```
Zero behavior change (same fields, same values), just stabilizes reference identity across renders where `theme` hasn't changed.

NEXT: check EventsContext, VendorScopeContext, VenuesContext, LanguageContext for the same pattern (whichever is HIGHER in the tree / re-renders more OFTEN is the more likely smoking gun — a provider that re-renders on a timer/frequent event, combined with an unmemoized value, is the actual freeze mechanism, not just the unmemoized value alone).

---

## AppErrorBoundary.tsx / OrganizerSessionSync.tsx — CLEAN

- `AppErrorBoundary` uses `getDerivedStateFromProps` to reset only its internal `hasError` state when `resetKey` (pathname) changes — it does NOT remount `this.props.children`. Since `RoutedErrorBoundary` (App.tsx) forwards the SAME `children` element reference on every one of its own re-renders (that reference is created once, inside `App()`, which itself never re-renders), `AppErrorBoundary`'s children (OrganizerSessionSync + Suspense + Routes, i.e. the whole VendorLayout tree) are never torn down/remounted by a navigation. **Confirms VendorLayout + its 4 providers mount ONCE per session, not per navigation** — ruling out a "remount everything on every nav" hypothesis.
- `OrganizerSessionSync`: single `setInterval(tick, 30_000)` (L25), deps `[]`, cleaned via `clearInterval` on unmount. Mounted once (see above), never remounts, so this interval can never stack. Clean.

---

## EventsContext.tsx / VendorScopeContext.tsx / VenuesContext.tsx — ALL CLEAN

All three follow the same correct pattern: every setter/mutator wrapped in `useCallback`, provider `value` wrapped in `useMemo` with an accurate dependency array (`EventsContext.tsx:57-60`, `VendorScopeContext.tsx:185-195`, `VenuesContext.tsx:87-90`). No unmemoized objects, no uncleaned effects, no loops. Not the source.

---

## LanguageContext.tsx (1311 lines, but 1-1246 is just the EN/FR/AR translation dictionary literal — not logic) — SECOND unmemoized-provider bug found

`src/contexts/LanguageContext.tsx:1266-1301`:
```tsx
const setLanguage = (lang: Language) => {          // L1266 — plain function, recreated every render (no useCallback)
  setLanguageState(lang);
  ...
};
const t = (key: string, vars?: ...): string => {    // L1276 — plain function, recreated every render (no useCallback)
  let text = translations[language][key] || panelTranslations[language][key] || translations.en[key] || panelTranslations.en[key] || key;
  if (vars) { for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v)); }
  return text;
};
...
<LanguageContext.Provider value={{ language, setLanguage, t, dir }}>   // L1296 — new object every render, not useMemo'd
```
Same class of bug as ThemeContext: `setLanguage` and `t` are freshly allocated on every `LanguageProvider` render, and the context `value` object wrapping them is never memoized. `useLanguage()` is called extremely widely (VendorLayoutInner alone calls `t()` several dozen times per render for every label/link; likely true of most page components app-wide) so every consumer re-renders whenever `LanguageProvider` re-renders.

**Reference-identity blast-radius analysis (both Theme + Language bugs), important nuance:** In App.tsx, each provider is nested via literal JSX children created ONCE inside `App()` (which itself never re-renders — nothing sits above `createRoot(<App/>)` to force it to). Because `ThemeProvider`/`LanguageProvider` forward their `children` prop through untouched (`{children}` / `<DirectionProvider dir={dir}>{children}</DirectionProvider>`), that forwarded element is referentially IDENTICAL across the provider's own re-renders — React's reconciler bails out of re-rendering that forwarded subtree UNLESS a component inside it actually consumes the changed context via `useContext`. So the blast radius of both bugs is: **every component that calls `useTheme()` or `useLanguage()`** (this includes `VendorLayoutInner`, `MobileTab`, `AccountMenuOverlay`, `ThemeToggle`, and essentially every page component that shows any label), NOT literally the entire React tree on every keystroke elsewhere. This still means: any time `ThemeProvider` or `LanguageProvider` re-renders for ANY reason (its own state changing — theme toggle, language switch, or a cross-tab `storage` event) forces a full re-render of `VendorLayoutInner` (a very large component tree with dozens of derived values/maps) plus every `t()`/`useTheme()` consumer currently mounted, even though in the common case (theme actually changed / language actually changed) that specific re-render is legitimate — the BUG's true extra cost is any EXTRA re-render of these providers beyond a real value change. Did not find such an extra trigger in Theme/Language state itself (no other effect calls their setters). **Conclusion: real bugs, correct to fix, but on their own they do not appear to be the primary mechanism behind a freeze that progressively worsens without user language/theme actions — flagging as should-fix defensive hardening, continuing to hunt for the accumulating mechanism in the menu primitives (next section), since those are the ones actually modified today at 13:52 and used on nearly every page/interaction.**

Fix for both (smallest, behavior-preserving, same pattern):
- `ThemeContext.tsx`: wrap `{ theme, toggleTheme, setTheme }` in `useMemo(() => (...), [theme, toggleTheme, setTheme])`.
- `LanguageContext.tsx`: wrap `setLanguage` in `useCallback`, wrap `t` in `useCallback` (deps `[language]`), wrap the provider value in `useMemo(() => ({ language, setLanguage, t, dir }), [language, setLanguage, t, dir])`.

---

## NEXT: menu primitives (dropdown-menu, select, command, popover) + tz-menu-pop CSS — highest-priority remaining lead (modified TODAY 13:52, render on nearly every page/interaction, only unread part of the assignment).

---

