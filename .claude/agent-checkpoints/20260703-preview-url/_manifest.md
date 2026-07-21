# Run: pre-publish storefront preview URL

## User prompt (verbatim)
give the ability to give a presigned temporary url after the create event wizard or when event is creted so that an organizer can see a demo of storefront of event before he publish if he wants  @org-panel/

## Goal
Organizer gets a temporary (presigned) shareable URL to preview the Tazaker-Elio storefront rendering of an event BEFORE it is published/approved. Storefront only serves public `events` (post admin-approval), so Elio must render from `organizer_events.wizard_json` gated by a temp token.

## Agents (understand phase)
- op-event-create — org-panel event create/read routes + how wizard_json is built • pending
- op-frontend-wizard — VendorCreateEvent finish screen + event mgmt UI where a Preview button goes • pending
- elio-event-read — Elio GET /events/:id response shape + how wizard_json→public event transform works (syncEventToPublic / admin buildEventWizardReview) • pending
- elio-frontend-detail — Elio buyer event-detail page routing + components (TicketDetails/MapDetails/EventDetailSections) + purchase entry points to disable in preview • pending
- token-secret-infra — existing token/secret patterns (org_ sessions, private-event codes, HMAC secrets, shared env) to pick presigned mechanism • pending

## Synthesis
-> _final.md before implementing.
