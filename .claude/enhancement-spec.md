# Org-panel enhancement spec (master)

Read this fully before touching any page. It defines the shared foundation, the design rules,
and the per-page scope. **Each implementation agent owns exactly ONE page file** under
`src/pages/vendor/` and must NOT edit any shared file (services, contexts, VendorUi, VendorKit,
layout, css, hooks, lib) — those are already built. Import from them.

## Hard constraints

1. **No new server endpoints.** Production hits `server/` (VITE_USE_ORGANIZER_API=true). Every
   enhancement must be computable client-side from the existing `src/services/organizerApi.ts`
   surface. Row-level data is rich: orders carry `date,{ items, fees, subtotal, ticketCode, zone,
   phone, currency }`, attendees carry `checkInTime/phone/ticketCode`, events carry
   `status/rejectionNote/pendingNote/publicUrl/netRevenue`, analytics has `series/topEvents/
   repeatAttendees`, wallet has `prSales/prCommissionOwed`.
   - `updateOrganizerEvent(id, { forceStatus })` accepts `draft|pending|unpublished|archived`
     for non-root users on the real server AND in the demo backend → **Unarchive = forceStatus 'draft'**.
   - Some endpoints have NO demo-mode branch (analytics, refunds, attendees, checkin, PR, reports,
     finance subroutes, settings). In demo mode they throw. **Soft-fail every secondary fetch**
     (`.catch(() => null)` / empty array) so a page never breaks because an auxiliary widget failed;
     hide the widget instead.
2. **Instant feedback (recorded user preference).** No countdowns/cooldowns ever. Refresh buttons
   fire immediately; disable only while a fetch is in flight. Show "Updated Xm ago" labels
   (`fmtTimeAgo`). On refetch/filter change, keep previous data visible and dim it
   (`opacity-60`) — never blank a rendered panel. Use skeletons on FIRST load only.
3. **Keep the wizard blob shape.** `wizard` JSON is consumed by the server and public site.
   Additive fields only; never rename/move existing keys.
4. **No new npm deps.** vaul, recharts, date-fns, embla are already installed.
5. **English only** (no i18n layer — pages are hardcoded English today; keep it consistent).
6. **Don't break permission gating**: keep every existing `can(module, level)` check; gate new
   mutations the same way.

## Design language (match exactly)

- Ink `#F6F6D6`, dim `#C9C9A4` / `#9C9C78` / `#6E6E54`, borders `#E8E8C4/10`, danger rust
  `#AA2C1F`, maroon `#3A0D0A`, blush `#E5D4CC`. Headings `font-heading`
  (MonumentExtended) or `ORG_DISPLAY` from `@/lib/organizerBrand`.
- Cards: `glass-card rounded-xl` (existing pages) or `vendor-panel rounded-2xl`. Don't restyle
  wholesale — enhance in place.
- Destructive confirm buttons: `bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]`.
- Mobile-first rules: touch targets ≥44px (`h-11`) for primary row actions; icon-only buttons get
  `aria-label`; no hover-only affordances (add `active:` states + chevrons on tappable rows);
  full-width selects on phones; horizontal chip rows are fine (overflow-x-auto, no hidden scrollbar
  without an edge fade).
- Page bottom padding: the layout already reserves space for the mobile tab bar — don't add
  fixed-bottom elements that collide; if you must (wizard nav), offset above
  `calc(4rem + env(safe-area-inset-bottom))` like VendorCreateEvent does.

## Foundation API (already built — import, don't recreate)

### `@/lib/format.ts`
`fmtMoney(n, currency?)` Intl USD default · `fmtNumber(n)` · `fmtPct(n)` (+sign, 1dp) ·
`fmtDate(d)` · `fmtDateTime(d)` · `fmtTime(d)` · `fmtTimeAgo(d)` bucketed ("just now", "5m ago",
"3h ago", date) · `clampPct(n)` 0..100.

### `@/lib/csv.ts`
`downloadCsv(filename, rows: unknown[][])` — single shared CSV writer (escapes, BOM, blob).

### `@/hooks/useMediaQuery.ts`
`useIsMobile()` → boolean (max-width 767px, SSR-safe).

### `@/hooks/useOrganizerData.ts`
```ts
const { data, loading, refreshing, error, refresh, lastUpdated } =
  useOrganizerData(() => fetchOrganizerOrders(eventId), [eventId]);
```
- `loading` true only before first success; `refreshing` true during later loads (dim the list);
  keeps previous data while refreshing; `refresh()` is instant & re-entrant safe; `error` only set
  when there is no data to show. Auto-refetches when deps change.
- `useSoftData(fetcher, deps)` — same but failures resolve to `null` silently (for secondary widgets).

### `@/hooks/usePanelPrefs.ts`
```ts
const { visible, toggle, reset, order } = usePanelPrefs("dashboard", {
  sparkline: { label: "Sales trend", default: true },
  wallet:    { label: "Wallet balance", default: true },
  topEvents: { label: "Top events", default: false },
});
```
Persisted per page in localStorage (`orgpanel:prefs:v1:<page>`). Returns
`{ visible, toggle, reset, sections, customized }`. Render a widget only when `visible.sparkline`.
Pair with `<CustomizePanelButton prefs={prefsReturnValue} />` from VendorKit which renders the
gear button + responsive sheet of switches. **This is how "show more by toggle, don't overwhelm"
is implemented everywhere.**

### `@/components/vendor/ResponsiveModal.tsx`
`<ResponsiveModal open onOpenChange title description footer children />` — centered Dialog ≥sm,
vaul bottom-sheet on phones (drag handle, safe-area padding, keyboard-friendly).
`<ResponsiveConfirm open onOpenChange title description confirmLabel destructive busy onConfirm />`
— same responsive behavior for confirmations. **Use these for every dialog you touch.**

### `@/components/vendor/VendorKit.tsx`
- `<PageHeader title subtitle actions />` — consistent header (use where the page hand-rolls one).
- `<StatCard label value hint icon onClick to loading />` — KPI card; renders skeleton shimmer when
  `loading`; clickable (Link) when `to`/`onClick` given.
- `<StatStrip>` — wraps StatCards: grid on desktop, horizontal snap-scroll strip on phones.
- `<FilterChips value onChange options={[{value,label,count?}]} />` — 44px chips with counts and
  edge fade.
- `<SearchInput value onChange placeholder onClear />` — icon + clear (×) button.
- `<SortMenu value onChange options />` — small dropdown for sort.
- `<EmptyState icon title hint action />` — distinguishes true-empty vs no-match (pass `action`
  e.g. a Create button or Clear-filters).
- `<ErrorState message onRetry />` — inline error + Retry.
- `<RefreshControl refreshing onRefresh lastUpdated />` — instant refresh button + "Updated Xm ago".
- `<DetailSheet open onOpenChange title children footer />` — responsive detail drawer (bottom
  sheet on phones, right side-panel on desktop) for order/attendee/PR drilldowns.
- `<RowCard onClick>` — tappable list row with chevron + pressed state.
- `<Bar value max />` — clamped progress bar in brand gradient.
- `<StatusBadge status map? />` — shared status→color map (live/draft/pending/rejected/unpublished/
  archived/confirmed/refunded/refund_requested/cancelled/paid/approved/active/closed/online/offline)
  + humanized label.
- `<CollapsibleSection title defaultOpen storageKey>` — "more details" disclosure that remembers
  open state.
- `<CopyButton text label?>` — copy-to-clipboard with toast + aria-label.
- `<CustomizePanelButton page title sections />` — see usePanelPrefs.

## Cross-page conventions (apply on every page you touch)

- First load → skeletons (`StatCard loading` / pulse rows); later loads → dim + `RefreshControl`.
- Every list: search (with clear), at least one filter dimension, a sort where meaningful, a result
  count when filtered ("Showing 12 of 340"), distinct empty vs no-match states with actions.
- Every destructive action: `ResponsiveConfirm` (incl. BULK delete/archive/unpublish); busy labels.
- Every dialog: `ResponsiveModal` (bottom sheet on phones).
- Money: `fmtMoney` everywhere (use `order.currency` where available).
- Dates: `fmtDate`/`fmtDateTime`; relative `fmtTimeAgo` for activity feeds.
- CSV: shared `downloadCsv`; button label "Export (N)" reflecting the filtered count; success toast.
- Icon-only buttons: `aria-label`.
- Secondary/dense info goes behind `DetailSheet` row-tap or `CollapsibleSection` — keep the
  always-visible surface lean.

---

## Per-page scope

### 1. VendorDashboardContent.tsx — "control room that actually needs attention"
- Loading skeletons for KPIs/panels; inline `ErrorState` + retry; `RefreshControl` in header.
- Fix "Sales today": show `salesTodayAmount` (money) + ticket count + delta vs yesterday.
- Make all stat cards clickable deep-links (gross→/vendor/finance, tickets→/vendor/orders,
  check-ins→/vendor/checkin, sales today→/vendor/orders).
- **Needs-attention strip** under greeting (always visible): chips computed from soft-fetches —
  events `pending` (n), events `rejected` (n), near-sold-out events (sold/capacity ≥ 90%, n),
  pending refund requests (n, soft-fail), pending withdrawals (n, soft-fail). Each chip deep-links.
  Hide chips with zero count; hide strip entirely when nothing needs attention (show a quiet
  "All clear ✓" line instead).
- Toggleable widgets via `usePanelPrefs("dashboard", …)` + `CustomizePanelButton`:
  `attention` (default on), `quickActions` (on), `kpis` (on, not toggleable — always),
  `sparkline` 7-day revenue/tickets mini chart via `fetchAnalytics('last-7')` soft-fail (on),
  `wallet` balance card via `fetchOrganizerWallet` soft-fail (on), `upcoming` (on), `recentOrders`
  (on), `topEvents` via analytics topEvents (off), `recentCheckins` via fetchRecentCheckins
  soft-fail (off).
- Recent orders rows → tappable (navigate `/vendor/orders`); add relative time + amount fmtMoney.
- Upcoming events rows: truncate titles, `shrink-0` date, copy-link icon when `publicUrl` (soft —
  fetch events list is NOT needed; dashboard payload lacks publicUrl → skip copy here).
- Empty states with real CTA buttons (Create event).
- Mobile: KPI cards in `StatStrip` snap-scroll; quick actions 2-col; 44px targets.
- Sparkline: recharts `ResponsiveContainer` + `AreaChart`, cream `#F6F6D6` stroke, rust `#AA2C1F`
  accents, no grid clutter, height ~120px.

### 2. VendorEvents.tsx — operational hub
- Default sort: event date ascending among upcoming, then past; `SortMenu` (Date, Revenue,
  Sold %, Last updated) + Upcoming/Past/All segment via `FilterChips`.
- Status chips get counts (`Live 3`, `Pending 2`...).
- Search includes venue + city.
- Bulk actions: confirmation via `ResponsiveConfirm` for Delete/Archive/Unpublish (show count);
  selection-aware menu (disable irrelevant actions); reconcile selection when filters change
  (drop hidden ids); after bulk ops show per-item failure summary toast.
- Replace full-list `load()` blanking: keep list visible, `refreshing` dim (useOrganizerData).
- Row kebab additions: Copy public link (when live), "Orders", "Attendees", "Check-in" deep links
  (`/vendor/orders` etc. — they read query? No: orders/attendees accept eventId filter via their
  own selects only → navigate with `?eventId=` and the target pages now read it, see their specs),
  Unarchive (when archived → `updateOrganizerEvent(id,{forceStatus:'draft'})`).
- Per-row in-flight: disable the row's menu + spinner while its action runs; no global reload flash.
- Mobile: cards get checkbox select mode (a "Select" toggle button enters selection mode), kebab
  h-11, pending/rejection notes shown, CSV export of filtered list, EmptyState with Create CTA.
- Clamp desktop progress bar; capacity 0 → "∞".
- Stats strip on top (Live events, tickets sold, gross revenue, total check-ins) from loaded rows.

### 3. VendorEventDetail.tsx — single-event command center
- **Status banner**: rejected → maroon banner with `rejectionNote` + "Fix & resubmit" (deep-link
  to wizard); pending → note + explanation. Top of page.
- Confirm Unpublish (shows tickets sold) + confirm Archive; add Unarchive when archived
  (forceStatus draft). Delete dialog gains an "Archive instead" secondary button.
- Overview becomes a summary: per-event sparkline (`fetchAnalytics('last-30', id)` soft-fail),
  net + gross revenue, check-in progress `Bar`, sales today if derivable, last-updated +
  `RefreshControl` for the whole page.
- Orders tab: search + status `FilterChips` + sort; rows open `DetailSheet` (items w/ seats, fees,
  subtotal, ticket code + `CopyButton`, buyer phone/email, date); mobile card layout instead of
  wide table; export respects filters.
- Attendees tab: search (name/email/phone/code) + Pending/Checked-in chips + mobile card layout
  with full-width h-11 check-in buttons; surface `duplicate` flag from setAttendeeCheckin response
  as inline amber warning; per-ticket counts shown (qty), counts header ("96 / 178 in").
- Tickets tab: revenue per type, `Bar` sell-through per type, holds; empty state links to wizard
  step 4 (`?edit=<id>&step=4`).
- PR tab parity: create dialog gains quota/expiry/account select (fetchPrAccounts soft) /tags;
  per-row toggle active (patchPrLink), delete (confirm), CopyButton for URL; show sold/quota.
- Guestlist: dedupe on import, preview count before commit, quoted-CSV-safe parse (reuse simple
  splitter handling quotes), export CSV, remove confirm.
- Tabs: hide `waitlist` entirely (dead stub); keep 9; horizontal scroll with edge fade.
- All dialogs → ResponsiveModal/Confirm; loading → skeleton; not-found → ErrorState + back.
- "Approve (dev)" button: keep but only in demo mode (`isOrganizerDemoMode()`).

### 4. VendorCreateEvent.tsx — wizard that can't lose work
- **Autosave**: debounce 2.5s after any change once a draft exists (edit mode); in create mode,
  first manual "Save draft" still creates, then autosave takes over. Header shows "Saved Xm ago" /
  "Saving…" / "Unsaved changes" dot. `beforeunload` guard when dirty. No artificial timers beyond
  the debounce.
- Per-step validation: step pills show error badge (rust dot) when a visited step is invalid;
  checkmark ONLY when valid; inline field errors (red border + helper text) for: title, start
  date/time, venue, ticket name/price/capacity, commission 0–100, end-after-start, sales window
  inside event window. Submit shows a checklist of failures, each jumping to its step.
- Conditional steps: build the steps array dynamically — drop "Seat Map" when mode=normal, drop
  "Guestlist" when toggle off. Keep ?step= sync ON NAVIGATION (pushState) so browser back steps
  back; scroll active pill into view.
- Tickets step: capacity reconciliation strip (Σ ticket capacities vs overall, over/under badge);
  password input when visibility=password-protected (store as `tickets[].password` — additive);
  min-per-order optional field (`tickets[].minPerOrder` additive); collapse ticket cards into
  accordions when >2 tickets (first open).
- When editing an event with sales: show sold/holds per ticket type (from fetchOrganizerEvent
  ticketTypes) and warn (inline, amber) when capacity < sold; show rejectionNote banner when
  status=rejected.
- PR rows: removable (delete button); note pointing to the real PR module for tracked links.
- Review step: complete summary (tickets table w/ price/cap/visibility, sales window, guestlist
  count, PR rows, media thumbs) with per-card "Edit" jump links; publish blockers listed.
- Media: client-side 8MB + type check before encoding; per-file progress text ("2/5 uploaded…");
  cover reuse from gallery ("Set as cover").
- Mobile: 44px step pills, `grid-cols-1 sm:grid-cols-2` for ALL paired inputs, bottom bar labels
  shorten on xs ("Submit"), bulk-paste in a CollapsibleSection.
- Wizard blob: only ADD keys (`tickets[].password`, `tickets[].minPerOrder`); never restructure.

### 5. VendorOrders.tsx
- Status `FilterChips` with counts (confirmed/pending/refund_requested/refunded/cancelled) +
  existing tier/zone selects (keep, full-width on mobile) + `SortMenu` (date desc default, amount).
- Search includes email; sticky search row on mobile (top of list section).
- **Order DetailSheet** on row tap: items w/ seat, subtotal/fees/total (fmtMoney + currency),
  ticket code with CopyButton, buyer email/phone (tap-to-copy, `mailto:`/`tel:` links), status,
  date (fmtDateTime), link "View attendees of this event".
- Refund queue: always-rendered section with empty state ("No refund requests — all clear");
  count badge; request age via fmtTimeAgo(createdAt); expandable full reason; "View order" opens
  the DetailSheet of the matching order; client-side scope to selected event (refund rows carry
  eventId); approve/deny stay confirmed via ResponsiveConfirm.
- Stat cards via `StatCard` + skeletons; add "Refunded" amount card; explain confirmed-only
  revenue in the hint.
- `RefreshControl`; "Export (N)"; fmtMoney everywhere; keep-data-dim on event switch.
- Mobile: cards already exist — bump buttons h-11, show email in DetailSheet, ResponsiveConfirm.

### 6. VendorAttendees.tsx — door list
- `FilterChips`: All / Pending / Checked-in (+counts) + ticket-type chips derived from data.
- Search adds phone + ticketCode; `SortMenu` (Name A-Z, Recent check-in first — default at door).
- Result count line; sticky search+chips on mobile (`sticky top-[3.75rem]` with bg).
- **Attendee DetailSheet** on row tap: email/phone (copy + mailto/tel), ticket code + CopyButton,
  order id, event, qty, check-in time, Check-in/Undo button inside.
- Surface duplicate flag: when `setAttendeeCheckin` returns `duplicate`, show inline amber row
  flash + toast "Already scanned".
- Keep-previous-data dim on event switch (no full spinner swap); `RefreshControl` (door staff
  needs freshness); auto-refresh every 20s while tab visible (passive polling, not a countdown —
  pause on `document.hidden`).
- Read `?eventId=` from URL to preselect event filter (deep links from Events page).
- Compact stat strip on phones ("178 total · 96 in · 82 pending" single line).
- Header link "Scan tickets →" to /vendor/checkin. Export (N) keeps filtered scope.

### 7. VendorCheckin.tsx — door ops
- **Per-event progress card** (essential): event Select (also scopes web scanner; default "All");
  shows `checkins / ticketsSold` `Bar` + % from events data; pass `scannerId: 'web'` to
  checkinByCode.
- **Camera scanning (progressive)**: if `'BarcodeDetector' in window`, show a "Scan with camera"
  h-11 button → fullscreen-ish overlay with `getUserMedia` rear camera, scanning loop for
  qr_code; on detect → same checkin flow + vibrate(50) + auto-resume after 1.5s; graceful
  fallback message otherwise. Stop tracks on close/unmount. Keep manual input as the primary
  universal path.
- Web scanner: `autoFocus`, re-focus input after every result, `enterKeyHint="go"`,
  `inputMode` default; failure ALSO renders an inline red result banner (not toast-only);
  duplicate banner unchanged; **Undo button** on success banner →
  `setAttendeeCheckin(order.id, false)`.
- Attendee fallback search under scan box (CollapsibleSection "Find by name"): client filter of
  fetchOrganizerAttendees (soft) with one-tap h-11 Check in buttons (reuses same flow).
- Recent check-ins: `RefreshControl` + relative times + poll 15s while visible + event filter;
  rows show source badge; count shown.
- Scanners: search keep; create → ResponsiveModal; delete → ResponsiveConfirm; status filter
  chips (online/offline); sort by last active.
- Move "Scanner App" + "How scanning works" cards into one `CollapsibleSection` ("Help & scanner
  app") collapsed by default.
- 44px targets; icon-only + button gets aria-label.

### 8. VendorPR.tsx — promoter hub
- **Section tabs** (Allocations / PR people / Links) — Tabs on desktop AND mobile; kills the
  3-table mega-scroll. KPI row stays above tabs.
- Allocations: event + PR `Select` filters (client-side ok), status chips, `SortMenu` (newest,
  owed, sold%); group rows by event with collapsible headers + per-event subtotals; CSV export
  ("Export (N)"); close-allocation `ResponsiveConfirm` stating how many tickets return to sale;
  record-sales keeps steppers; per-row busy states.
- PR people: **drilldown DetailSheet** on row tap — their allocations, links, owed total,
  contact (mailto), tags; edit tags/status inline (patchPrAccount); delete confirm explains
  holds are released.
- Links: show sold/quota `Bar` + expiry; create dialog gains expiry field; edit sheet for
  active/tags (patchPrLink); copy URL + code `CopyButton`; **WhatsApp share** button
  (`https://wa.me/?text=` with link + event name); delete confirm.
- Search per active tab (scoped, clear button); `RefreshControl` per tab; money via fmtMoney.
- All five dialogs → ResponsiveModal/Confirm; steppers/buttons ≥44px on mobile; stat values
  truncate-safe.

### 9. VendorAnalytics.tsx — the centerpiece
Data: keep `fetchAnalytics(range, eventId)` for totals/series/topEvents/repeatAttendees. ALSO
soft-fetch `fetchOrganizerOrders(eventId)` + `fetchOrganizerAttendees(eventId)` + events list,
and compute client-side insights filtered to the selected range client-side (orders have ISO
dates). Everything respects the two filters (range + event).
- **Overview tab**:
  - KPI row (`StatCard`): Revenue, Tickets, Unique attendees, Events (+deltas) — keep, restyle
    via kit with skeletons.
  - **Revenue & tickets chart**: recharts ComposedChart — Area (revenue, cream gradient) + Bar
    (tickets, rust 40%) over `series`; tooltip with fmtMoney; mobile height 220px.
  - Toggleable insight cards via `usePanelPrefs("analytics", …)` + `CustomizePanelButton`
    ("Customize insights"): defaults ON: `trend` chart, `topEvents` (ranked list + revenue),
    `ticketTypes` (sales by ticket type — horizontal bars from orders), `checkinRate` (per event:
    checked/total % from attendees), defaults OFF: `dayOfWeek` (revenue by weekday bars),
    `hourOfDay` (orders by hour — find peak selling hours), `aov` (average order value trend),
    `buyers` (new vs repeat buyers by email).
  - Each card: small CSV export icon; empty-state text when its soft-data is unavailable
    ("Needs order data — unavailable in demo").
- **Reports tab**: keep; dialogs → ResponsiveModal; humanize lastSent w/ fmtTimeAgo.
- **Insights tab** (repeat attendees): mobile card layout (table only ≥md); add spend fmtMoney;
  search box.
- `RefreshControl` (instant, no cooldown) + updated-ago (keep existing behavior, move to kit).
- Filters row: range chips (`FilterChips`: 7d/30d/90d/All) instead of select on mobile; event
  Select full-width on phones.
- Export CSV (header button) keeps full summary incl. computed sections that are ON.

### 10. VendorFinance.tsx
- Top: `StatCard` strip — Available balance, Gross (all time), Net, Pending withdrawals (sum of
  pending), PR commission owed (when >0, links to /vendor/pr). Skeletons on load.
- Request withdrawal: inline validation (amount >0, ≤ available, destination chosen — disable
  button + helper text instead of error toast); confirm via `ResponsiveConfirm` summarizing
  "$X to <dest>"; busy state stays.
- Destinations: cards with type icon; add/edit → ResponsiveModal; delete → ResponsiveConfirm
  (keep copy).
- History: status `FilterChips` w/ counts + `SortMenu` (date desc default, amount); mobile cards
  keep; cancel pending → ResponsiveConfirm; root approve/paid/reject keep in menu (h-11 trigger
  on mobile); relative dates fmtDate.
- `RefreshControl` + updated-ago; fmtMoney everywhere; statement export keep (shared downloadCsv).

### 11. VendorUsers.tsx
- Permission **templates** in add/edit dialogs: row of preset chips — "Door staff" (checkin edit,
  attendees view, rest none), "Box office" (orders+attendees edit, events view), "Marketing/PR"
  (pr edit, events+analytics view), "Finance" (finance edit, analytics+orders view), "Manager"
  (all view, events/orders/checkin edit), "Full access" (all edit), "View only" (all view) —
  clicking fills the grid (still editable).
- "Set all" row at top of perm grid (None / View / Edit buttons apply to all modules).
- User cards: permissions grid behind `CollapsibleSection` ("Access details") on mobile, visible
  on desktop; last login via fmtTimeAgo; copy-email button; count line ("4 team members").
- Dialogs → ResponsiveModal (perm grid scrolls inside sheet fine); remove → ResponsiveConfirm.
- Search keep + clear; loading skeleton cards; EmptyState w/ Add CTA (root only).

### 12. VendorSettings.tsx
- Section quick-nav: sticky chip row (anchors) on top for phones; smooth-scroll to section.
- Profile: dirty-state detection — Save disabled until changed, "Unsaved changes" hint; URL
  sanity check for website (prepend https:// if missing); after save keep "Saved Xs ago"
  (fmtTimeAgo, live label).
- Password dialog → ResponsiveModal: add show/hide toggles and inline match/length validation
  (disable submit until valid).
- 2FA confirm keep (ResponsiveConfirm). Notifications keep optimistic toggles (good) — add toast
  on success too? NO — silence is fine, keep as is.
- Add "Danger zone"? NO server support — skip. Keep page scope tight.
- Loading: skeleton sections instead of disabled-empty inputs.

### 13. VendorAuditLog.tsx
- Category `FilterChips` with counts (derived via categoryForAction) alongside user Select +
  search.
- **Mobile card layout** (<md): time (fmtTimeAgo) + user + description + category badge; table
  stays ≥md. Currently table-only — this is the page's main mobile fix.
- Date group headers (Today / Yesterday / older fmtDate) in both layouts.
- Client-side "Show more" pagination: render 50, button loads +50 (no scroll jank).
- CSV export of filtered rows; RefreshControl already half-exists — adopt kit version w/
  fmtTimeAgo label.

---

## Verification checklist for every page agent (self-check before finishing)

1. `npx tsc --noEmit` passes for your file (run it; fix your errors only).
2. No imports of files you were told not to edit-as-in-modify (importing is required, editing forbidden).
3. Every new mutation is permission-gated like neighbors.
4. Soft-fail on every secondary fetch; the page renders fully when those fail.
5. No countdown/cooldown; refresh instant; previous data dims, never blanks.
6. Mobile pass at 375px: no horizontal overflow, primary actions ≥44px, dialogs are sheets.
7. All original capabilities still present (do not drop features while restructuring).
