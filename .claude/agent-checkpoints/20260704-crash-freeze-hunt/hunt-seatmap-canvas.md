# Hunt: SeatMapCanvas.tsx crash/freeze audit

File: /home/ubuntu/root-elio/org-panel/src/components/vendor/seatmap/SeatMapCanvas.tsx (830 lines)
Status: read in full (lines 1-830)

## Effects/timers/listeners/observers inventory (grep-confirmed, only 2 effects total)
1. Line 405-414: size-tracking effect. Empty dep array `[]` -> mounts once. Creates `ResizeObserver(measure)`,
   observes wrapRef, cleanup `return () => ro.disconnect()`. Properly cleaned up. `measure()` only writes to a
   ref (`sizeRef.current`), never calls setState -> cannot cause a render loop. CLEAN.
2. Line 478-490: wheel-zoom effect. Dep array `[zoomAround]`. `zoomAround` (line 427-437) is a useCallback with
   dep `[onViewChange]`. Traced the prop chain: SeatMapEditor.tsx line 944 passes `onViewChange={setView}` —
   a raw React setState function, referentially STABLE forever. So `zoomAround` is stable, so this effect's
   dep is stable, so the listener attaches once and cleanup (`svg.removeEventListener`) matches by same
   reference. NOT a re-registration-per-render leak. CLEAN. (Also correctly guards
   `if (next === v.scale) return;` in zoomAround before calling onViewChange, so a clamped/no-op zoom doesn't
   even trigger a state update.)

No setInterval/setTimeout/requestAnimationFrame/cancelAnimationFrame anywhere in this file (grep confirmed zero
hits) — the "rAF loop that never cancels" mechanism suggested in the assignment does not exist in this file.

## Unbounded-growth check
- `pointersRef` (Map<number,{x,y}>) — capped at real simultaneous touch points (practically <=2-10), entries
  deleted in `endInteraction` (720) on pointerup/pointercancel for every id added in `onPointerDownCapture`
  (521). Bounded. No push/concat/Map.set-without-delete pattern found anywhere else in the file.
- `dragRef`, `marquee`, `guides` — all transient single-value refs/state, overwritten or nulled every
  gesture end (719-737). Never accumulate.
- No history/log/cache array lives in this file (undo/redo stack `past.current`/`future.current` lives in the
  PARENT SeatMapEditor.tsx, capped at 120 via `if (past.current.length > 120) past.current.shift()` at
  line 232 — out of scope for this file but noted as already-bounded, ruling out that lead upstream too).

## Render-loop check
- No setState-during-render anywhere; all setState calls are inside event handlers (onPointerMove,
  onPointerDownCapture, endInteraction) or the two effects above (and the effects don't setState on their own
  triggering condition in a way that re-fires themselves).
- No effect with an unstable object/array/function literal as a dependency that would re-fire every render.
- No two effects that write each other's state.

## Heavy-per-render check
- ElementView / SeatRowsView / TableView / ZoneView / ObjectView / LabelView are all `memo()`-wrapped, and the
  parent's `onElementsChange` handlers (784-717) preserve object reference equality for elements that were NOT
  part of the current drag (`if (!o) return el;` at 689, `el.id === s.id ? updated : el` at 668/679) — the
  file's own docstring goal ("dragging a large seat block only updates its group transform") is actually
  upheld in the code.
- No JSON.stringify/deep clone/big sort inside render or per-frame here.

## One real-but-minor pattern worth flagging (see finding below)
`onPointerMove` (634-717) calls `onElementsChange(...)` (a parent setState) and, in move-mode with snap off,
also `setGuides(...)` — SYNCHRONOUSLY on every native pointermove event during an active move/resize/rotate
drag (not throttled/rAF-batched). Native pointermove can fire well above 60Hz on some trackpads/mice. This is
the *intended* controlled-drag pattern (live preview needs it) and is bounded — it does not grow over time and
stops the instant the drag ends — so it does NOT explain a *progressive* freeze that builds up over a session.
It could contribute to visible jank/dropped clicks while actively dragging on a very dense seat map, but by
itself does not match the "freeze after using the app a while -> crash" signature described in the assignment.
Reporting as low/speculative per the assignment's explicit ask to check this exact pattern.

## Conclusion
SeatMapCanvas.tsx itself is clean of all 4 target mechanisms (render loop, unbounded growth, listener/timer/
observer leak, heavy-per-render/rAF-without-cancel). Both effects in the file have correct, matching cleanup.
No rAF, no timers. The progressive-freeze root cause described in the assignment is most likely NOT in this
file — recommend the hunt continue in SeatMapEditor.tsx (undo/redo + coalesce refs) or other wizard files.
