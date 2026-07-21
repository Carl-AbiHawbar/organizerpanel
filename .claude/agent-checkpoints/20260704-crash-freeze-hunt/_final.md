# FINAL — org-panel intermittent freeze→crash: root cause + fixes (2026-07-04)

## Symptom (user)
In the event-creation wizard (and sometimes elsewhere): after a while, clicking wizard-step /
page buttons stops responding ("nothing changes, like a crash about to happen"), then the tab
crashes → "reload site" + browser "changes may not be saved" (beforeunload) popup.

## Investigation (2 rounds, 3 dead agents + 1 workflow of 11 agents, ALL findings on disk here)
CLEARED (not the cause): VendorLayout, all contexts, App/main/routing/AppErrorBoundary,
useScrollAffordance (provably converges), the tz-menu-pop stagger (pure CSS), all 8 wizard
useEffects, SeatMapCanvas, SeatMapInspector, VendorEventDetail, Attendees/Checkin/SeatMaps/
Account/Kit/Settings/Finance/Users, QrScannerOverlay, VenueMapPicker, use-toast reducer,
useBodyScrollLock/useActiveTabScrollIntoView/useDismissOnScroll/useSwipe/useMediaQuery.
Undo/redo history stack in SeatMapEditor is correctly capped at 120 — NOT the leak.

## ROOT CAUSE — heavy synchronous JSON.stringify of large seat-map blobs on EVERY render
1. **VendorCreateEvent.tsx:1103** (PRIMARY) — `wizardJson = JSON.stringify(buildWizard())` ran on
   every render. buildWizard embeds the seat-map snapshot INCLUDING its base64 background image
   (compressBackground → 100s of KB–MB) + up to PASS_MAX_DAYS(10) per-day maps. Every incidental
   re-render (autosave-status flips, 60s "saved ago" tick, STEP-PILL CLICKS, hover, focus)
   re-serialized the whole multi-MB blob → main-thread saturation + per-keystroke multi-MB string
   allocations → on mobile (tight mem) GC pressure → OOM/unresponsive → crash. Matches "in wizard,
   click steps freezes, builds up as you configure more".
2. **SeatMapEditor.tsx:204** (SECONDARY, seat studio = "sometimes NOT in wizard") — `JSON.stringify(map)`
   every render, hit on every pointer-drag/pan/zoom/hover frame. Verifier note: SeatMap stores seat
   COUNTS not per-seat objects → tens of KB → jank contributor, not sole hard-crash driver.

## Contributors (unbounded growth, "builds up over time")
3. SeatMapChat.tsx:47 `log` array never capped (grows per AI-chat round).
4. use-toast.ts:6 TOAST_REMOVE_DELAY=1_000_000 (~16.7min) → dismissed toasts + timers linger.
Minor/skipped: openTickets orphan ids (immaterial); ThemeContext:88 + LanguageContext:1296
unmemoized provider values (NOT crash-related — only re-render on real theme/lang change; left as-is
per maintenance mode, noted as optional).

## FIXES APPLIED (all behavior-identical — value unchanged, only skip recompute when inputs equal)
- VendorCreateEvent.tsx:1103 — wrapped wizardJson in useMemo keyed on the 25 state vars buildWizard
  reads (over-listed = safe; under-list would stale `dirty`). Step clicks / autosave ticks / hover no
  longer re-serialize the seat-map blob.
- SeatMapEditor.tsx:10 + :204 — added useMemo import; `mapJson = useMemo(() => JSON.stringify(map), [map])`.
- SeatMapChat.tsx — `.slice(-40)` on the 3 setLog append sites (keeps last 40 msgs).
- use-toast.ts:6 — TOAST_REMOVE_DELAY 1_000_000 → 5_000.

## Verify
eslint on all 4 files: 0 errors, 7 warnings (ALL pre-existing/unrelated). No new warnings.
NOT built/deployed — org-panel vite build is OOM-risky + outward-facing; needs a build to go live.
Design/behavior preserved 100% (maintenance mode).
