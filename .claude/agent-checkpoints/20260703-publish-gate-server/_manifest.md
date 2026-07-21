# Run: server-side publish gate (org-panel event creation)

**User prompt (verbatim):** "@org-panel/ go after the organizer logic when creating event while doing so and after saving or stuff like before creating and after and while, the draft and the required attention needed logic if something was missfilled, please from begin somethings can be not set but cannot publish if not set"

**Interpretation:** Draft may be incomplete (only title needed to save). But PUBLISH/SUBMIT must be blocked when required fields are unset. Client already enforces this via `blockers` in VendorCreateEvent.tsx. **Gap:** the authoritative server gate (`publish-flow` + `bulk` submit) only checks `hasSellableInventory` — so submitting from the events LIST (row/bulk "Submit for approval") bypasses the wizard and lets an incomplete event reach `pending` → admin approves → live & broken for buyers (missing flyers/venue/dates).

**Fix plan:** add server-side `eventPublishBlockers(wizard)` mirroring the client hard blockers; call it in both submit entry points (real + demo backend). Draft/save stays lenient. Maintenance-mode: no UX/redesign, smallest faithful change.

## Agents (Workflow wf_cefbddbb-91a — auto-persists/resumes)
- client-rules • extract client publish-blocker rules + wizard JSON shape • DONE
- server-entrypoints • enumerate all server submit->pending paths + current gate + demo • DONE
- read-side-impact • admin re-validate? + buyer breakage if incomplete goes live • DONE (admin re-validates NOTHING; buyer sees Jan-01-1970 + buyable)
- synthesize-validator • final server validator spec + edge cases + call sites • DONE

## Synthesis
- DONE — see `_final.md`. Validator built + wired at all 3 server + 3 demo pending-transitions; 13-case test passes.

## Key file coords (already scouted)
- Client blockers: src/pages/vendor/VendorCreateEvent.tsx L1015-1218; buildWizard L967-991
- Server submit: server/src/organizerRoutes.js publish-flow L3131-3167 (gate L3138), bulk L2802-2825 (gate L2817), live-edit->pending L3000-3070
- Helpers: hasSellableInventory L810, sellableWizardTickets L780, wizardTickets, enforceGuestlistLimits L751, parseWizard L728
- List bypass: src/pages/vendor/VendorEvents.tsx row submit L589/L642, bulk L782
- Demo: src/services/organizerDemoBackend.ts submit L857, demoOrganizerPublishFlow L913
