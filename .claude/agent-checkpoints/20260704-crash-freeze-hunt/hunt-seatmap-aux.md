# Hunt: SeatMapChat.tsx + SeatMapInspector.tsx

## SeatMapChat.tsx

### Finding 1 — unbounded-growth `log` state (chat transcript never trimmed)
- File: `src/components/vendor/seatmap/SeatMapChat.tsx`
- State declared: line 47 `const [log, setLog] = useState<Entry[]>([]);`
- Growth sites: line 63 `setLog((l) => [...l, { role: "user", text: prompt }]);` and line
  90-93 `setLog((l) => [...l, { role: "assistant", text: ... }]);` (also line 95 on the
  catch path). Every single call to `run()` (Enter key, send button, or clicking one of
  the example prompts) appends 1-2 entries. There is no cap, no slice, no "keep last N",
  and no clear-on-success — the array can only grow for the lifetime of the mounted
  component.
- Render cost: line 160 `log.map((m, i) => ...)` re-renders the ENTIRE transcript
  unconditionally on every render of `SeatMapChat` — including on every keystroke in the
  composer textarea (`onChange={(e) => setInput(e.target.value)}` at line 191 triggers a
  full re-render of the component, which re-maps the whole `log` array even though `log`
  itself didn't change). So the map/render cost is O(log.length) per keystroke, not just
  per new message.
- Concrete chain: organizer keeps the "Describe your layout" panel open across many
  iterative refinements ("add a balcony", "make deeper", "add a bar", ...) in one seat-map
  session → `log` keeps growing (2 entries per round) → transcript render cost grows
  linearly with it → typing in the composer or any parent re-render becomes progressively
  heavier the longer the panel stays open in that session → combined with other work on
  the main thread (canvas dragging etc.) this contributes to the saturation → tab
  freeze/eventual crash. Note: state resets if the component unmounts (panel is closed and
  reopened), so the practical trigger is "long uninterrupted AI-chat session," which fits
  "intermittent, only after using the wizard a while."
- Severity: MEDIUM-HIGH. It's a real, traceable unbounded-growth pattern (never capped),
  but the per-entry payload is a short string and growth is user-paced (one push per
  explicit send), so it needs a genuinely long chat session to become the dominant cause
  rather than a contributing one. Ranking below a true auto-ticking/self-feeding growth
  loop, above a cosmetic nit.
- Confidence: confirmed (traced setState call sites + render path; no cap exists anywhere
  in the file).
- Suggested minimal fix (maintenance-mode, preserves behavior): cap `log` when appending,
  e.g. `setLog((l) => [...l, entry].slice(-40))` at both push sites (line 63 and
  90-93/95), keeping only the most recent transcript — visually identical for any normal
  (short) session, bounds worst case.

### No other issues found in this file
- The two `useEffect`s (lines 52-55 focus-timeout, 56-58 scrollIntoView) are both properly
  cleaned up / have correct, stable-enough deps (`[]` and `[log, busy]`) and don't setState
  in a way that re-triggers themselves — not a render-loop candidate.
- No listeners/timers left unbound: the only timer (`window.setTimeout` line 53) is
  cleared in the effect's cleanup (line 54).
- No heavy per-render computation besides the `log.map` noted above.

## SeatMapInspector.tsx

### Clean — no effects, no local state, no growth, no loop
- The file imports only `useRef` (line 9) — used solely for `bgInputRef` (line 392) to
  imperatively click a hidden file input (line 531). There is no `useState`, no
  `useEffect`, no observer/listener/timer anywhere in this file.
- It is a pure, prop-driven presentational component exactly as its header comment
  describes (lines 6-8): every field change calls back into the parent editor
  (`onUpdateMap`, `onPatchElement`, `onUpdateCategory`, `onAssignCategory`, ...) which owns
  all real state/undo history. Since it holds no state and schedules nothing, it cannot by
  itself produce a render loop, a growth leak, or a listener/timer leak.
- `mapTotals(map)` is called unconditionally once per render (line 393) — this is an
  O(map.elements.length) reduce (checked in `src/lib/seatMap.ts:641-679`), not
  O(seat-count), so it's cheap even for large seat-row blocks (rows×cols is O(1) via
  `elementCapacity`). Not a heavy-per-render candidate on its own.
- Selection is passed in as a prop (`selected: SeatMapElement[]`) computed by the parent
  (`SeatMapEditor.tsx`, confirmed via grep as the only importer of both
  `SeatMapInspector` and `SeatMapChat`) — any selection-state render loop, if one exists,
  would live in that parent file, which is out of scope for this assignment. Flagging as a
  pointer only, not claiming a bug there since it wasn't read.

## Summary
Only one real issue found across both files: the unbounded `log` array in
`SeatMapChat.tsx` (medium-high severity, confirmed mechanism, contributing rather than
sole cause given user-paced growth). `SeatMapInspector.tsx` is genuinely clean — no
state, no effects, nothing that can loop or leak.
