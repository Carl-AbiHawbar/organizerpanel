# Run: org-panel intermittent freeze → crash hunt (2026-07-04)

## User prompt (verbatim)
> @org-panel/ everything looks perfect 100% but sometimes when im in a event creation wizard and sometimes event not sometimes the site may crash saying reload site ... Changes that you made may not be saved. its crashing so i need to reload, please make sure u keep all 100% the same just check if there is anything causing that inside or outside wizard and fix so no crash no more, before the crash when i click on buttons to change between wizard steps or pages nothing changes like a crash about to happen

## Symptom decode
- "Changes you made may not be saved" = browser `beforeunload` dialog (VendorCreateEvent.tsx:1621-1630).
- "reload site" = AppErrorBoundary fallback OR tab OOM/unresponsive.
- "click buttons, nothing changes, then crash" = **main-thread saturation** (event loop starved) → clicks don't dispatch → tab dies.
- Happens IN and OUT of wizard, intermittent, "builds up" → most likely a **listener/observer/timer leak accumulating across navigations**, or a conditional infinite render loop.

## Leads already found (Opus thread)
- `useScrollAffordance.ts` (NEW today) wires MutationObserver{childList,subtree,characterData} + ResizeObserver + scroll/resize listeners, callback `measure()` does forced-reflow + setState. On 4 strips (wizard steps, event-detail tabs, analytics tabs, settings nav). Arrows are abs-positioned SIBLINGS (not children) so no direct chevron feedback loop — but still a perf hazard. PARTIALLY vetted, not cleared.
- addEventListener 44 vs removeEventListener 36 = 8 potential leaked listeners.
- VendorLayout.tsx (77KB) modified today 12:04 — wraps every page.
- Menu primitives (dropdown/select/command/popover) modified today 13:52 (tz-menu-pop stagger).

## Round 1 agents (DIED on session limit, but wrote substantial partial findings)
1. leak-hunter — status: DIED. CLEARED: VendorLayout (all listeners/timers cleaned), all contexts, OrganizerSessionSync, RequireOrganizerAuth, useScrollAffordance, RowActions, useMediaQuery, useSwipe, useDismissOnScroll, AssistantWidget, the 8 literal addEventListener/removeEventListener imbalances (all module-level/once). UNCHECKED: seatmap*, VendorCreateEvent listeners, Attendees/Checkin/Account/Kit/Settings/SeatMaps/EventDetail/Finance/Users, use-toast, useBodyScrollLock, useActiveTabScrollIntoView.
2. render-loop-hunter — status: DIED. CLEARED: useScrollAffordance + 4 call sites (provably CONVERGES — measure never writes wizard state), wizard wizardJson/dirty/autosave/beforeunload/nowTick effects (all converge). UNCHECKED: VendorEventDetail, other pages.
3. shell-hunter — status: DIED. CLEARED: VendorLayout, OrganizerContext, App/main, AppErrorBoundary (resetKey does NOT remount subtree — layout+providers mount once/session), EventsContext/VendorScopeContext/VenuesContext. FOUND (minor, NOT the freeze cause): ThemeContext.tsx:88 + LanguageContext.tsx:1296 unmemoized provider value → should useMemo/useCallback (defensive). UNCHECKED at death: menu primitives.

## Opus-thread direct clears
- tz-menu-pop stagger = PURE CSS (nth-child delays, one-shot `both` keyframe, no per-item JS). index.css:1204-1225. Menu primitives clean.
- All 8 VendorCreateEvent useEffects cleared (708/714/834 = scroll-to-top, scroll-pill, guarded hydration; rest already cleared).

## Round 2 = Workflow wf_8020f76b-b57 (running) — hunts remaining UNCHECKED surface for render-loop / listener-timer-observer leak / UNBOUNDED-GROWTH leak (undo stacks, message lists) / heavy-per-render, + adversarial verify. Targets: seatmap-editor, seatmap-canvas, seatmap-aux, event-detail, wizard-heavy(growth+JSON.stringify), pages-a, pages-b, hooks-overlays.

## Synthesis — DONE → see _final.md
Root cause = per-render JSON.stringify of base64-seat-map wizard blob (VendorCreateEvent:1103) + SeatMapEditor:204. FIXES APPLIED + eslint-clean (0 err). Contributors capped (SeatMapChat log, use-toast delay). NOT built yet (OOM-risky, outward-facing). Memory recorded: orgpanel-wizard-freeze-json-stringify-2026-07-04.
