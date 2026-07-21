# render-loop-hunter findings

Scope: conditional/definite infinite re-render loops (render→setState→render) across org-panel/src.
Working file — appended incrementally, one finding per section.

---

## Finding 1 — useScrollAffordance.ts + its 4 call sites: CONVERGES (not a loop), with one latent trigger worth noting

File: `src/hooks/useScrollAffordance.ts`
Call sites: VendorCreateEvent.tsx:196 (`pillsScrollRef`, wizard mobile pill nav), VendorEventDetail.tsx:499 (`tabsListRef`), VendorAnalytics.tsx:544 (`tabsListRef`), VendorSettings.tsx:272 (`navRowRef`).

### Effect A (line 34-36) — node-mirroring effect, NO deps array
```js
React.useEffect(() => {
  if (ref.current !== node) setNode(ref.current);
});
```
Runs every render (no deps array = anti-pattern #2 on its face), but it is **guarded**: `setNode` only fires when `ref.current !== node`. Once `ref.current` stabilizes (mounts once, stays the same DOM node), `node` converges to it after exactly one extra render and the guard blocks all further calls. **Converges** under normal conditions.

Latent trigger (not currently hit, but exact mechanism worth recording): if the ref'd container ever got an **unstable `key`** (e.g. keyed on `Date.now()`/`Math.random()`/a value that changes every render), the DOM node would be torn down and recreated every render → `ref.current` a new object each time → the `!==` guard never holds → `setNode` fires every render → real infinite loop. Checked all 4 containers (`pillsScrollRef` div in VendorCreateEvent.tsx:203, `navRowRef` div in VendorSettings.tsx:348, `tabsListRef` TabsList in VendorEventDetail.tsx:1506 and VendorAnalytics.tsx:1441) — **none carry a `key` prop**, so this is not currently triggered. Flagging only so nobody adds an unstable `key` to one of these containers later.

### Effect B (line 46-70) — listener/observer wiring, deps `[node, measure]`
`measure` is `useCallback(..., [node])`, so its identity only changes when `node` changes. Effect only re-runs when `node` changes (which happens once, see Effect A). **Converges.**

### Effect C (line 74) — `useEffect(() => measure(), [measure, ...deps])`
Calls `measure()` which does `setAtStart(bool)` / `setAtEnd(bool)` — plain boolean primitives. React bails out of re-rendering when `Object.is(new, old)` for `useState` setters, so once scroll geometry stabilizes, repeated `measure()` calls compute the same booleans and stop producing new renders. **Converges.**

### MutationObserver feedback-loop check (anti-pattern #4 — the one specifically called out)
`mo.observe(node, { childList: true, subtree: true, characterData: true })` (attributes NOT observed — no `attributes: true`, no `attributeFilter`, no `attributeOldValue`, so attribute-only flips like `data-state="active"` do **not** fire this observer at all).

Checked whether `setAtStart`/`setAtEnd` cause a DOM change **inside** the observed subtree that would re-trigger the same observer:
- `ScrollArrows` (the only DOM consumer of `atStart`/`atEnd`) is rendered as a **sibling** of the ref'd scroll container in all 4 call sites, not a child:
  - VendorEventDetail.tsx:1506-1517 — `<TabsList ref={tabsListRef}>...</TabsList>` closes, then `<ScrollArrows .../>` sits next to it inside the wrapping `<div className="relative">`.
  - VendorAnalytics.tsx: same sibling pattern (1441/1450).
  - VendorSettings.tsx: same sibling pattern (348/373).
  - VendorCreateEvent.tsx:203-231: same — arrows render after the ref'd div closes.
  - Since MutationObserver is scoped to `node` (the ref'd element) with `subtree: true`, mutations on a **sibling** are outside the observed tree and never fire the callback. **No feedback loop from the arrows themselves.**

- However, VendorCreateEvent.tsx's mobile pill nav (the wizard step pills, lines 205-227) DOES have real conditional children **inside** the observed subtree: each step pill conditionally renders `<Check className="h-3 w-3" />`, an error dot, or a pending dot, based on step validation state (`v.showCheck` / `v.showErrorDot` / `v.showPending`, ultimately derived from wizard `issues`/validation). These are genuine `childList` mutations inside `pillsScrollRef`'s subtree, so the MutationObserver **does** fire when step-validation visuals change. Traced the cycle: mutation → `measure()` → recompute `atStart`/`atEnd` from `scrollWidth`/`scrollLeft` (icon width changed slightly) → at most one boolean flip → one extra re-render of the pill nav + arrows (sibling, harmless) → no further mutation is produced by that re-render (the icons don't change again unless validation state changes again, which `measure()` never touches). **This is a one-shot cascade, not a loop** — `measure()` never writes back to wizard state (`issues`/`blockers`/`wizardJson`), so there is no cycle back to the thing that caused the icons to change. Confirmed convergent.

**Verdict: useScrollAffordance and all 4 call sites are NOT a loop source.** Cleared.

---

## Finding 2 — VendorCreateEvent.tsx `wizardJson`/`dirty`/autosave effects (lines 1073-1637): CONVERGE, `wizardJson` pattern is actually loop-safe by design

- `buildWizard` (line 1073) is a plain function re-created every render (not memoized) — normally a red flag, but it's only ever (a) called synchronously inline (`buildWizard()`), never itself passed as an effect dep, or (b) mirrored into `buildWizardRef.current` (line 1099-1100, a ref write, not state — doesn't trigger re-render).
- `wizardJson = JSON.stringify(buildWizard())` (line 1102) recomputes every render, but because it's reduced to a **string primitive**, two renders with unchanged underlying state produce byte-identical strings, which are `===`-equal. Confirmed `buildWizard()`'s object graph (basics, dateVenue, capacity, tickets, recurrence via `buildRecurrence()`, etc., lines 1073-1098) contains **no non-deterministic fields** — no `Date.now()`, no `new Date()`, no `Math.random()` in the serialized object (recurrence dates come from user-entered `occurrences` state, not clock reads). So `wizardJson` used as a dependency (effect at line 1581) is safe: it only actually changes value when the user edits something. **This is anti-pattern #6's mechanism defused on purpose, not present.**
- Effect at 1113-1118 (no deps array, runs every render) is gated by one-shot ref flag `baselinePendingRef.current` (set `true` once, at line 1001, inside the edit-hydration effect which itself is guarded by `hydratedIdRef.current === editId`, i.e. once per loaded event). Fires `setLastSavedJson` once, flips the ref to `false`, never fires again until a genuinely new `editId` hydrates. Converges — same idiom as `useScrollAffordance`'s node-mirror effect.
- Autosave debounce effect (1576-1581, deps `[editId, dirty, wizardJson, loading, basics.title, runAutosave]`): standard debounce. Re-runs on every keystroke (new `wizardJson`), clears/reschedules a 2.5s timer (cleanup-based, not accumulating), fires `runAutosave()` once idle. `runAutosave` is `useCallback` with deps `[serverEvent?.status]` (stable). After a successful autosave, `setLastSavedJson(JSON.stringify(wizard))` makes `dirty` false (since content now matches `wizardJson`) → effect re-runs once more, early-returns (`!dirty`), schedules nothing further. **Converges** — self-limiting because `dirty` is content-derived, not a monotonically-changing counter.
- Auto-create-draft effect (1587-1619, deps `[editId, loading, basics.title, searchParams, navigate]`): same debounce shape, additionally latched by `autoCreateTriedRef` (set `true` at fire time). Fires once, calls `navigate(...)` to add `?edit=<id>` which makes `editId` truthy on the next render → effect's own guard (`if (editId || ...) return;`) now short-circuits permanently. **Converges.**
- `beforeunload` effect (1622-1630, deps `[dirty]`): adds/removes a listener, no setState. Not a loop source.
- `setNowTick` interval effect (1634-1637, deps `[]`): 60s interval, way too slow to explain a freeze; unrelated to the reported symptom.
- Checked `react-router`'s `useSearchParams()`/`useNavigate()` stability assumptions used in the deps above: `searchParams` is memoized on `location.search` (new identity only on real URL change), `navigate` is treated as stable by react-router. No hidden per-render identity churn feeding these effects.

**Verdict: none of the wizard's wizardJson/dirty/autosave effects loop.** Cleared.

---
