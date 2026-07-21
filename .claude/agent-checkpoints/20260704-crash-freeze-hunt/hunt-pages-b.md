# Hunt: pages-b (VendorAccount, VendorKit, VendorSettings, VendorFinance, VendorUsers)

Note: VendorKit.tsx not at src/pages/vendor/ — found at src/components/vendor/VendorKit.tsx. Auditing that file instead.

Status: IN PROGRESS

## VendorAccount.tsx (1318 lines) — reviewed fully

- Tick interval (line 355-359): `useEffect(() => { if (!profileSavedAt) return; const id = window.setInterval(...); return () => window.clearInterval(id); }, [profileSavedAt])` — properly cleaned up, guarded, only re-arms when profileSavedAt changes. CLEAN.
- Logo preview object URL (line 362-365): revokes on change/unmount. CLEAN.
- sortedSessions useMemo (634-642): dep is just `[sessions]`, sessions is only replaced via setSessions with new arrays (filter/list from fetch) — not appended to unboundedly. CLEAN, no growth.
- loadAccount/loadSessions useCallback + single mount useEffect (418-421) — deps are stable callbacks (useCallback with correct deps), fires once on mount. No loop.
- No render-loop patterns (no setState during render, no effect w/ unstable object dep that re-triggers itself).
- No unbounded arrays: sessions/exportGroups/regenCodes are all replace-semantics (setX(newArray)), never push/concat-append across renders.
- No listener/observer here (aside from the interval already covered).

VERDICT: VendorAccount.tsx is CLEAN — no crash-causing patterns found.

## components/vendor/VendorKit.tsx (989 lines) — shared kit used by every vendor page, reviewed fully

Note: not at src/pages/vendor/VendorKit.tsx (doesn't exist there); actual file is src/components/vendor/VendorKit.tsx. Auditing this since it's imported by VendorAccount/Settings/Finance/Users etc.

- RefreshControl tick interval (line 601-605): `useEffect(() => { const id = window.setInterval(() => setTick(t=>t+1), 60_000); return () => window.clearInterval(id); }, [])` — empty dep array, arms once per mount, cleaned up on unmount. CLEAN. (Every page using RefreshControl gets its own instance+cleanup; no leak across navigations.)
- CopyButton timer (line 886-896): `useRef<number>()` + `useEffect(() => () => window.clearTimeout(timer.current), [])` cleans on unmount; `copy()` also explicitly clears the previous timer (`window.clearTimeout(timer.current)`) before setting a new one, so rapid clicks don't stack timers. CLEAN.
- CollapsibleSection localStorage read/write: try/catch guarded, no growth (single key per storageKey, overwritten not appended). CLEAN.
- No unbounded state anywhere in this file — everything here is stateless presentational/leaf components with fixed-size local state (open/copied/tick booleans).
- FilterChips uses useActiveTabScrollIntoView (imported from hooks) — that hook is out of scope for this file-set and appears already covered by other subagents in this run (see leak-hunter.md / hunt-event-detail.md).

VERDICT: VendorKit.tsx is CLEAN — no crash-causing patterns found.

## VendorSettings.tsx (693 lines) — reviewed fully

- Tick interval (line 213-218): guarded (`if (!profileSavedAt && !socialsSavedAt) return;`), cleans up via clearInterval, dep array [profileSavedAt, socialsSavedAt] only rearms on those. CLEAN.
- IntersectionObserver (line 221-237): `useEffect(() => {... new IntersectionObserver(...); for (s of SECTIONS) observer.observe(el); return () => observer.disconnect(); }, [pageLoading, loadError])`. Correctly disconnects the OLD observer every time deps change (before creating the new one), and disconnects on unmount. Deps are only [pageLoading, loadError] — NOT activeSection — so the observer callback's `setActiveSection(...)` does not re-arm this effect (no loop). Re-arms only twice in the page's life (loading->loaded transition), each time cleanly disconnecting the prior instance first. CLEAN.
- Nav-chip auto-scroll effect (line 261-271) depends on `[activeSection]`, only calls `row.scrollTo(...)`, no setState inside — so no cycle back into the IntersectionObserver or itself. CLEAN.
- Deep-link hash-scroll effect (241-250) depends on `[pageLoading]`, runs once after load, calls setActiveSection once — does not depend on activeSection so no loop.
- profileDirty/socialsDirty useMemo (203-210) does JSON.stringify diff, but only on small ProfileForm/OrganizerSocials objects (5-6 string fields) and only recomputes when profile/socials actually change (each keystroke) — negligible cost, not a per-render heavy computation across the whole app.
- VenueManager (child component rendered in the Venues section) has zero useEffect/interval/listener code (grepped — no hits), so it isn't a source of leaks either.
- No unbounded state; notifications/profile/socials are all fixed-shape objects replaced wholesale, never appended to.
- useScrollAffordance/ScrollArrows (shared hook used here) already covered by other subagents in this run (render-loop-hunter.md / leak-hunter.md / hunt-event-detail.md) — not re-audited here to avoid duplicate work.

VERDICT: VendorSettings.tsx is CLEAN — no crash-causing patterns found. The IntersectionObserver specifically flagged in the task guidance is implemented correctly (proper disconnect-before-rearm, and its deps don't include the state it sets, so there's no observer/setState feedback loop).

## VendorFinance.tsx (1245 lines) — reviewed fully

- No setInterval/setTimeout/addEventListener/IntersectionObserver/ResizeObserver/MutationObserver anywhere in this file. Only side-effect surface is `useOrganizerData`/`useSoftData` (data-fetch hooks), already traced clean by other subagents this run (hunt-pages-a.md, hunt-event-detail.md): `setData(result)` REPLACES state (no append/merge → no growth), fetch effect deps are the caller's stable deps array (`[]`/`[canViewOrders]`), an unstable inline fetcher closure only feeds a ref (`fetcherRef.current`) and is not itself an effect dependency, so no re-fetch loop.
- All derived data (`allWithdrawals`, `historySearchBase`, `statusCounts`, `historyChips`, `filteredHistory`, `exportGroups`) is `useMemo`'d with correct, non-self-referential dependency arrays — recomputed only when the underlying fetched/typed data changes, and every one produces a fresh array/object (no accumulation across calls).
- `openWithdraw`'s `window.setTimeout(() => ..., 320)` (line 243) is fire-and-forget with no ref/cleanup, but it's a one-shot 320ms UI-focus timer triggered only by an explicit user click (not a recurring/mount effect) — worst case a harmless no-op if the component unmounts in that 320ms window (focusing a detached ref is a no-op). Not a leak source (doesn't accumulate, doesn't repeat).
- `InstallmentsPanel` (embedded child, 1014 lines) and destination-CRUD dialogs contain no useEffect/interval/listener code at all (grepped) — no side-effect surface to leak.
- No render-loop patterns: no setState during render, no effect with an object/array literal dep that recreates itself each render.

VERDICT: VendorFinance.tsx is CLEAN — no crash-causing patterns found.

## VendorUsers.tsx (783 lines) — reviewed fully

- No setInterval/IntersectionObserver/ResizeObserver/MutationObserver/addEventListener anywhere in this file.
- `drafts` state (`Record<string, Record<string, PermissionLevel>>`, line 211) is keyed by `user.id` and looks growth-prone at a glance, but is bounded by team size (finite, small), not by time/events: an entry is created only when a specific user's permission dropdown is touched (`setDraftLevel`), and always removed via `discardInline` on save (both inline-save at 248 and dialog-save at 324) or explicit discard action (403). Not an unbounded/ever-growing structure — capped at "number of team members with an in-progress edit," which cannot exceed the org's team size.
- `savedFlashId` one-shot `window.setTimeout(..., 2000)` (line 250-252) guards itself with `(id) => (id === user.id ? null : id)`, so even if the component unmounts before the timeout fires, it's a harmless no-op setState call (not an accumulating timer — one timer per save click, self-clearing logically). No ref/cleanup exists for it, but since it only ever fires once and doesn't repeat or chain, it cannot progressively saturate the thread.
- `useOrganizerData<TeamMember[]>(() => fetchOrganizerTeam(), [])` — same hook already verified clean by other subagents (stable empty deps, setData replaces not appends).
- `filtered`/`users` useMemo have correct, non-circular deps ([data] and [users, search]).
- No render-loop patterns: no setState during render, no unstable effect deps.

VERDICT: VendorUsers.tsx is CLEAN — no crash-causing patterns found.

---
## FINAL SUMMARY (all 5 assigned files)

All five files in this assignment (VendorAccount.tsx, VendorKit.tsx [components/vendor], VendorSettings.tsx, VendorFinance.tsx, VendorUsers.tsx) were read in full and are CLEAN of the four crash mechanisms (render loop, unbounded growth, listener/timer/observer leak, heavy-per-render work). All "Saved Xs ago" tick intervals and the VendorSettings IntersectionObserver are implemented correctly (guarded, cleaned up, non-self-triggering deps). Zero findings to report from this file-set.

STATUS: DONE

