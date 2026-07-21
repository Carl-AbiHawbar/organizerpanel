# Hunt: hooks + overlays (use-toast, useBodyScrollLock, useActiveTabScrollIntoView, useDismissOnScroll, QrScannerOverlay, VenueMapPicker)

Scope: /home/ubuntu/root-elio/org-panel
Assigned files:
- src/hooks/use-toast.ts
- src/hooks/useBodyScrollLock.ts
- src/hooks/useActiveTabScrollIntoView.ts
- src/hooks/useDismissOnScroll.ts
- src/components/vendor/QrScannerOverlay.tsx
- src/components/vendor/VenueMapPicker.tsx

## 1. src/hooks/use-toast.ts

Read fully (190 lines).

- `TOAST_LIMIT = 1` → `toasts` array itself is capped (`.slice(0, TOAST_LIMIT)`), no growth there.
- `toastTimeouts` Map (line 53) + `addToRemoveQueue` (55-69): guarded by `if (toastTimeouts.has(toastId)) return;` so no dup timers per id, and the timeout callback deletes its own entry on fire (line 61). So it's not a *pure* unbounded leak — it self-drains.
- BUT `TOAST_REMOVE_DELAY = 1000000` (line 6) = 1,000,000ms ≈ **16.7 minutes**. This is the well-known shadcn/ui toast-hook footgun (upstream ships this absurd constant). Every distinct `toast()` call that gets dismissed (auto via `DEFAULT_TOAST_DURATION=3000`ms or manual) adds one live `Map` entry + one live `setTimeout` handle that lingers for ~16.7 min before `REMOVE_TOAST` fires and prunes it. Over a long organizer session with many toasts (validation errors, autosave success/fail, step-advance feedback, etc.), the Map can hold hundreds of pending-timeout entries simultaneously — classic "grows for a while, drains slowly" shape. Confirmed by reading the code; real-world severity depends on how often `toast()` is invoked elsewhere in the app (out of scope for this file), but the structural flaw (16-min-long dangling bookkeeping per toast, uncapped by count) is real and matches the "builds up over time" symptom shape, especially if a render-loop bug elsewhere calls `toast()` repeatedly (each call = new Map entry + new timer, since genId() is always unique).
- Rated MEDIUM/confirmed-structural (not "critical" on its own since the Map does self-drain and TOAST_LIMIT caps visible toasts to 1) — but flhigh-leverage fix: shrink `TOAST_REMOVE_DELAY` to something sane (e.g. 5000-6000ms) so bookkeeping drains promptly instead of accumulating for 16 minutes. Purely internal (post-dismiss `open:false` already happened instantly); shrinking the delay before `REMOVE_TOAST` prunes the internal array/map entry causes **zero visible behavior change** — toast is already invisible by the time REMOVE_TOAST fires either way.
- `useToast()`'s effect (172-180) has dep array `[state]` and pushes/removes the same `setState` function reference on every dispatch. Traced this: harmless churn (same fn ref found via indexOf, spliced then re-pushed), does NOT grow `listeners[]` over time. Not flagging — real but inert, not a crash contributor.

## 2. src/hooks/useBodyScrollLock.ts

Read fully (39 lines). Module-level ref-counted lock (`lockCount`, `savedOverflow`, `savedPaddingRight`).

Traced the effect: `if (!active) return;` (early return with no cleanup fn on the render where active=false) is correct — the actual unlock happens via the *previous* effect invocation's cleanup (registered while active was true), which React always runs before this new invocation. Increment/decrement is symmetric per mount/active-toggle. No leak, no growth, no listener registered at all (pure style mutation guarded by a ref count). Clean.

## 3. src/hooks/useActiveTabScrollIntoView.ts

Read fully (38 lines). Effect keyed on `[activeValue]`, does one read (`querySelector`, `getBoundingClientRect`) + one `scrollBy` per active-tab change. No listener registered, no state written, no accumulation. Clean — not a candidate for any of the 4 mechanisms.

## 4. src/hooks/useDismissOnScroll.ts

Read fully (91 lines). Also cross-checked all 3 call sites (grep):
- src/components/ui/dropdown-menu.tsx (DropdownMenuSubContent, DropdownMenuContent)
- src/components/ui/select.tsx (SelectContent)
- src/components/ui/tooltip.tsx (TooltipContent)

None of the call sites use `forceMount` — Radix `Content` unmounts from the DOM when closed (standard behavior, confirmed by reading dropdown-menu.tsx around each usage). So `useDismissOnScroll`'s effect (empty dep array `[]`, mount/unmount once per open/close cycle) adds its 4 `window` listeners (`touchstart`, `touchmove`, `scroll`, `wheel`, all with `{passive:true, capture:true}`) exactly once per menu-open and removes all 4 in cleanup using the *same* `opts` object reference captured in the same effect closure — symmetric add/remove confirmed. Rapid open/close just mounts/unmounts the Content component each time, correctly running effect setup+teardown every cycle. No accumulation even under fast repeated toggling.

`useComposedRefs` (lines 11-14): `useCallback` with the spread `refs` array as deps. Checked callers: `useComposedRefs(ref, dismissRef)` where `dismissRef` comes from `useRef` inside `useDismissOnScroll` (stable object identity across re-renders — `useRef` always returns the same object) and `ref` is the `forwardRef`-supplied ref from Radix's own composition (also stable in the observed call sites — no inline `ref={...}` arrow literals at these 3 use sites). So in practice this callback IS stable across re-renders as the guidance asked me to verify. Confirmed clean — not flagging.

## 5. src/components/vendor/QrScannerOverlay.tsx

Read fully (657 lines).

- Camera-loop effect (179-278), deps `[present, open, facing, retry]`: uses a `cancelled` flag + captures `stream`, `frameTimer`, `video` in closure. Cleanup (269-277): sets `cancelled = true`, clears `frameTimer` via `window.clearTimeout`, clears `resumeTimerRef.current`, resets `busyRef`/`trackRef`, stops all `stream` tracks, nulls `video.srcObject`. Traced the self-rescheduling `tick()` (227-265): reschedules itself via `window.setTimeout(() => void tick(), 240)` and reassigns the shared `frameTimer` variable each time, so cleanup always clears the *latest* pending timer — no dangling timer chain survives an effect re-run (facing flip / retry) or unmount. Every `setState` call inside `tick`/`start` is guarded by `if (cancelled) return` / `if (!cancelled)`, so no post-unmount state writes. This is well-built; matches the "rAF scan loop cleanup" ask but actually uses `setTimeout` (240ms cadence) not `requestAnimationFrame` — either way, cleanup is correct and symmetric.
- Body-scroll-lock + Escape effect (163-175): adds one `keydown` listener on `window`, removed in cleanup; deps `[present, onClose]` — if `onClose` isn't memoized by the parent this effect re-runs more than strictly needed (remove+re-add per parent re-render), but that's a matched add/remove pair every time, not a leak.
- Enter/exit choreography effect (146-160): uses `requestAnimationFrame` + `window.setTimeout`, both cleaned up via `cancelAnimationFrame`/`clearTimeout` in the returned cleanup. Correct.
- No unbounded arrays/maps; `ticket`/`errorMsg` are single-value state, not lists. No per-render heavy JSON/deep-clone work — the only heavy work (canvas draw + `getImageData` + `jsQR`) is correctly rate-limited to once per 240ms via the timeout loop, not tied to React renders.
- **Conclusion: clean.** No confirmed or speculative issue found here for any of the 4 mechanisms.

## 6. src/components/vendor/VenueMapPicker.tsx

Read fully (558 lines).

- Map-init effect (335-366): dep array `[]` (eslint-disabled intentionally), guarded by `if (!containerRef.current || mapRef.current) return;` so it only ever creates one `L.Map`. Cleanup calls `map.remove()` (Leaflet tears down all its internal listeners/layers on `.remove()`), nulls `mapRef`/`markerRef`. Correct, single instance, no leak.
- Marker lifecycle (`applyPlace` 261-288, `setMarkerAt` 290-310): both check `if (markerRef.current)` and reuse (`setLatLng`) instead of creating a new marker — so `dragend` listener is attached exactly once per marker instance, never accumulates. `clearPin` (312-319) does `removeLayer` + nulls the ref before any next marker creation, so old marker + its listener are fully dropped (no stale marker layers pile up on the map across repeated pin/clear/search cycles).
- Debounced geocode effect (378-400) and debounced search effect (402-422): both clear their own `ref`-held timer before scheduling a new one AND in the cleanup — correct debounce pattern, no leaked timers.
- Outside-click effect (424-430): single `document.addEventListener("mousedown", ...)` with matching removal in cleanup, dep `[]` — correct, single instance.
- Traced a **non-issue worth documenting** so it isn't re-flagged next audit: the `[lat, lng, setMarkerAt]` effect (368-376) calls `setMarkerAt(parsedLat, parsedLng)` which *unconditionally* calls `onChange({lat: latitude.toFixed(6), ...})` regardless of the `fromUser` flag. If the parent's initial `lat`/`lng` prop strings aren't already 6-decimal-formatted, this fires one corrective `onChange` round-trip (parent updates state → re-render → effect re-fires → now the string is stable at 6 decimals → no further change, since `Object.is` bails a same-value `useState` update). This is self-terminating after one tick, not a loop — did not flag as a finding since it doesn't explain a *progressive* freeze. Confirmed via trace, mentioning for the record only.
- **Conclusion: clean.** No confirmed or speculative issue found here for any of the 4 mechanisms.

## Summary of findings to report
1. `src/hooks/use-toast.ts:6` — `TOAST_REMOVE_DELAY = 1000000` (~16.7 min) means every dismissed toast leaves a live Map entry + pending timer around for ~16.7 minutes with no cap on concurrent count; in a long/heavy session (or if any other bug elsewhere calls `toast()` frequently/in a loop) this accumulates a large number of simultaneously-pending timers/Map entries — matches the "builds up over time then crashes" shape. Severity MEDIUM (structural, self-draining eventually, but real). Confidence: confirmed (traced the exact mechanism in this file).

No other issues found in the other 5 files — all traced clean (listeners/timers/observers symmetric, no unbounded arrays, no render-loop setState-in-effect-with-unstable-deps, no heavy per-render work).
