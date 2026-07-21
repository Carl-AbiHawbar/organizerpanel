{
  "summary": "The org-panel create-event wizard (VendorCreateEvent.tsx) has NO success/finish screen: its final step is the \"review\" step; on submit, submitForApproval() persists the event, calls organizerPublishFlow(id,\"submit\"), fires a toast, and immediately navigate(\"/vendor/events\") — the returned {status, publicUrl?} is discarded. A \"Preview on storefront\" CTA + copyable link most naturally belongs in a new post-submit success state (replacing the bare toast+redirect) and/or on the Review step's \"Ready to submit\" block. The event list (VendorEvents.tsx) and detail (VendorEventDetail.tsx) already have \"View public page\"/\"Share\"/\"Copy public link\" actions, but they are all gated on event.publicUrl which the backend only populates for LIVE events — so a preview button for any draft/pending event must construct a URL itself. The storefront base URL is already known to the frontend via src/lib/prUrl.ts (VITE_PUBLIC_SITE_ORIGIN, default https://stage009.tazaker.co) which builds `<origin>/events/<id>` links, and there is a ready-made CopyButton component in VendorKit.tsx to reuse. Auth is a Bearer token from localStorage.organizerToken attached by organizerFetch(); a single event is read via fetchOrganizerEvent(id) → GET /organizer/events/:id.",
  "files": [
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/pages/vendor/VendorCreateEvent.tsx",
      "role": "Create-event wizard (3298 lines). Ends with a toast + redirect, no finish screen — prime spot for a post-create Preview CTA.",
      "anchors": "component VendorCreateEvent starts ~L490 (useNavigate L490, useToast L496); persistEvent() L1298-1326 (returns event id); saveDraft() L1328-1351; submitForApproval() L1353-1381 (organizerPublishFlow L1371, toast L1372, navigate('/vendor/events') L1373); Review step render L2964-3205; 'Ready to submit for approval' L3200-3202; sticky footer nav L3237-3293; last-step Save Draft/Submit buttons L3256-3277"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/pages/vendor/VendorEvents.tsx",
      "role": "Event LIST/management page. Row actions where a per-event Preview button belongs.",
      "anchors": "copyPublicLink() L472-480 (clipboard+toast); exportCsv includes publicUrl L527; eventActions() L538-559: 'View public page' L548-553 (gated event.publicUrl), 'Copy public link' L554-559 (gated status==='live' && publicUrl); openRow L422-424 → /vendor/events/:id"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/pages/vendor/VendorEventDetail.tsx",
      "role": "Event DETAIL/management page. Header Share/Edit + More-actions dropdown where a Preview button belongs.",
      "anchors": "LinkRow w/ CopyButton L150-155; handleShare() L848-856 (copies ev.publicUrl else 'Event is not live yet'); header L1297-1372; Share button L1317; Edit link L1319-1321; primary status action L1323-1337; More-actions dropdown L1340-1369 with 'View public page' L1348-1352 (gated ev.publicUrl)"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/services/organizerApi.ts",
      "role": "Main organizer API service: auth-token attach, single-event read, publish flow.",
      "anchors": "organizerFetch() L27-57 (Bearer token L38, 401 retry L42-47); OrganizerEventRow.publicUrl?:string L114; OrganizerEventDetail L147-154; fetchOrganizerEvent(id)=GET /organizer/events/:id L156-161; createOrganizerEvent L163-165; updateOrganizerEvent L277; organizerPublishFlow()→{status,publicUrl?} L306-316"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/lib/prUrl.ts",
      "role": "ALREADY KNOWS the storefront base URL and builds `<origin>/events/<id>` links — reuse this for the Preview link.",
      "anchors": "PUBLIC_SITE_ORIGIN = VITE_PUBLIC_SITE_ORIGIN ?? 'https://stage009.tazaker.co' L1-4; buildPrEventUrl() builds `${PUBLIC_SITE_ORIGIN}/events/${eventId}?pr=...` L16-28"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/config/api.ts",
      "role": "API base URL config.",
      "anchors": "API_BASE_URL from VITE_API_BASE_URL; dev default http://localhost:3002, prod '' (nginx /api) L6-11"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/services/api.ts",
      "role": "Generic apiRequest + organizer token storage helpers.",
      "anchors": "apiRequest() attaches Authorization Bearer L16-56 (L27); getOrganizerToken() reads localStorage.organizerToken L60-63; setOrganizerToken L65-71"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/components/vendor/VendorKit.tsx",
      "role": "Reusable CopyButton component (clipboard + toast + Check animation) for a copyable preview link.",
      "anchors": "CopyButton({text,label,toastTitle,className,children}) L867-908; writeText+toast L887-889"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/config/organizerDemo.ts",
      "role": "Demo-mode + external auth URL config (NOT the storefront). shouldUseDemoBackend gates all API calls to client demo.",
      "anchors": "ORGANIZER_AUTH_URL = VITE_ORGANIZER_AUTH_URL ?? 'https://stage009.tazaker.co/organizer/auth' L21-22; shouldUseDemoBackend() L47-52"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/config/organizerPanel.ts",
      "role": "Organizer PANEL origin config (distinct from storefront).",
      "anchors": "CONFIGURED_PANEL_URL = VITE_ORGANIZER_PANEL_URL ?? 'https://organizer.tazaker.co' L87-91; getOrganizerPanelUrl() L95-97"
    },
    {
      "path": "/home/ubuntu/root-elio/org-panel/src/services/organizerDemoBackend.ts",
      "role": "Client-only demo backend; shows how publicUrl is (only) minted on publish.",
      "anchors": "demoOrganizerPublishFlow returns {status:'live', publicUrl:`https://tazaker.co/events/${id}`} L949; PR link urls L2405,L2534"
    }
  ],
  "findings": [
    "Q1 WIZARD END: VendorCreateEvent.tsx has NO dedicated success/finish screen. The last wizard step is the 'review' step (rendered L2964-3205 when current.key==='review'), which shows ReviewCard summaries and a publish-blockers list ending in 'Ready to submit for approval' (L3200-3202).",
    "Q1 SUBMIT FLOW: submitForApproval() (L1353-1381) validates blockers, calls persistEvent() (L1370, returns the event id), then `await organizerPublishFlow(id,'submit')` (L1371), then toast({title:'Submitted for approval',...}) (L1372) and immediately navigate('/vendor/events') (L1373). So after creation the user is REDIRECTED to the events list with only a toast — no modal, no success page. saveDraft() (L1328-1351) instead stays on the wizard (navigates to ?edit=<id> in place so autosave takes over) and toasts 'Draft saved'.",
    "Q1 CTA PLACEMENT: organizerPublishFlow returns {status:string; publicUrl?:string} (organizerApi L306-316) but submitForApproval DISCARDS it. The most natural place for a 'Preview on storefront' CTA + copyable link is a NEW post-submit success state that replaces the bare toast+redirect at L1372-1373 (e.g. a Dialog/modal built from the id at L1370 + storefront origin). Secondary spots: the last-step footer buttons block (L3256-3277, next to 'Save Draft'/'Submit for Approval') and the Review step's 'Ready to submit' block (L3200-3202) for a 'Preview before submitting' link.",
    "Q2 LIST PAGE: src/pages/vendor/VendorEvents.tsx. Per-event actions are defined once in eventActions() (L538-559) feeding both the ⋮ menu and press-hold menu. It already contains 'View public page' (L548-553, gated on event.publicUrl, window.open) and 'Copy public link' (L554-559, gated on event.status==='live' && event.publicUrl, calls copyPublicLink L472-480). A status-agnostic 'Preview' action belongs here.",
    "Q2 DETAIL PAGE: src/pages/vendor/VendorEventDetail.tsx. Header (L1297-1372) has a 'Share' button (L1317 → handleShare L848-856) and a More-actions dropdown 'View public page' item (L1348-1352). A per-event 'Preview' button belongs in the header row (L1315-1371) next to Share/Edit.",
    "Q2 KEY GAP: publicUrl only exists for LIVE events. handleShare (L848-856) explicitly toasts 'Event is not live yet — Publish it first to get a public link' when ev.publicUrl is absent; the demo backend only mints publicUrl inside demoOrganizerPublishFlow (organizerDemoBackend L949) and NOT in demoFetchOrganizerEvent(s). Therefore a Preview button for any DRAFT/PENDING event cannot rely on publicUrl and must construct the URL itself from the storefront origin.",
    "Q3 API/AUTH: All organizer calls go through organizerFetch<T>(path,init) (organizerApi L27-57): it reads the token via getOrganizerToken() (localStorage 'organizerToken', services/api.ts L60-63) and sets header `Authorization: Bearer ${token}` (L38); on 401 it retries once via ensureOrganizerSession(true) (L42-47). URL = `${API_BASE_URL}${path}`. Demo mode (shouldUseDemoBackend()) short-circuits to the client-only organizerDemoBackend. A separate generic apiRequest() (services/api.ts L16-56) is used for pre-auth/login and also attaches Bearer when a token arg is passed.",
    "Q3 BASE URL: src/config/api.ts → API_BASE_URL from import.meta.env.VITE_API_BASE_URL; dev default 'http://localhost:3002', prod '' (empty; .env.production sets VITE_API_BASE_URL=/api behind nginx).",
    "Q3 SINGLE EVENT READ: fetchOrganizerEvent(id) (organizerApi L156-161) → GET /organizer/events/:id → OrganizerEventDetail (extends OrganizerEventRow; fields include publicUrl?:string L114, ticketTypes, status, viewerRole/viewerPermissions). Demo path: demoFetchOrganizerEvent(id).",
    "Q4 STOREFRONT BASE URL — ALREADY AVAILABLE: src/lib/prUrl.ts defines PUBLIC_SITE_ORIGIN = import.meta.env.VITE_PUBLIC_SITE_ORIGIN ?? 'https://stage009.tazaker.co' (L1-4) and buildPrEventUrl() builds `${PUBLIC_SITE_ORIGIN}/events/${eventId}?pr=...` (L16-28). This is the exact storefront event-URL pattern (`<origin>/events/<id>`) to reuse for a Preview link. VITE_PUBLIC_SITE_ORIGIN is the storefront (Elio) origin and is DISTINCT from the organizer-panel origin (organizerPanel.ts VITE_ORGANIZER_PANEL_URL default https://organizer.tazaker.co) and the organizer-auth origin (organizerDemo.ts VITE_ORGANIZER_AUTH_URL default https://stage009.tazaker.co/organizer/auth).",
    "Q4 NOTE: VITE_PUBLIC_SITE_ORIGIN is NOT documented in .env.example (only VITE_API_BASE_URL is). Other hardcoded stage009.tazaker.co fallbacks exist in OrganizerLogin.tsx (BECOME_ORGANIZER_URL L32), organizerDemo.ts (L22), organizerBrand.ts (logo L19). Recommendation: reuse/extend prUrl.ts (e.g. add buildStorefrontEventUrl(id,{preview}) beside buildPrEventUrl) rather than introducing a new env var.",
    "Q5 COPY/SHARE PATTERNS TO REUSE: (a) CopyButton component in src/components/vendor/VendorKit.tsx (L867-908), props {text,label?,toastTitle?,className?,children?}, does navigator.clipboard.writeText + toast + 1.5s Check swap — ideal for a copyable preview link. (b) Inline copy handlers: copyText in VendorPR.tsx (L518-522), copyPublicLink in VendorEvents (L472-480), handleShare in VendorEventDetail (L848-856). (c) LinkRow in VendorEventDetail (L150-155) pairs a URL display with CopyButton(toastTitle='Link copied'). (d) PR share links: buildPrEventUrl (prUrl.ts) rendered with CopyButton in VendorPR.tsx (imports L40; CopyButton usages L1722,L1768,L1777).",
    "Q5 TOASTS/MODALS TO REUSE: toasts via useToast from '@/hooks/use-toast' → toast({title,description,variant}) used throughout. For a post-create success MODAL, existing dialog primitives are used in VendorEvents.tsx (confirm dialogs bulkConfirm L1078, deleteTarget L1100, VenueManagerDialog L1128) and VendorEventDetail.tsx (DetailSheet drawer + archiveOpen/deleteOpen confirm dialogs). A success dialog showing the preview URL + CopyButton would match existing patterns."
  ],
  "openQuestions": [
    "Does the org-panel backend (real, non-demo) return a usable preview URL for DRAFT/PENDING events, or must the frontend construct `<VITE_PUBLIC_SITE_ORIGIN>/events/<id>` itself? Currently publicUrl is only populated for LIVE events, and the Elio storefront may not render an unapproved event without a preview token/auth — this needs confirming on the Elio side.",
    "Should the preview link carry a preview/auth token (e.g. ?preview=<token>) so organizers can view an unpublished event, and does org-panel have any endpoint that mints such a token? Not found in org-panel frontend.",
    "Should VITE_PUBLIC_SITE_ORIGIN be added to .env.example (it is currently undocumented) if the preview feature reuses prUrl.ts's storefront origin?",
    "DELIVERABLE NOTE: I run in read-only mode with no write/edit tool, so the requested checkpoint file /home/ubuntu/root-elio/org-panel/.claude/agent-checkpoints/20260703-preview-url/op-frontend-wizard.md could NOT be created; all findings are returned in this structured output instead."
  ]
}