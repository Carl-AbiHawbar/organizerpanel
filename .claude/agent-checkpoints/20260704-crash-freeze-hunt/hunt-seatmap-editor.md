# Hunt: SeatMapEditor.tsx crash/freeze audit

File: /home/ubuntu/root-elio/org-panel/src/components/vendor/seatmap/SeatMapEditor.tsx (1387 lines)

Status: COMPLETE - full 1387 lines read.

## Mechanism 2 (unbounded growth / undo-redo) — CHECKED, CLEAN
- `past.current` (line 193) capped at 120 via `pushUndo` (line 230-234): `if (past.current.length > 120) past.current.shift();`. Confirmed bounded.
- `future.current` (line 194): reset to `[]` on every `commit()` (inside `pushUndo`, line 233). Only grows via `undo()` (line 249-257, pushes to future) and shrinks via `redo()` (pops future, pushes to past directly at line 261, NOT through `pushUndo`'s cap).
- Traced the redo() bypass of the cap: `redo()` does `past.current.push(clone(mapRef.current))` directly (line 261) without the `>120 shift` guard that `pushUndo` has. BUT this cannot cause unbounded growth: `future.current` can only ever contain items popped from `past.current` (via `undo()`), and `past.current` itself is capped at 120 by `pushUndo`. So the total budget of past+future is conserved and bounded by whatever was in past at the time (<=120) — verified by tracing an alternating undo/redo/undo/redo sequence: sizes stay constant, no net growth. NOT A BUG. History stack is correctly implemented.

## Mechanism 3 (listener/timer/observer leak) — CHECKED, CLEAN
- `window.addEventListener("keydown"/"keyup", ...)` at lines 739-740, cleaned up correctly at 741-744 in the effect's return. Effect deps (line 745): `[commit, deleteSelected, duplicateSelected, redo, undo]` — all are `useCallback`s with stable deps (`pushUndo`/`commit` chain resolves to `[]`/`[canEdit, pushUndo]`; `undo`/`redo` have `[]` deps), so this effect does not re-subscribe on every render. Confirmed clean.
- `hoverClear` ref timeout (line 183, set at 359, cleared at 347-350): single in-flight 140ms timeout, always cleared before a new one is set (`cancelHoverClear()` called first in `onHoverElement`). No accumulation. Not cleared explicitly on unmount, but since it's a single one-shot 140ms timer this is negligible (at most one stray `setHoveredId` after unmount — harmless, not a growth/leak pattern).
- Two `window.setTimeout` effects (line 636-639 mount-fit, 642-651 fullscreen-refit) both correctly return cleanup that clears their timeout in every branch. Clean.
- Debounced autosave `useEffect` (614-618) — sets one timeout, clears it in cleanup. Clean, correctly debounced at 800ms.
- No `requestAnimationFrame`, `ResizeObserver`, `IntersectionObserver`, or `MutationObserver` anywhere in this file (draw loop, if any, lives in `SeatMapCanvas.tsx`, out of this file's scope).

## Mechanism 1 (render loop) — CHECKED, CLEAN
- No effect with an unstable object/array/function literal dependency that setStates back into that same dependency.
- No setState-during-render found.
- `handleSelectionChange`, `onElementsChange`, `commit`, etc. are all called from event handlers / canvas callbacks, not from effects that would re-trigger themselves.

## Mechanism 4 (heavy-per-render work) — FOUND A REAL ISSUE
- Line 204: `const mapJson = JSON.stringify(map);` runs unconditionally on **every render** of `SeatMapEditor`, with no `useMemo`/gating. `map` is the full `SeatMap` object (all elements: seat rows w/ rows×cols, tables, zones, categories, etc.).
- This is used only to compute `dirty` (line 205: `mapJson !== lastSavedJson.current`) and as an autosave-effect dependency (line 618).
- Critically, `onElementsChange` (line 270-274) is the canvas's live-drag callback — it calls `setMap(...)` directly (not through `commit`), which means **every pointermove during a drag** (moving/resizing an element) triggers a full re-render of `SeatMapEditor`, and each such render re-serializes the *entire* map via `JSON.stringify` on the main thread (line 204).
- Also re-triggered by hover-driven re-renders (`hoveredId`/`quickEditId` state changes, lines 181-182) and pan/zoom (`view` state, set via `onViewChange` from the canvas, likely fired continuously during a pan/zoom gesture) — none of these actually change `map`, yet each still re-stringifies the whole map object.
- Cost scales with map size (element count / seats-per-row), so this gets progressively heavier as an organizer keeps adding seat rows/tables to a large venue map within one session — matching the reported "freezes after using the wizard a while" pattern. This is main-thread-blocking synchronous work fired at high frequency during exactly the interactions (drag, pan, zoom) an organizer performs continuously while building a seat map.
- Confidence: the code chain (setMap-per-pointermove -> re-render -> unconditional JSON.stringify(map)) is directly traced and confirmed in this file. Whether it alone is sufficient to cause a full tab crash (vs. just jank) depends on map size not verifiable from source alone — rated "likely" rather than "confirmed" for the crash outcome specifically, "confirmed" for the mechanism.
- Fix (smallest, behavior-preserving): stop deriving `dirty`/the autosave trigger from a full `JSON.stringify` of the map on every render. Replace with a lightweight ref/boolean flag flipped `true` in `commit()`/`onElementsChange()` and cleared `false` on successful save (`doSave`/`commitFinalize`) — preserves the exact same "Saving.../Saved/Unsaved" UI states and the same debounced-autosave trigger, without re-serializing the whole map on every render/frame.

## Summary
- History (undo/redo) stack, the prime suspect, is actually correctly capped — not a leak.
- Keydown/keyup listeners are correctly attached/cleaned with stable deps — not a leak.
- No render loop found in this file.
- Real issue found: unconditional full-map `JSON.stringify` on every render (line 204), hit at high frequency during drag/pan/zoom, cost scaling with map size — best fit in this file for the "progressive freeze, main thread saturated" symptom. Rated HIGH severity / heavy-render kind.

