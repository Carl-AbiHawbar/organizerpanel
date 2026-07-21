# Run: wizard UX drawers + logic pass (2026-07-04 14:12)

## User prompt (verbatim)
@org-panel/ go over my event creation wizard please try to ease it up on users for example things that are not so so used can u make them a drawer witha toggle button so each step my feel smaller and someone could see the more options he needs and enable and configure them, just fix the whole logic, go over it and make sure it has logic, i know i built a special something it may have more or less than what other platorms like ticket master or stuff would have but i want you to consider yourself an ticket master engineer and go over the wizard logic and usefless and friendlineses

## Agents
| agent | mission | status |
|---|---|---|
| ux-classify | Ticketmaster-lens field classification (core vs advanced) per wizard step | done — structured result in workflow journal wf_65a35516-251 |
| logic-bugs | Hunt logic/validation/step-flow bugs | done INLINE by main thread (agent hit session limit) — see _final.md |
| drawer-safety | Error-inside-collapsed-drawer + CollapsibleSection API | done INLINE by main thread (agent hit session limit) — forceOpen prop chosen |
| verify-1..n | Adversarial review wf_f784a515-e13 (3 lenses) | done — 6 findings, all fixed round 2, see _final.md |

## Planned synthesis
Main thread (Fable) merges findings -> edits VendorCreateEvent.tsx (+VendorKit CollapsibleSection controlled/forceOpen if needed) -> lint/tsc -> verify workflow -> _final.md

## Known candidate fixes (from main-thread read, pre-agents)
- ticketSales-<id> issue filed under step "ticketing" but fields live on "tickets" step; no FieldErr rendered for it; runs even in seat-map mode while server lib checks wizard.tickets (=[] in seat-map) -> mismatch
- guestlist capacity/count issues push to "guestlist" step even when guestlistEnabled=false (step doesn't exist -> dead jump button, unfixable blocker)
- Drawer candidates: per-ticket advanced (visibility/sales window/min/password/desc/installments), capacity sales window, dateVenue address+country+map pin, media additional photos, pass-mode label/bundle customization
