import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Bar, CollapsibleSection } from "@/components/vendor/VendorKit";
import { useLanguage } from "@/contexts/LanguageContext";
import { fmtDateTime, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  createOrganizerEvent,
  fetchOrganizerEvent,
  organizerPublishFlow,
  updateOrganizerEvent,
  uploadMedia,
  type EventTicketTypeStat,
} from "@/services/organizerApi";
import { useVenues } from "@/contexts/VenuesContext";
import { VenueManagerDialog } from "@/components/vendor/VenueManager";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  parseGuestList,
  dedupeAgainst,
  guestTypeLabel,
  guestTypeBadgeClass,
  GUEST_TYPE_SUGGESTIONS,
  summarizeGuestTypes,
  type GuestEntry,
} from "@/lib/guestList";
import { readGuestFile } from "@/lib/xlsxReader";
import {
  AlertTriangle,
  ArrowLeft,
  Armchair,
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  Download,
  ImagePlus,
  Link2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

type StepKey =
  | "basics"
  | "dateVenue"
  | "capacity"
  | "ticketing"
  | "tickets"
  | "seatMap"
  | "guestlist"
  | "pr"
  | "media"
  | "review";

const STEP_LABELS: Record<StepKey, string> = {
  basics: "Basics",
  dateVenue: "Date & Venue",
  capacity: "Capacity & Rules",
  ticketing: "Ticketing Setup",
  tickets: "Tickets",
  seatMap: "Seat Map",
  guestlist: "Guestlist",
  pr: "PR & Advanced",
  media: "Media",
  review: "Review",
};

interface StepIssue {
  step: StepKey;
  field: string;
  message: string;
}

/**
 * Pay-in-installments config (additive wizard key). Lives per ticket type
 * (`tickets[i].installments`) and event-level for seated/table plans
 * (`wizard.seatInstallments`). The server's sanitizeInstallmentConfig clamps these
 * and treats `enabled:false` as "not offered", so toggling off keeps the numbers.
 */
interface InstallmentCfg {
  enabled: boolean;
  depositPct: number;
  count: number;
  cadenceDays: number;
  graceDays: number;
}

const INSTALLMENT_CFG_DEFAULT: InstallmentCfg = { enabled: true, depositPct: 25, count: 3, cadenceDays: 30, graceDays: 5 };

interface TicketType {
  id: string;
  name: string;
  price: number;
  capacity: number;
  description: string;
  visibility: "public" | "hidden" | "password";
  salesStart: string;
  salesEnd: string;
  copiedFrom?: string;
  /** Additive — required by the public site to unlock password-protected tickets. */
  password?: string;
  /** Additive — optional minimum quantity per order. */
  minPerOrder?: number;
  /** Additive — pay-in-installments offer for this ticket type. */
  installments?: InstallmentCfg;
}

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function validateMediaFile(f: File): string | null {
  if (!ALLOWED_MEDIA_TYPES.includes(f.type)) return `${f.name}: unsupported type (png, jpg, webp or gif only)`;
  if (f.size > MAX_MEDIA_BYTES) return `${f.name}: larger than 8 MB`;
  return null;
}

const errCls = (msg: string | null | undefined) =>
  msg ? "border-[#AA2C1F] focus-visible:ring-[#AA2C1F]/30" : "";

function FieldErr({ msg }: { msg: string | null | undefined }) {
  if (!msg) return null;
  return <p className="text-xs text-[#AA2C1F] mt-1">{msg}</p>;
}

type EditionState = "pending" | "updated" | null;

/**
 * New-edition cue next to a carried-over field: an amber "?" Review chip until the
 * organizer changes it, then a green "Updated" confirmation. Renders nothing outside
 * new-edition mode (state === null), so it's safe to drop beside any label.
 */
function EditionFlag({ state }: { state: EditionState }) {
  if (state === null) return null;
  if (state === "updated") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
        <Check className="h-3 w-3" /> Updated
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300"
      title="Carried over from the last edition — update it for this run."
    >
      <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-amber-400 text-[9px] font-bold leading-none text-black">?</span>
      Review
    </span>
  );
}

/** Review-step summary card with an Edit jump link back to its step. */
function ReviewCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-xs text-muted-foreground">{title}</p>
        <button type="button" onClick={onEdit} className="text-xs text-primary hover:underline min-h-[1.5rem]">
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}

/**
 * Pay-in-installments toggle + knobs. Drops into the per-ticket editor and the
 * event-level seated/tables block; writes an additive `installments` config that the
 * server clamps. Off keeps the numbers (enabled:false) so re-enabling is one tap.
 */
function InstallmentConfigEditor({ value, onChange }: { value?: InstallmentCfg; onChange: (v: InstallmentCfg) => void }) {
  const { t } = useLanguage();
  const enabled = Boolean(value?.enabled);
  const get = (k: keyof InstallmentCfg) => (value?.[k] ?? INSTALLMENT_CFG_DEFAULT[k]) as number;
  const set = (patch: Partial<InstallmentCfg>) =>
    onChange({ ...INSTALLMENT_CFG_DEFAULT, ...value, enabled, ...patch });
  const num = (label: string, key: "depositPct" | "count" | "cadenceDays" | "graceDays", min: number, max: number) => (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        value={get(key)}
        onChange={(e) => set({ [key]: Math.min(max, Math.max(min, parseInt(e.target.value) || min)) })}
        className="h-10"
      />
    </div>
  );
  return (
    <div className="rounded-lg border border-[#AA2C1F]/25 bg-[#3A0D0A]/15 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F6F6D6] flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-[#E5B8A0]" /> {t("installments.title")}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{t("installments.createDesc")}</p>
        </div>
        <Switch checked={enabled} onCheckedChange={(v) => set({ enabled: v })} aria-label={t("installments.title")} />
      </div>
      {enabled ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            {num(t("installments.depositPct"), "depositPct", 5, 95)}
            {num(t("installments.count"), "count", 1, 12)}
            {num(t("installments.cadence"), "cadenceDays", 1, 90)}
            {num(t("installments.grace"), "graceDays", 0, 30)}
          </div>
          <p className="text-xs text-[#9C9C78] mt-2">{t("installments.availabilityNote")}</p>
        </>
      ) : null}
    </div>
  );
}

export default function VendorCreateEvent() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  // Arrived here via "Create linked edition": reframe the wizard as a fresh edition and flag
  // the carried-over fields (name, dates) that change each run.
  const newEdition = searchParams.get("newEdition") === "1";
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState<{ done: number; total: number } | null>(null);
  const { venues, createVenue } = useVenues();
  const [venuesDialogOpen, setVenuesDialogOpen] = useState(false);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const guestCsvRef = useRef<HTMLInputElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);

  // Step 1 - Basics
  const [basics, setBasics] = useState({ title: "", category: "", description: "", coverImage: "" });
  // Step 2 - Date & Venue
  const [dateVenue, setDateVenue] = useState({ startDate: "", startTime: "", endDate: "", endTime: "", venue: "", address: "", lat: "", lng: "" });
  // Step 3 - Capacity
  const [capacity, setCapacity] = useState({ overall: 500, maxPerOrder: 10, maxPerUser: 10, limitPerType: 0, salesWindowStart: "", salesWindowEnd: "" });
  // Step 4 - Ticketing mode
  const [ticketingMode, setTicketingMode] = useState<"normal" | "seat-map" | "both">("normal");
  const [passMode, setPassMode] = useState(false);
  const [tablesEnabled, setTablesEnabled] = useState(false);
  const [guestlistEnabled, setGuestlistEnabled] = useState(false);
  // Event-level pay-in-installments for seated/table plans (server reads wizard.seatInstallments).
  const [seatInstallments, setSeatInstallments] = useState<InstallmentCfg | undefined>(undefined);
  // Step 5 - Tickets
  const [tickets, setTickets] = useState<TicketType[]>([
    { id: "1", name: "General Admission", price: 50, capacity: 200, description: "", visibility: "public", salesStart: "", salesEnd: "" },
  ]);
  const [openTickets, setOpenTickets] = useState<string[]>(["1"]);
  // Step 7 - Guestlist
  const [guestlist, setGuestlist] = useState<GuestEntry[]>([]);
  const [guestlistMax, setGuestlistMax] = useState<string>("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestType, setGuestType] = useState("normal");
  const [bulkText, setBulkText] = useState("");
  const [importing, setImporting] = useState(false);
  // Step 8 - PR
  const [prLinks, setPrLinks] = useState<{ name: string; commission: number }[]>([]);
  const [fullPassOnly, setFullPassOnly] = useState(false);
  // Step 9 - Media
  const [media, setMedia] = useState<{ gallery: string[]; promoVideo: string }>({ gallery: [], promoVideo: "" });

  // Edit-mode server snapshot (status, rejection note, sold/holds per ticket type)
  const [serverEvent, setServerEvent] = useState<{ status: string; rejectionNote?: string; ticketTypes: EventTicketTypeStat[] } | null>(null);

  // Save lifecycle: "Saved Xm ago" / "Saving…" / "Unsaved changes"
  const [lastSavedJson, setLastSavedJson] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const hydratedIdRef = useRef<string | null>(null);
  const baselinePendingRef = useRef(false);
  // Carried-over values captured at hydration; a new-edition field is "pending" until it differs.
  const editionBaselineRef = useRef<{ title: string; startDate: string; startTime: string; endDate: string; endTime: string } | null>(null);

  // Validation visibility: steps the user has left (or all, after a submit attempt)
  const [visited, setVisited] = useState<Set<StepKey>>(() => new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);

  /* ───────────── Dynamic steps + URL-synced navigation ───────────── */

  const steps = useMemo(() => {
    const list: { key: StepKey; label: string }[] = [
      { key: "basics", label: STEP_LABELS.basics },
      { key: "dateVenue", label: STEP_LABELS.dateVenue },
      { key: "capacity", label: STEP_LABELS.capacity },
      { key: "ticketing", label: STEP_LABELS.ticketing },
    ];
    // Only the steps for the chosen mode exist: normal → Tickets, seat-map → Seat Map, both → both.
    if (ticketingMode !== "seat-map") list.push({ key: "tickets", label: STEP_LABELS.tickets });
    if (ticketingMode !== "normal") list.push({ key: "seatMap", label: STEP_LABELS.seatMap });
    if (guestlistEnabled) list.push({ key: "guestlist", label: STEP_LABELS.guestlist });
    list.push({ key: "pr", label: STEP_LABELS.pr }, { key: "media", label: STEP_LABELS.media }, { key: "review", label: STEP_LABELS.review });
    return list;
  }, [ticketingMode, guestlistEnabled]);

  // The `step` param is a step KEY (e.g. "tickets"), so deep-links survive the dynamic
  // step order (seat-map-only events have no Tickets step) and mode toggles re-resolve to
  // the same step. A bare number is still accepted for backwards-compatible links.
  const stepParam = searchParams.get("step") || "";
  const byKey = steps.findIndex((s) => s.key === stepParam);
  const byIndex = /^\d+$/.test(stepParam) ? parseInt(stepParam, 10) : -1;
  const resolvedIndex = byKey >= 0 ? byKey : byIndex;
  const currentIndex = Math.min(Math.max(resolvedIndex >= 0 ? resolvedIndex : 0, 0), steps.length - 1);
  const current = steps[currentIndex];

  // pushState on navigation so browser Back steps back through the wizard.
  const goToIndex = (i: number) => {
    const target = Math.min(Math.max(i, 0), steps.length - 1);
    if (target === currentIndex) return;
    setVisited((prev) => new Set(prev).add(current.key));
    const next = new URLSearchParams(searchParams);
    next.set("step", steps[target].key);
    setSearchParams(next);
  };
  const goToKey = (key: StepKey) => {
    const i = steps.findIndex((s) => s.key === key);
    if (i >= 0) goToIndex(i);
  };
  const nextStep = () => goToIndex(currentIndex + 1);
  const prevStep = () => goToIndex(currentIndex - 1);

  // Each step starts at the top — no landing mid-form after a long previous step.
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [currentIndex]);

  // Keep the active pill in view on phones.
  useEffect(() => {
    const el = pillsRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [currentIndex, steps]);

  /* ───────────── Tickets helpers ───────────── */

  const addTicket = () => {
    const id = Date.now().toString();
    setTickets([...tickets, { id, name: "", price: 0, capacity: 50, description: "", visibility: "public", salesStart: "", salesEnd: "" }]);
    setOpenTickets((prev) => [...prev, id]);
  };

  const duplicateTicket = (t: TicketType) => {
    const id = Date.now().toString();
    setTickets([...tickets, { ...t, id, name: `${t.name} (Copy)`, copiedFrom: t.name }]);
    setOpenTickets((prev) => [...prev, id]);
  };

  const removeTicket = (id: string) => {
    if (tickets.length > 1) setTickets(tickets.filter((t) => t.id !== id));
  };

  const updateTicket = (id: string, field: keyof TicketType, value: string | number | undefined) => {
    setTickets(tickets.map((t) => (t.id === id ? { ...t, [field]: value } : t)));
  };

  const statFor = (t: TicketType): EventTicketTypeStat | undefined => {
    const stats = serverEvent?.ticketTypes;
    if (!stats?.length) return undefined;
    return (
      stats.find((s) => s.id === t.id) ??
      stats.find((s) => s.name && t.name && s.name.trim().toLowerCase() === t.name.trim().toLowerCase())
    );
  };

  /* ───────────── Edit-mode hydration ───────────── */

  useEffect(() => {
    if (!editId) return;
    if (hydratedIdRef.current === editId) return;
    let cancelled = false;
    (async () => {
      try {
        const ev = await fetchOrganizerEvent(editId);
        if (cancelled) return;
        hydratedIdRef.current = editId;
        const w = (ev.wizard || {}) as Record<string, unknown>;
        // Snapshot the fields a new edition should refresh, so EditionFlag can tell touched from carried-over.
        const wb = (w.basics && typeof w.basics === "object" ? w.basics : {}) as Partial<typeof basics>;
        const wdv = (w.dateVenue && typeof w.dateVenue === "object" ? w.dateVenue : {}) as Partial<typeof dateVenue>;
        editionBaselineRef.current = {
          title: wb.title ?? "",
          startDate: wdv.startDate ?? "",
          startTime: wdv.startTime ?? "",
          endDate: wdv.endDate ?? "",
          endTime: wdv.endTime ?? "",
        };
        if (w.basics && typeof w.basics === "object") setBasics((prev) => ({ ...prev, ...(w.basics as typeof basics) }));
        if (w.dateVenue && typeof w.dateVenue === "object") setDateVenue((prev) => ({ ...prev, ...(w.dateVenue as typeof dateVenue) }));
        if (w.capacity && typeof w.capacity === "object") setCapacity((prev) => ({ ...prev, ...(w.capacity as typeof capacity) }));
        if (w.ticketingMode === "seat-map" || w.ticketingMode === "normal" || w.ticketingMode === "both") setTicketingMode(w.ticketingMode);
        if (typeof w.passMode === "boolean") setPassMode(w.passMode);
        if (typeof w.tablesEnabled === "boolean") setTablesEnabled(w.tablesEnabled);
        if (typeof w.guestlistEnabled === "boolean") setGuestlistEnabled(w.guestlistEnabled);
        if (w.seatInstallments && typeof w.seatInstallments === "object") setSeatInstallments(w.seatInstallments as InstallmentCfg);
        if (Array.isArray(w.tickets)) {
          const loaded = w.tickets as TicketType[];
          setTickets(loaded);
          setOpenTickets(loaded.length ? [loaded[0].id] : []);
        }
        if (Array.isArray(w.guestlist)) {
          // Older drafts stored only { name, email } — backfill type as "normal".
          setGuestlist(
            (w.guestlist as GuestEntry[]).map((g) => ({
              name: String(g.name || "").trim(),
              email: g.email?.trim() || undefined,
              type: g.type ? String(g.type) : "normal",
            }))
          );
        }
        if (Array.isArray(w.prLinks)) setPrLinks(w.prLinks as { name: string; commission: number }[]);
        if (typeof w.fullPassOnly === "boolean") setFullPassOnly(w.fullPassOnly);
        if (w.guestlistMax != null) setGuestlistMax(String(w.guestlistMax));
        if (w.media && typeof w.media === "object") {
          const m = w.media as { gallery?: string[]; promoVideo?: string };
          setMedia({ gallery: Array.isArray(m.gallery) ? m.gallery : [], promoVideo: String(m.promoVideo || "") });
        }
        setServerEvent({ status: ev.status, rejectionNote: ev.rejectionNote, ticketTypes: ev.ticketTypes ?? [] });
        if (ev.lastUpdated) setLastSavedAt(new Date(ev.lastUpdated));
        // Existing event: every step has data — surface validation everywhere.
        setVisited(new Set(Object.keys(STEP_LABELS) as StepKey[]));
        baselinePendingRef.current = true;
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Failed to load event", variant: "destructive" });
      }
    })();
    return () => { cancelled = true; };
  }, [editId, toast]);

  /* ───────────── Wizard blob (additive keys only — server + public site read this) ───────────── */

  const buildWizard = () => ({
    basics,
    dateVenue,
    capacity,
    ticketingMode,
    passMode,
    tablesEnabled,
    guestlistEnabled,
    tickets,
    seatInstallments,
    guestlist,
    guestlistMax: guestlistMax ? Number(guestlistMax) : undefined,
    prLinks,
    fullPassOnly,
    media,
  });
  const buildWizardRef = useRef(buildWizard);
  buildWizardRef.current = buildWizard;

  const wizardJson = JSON.stringify(buildWizard());
  const initialJsonRef = useRef<string | null>(null);
  if (initialJsonRef.current === null) initialJsonRef.current = wizardJson;
  const dirty = lastSavedJson !== null ? wizardJson !== lastSavedJson : wizardJson !== initialJsonRef.current;

  // After edit-mode hydration settles, the freshly loaded state IS the saved state.
  // Deliberately no dep array: hydration always commits a render (setServerEvent/setVisited
  // run unconditionally) but wizardJson may be UNCHANGED (empty stored wizard) — keying on
  // [wizardJson] would consume the flag on a later, user-edited render and mark unsaved
  // input as saved.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally dep-less: runs on every render but is gated by the one-shot baselinePendingRef flag (see comment above).
  useEffect(() => {
    if (baselinePendingRef.current) {
      baselinePendingRef.current = false;
      setLastSavedJson(wizardJson);
    }
  });

  /* ───────────── Validation ───────────── */

  const issues = useMemo<StepIssue[]>(() => {
    const out: StepIssue[] = [];
    if (!basics.title.trim()) out.push({ step: "basics", field: "title", message: "Event title is required" });
    if (!dateVenue.startDate) out.push({ step: "dateVenue", field: "startDate", message: "Start date is required" });
    if (!dateVenue.startTime) out.push({ step: "dateVenue", field: "startTime", message: "Start time is required" });
    if (!dateVenue.venue.trim()) out.push({ step: "dateVenue", field: "venue", message: "Venue is required" });
    const start = dateVenue.startDate ? new Date(`${dateVenue.startDate}T${dateVenue.startTime || "00:00"}`) : null;
    const end = dateVenue.endDate ? new Date(`${dateVenue.endDate}T${dateVenue.endTime || dateVenue.startTime || "23:59"}`) : null;
    const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
    const validEnd = end && !Number.isNaN(end.getTime()) ? end : null;
    if (validStart && validEnd && validEnd.getTime() <= validStart.getTime()) {
      // Flag both end inputs — the end DATE and TIME together define the end moment.
      out.push({ step: "dateVenue", field: "endDate", message: "Event end must be after the start" });
      out.push({ step: "dateVenue", field: "endTime", message: "Event end must be after the start" });
    }
    if (!(capacity.overall > 0)) out.push({ step: "capacity", field: "overall", message: "Overall capacity must be at least 1" });
    if (capacity.salesWindowStart && capacity.salesWindowEnd) {
      const so = new Date(capacity.salesWindowStart);
      const sc = new Date(capacity.salesWindowEnd);
      if (!Number.isNaN(so.getTime()) && !Number.isNaN(sc.getTime()) && sc.getTime() <= so.getTime()) {
        out.push({ step: "capacity", field: "salesWindowEnd", message: "Sales close must be after sales open" });
      }
    }
    const eventEnd = validEnd ?? validStart;
    if (capacity.salesWindowEnd && eventEnd) {
      const sc = new Date(capacity.salesWindowEnd);
      if (!Number.isNaN(sc.getTime()) && sc.getTime() > eventEnd.getTime()) {
        out.push({ step: "capacity", field: "salesWindowEnd", message: "Sales window must close by the time the event ends" });
      }
    }
    // Seat-map-only events have no Tickets step — ticket issues would point at a step
    // that isn't in the wizard, so they don't apply.
    if (ticketingMode !== "seat-map") {
      tickets.forEach((t, i) => {
        const label = t.name.trim() || `Ticket ${i + 1}`;
        if (!t.name.trim()) out.push({ step: "tickets", field: `t-${t.id}-name`, message: `Ticket ${i + 1}: name is required` });
        if (!(Number(t.price) >= 0)) out.push({ step: "tickets", field: `t-${t.id}-price`, message: `${label}: price can't be negative` });
        if (!(t.capacity > 0)) out.push({ step: "tickets", field: `t-${t.id}-capacity`, message: `${label}: capacity must be at least 1` });
        if (t.visibility === "password" && !(t.password || "").trim()) {
          out.push({ step: "tickets", field: `t-${t.id}-password`, message: `${label}: password is required for password-protected tickets` });
        }
        if (t.minPerOrder != null && (t.minPerOrder < 1 || (capacity.maxPerOrder > 0 && t.minPerOrder > capacity.maxPerOrder))) {
          out.push({ step: "tickets", field: `t-${t.id}-minPerOrder`, message: `${label}: min per order must be between 1 and ${capacity.maxPerOrder}` });
        }
      });
      // Total ticket allocation must fit within the overall capacity (UI already flags
      // "Over by N" — block submit instead of only warning).
      const ticketCapSum = tickets.reduce((s, t) => s + (t.capacity || 0), 0);
      if (capacity.overall > 0 && ticketCapSum > capacity.overall) {
        out.push({
          step: "tickets",
          field: "ticketCapTotal",
          message: `Ticket capacities total ${ticketCapSum}, over the overall capacity of ${capacity.overall}`,
        });
      }
    }
    prLinks.forEach((p, i) => {
      if (p.commission < 0 || p.commission > 100) {
        out.push({ step: "pr", field: `pr-${i}-commission`, message: `PR row ${i + 1}: commission must be between 0 and 100` });
      }
    });
    return out;
  }, [basics.title, dateVenue, capacity, tickets, prLinks, ticketingMode]);

  const stepSeen = (key: StepKey) => submitAttempted || visited.has(key);
  const fieldError = (stepKey: StepKey, field: string): string | null => {
    if (!stepSeen(stepKey)) return null;
    return issues.find((i) => i.step === stepKey && i.field === field)?.message ?? null;
  };

  // Some validations flag more than one field with the same message (e.g. end date + time).
  // Dedupe by message for the human-facing checklist + counts so it reads cleanly.
  const blockers = useMemo(() => {
    const seen = new Set<string>();
    return issues.filter((i) => (seen.has(i.message) ? false : (seen.add(i.message), true)));
  }, [issues]);

  /* ───────────── New-edition review cues ───────────── */

  // A carried-over field is "pending" until its value differs from what the edition inherited.
  // Empty baselines (nothing to carry over) get no flag, so we never nag about blanks.
  type EditionField = "title" | "startDate" | "startTime" | "endDate" | "endTime";
  const editionState = (field: EditionField): EditionState => {
    if (!newEdition) return null;
    const base = editionBaselineRef.current?.[field];
    if (!base) return null;
    const cur = field === "title" ? basics.title : dateVenue[field];
    return cur === base ? "pending" : "updated";
  };
  const editionStepPending = (key: StepKey): boolean => {
    if (!newEdition) return false;
    if (key === "basics") return editionState("title") === "pending";
    if (key === "dateVenue") return (["startDate", "startTime", "endDate", "endTime"] as const).some((f) => editionState(f) === "pending");
    return false;
  };
  const editionFields: EditionField[] = ["title", "startDate", "startTime", "endDate", "endTime"];
  const editionStates = editionFields.map(editionState).filter((s): s is "pending" | "updated" => s !== null);
  const editionTotal = editionStates.length;
  const editionDone = editionStates.filter((s) => s === "updated").length;
  // Original event name for the banner — the inherited title minus the copy/edition suffix.
  const originalTitle = (editionBaselineRef.current?.title ?? "").replace(/\s*\((?:Edition|Linked edition|Copy)\)\s*$/i, "").trim();

  const ticketCapTotal = tickets.reduce((s, t) => s + (t.capacity || 0), 0);
  const capDelta = ticketCapTotal - capacity.overall;

  /* ───────────── Persistence: manual save, submit, autosave ───────────── */

  const markSaved = useCallback((json: string) => {
    setLastSavedJson(json);
    setLastSavedAt(new Date());
    setAutosaveError(null);
  }, []);

  const persistEvent = async (): Promise<string> => {
    if (!basics.title.trim()) {
      toast({ title: "Event title is required", variant: "destructive" });
      setVisited((prev) => new Set(prev).add("basics"));
      goToKey("basics");
      throw new Error("missing title");
    }
    // New venue typed in free text → save it to the shared library for next time (best-effort).
    const venueName = dateVenue.venue.trim();
    if (venueName && !venues.some((v) => v.name.toLowerCase() === venueName.toLowerCase())) {
      void createVenue({
        name: venueName,
        address: dateVenue.address || undefined,
        lat: dateVenue.lat.trim() !== "" && !Number.isNaN(Number(dateVenue.lat)) ? Number(dateVenue.lat) : undefined,
        lng: dateVenue.lng.trim() !== "" && !Number.isNaN(Number(dateVenue.lng)) ? Number(dateVenue.lng) : undefined,
      }).catch(() => {});
    }
    const wizard = buildWizard();
    const json = JSON.stringify(wizard);
    if (editId) {
      await updateOrganizerEvent(editId, { wizard, title: basics.title });
      markSaved(json);
      return editId;
    }
    const { id } = await createOrganizerEvent({ title: basics.title, wizard });
    markSaved(json);
    return id;
  };

  const saveDraft = async () => {
    // A background autosave may be in flight — wait for it instead of dropping the click.
    if (savingRef.current) await autosavePromiseRef.current?.catch(() => {});
    if (savingRef.current) return; // another manual save is still running
    savingRef.current = true;
    setLoading(true);
    try {
      const id = await persistEvent();
      if (!editId) {
        // Switch to edit mode in place — autosave takes over from here.
        hydratedIdRef.current = id;
        const next = new URLSearchParams(searchParams);
        next.set("edit", id);
        navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
      }
      toast({ title: "Draft saved", description: "Your changes are stored." });
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : "Save failed", variant: "destructive" });
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  const submitForApproval = async () => {
    setSubmitAttempted(true);
    if (blockers.length > 0) {
      toast({
        title: `Fix ${blockers.length} issue${blockers.length === 1 ? "" : "s"} before submitting`,
        description: "Each item in the checklist jumps to its step.",
        variant: "destructive",
      });
      return;
    }
    // A background autosave may be in flight — wait for it instead of dropping the click.
    if (savingRef.current) await autosavePromiseRef.current?.catch(() => {});
    if (savingRef.current) return; // another manual save is still running
    savingRef.current = true;
    setLoading(true);
    try {
      const id = await persistEvent();
      await organizerPublishFlow(id, "submit");
      toast({ title: "Submitted for approval", description: "The event is now pending review." });
      navigate("/vendor/events");
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : "Submit failed", variant: "destructive" });
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  // Autosave: debounce 2.5s after any change once an event id exists.
  const editIdRef = useRef(editId);
  editIdRef.current = editId;
  const autosavePromiseRef = useRef<Promise<void> | null>(null);
  const runAutosave = useCallback(() => {
    const id = editIdRef.current;
    if (!id || savingRef.current) return;
    savingRef.current = true;
    setAutoSaving(true);
    autosavePromiseRef.current = (async () => {
      try {
        const wizard = buildWizardRef.current();
        await updateOrganizerEvent(id, { wizard, title: wizard.basics.title });
        setLastSavedJson(JSON.stringify(wizard));
        setLastSavedAt(new Date());
        setAutosaveError(null);
      } catch (e) {
        setAutosaveError(e instanceof Error ? e.message : "Autosave failed");
      } finally {
        savingRef.current = false;
        setAutoSaving(false);
        autosavePromiseRef.current = null;
      }
    })();
  }, []);

  useEffect(() => {
    if (!editId || !dirty || loading) return;
    if (!basics.title.trim()) return; // can't save without a title — status stays "Unsaved changes"
    const t = window.setTimeout(() => runAutosave(), 2500);
    return () => window.clearTimeout(t);
  }, [editId, dirty, wizardJson, loading, basics.title, runAutosave]);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // Re-render the "Saved Xm ago" label once a minute (label refresh, not a countdown).
  const [, setNowTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setNowTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  /* ───────────── Media uploads ───────────── */

  // Media uploads attach to a persisted event. Before the first save there is no event to
  // attach to (and no autosave yet), so uploaded files would be orphaned and their URLs lost
  // on navigate-away. Create the draft first so the media sticks and autosave takes over.
  const ensureSavedForMedia = async (): Promise<string | null> => {
    if (editId) return editId;
    if (savingRef.current) return null; // a save is already creating the draft
    savingRef.current = true;
    try {
      const id = await persistEvent();
      hydratedIdRef.current = id;
      const next = new URLSearchParams(searchParams);
      next.set("edit", id);
      navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
      return id;
    } catch {
      // persistEvent already surfaced the reason (e.g. missing title) and jumped there.
      return null;
    } finally {
      savingRef.current = false;
    }
  };

  const handleCoverUpload = async (file: File) => {
    const invalid = validateMediaFile(file);
    if (invalid) {
      toast({ title: invalid, variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      if (!(await ensureSavedForMedia())) return;
      const res = await uploadMedia(file);
      setBasics((prev) => ({ ...prev, coverImage: res.url }));
      toast({ title: "Cover image uploaded", description: "Save to keep it." });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleGalleryUpload = async (files: FileList) => {
    const all = Array.from(files);
    const rejected: string[] = [];
    const valid = all.filter((f) => {
      const err = validateMediaFile(f);
      if (err) rejected.push(err);
      return !err;
    });
    if (rejected.length) {
      toast({ title: `${rejected.length} file(s) skipped`, description: rejected.join(" · "), variant: "destructive" });
    }
    if (!valid.length) return;
    setUploading(true);
    if (!(await ensureSavedForMedia())) {
      setUploading(false);
      return;
    }
    setGalleryProgress({ done: 0, total: valid.length });
    const urls: string[] = [];
    let failed = 0;
    for (const f of valid) {
      try {
        const res = await uploadMedia(f);
        urls.push(res.url);
      } catch {
        failed++;
      }
      setGalleryProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    if (urls.length) setMedia((prev) => ({ ...prev, gallery: [...prev.gallery, ...urls] }));
    if (failed) {
      toast({ title: `${urls.length} uploaded, ${failed} failed`, variant: "destructive" });
    } else {
      toast({ title: `${urls.length} image(s) uploaded` });
    }
    setUploading(false);
    setGalleryProgress(null);
  };

  /* ───────────── Guestlist ───────────── */

  const addGuest = () => {
    if (!guestName.trim()) {
      toast({ title: "Guest name is required", variant: "destructive" });
      return;
    }
    const entry: GuestEntry = {
      name: guestName.trim(),
      email: guestEmail.trim() || undefined,
      type: guestType || "normal",
    };
    const { added, duplicates } = dedupeAgainst(guestlist, [entry]);
    if (!added.length) {
      toast({ title: "Already on the guestlist", description: entry.name, variant: "destructive" });
      return;
    }
    setGuestlist([...guestlist, ...added]);
    setGuestName("");
    setGuestEmail("");
    if (duplicates) toast({ title: "Guest added", description: `${duplicates} duplicate skipped.` });
  };

  /** Smart parse: turn any pasted/typed blob into name+type rows, default "normal". */
  const smartAddText = (text: string, source: string) => {
    const parsed = parseGuestList(text);
    if (!parsed.length) {
      toast({ title: "Couldn't find any names in that input", variant: "destructive" });
      return;
    }
    const { added, duplicates } = dedupeAgainst(guestlist, parsed);
    if (!added.length) {
      toast({ title: "Everyone in that list is already added", variant: "destructive" });
      return;
    }
    setGuestlist((prev) => [...prev, ...added]);
    const summary = summarizeGuestTypes(added)
      .map((s) => `${s.count} ${guestTypeLabel(s.type)}`)
      .join(" · ");
    toast({
      title: `${added.length} guest${added.length === 1 ? "" : "s"} added from ${source}`,
      description: `${summary}${duplicates ? ` · ${duplicates} duplicate(s) skipped` : ""}`,
    });
  };

  /** Read an uploaded Excel/CSV/text file, then run it through the smart parser. */
  const smartImportFile = async (file: File) => {
    setImporting(true);
    try {
      const text = await readGuestFile(file);
      smartAddText(text, file.name);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not read that file", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const updateGuestType = (idx: number, type: string) =>
    setGuestlist((prev) => prev.map((g, i) => (i === idx ? { ...g, type } : g)));

  const guestTypeSummary = summarizeGuestTypes(guestlist);

  /* ───────────── Save status (header) ───────────── */

  const saveStatus =
    loading || autoSaving ? (
      <span className="flex items-center gap-1.5 text-xs text-[#9C9C78] whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#C9C9A4] animate-pulse" aria-hidden />
        Saving…
      </span>
    ) : autosaveError ? (
      <span className="text-xs text-[#AA2C1F] whitespace-nowrap">Autosave failed — use Save draft</span>
    ) : dirty ? (
      <span className="flex items-center gap-1.5 text-xs text-[#C9C9A4] whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#AA2C1F]" aria-hidden />
        Unsaved changes
      </span>
    ) : lastSavedAt ? (
      <span className="text-xs text-[#6E6E54] whitespace-nowrap">Saved {fmtTimeAgo(lastSavedAt)}</span>
    ) : null;

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-4xl">
      {/* Header — full-bleed band + hairline on phones, plain row on >=sm. */}
      <div className="flex items-center gap-3 sm:gap-4 -mx-4 px-4 pb-4 border-b border-[#E8E8C4]/10 sm:mx-0 sm:px-0 sm:pb-0 sm:border-0">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon" className="shrink-0 -ml-1" aria-label="Back to events"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div className="min-w-0">
          <h1 className="text-2xl font-heading font-bold leading-[1.14] truncate">{newEdition ? "New Edition" : editId ? "Edit Event" : "Create Event"}</h1>
          <p className="text-muted-foreground text-sm truncate">Step {currentIndex + 1} of {steps.length}: {current.label}</p>
        </div>
        <div className="ml-auto shrink-0">{saveStatus}</div>
      </div>

      {/* New-edition banner: reframes the carried-over draft as a fresh run and tracks review progress */}
      {newEdition && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-400/15 text-amber-400">
              <Link2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-[#F6F6D6]">
                New edition{originalTitle ? <> of <span className="text-amber-200">{originalTitle}</span></> : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                Everything from the last edition is carried over. Refresh what changes each run — flagged fields show a{" "}
                <span className="inline-grid h-4 w-4 -mb-0.5 place-items-center rounded-full bg-amber-400 text-[10px] font-bold leading-none text-black">?</span>{" "}
                until you update them.
              </p>
              {editionTotal > 0 &&
                (editionDone >= editionTotal ? (
                  <p className="flex items-center gap-1.5 pt-0.5 text-sm text-success">
                    <Check className="h-4 w-4" /> All edition fields updated.
                  </p>
                ) : (
                  <div className="flex items-center gap-3 pt-1">
                    <Bar value={editionDone} max={editionTotal} className="max-w-[160px] flex-1" />
                    <span className="whitespace-nowrap text-xs tabular-nums text-amber-200/80">{editionDone} of {editionTotal} updated</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Rejection banner (edit mode) */}
      {serverEvent?.status === "rejected" && (
        <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/40 p-4">
          <p className="text-sm font-semibold text-[#E5D4CC] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> This event was rejected
          </p>
          {serverEvent.rejectionNote ? (
            <p className="text-sm text-[#E5D4CC]/80 mt-1">{serverEvent.rejectionNote}</p>
          ) : null}
          <p className="text-xs text-[#E5D4CC]/60 mt-2">Fix the issues and submit for approval again.</p>
        </div>
      )}

      {/* Step Indicator */}
      <div
        ref={pillsRef}
        className="flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ WebkitMaskImage: "linear-gradient(90deg, #000 94%, transparent)" }}
      >
        {steps.map((step, i) => {
          const hasIssues = issues.some((x) => x.step === step.key);
          const seen = stepSeen(step.key);
          const showError = hasIssues && seen && i !== currentIndex;
          // In new-edition mode a step with un-refreshed carried-over fields shows the amber review
          // dot instead of a "done" check — don't tell the organizer it's settled when it isn't.
          const showCheck = !hasIssues && seen && i !== currentIndex && !editionStepPending(step.key);
          return (
            <button
              key={step.key}
              type="button"
              data-active={i === currentIndex || undefined}
              onClick={() => goToIndex(i)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 min-h-[2.75rem] rounded-full text-xs font-medium transition-colors ${
                i === currentIndex ? "bg-primary text-primary-foreground" :
                showError ? "bg-[#3A0D0A]/60 text-[#E5D4CC]" :
                showCheck ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
              }`}
            >
              {showCheck && <Check className="h-3 w-3" />}
              <span>{step.label}</span>
              {(showError || (hasIssues && seen && i === currentIndex)) ? (
                <span className="h-1.5 w-1.5 rounded-full bg-[#AA2C1F]" aria-hidden />
              ) : editionStepPending(step.key) && i !== currentIndex ? (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden title="Fields to review for this edition" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="glass-card rounded-xl p-6 space-y-5">
        {/* Basics */}
        {current.key === "basics" && (
          <>
            <h2 className="text-lg font-semibold">Event Details</h2>
            <div>
              <Label>Cover Image</Label>
              <div
                role="button"
                tabIndex={0}
                aria-label="Upload cover image"
                className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => coverFileRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    coverFileRef.current?.click();
                  }
                }}
              >
                {basics.coverImage ? (
                  <div className="space-y-2">
                    <img src={basics.coverImage} alt="Cover" className="max-h-40 mx-auto rounded-lg object-cover" />
                    <p className="text-xs text-muted-foreground">{uploading ? "Uploading…" : "Click to replace"}</p>
                  </div>
                ) : (
                  <>
                    <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {uploading ? "Uploading…" : "Click to upload (png, jpg, webp — max 8 MB). Shown on the public site."}
                    </p>
                  </>
                )}
              </div>
              <input
                ref={coverFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleCoverUpload(f);
                  e.target.value = "";
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Label>Event Title *</Label>
                <EditionFlag state={editionState("title")} />
              </div>
              <Input
                placeholder="Enter event title"
                value={basics.title}
                onChange={e => setBasics({ ...basics, title: e.target.value })}
                className={errCls(fieldError("basics", "title"))}
              />
              <FieldErr msg={fieldError("basics", "title")} />
            </div>
            <div>
              <Label>Category / Type</Label>
              <Input placeholder="e.g., Music, Tech, Comedy" value={basics.category} onChange={e => setBasics({ ...basics, category: e.target.value })} />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea placeholder="Describe your event..." rows={4} value={basics.description} onChange={e => setBasics({ ...basics, description: e.target.value })} />
            </div>
          </>
        )}

        {/* Date & Venue */}
        {current.key === "dateVenue" && (
          <>
            <h2 className="text-lg font-semibold">Date & Venue</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Label>Start Date *</Label>
                  <EditionFlag state={editionState("startDate")} />
                </div>
                <Input type="date" value={dateVenue.startDate} onChange={e => setDateVenue({ ...dateVenue, startDate: e.target.value })} className={errCls(fieldError("dateVenue", "startDate"))} />
                <FieldErr msg={fieldError("dateVenue", "startDate")} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Label>Start Time *</Label>
                  <EditionFlag state={editionState("startTime")} />
                </div>
                <Input type="time" value={dateVenue.startTime} onChange={e => setDateVenue({ ...dateVenue, startTime: e.target.value })} className={errCls(fieldError("dateVenue", "startTime"))} />
                <FieldErr msg={fieldError("dateVenue", "startTime")} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Label>End Date</Label>
                  <EditionFlag state={editionState("endDate")} />
                </div>
                <Input type="date" value={dateVenue.endDate} onChange={e => setDateVenue({ ...dateVenue, endDate: e.target.value })} className={errCls(fieldError("dateVenue", "endDate"))} />
                <FieldErr msg={fieldError("dateVenue", "endDate")} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Label>End Time</Label>
                  <EditionFlag state={editionState("endTime")} />
                </div>
                <Input type="time" value={dateVenue.endTime} onChange={e => setDateVenue({ ...dateVenue, endTime: e.target.value })} className={errCls(fieldError("dateVenue", "endTime"))} />
              </div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">Venue</h3>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label>Venue Name *</Label>
                  <button
                    type="button"
                    onClick={() => setVenuesDialogOpen(true)}
                    className="text-xs text-primary hover:underline"
                  >
                    Edit venues
                  </button>
                </div>
                <Input
                  placeholder="Select or create venue"
                  list="venue-options"
                  value={dateVenue.venue}
                  className={errCls(fieldError("dateVenue", "venue"))}
                  onChange={e => {
                    const name = e.target.value;
                    const known = venues.find(v => v.name === name);
                    setDateVenue({
                      ...dateVenue,
                      venue: name,
                      ...(known ? {
                        address: known.address || dateVenue.address,
                        lat: known.lat != null ? String(known.lat) : dateVenue.lat,
                        lng: known.lng != null ? String(known.lng) : dateVenue.lng,
                      } : {}),
                    });
                  }}
                />
                <datalist id="venue-options">
                  {venues.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                </datalist>
                <FieldErr msg={fieldError("dateVenue", "venue")} />
                <p className="text-xs text-muted-foreground mt-1">New names are saved to your venue list automatically.</p>
              </div>
              <div className="mt-3"><Label>Address</Label><Input placeholder="Full address" value={dateVenue.address} onChange={e => setDateVenue({ ...dateVenue, address: e.target.value })} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                <div><Label>Latitude</Label><Input placeholder="0.000" value={dateVenue.lat} onChange={e => setDateVenue({ ...dateVenue, lat: e.target.value })} /></div>
                <div><Label>Longitude</Label><Input placeholder="0.000" value={dateVenue.lng} onChange={e => setDateVenue({ ...dateVenue, lng: e.target.value })} /></div>
              </div>
              <div className="mt-4 h-40 bg-muted rounded-lg flex items-center justify-center text-muted-foreground text-sm">
                <MapPin className="h-5 w-5 mr-2" /> Map preview (pin location)
              </div>
            </div>
            <VenueManagerDialog open={venuesDialogOpen} onOpenChange={setVenuesDialogOpen} />
          </>
        )}

        {/* Capacity & Rules */}
        {current.key === "capacity" && (
          <>
            <h2 className="text-lg font-semibold">Capacity & Rules</h2>
            <div>
              <Label>Overall Event Capacity *</Label>
              <Input type="number" min={1} value={capacity.overall} onChange={e => setCapacity({ ...capacity, overall: parseInt(e.target.value) || 0 })} className={errCls(fieldError("capacity", "overall"))} />
              <FieldErr msg={fieldError("capacity", "overall")} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><Label>Max per Order *</Label><Input type="number" min={1} value={capacity.maxPerOrder} onChange={e => setCapacity({ ...capacity, maxPerOrder: parseInt(e.target.value) || 1 })} /></div>
              <div><Label>Max per User *</Label><Input type="number" min={1} value={capacity.maxPerUser} onChange={e => setCapacity({ ...capacity, maxPerUser: parseInt(e.target.value) || 1 })} /></div>
              <div><Label>Limit per Ticket Type</Label><Input type="number" min={0} value={capacity.limitPerType} onChange={e => setCapacity({ ...capacity, limitPerType: parseInt(e.target.value) || 0 })} /></div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">Sales Window (Optional)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><Label>Sales Open</Label><Input type="datetime-local" value={capacity.salesWindowStart} onChange={e => setCapacity({ ...capacity, salesWindowStart: e.target.value })} /></div>
                <div>
                  <Label>Sales Close</Label>
                  <Input type="datetime-local" value={capacity.salesWindowEnd} onChange={e => setCapacity({ ...capacity, salesWindowEnd: e.target.value })} className={errCls(fieldError("capacity", "salesWindowEnd"))} />
                  <FieldErr msg={fieldError("capacity", "salesWindowEnd")} />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Ticketing Setup */}
        {current.key === "ticketing" && (
          <>
            <h2 className="text-lg font-semibold">Ticketing Setup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => setTicketingMode("normal")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "normal" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">Normal Tickets</h3>
                <p className="text-sm text-muted-foreground">Standard ticket groupings with waves</p>
              </button>
              <button
                onClick={() => setTicketingMode("seat-map")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "seat-map" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">Seat Map Tickets</h3>
                <p className="text-sm text-muted-foreground">Assigned seating with floor plan</p>
              </button>
            </div>
            <button
              onClick={() => setTicketingMode("both")}
              className={`w-full p-3 rounded-xl border-2 text-left transition-colors ${ticketingMode === "both" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
            >
              <h3 className="font-semibold text-sm">Both</h3>
              <p className="text-xs text-muted-foreground">Normal tickets and a seat map in the same event</p>
            </button>
            <p className="text-xs text-muted-foreground">
              Only the steps for your choice appear: Tickets for normal, Seat Map for seat map, both for Both. Guestlist only when enabled below.
            </p>
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-semibold">Optional Modules</h3>
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                <div><p className="font-medium text-sm">Pass Mode (Multi-day)</p><p className="text-xs text-muted-foreground">Enable day blocks + full pass logic</p></div>
                <Switch checked={passMode} onCheckedChange={setPassMode} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                <div><p className="font-medium text-sm">Tables</p><p className="text-xs text-muted-foreground">Enable table reservations</p></div>
                <Switch checked={tablesEnabled} onCheckedChange={setTablesEnabled} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                <div><p className="font-medium text-sm">Guestlist</p><p className="text-xs text-muted-foreground">Enable guestlist management</p></div>
                <Switch checked={guestlistEnabled} onCheckedChange={setGuestlistEnabled} />
              </div>
            </div>
          </>
        )}

        {/* Tickets */}
        {current.key === "tickets" && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Ticket Types</h2>
              <Button type="button" variant="outline" size="sm" className="h-11 sm:h-9" onClick={addTicket}><Plus className="h-4 w-4 mr-1" /> Add Ticket</Button>
            </div>

            {/* Capacity reconciliation strip */}
            <div className="rounded-lg border border-[#E8E8C4]/10 bg-black/20 p-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-[180px] flex-1">
                <p className="text-xs text-muted-foreground">Ticket capacity vs overall</p>
                <p className="text-sm font-medium tabular-nums">{fmtNumber(ticketCapTotal)} of {fmtNumber(capacity.overall)} allocated</p>
                <Bar value={ticketCapTotal} max={Math.max(capacity.overall, 1)} className="mt-2" />
              </div>
              {capDelta > 0 ? (
                <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-400 tabular-nums">
                  Over by {fmtNumber(capDelta)}
                </span>
              ) : capDelta < 0 ? (
                <span className="shrink-0 rounded-full border border-[#F6F6D6]/10 bg-[#F6F6D6]/5 px-2.5 py-1 text-xs text-[#9C9C78] tabular-nums">
                  Under by {fmtNumber(-capDelta)}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-xs text-success">Matches overall</span>
              )}
            </div>

            <div className="space-y-4">
              {tickets.map((ticket, idx) => {
                const accordion = tickets.length > 2;
                const open = !accordion || openTickets.includes(ticket.id);
                const stat = statFor(ticket);
                const ticketErrs = stepSeen("tickets") && issues.some((i) => i.field.startsWith(`t-${ticket.id}-`));
                const header = (
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={cn("flex items-center gap-2 min-w-0 flex-1", accordion && "cursor-pointer")}
                      onClick={accordion ? () => setOpenTickets((prev) => prev.includes(ticket.id) ? prev.filter((x) => x !== ticket.id) : [...prev, ticket.id]) : undefined}
                      onKeyDown={
                        accordion
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setOpenTickets((prev) =>
                                  prev.includes(ticket.id) ? prev.filter((x) => x !== ticket.id) : [...prev, ticket.id]
                                );
                              }
                            }
                          : undefined
                      }
                      role={accordion ? "button" : undefined}
                      tabIndex={accordion ? 0 : undefined}
                      aria-expanded={accordion ? open : undefined}
                    >
                      {accordion && <ChevronDown className={cn("h-4 w-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />}
                      <span className="text-sm font-medium truncate">
                        Ticket {idx + 1}{ticket.name ? ` — ${ticket.name}` : ""}
                      </span>
                      {ticketErrs && <span className="h-1.5 w-1.5 rounded-full bg-[#AA2C1F] shrink-0" aria-hidden />}
                      {!open && (
                        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{fmtMoney(ticket.price)} · cap {fmtNumber(ticket.capacity)}</span>
                      )}
                      {ticket.copiedFrom && <Badge variant="outline" className="text-xs shrink-0">Copied from {ticket.copiedFrom}</Badge>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Duplicate ticket" onClick={() => duplicateTicket(ticket)}><Copy className="h-3.5 w-3.5" /></Button>
                      {tickets.length > 1 && <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label="Remove ticket" onClick={() => removeTicket(ticket.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                );
                return (
                  <div key={ticket.id} className="p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10 space-y-3">
                    {header}
                    {open && (
                      <>
                        {stat && (stat.sold > 0 || stat.holds > 0) && (
                          <p className="text-xs text-muted-foreground tabular-nums">Sold {fmtNumber(stat.sold)} · {fmtNumber(stat.holds)} on hold</p>
                        )}
                        {stat && ticket.capacity < stat.sold && (
                          <p className="text-xs text-amber-400 flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Capacity is below the {fmtNumber(stat.sold)} tickets already sold.
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs">Name</Label>
                            <Input placeholder="e.g., General Admission" value={ticket.name} onChange={e => updateTicket(ticket.id, "name", e.target.value)} className={errCls(fieldError("tickets", `t-${ticket.id}-name`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-name`)} />
                          </div>
                          <div>
                            <Label className="text-xs">Price ($)</Label>
                            <Input type="number" min={0} step={0.01} value={ticket.price || ""} onChange={e => updateTicket(ticket.id, "price", parseFloat(e.target.value) || 0)} className={errCls(fieldError("tickets", `t-${ticket.id}-price`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-price`)} />
                          </div>
                          <div>
                            <Label className="text-xs">Capacity</Label>
                            <Input type="number" min={1} value={ticket.capacity || ""} onChange={e => updateTicket(ticket.id, "capacity", parseInt(e.target.value) || 0)} className={errCls(fieldError("tickets", `t-${ticket.id}-capacity`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-capacity`)} />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs">Visibility</Label>
                            <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={ticket.visibility} onChange={e => updateTicket(ticket.id, "visibility", e.target.value)}>
                              <option value="public">Public</option>
                              <option value="hidden">Hidden</option>
                              <option value="password">Password-protected</option>
                            </select>
                          </div>
                          <div><Label className="text-xs">Sales Start</Label><Input type="datetime-local" value={ticket.salesStart} onChange={e => updateTicket(ticket.id, "salesStart", e.target.value)} /></div>
                          <div><Label className="text-xs">Sales End</Label><Input type="datetime-local" value={ticket.salesEnd} onChange={e => updateTicket(ticket.id, "salesEnd", e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <Label className="text-xs">Min per Order (optional)</Label>
                            <Input
                              type="number"
                              min={1}
                              placeholder="No minimum"
                              value={ticket.minPerOrder ?? ""}
                              onChange={e => updateTicket(ticket.id, "minPerOrder", e.target.value === "" ? undefined : parseInt(e.target.value) || 0)}
                              className={errCls(fieldError("tickets", `t-${ticket.id}-minPerOrder`))}
                            />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-minPerOrder`)} />
                          </div>
                          {ticket.visibility === "password" && (
                            <div>
                              <Label className="text-xs">Ticket Password</Label>
                              <Input
                                placeholder="Buyers need this to unlock"
                                value={ticket.password ?? ""}
                                onChange={e => updateTicket(ticket.id, "password", e.target.value)}
                                className={errCls(fieldError("tickets", `t-${ticket.id}-password`))}
                              />
                              <FieldErr msg={fieldError("tickets", `t-${ticket.id}-password`)} />
                            </div>
                          )}
                        </div>
                        <div><Label className="text-xs">Description (optional)</Label><Input placeholder="What's included?" value={ticket.description} onChange={e => updateTicket(ticket.id, "description", e.target.value)} /></div>
                        <InstallmentConfigEditor
                          value={ticket.installments}
                          onChange={(cfg) => setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, installments: cfg } : t)))}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Seat Map (only present in seat-map or both mode) */}
        {current.key === "seatMap" && (
          <>
            <h2 className="text-lg font-semibold">Seat Map</h2>
            <div className="rounded-xl bg-black/20 border border-[#F6F6D6]/10 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#F6F6D6]/8 border border-[#F6F6D6]/10 text-[#E8E8C4]">
                  <Armchair className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium text-sm">Design your floor plan in the Seat Map Studio</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Lay out seating sections, tables, standing zones and the stage — priced by colour-coded tiers, the
                    same layout buyers see when they pick seats.
                    {ticketingMode === "both" ? " It runs alongside your normal ticket types." : ""}
                  </p>
                </div>
              </div>
              <Link to="/vendor/seat-maps" target="_blank" rel="noopener noreferrer">
                <Button type="button" variant="outline" className="h-11">
                  <Armchair className="h-4 w-4 mr-2" /> Open Seat Map Studio
                </Button>
              </Link>
              <p className="text-xs text-muted-foreground">
                Maps you design are saved to your Seat Map library. Linking a specific saved map to this event is coming soon.
              </p>
            </div>
            {/* Event-level installments for seats & tables — buyers secure a seat/table with a deposit. */}
            <InstallmentConfigEditor value={seatInstallments} onChange={setSeatInstallments} />
          </>
        )}

        {/* Guestlist (only present when enabled) */}
        {current.key === "guestlist" && (
          <>
            <h2 className="text-lg font-semibold">Guestlist</h2>
            <div className="space-y-4">
              {/* Smart import — reads Excel/CSV/pasted text and sorts everyone into types automatically. */}
              <div className="rounded-xl border border-primary/30 bg-primary/[0.06] p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">Smart import</p>
                    <p className="text-sm text-muted-foreground">
                      Upload an Excel/CSV file or paste a rough list — even messy ones like{" "}
                      <span className="font-mono text-xs">ely-normal pamela-vip</span>. It sorts everyone into a
                      Name + Type table; anyone without a type becomes <span className="font-medium">Normal</span>.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" className="h-11 sm:h-9" disabled={importing} onClick={() => guestCsvRef.current?.click()}>
                    <Sparkles className="h-4 w-4 mr-1" /> {importing ? "Reading…" : "Import file"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 sm:h-9"
                    onClick={() => {
                      const blob = new Blob(
                        ["name,email,type\nJane Doe,jane@example.com,vip\nSami K,,\nLea - staff\nNoor (press)\nely-normal pamela-vip\n"],
                        { type: "text/csv" }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "guestlist-sample.csv";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="h-4 w-4 mr-1" /> Sample file
                  </Button>
                  <input
                    ref={guestCsvRef}
                    type="file"
                    accept=".xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void smartImportFile(f);
                      e.target.value = "";
                    }}
                  />
                </div>
                <CollapsibleSection title="Paste names" storageKey="wizard-guest-bulk">
                  <div className="space-y-2">
                    <Label className="text-xs">One per line, or a rough list — names, emails and types are detected.</Label>
                    <Textarea
                      rows={4}
                      placeholder={"Jane Doe, jane@example.com, vip\nSami K\nLea - staff\nNoor (press)\nely-normal pamela-vip"}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                    />
                    <Button size="sm" className="h-11 sm:h-9" disabled={!bulkText.trim()} onClick={() => { smartAddText(bulkText, "paste"); setBulkText(""); }}>
                      <Sparkles className="h-3 w-3 mr-1" /> Reorganize & add
                    </Button>
                  </div>
                </CollapsibleSection>
              </div>

              {/* Manual single add, with a type. */}
              <div className="p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <div><Label className="text-xs">Name *</Label><Input placeholder="Guest name" value={guestName} onChange={(e) => setGuestName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addGuest(); } }} /></div>
                  <div><Label className="text-xs">Email (optional)</Label><Input placeholder="guest@email.com" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} /></div>
                  <div>
                    <Label className="text-xs">Type</Label>
                    <Input list="guest-type-options" placeholder="normal" value={guestType} onChange={(e) => setGuestType(e.target.value)} />
                    <datalist id="guest-type-options">
                      {GUEST_TYPE_SUGGESTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                    </datalist>
                  </div>
                </div>
                <Button size="sm" className="h-11 sm:h-9" onClick={addGuest}><Plus className="h-3 w-3 mr-1" /> Add to List</Button>
              </div>

              {/* Preview table — name + type for everyone, types editable inline. */}
              {guestlist.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs text-muted-foreground">Preview ({guestlist.length})</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {guestTypeSummary.map((s) => (
                        <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                          {s.count} {guestTypeLabel(s.type)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#F6F6D6]/10 overflow-hidden">
                    <div className="max-h-72 overflow-auto">
                      <Table>
                        <TableHeader className="sticky top-0 bg-[#0b0b07] z-10">
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead>Name</TableHead>
                            <TableHead className="w-[140px]">Type</TableHead>
                            <TableHead className="hidden sm:table-cell">Email</TableHead>
                            <TableHead className="w-[44px]" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {guestlist.map((g, i) => {
                            const opts = GUEST_TYPE_SUGGESTIONS.includes(g.type || "normal")
                              ? GUEST_TYPE_SUGGESTIONS
                              : [g.type || "normal", ...GUEST_TYPE_SUGGESTIONS];
                            return (
                              <TableRow key={`${g.name}-${i}`} className="border-border">
                                <TableCell className="font-medium">
                                  {g.name}
                                  {g.email ? <span className="sm:hidden block text-xs text-muted-foreground">{g.email}</span> : null}
                                </TableCell>
                                <TableCell>
                                  <select
                                    className={cn(
                                      "h-9 w-full rounded-md border bg-background px-2 text-xs capitalize",
                                      guestTypeBadgeClass(g.type)
                                    )}
                                    value={g.type || "normal"}
                                    onChange={(e) => updateGuestType(i, e.target.value)}
                                    aria-label={`Type for ${g.name}`}
                                  >
                                    {opts.map((t) => (
                                      <option key={t} value={t} className="bg-background text-foreground">
                                        {guestTypeLabel(t)}
                                      </option>
                                    ))}
                                  </select>
                                </TableCell>
                                <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{g.email || "—"}</TableCell>
                                <TableCell>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Remove ${g.name}`} onClick={() => setGuestlist(guestlist.filter((_, j) => j !== i))}>
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <Label className="text-xs">Max Guestlist Count (optional)</Label>
                <Input type="number" placeholder="No limit" className="max-w-xs mt-1" value={guestlistMax} onChange={(e) => setGuestlistMax(e.target.value)} />
              </div>
              <p className="text-xs text-muted-foreground">{guestlist.length} guests added{guestlistMax ? ` (max ${guestlistMax})` : ""} — saved with the event.</p>
            </div>
          </>
        )}

        {/* PR & Advanced */}
        {current.key === "pr" && (
          <>
            <h2 className="text-lg font-semibold">PR & Advanced Controls</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">PR Links</h3>
                <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => setPrLinks([...prLinks, { name: "", commission: 10 }])}><Plus className="h-4 w-4 mr-1" /> Add PR Link</Button>
              </div>
              {prLinks.length === 0 && <p className="text-sm text-muted-foreground">No PR links yet.</p>}
              {prLinks.map((pr, i) => (
                <div key={i} className="p-3 rounded-lg bg-black/20 border border-[#F6F6D6]/10 space-y-2">
                  <div className="flex items-start gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-0">
                      <div><Label className="text-xs">PR Name</Label><Input value={pr.name} onChange={e => { const n = [...prLinks]; n[i].name = e.target.value; setPrLinks(n); }} /></div>
                      <div>
                        <Label className="text-xs">Commission %</Label>
                        <Input type="number" min={0} max={100} value={pr.commission} onChange={e => { const n = [...prLinks]; n[i].commission = parseFloat(e.target.value) || 0; setPrLinks(n); }} className={errCls(fieldError("pr", `pr-${i}-commission`))} />
                        <FieldErr msg={fieldError("pr", `pr-${i}-commission`)} />
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive shrink-0 mt-5" aria-label="Remove PR row" onClick={() => setPrLinks(prLinks.filter((_, j) => j !== i))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                These rows are saved with the event for reference. For tracked links with codes, quotas and recorded sales, use the{" "}
                <Link to="/vendor/pr" className="underline text-primary">PR module</Link>.
              </p>
            </div>
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-[#F6F6D6]/10">
                <div><p className="font-medium text-sm">Full Pass Only Event</p><p className="text-xs text-muted-foreground">Sticky seat + table reservations across days</p></div>
                <Switch checked={fullPassOnly} onCheckedChange={setFullPassOnly} />
              </div>
            </div>
          </>
        )}

        {/* Media */}
        {current.key === "media" && (
          <>
            <h2 className="text-lg font-semibold">Media</h2>
            <div>
              <Label>Gallery Images</Label>
              <div
                role="button"
                tabIndex={0}
                aria-label="Upload gallery images"
                className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => galleryFileRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    galleryFileRef.current?.click();
                  }
                }}
              >
                <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  {uploading
                    ? galleryProgress
                      ? `${galleryProgress.done}/${galleryProgress.total} uploaded…`
                      : "Uploading…"
                    : "Click to upload gallery images (png, jpg, webp — max 8 MB each)"}
                </p>
              </div>
              <input
                ref={galleryFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleGalleryUpload(e.target.files);
                  e.target.value = "";
                }}
              />
              {media.gallery.length > 0 && (
                <div className="flex gap-2 flex-wrap mt-3">
                  {media.gallery.map((url, i) => (
                    <div key={`${url}-${i}`} className="relative">
                      <img src={url} alt={`Gallery ${i + 1}`} className="h-24 w-24 object-cover rounded-lg" />
                      {basics.coverImage === url ? (
                        <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-[#F6F6D6]">Cover</span>
                      ) : (
                        <button
                          type="button"
                          className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-[#C9C9A4] hover:text-[#F6F6D6]"
                          onClick={() => setBasics((prev) => ({ ...prev, coverImage: url }))}
                        >
                          Set as cover
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Remove image"
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-[#F6F6D6] text-xs leading-none"
                        onClick={() => setMedia({ ...media, gallery: media.gallery.filter((_, j) => j !== i) })}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label>Promo Video Link (optional)</Label>
              <Input
                placeholder="https://youtube.com/..."
                className="mt-1"
                value={media.promoVideo}
                onChange={(e) => setMedia({ ...media, promoVideo: e.target.value })}
              />
            </div>
          </>
        )}

        {/* Review */}
        {current.key === "review" && (
          <>
            <h2 className="text-lg font-semibold">Review & Save</h2>
            <div className="space-y-3">
              <ReviewCard title="Basics" onEdit={() => goToKey("basics")}>
                <p className="font-medium">{basics.title || "—"}</p>
                <p className="text-sm text-muted-foreground">
                  {basics.category || "No category"}
                  {basics.coverImage ? " · cover set" : " · no cover image"}
                </p>
                {basics.description && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {basics.description.length > 120 ? `${basics.description.slice(0, 120)}…` : basics.description}
                  </p>
                )}
              </ReviewCard>

              <ReviewCard title="Date & Venue" onEdit={() => goToKey("dateVenue")}>
                <p className="font-medium">
                  {dateVenue.startDate ? fmtDateTime(`${dateVenue.startDate}T${dateVenue.startTime || "00:00"}`) : "—"}
                  {dateVenue.endDate ? ` → ${fmtDateTime(`${dateVenue.endDate}T${dateVenue.endTime || "23:59"}`)}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">{dateVenue.venue || "—"}{dateVenue.address ? ` · ${dateVenue.address}` : ""}</p>
              </ReviewCard>

              <ReviewCard title="Capacity & Sales Window" onEdit={() => goToKey("capacity")}>
                <p className="font-medium tabular-nums">{fmtNumber(capacity.overall)} overall · max {capacity.maxPerOrder}/order · max {capacity.maxPerUser}/user</p>
                <p className="text-sm text-muted-foreground">
                  {capacity.salesWindowStart || capacity.salesWindowEnd
                    ? `Sales ${capacity.salesWindowStart ? fmtDateTime(capacity.salesWindowStart) : "open now"} → ${capacity.salesWindowEnd ? fmtDateTime(capacity.salesWindowEnd) : "event end"}`
                    : "Sales window: always open"}
                </p>
              </ReviewCard>

              {ticketingMode !== "seat-map" && (
                <ReviewCard title={`Tickets (${tickets.length}) — ${ticketingMode === "both" ? "Normal + Seat Map" : "Normal"}`} onEdit={() => goToKey("tickets")}>
                  <div className="divide-y divide-border/60">
                    {tickets.map((t, i) => (
                      <div key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{t.name || `Ticket ${i + 1}`}</p>
                          <p className="text-xs text-muted-foreground">
                            {t.visibility === "password" ? "Password-protected" : t.visibility === "hidden" ? "Hidden" : "Public"}
                            {t.minPerOrder ? ` · min ${t.minPerOrder}/order` : ""}
                            {t.salesStart || t.salesEnd ? ` · sales ${t.salesStart ? fmtDateTime(t.salesStart) : "now"} → ${t.salesEnd ? fmtDateTime(t.salesEnd) : "open"}` : ""}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-medium tabular-nums">{fmtMoney(t.price)}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">cap {fmtNumber(t.capacity)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 tabular-nums">
                    Σ {fmtNumber(ticketCapTotal)} of {fmtNumber(capacity.overall)} overall capacity
                    {capDelta > 0 ? ` · over by ${fmtNumber(capDelta)}` : capDelta < 0 ? ` · under by ${fmtNumber(-capDelta)}` : " · matches"}
                  </p>
                </ReviewCard>
              )}

              {ticketingMode !== "normal" && (
                <ReviewCard title="Seat Map" onEdit={() => goToKey("seatMap")}>
                  <p className="font-medium">Assigned seating</p>
                  <p className="text-sm text-muted-foreground">
                    Design the floor plan in the Seat Map Studio.
                    {ticketingMode === "both" ? " Runs alongside your normal ticket types." : ""}
                  </p>
                </ReviewCard>
              )}

              <ReviewCard title="Modules" onEdit={() => goToKey("ticketing")}>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {passMode && <Badge variant="outline">Pass Mode</Badge>}
                  {tablesEnabled && <Badge variant="outline">Tables</Badge>}
                  {guestlistEnabled && <Badge variant="outline">Guestlist</Badge>}
                  {fullPassOnly && <Badge variant="outline">Full Pass Only</Badge>}
                  {!passMode && !tablesEnabled && !guestlistEnabled && !fullPassOnly && <span className="text-sm text-muted-foreground">None</span>}
                </div>
              </ReviewCard>

              {guestlistEnabled && (
                <ReviewCard title="Guestlist" onEdit={() => goToKey("guestlist")}>
                  <p className="font-medium tabular-nums">{fmtNumber(guestlist.length)} guests{guestlistMax ? ` · max ${guestlistMax}` : ""}</p>
                  {guestTypeSummary.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mt-1.5">
                      {guestTypeSummary.map((s) => (
                        <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                          {s.count} {guestTypeLabel(s.type)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </ReviewCard>
              )}

              {prLinks.length > 0 && (
                <ReviewCard title={`PR Rows (${prLinks.length})`} onEdit={() => goToKey("pr")}>
                  <div className="space-y-1">
                    {prLinks.map((p, i) => (
                      <p key={i} className="text-sm">
                        {p.name || `PR row ${i + 1}`} <span className="text-xs text-muted-foreground tabular-nums">· {p.commission}% commission</span>
                      </p>
                    ))}
                  </div>
                </ReviewCard>
              )}

              <ReviewCard title="Media" onEdit={() => goToKey("media")}>
                <div className="flex gap-2 flex-wrap items-center">
                  {basics.coverImage ? (
                    <div className="relative">
                      <img src={basics.coverImage} alt="Cover" className="h-14 w-14 object-cover rounded-lg" />
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 py-px text-[9px] text-[#F6F6D6]">Cover</span>
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">No cover image</span>
                  )}
                  {media.gallery.slice(0, 6).map((url, i) => (
                    <img key={`${url}-${i}`} src={url} alt={`Gallery ${i + 1}`} className="h-14 w-14 object-cover rounded-lg" />
                  ))}
                  {media.gallery.length > 6 && <span className="text-xs text-muted-foreground">+{media.gallery.length - 6} more</span>}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {media.gallery.length} gallery image(s){media.promoVideo ? " · promo video linked" : ""}
                </p>
              </ReviewCard>

              {/* Publish blockers */}
              {blockers.length > 0 ? (
                <div className="p-4 rounded-lg border border-[#AA2C1F]/40 bg-[#3A0D0A]/30 space-y-2">
                  <p className="text-sm font-medium text-[#E5D4CC] flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> Publish blockers ({blockers.length})
                  </p>
                  <ul className="space-y-1.5">
                    {blockers.map((iss) => (
                      <li key={`${iss.step}-${iss.field}`} className="flex items-center justify-between gap-2">
                        <span className="text-sm text-[#E5D4CC]/85 min-w-0">{iss.message}</span>
                        <Button variant="ghost" size="sm" className="h-9 shrink-0 text-[#E5D4CC]" onClick={() => goToKey(iss.step)}>
                          {STEP_LABELS[iss.step]} →
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-success flex items-center gap-1.5"><Check className="h-4 w-4" /> Ready to submit for approval.</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Submit checklist — failures jump to their step */}
      {submitAttempted && blockers.length > 0 && current.key !== "review" && (
        <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/40 p-4 space-y-2">
          <p className="text-sm font-medium text-[#E5D4CC] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> Fix before submitting ({blockers.length})
          </p>
          <ul className="space-y-1.5">
            {blockers.map((iss) => (
              <li key={`${iss.step}-${iss.field}`} className="flex items-center justify-between gap-2">
                <span className="text-sm text-[#E5D4CC]/85 min-w-0">{iss.message}</span>
                <Button variant="ghost" size="sm" className="h-9 shrink-0 text-[#E5D4CC]" onClick={() => goToKey(iss.step)}>
                  {STEP_LABELS[iss.step]} →
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Navigation — sticky on phones (above the bottom tab bar) so Next is always at your thumb */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:static -mx-4 px-4 py-3 sm:mx-0 sm:px-0 md:py-0 bg-gradient-to-t from-black via-black/95 to-transparent md:bg-none flex items-center justify-between gap-2">
        <Button variant="outline" className="h-11" onClick={prevStep} disabled={currentIndex === 0}>Back</Button>
        <div className="flex gap-2 sm:gap-3">
          {currentIndex === steps.length - 1 ? (
            <>
              <Button variant="outline" className="h-11" onClick={() => void saveDraft()} disabled={loading}>
                <span className="sm:hidden">Save</span>
                <span className="hidden sm:inline">Save Draft</span>
              </Button>
              <Button className="h-11 bg-primary hover:bg-primary/90" onClick={() => void submitForApproval()} disabled={loading}>
                {loading ? (
                  "Submitting…"
                ) : (
                  <>
                    <span className="sm:hidden">Submit</span>
                    <span className="hidden sm:inline">Submit for Approval</span>
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" className="h-11" onClick={() => void saveDraft()} disabled={loading}>
                {loading ? "Saving…" : "Save draft"}
              </Button>
              <Button className="h-11 px-7" onClick={nextStep}>Next</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
