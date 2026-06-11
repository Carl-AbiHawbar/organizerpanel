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
import { fmtDateTime, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  createOrganizerEvent,
  createOrganizerVenue,
  fetchOrganizerEvent,
  fetchOrganizerVenues,
  organizerPublishFlow,
  updateOrganizerEvent,
  uploadMedia,
  type EventTicketTypeStat,
  type OrganizerVenue,
} from "@/services/organizerApi";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  ImagePlus,
  MapPin,
  Plus,
  Trash2,
  Upload,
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

/** Review-step summary card with an Edit jump link back to its step. */
function ReviewCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="p-4 rounded-lg bg-secondary/50">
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

export default function VendorCreateEvent() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState<{ done: number; total: number } | null>(null);
  const [venues, setVenues] = useState<OrganizerVenue[]>([]);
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
  const [ticketingMode, setTicketingMode] = useState<"normal" | "seat-map">("normal");
  const [passMode, setPassMode] = useState(false);
  const [tablesEnabled, setTablesEnabled] = useState(false);
  const [guestlistEnabled, setGuestlistEnabled] = useState(false);
  // Step 5 - Tickets
  const [tickets, setTickets] = useState<TicketType[]>([
    { id: "1", name: "General Admission", price: 50, capacity: 200, description: "", visibility: "public", salesStart: "", salesEnd: "" },
  ]);
  const [openTickets, setOpenTickets] = useState<string[]>(["1"]);
  // Step 7 - Guestlist
  const [guestlist, setGuestlist] = useState<{ name: string; email: string }[]>([]);
  const [guestlistMax, setGuestlistMax] = useState<string>("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [bulkText, setBulkText] = useState("");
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
      { key: "tickets", label: STEP_LABELS.tickets },
    ];
    if (ticketingMode === "seat-map") list.push({ key: "seatMap", label: STEP_LABELS.seatMap });
    if (guestlistEnabled) list.push({ key: "guestlist", label: STEP_LABELS.guestlist });
    list.push({ key: "pr", label: STEP_LABELS.pr }, { key: "media", label: STEP_LABELS.media }, { key: "review", label: STEP_LABELS.review });
    return list;
  }, [ticketingMode, guestlistEnabled]);

  const stepParam = parseInt(searchParams.get("step") || "0", 10) || 0;
  const currentIndex = Math.min(Math.max(stepParam, 0), steps.length - 1);
  const current = steps[currentIndex];

  // pushState on navigation so browser Back steps back through the wizard.
  const goToIndex = (i: number) => {
    const target = Math.min(Math.max(i, 0), steps.length - 1);
    if (target === currentIndex) return;
    setVisited((prev) => new Set(prev).add(current.key));
    const next = new URLSearchParams(searchParams);
    next.set("step", String(target));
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

  useEffect(() => {
    fetchOrganizerVenues().then(setVenues).catch(() => {});
  }, []);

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
        if (w.basics && typeof w.basics === "object") setBasics((prev) => ({ ...prev, ...(w.basics as typeof basics) }));
        if (w.dateVenue && typeof w.dateVenue === "object") setDateVenue((prev) => ({ ...prev, ...(w.dateVenue as typeof dateVenue) }));
        if (w.capacity && typeof w.capacity === "object") setCapacity((prev) => ({ ...prev, ...(w.capacity as typeof capacity) }));
        if (w.ticketingMode === "seat-map" || w.ticketingMode === "normal") setTicketingMode(w.ticketingMode);
        if (typeof w.passMode === "boolean") setPassMode(w.passMode);
        if (typeof w.tablesEnabled === "boolean") setTablesEnabled(w.tablesEnabled);
        if (typeof w.guestlistEnabled === "boolean") setGuestlistEnabled(w.guestlistEnabled);
        if (Array.isArray(w.tickets)) {
          const loaded = w.tickets as TicketType[];
          setTickets(loaded);
          setOpenTickets(loaded.length ? [loaded[0].id] : []);
        }
        if (Array.isArray(w.guestlist)) setGuestlist(w.guestlist as { name: string; email: string }[]);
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
  useEffect(() => {
    if (baselinePendingRef.current) {
      baselinePendingRef.current = false;
      setLastSavedJson(wizardJson);
    }
  }, [wizardJson]);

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
      out.push({ step: "dateVenue", field: "endDate", message: "Event end must be after the start" });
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
    prLinks.forEach((p, i) => {
      if (p.commission < 0 || p.commission > 100) {
        out.push({ step: "pr", field: `pr-${i}-commission`, message: `PR row ${i + 1}: commission must be between 0 and 100` });
      }
    });
    return out;
  }, [basics.title, dateVenue, capacity, tickets, prLinks]);

  const stepSeen = (key: StepKey) => submitAttempted || visited.has(key);
  const fieldError = (stepKey: StepKey, field: string): string | null => {
    if (!stepSeen(stepKey)) return null;
    return issues.find((i) => i.step === stepKey && i.field === field)?.message ?? null;
  };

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
    // New venue typed in free text → save it for next time (best-effort).
    const venueName = dateVenue.venue.trim();
    if (venueName && !venues.some((v) => v.name.toLowerCase() === venueName.toLowerCase())) {
      void createOrganizerVenue({ name: venueName, address: dateVenue.address || undefined })
        .then(() => fetchOrganizerVenues().then(setVenues))
        .catch(() => {});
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
    if (savingRef.current) return;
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
    if (issues.length > 0) {
      toast({
        title: `Fix ${issues.length} issue${issues.length === 1 ? "" : "s"} before submitting`,
        description: "Each item in the checklist jumps to its step.",
        variant: "destructive",
      });
      return;
    }
    if (savingRef.current) return;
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
  const runAutosave = useCallback(async () => {
    const id = editIdRef.current;
    if (!id || savingRef.current) return;
    savingRef.current = true;
    setAutoSaving(true);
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
    }
  }, []);

  useEffect(() => {
    if (!editId || !dirty || loading) return;
    if (!basics.title.trim()) return; // can't save without a title — status stays "Unsaved changes"
    const t = window.setTimeout(() => void runAutosave(), 2500);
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

  const handleCoverUpload = async (file: File) => {
    const invalid = validateMediaFile(file);
    if (invalid) {
      toast({ title: invalid, variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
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
    setGuestlist([...guestlist, { name: guestName.trim(), email: guestEmail.trim() }]);
    setGuestName("");
    setGuestEmail("");
  };

  const parseGuestLines = (text: string) => {
    const entries = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, email] = l.split(",").map((s) => s.trim());
        return name && name.toLowerCase() !== "name" ? { name, email: email || "" } : null;
      })
      .filter(Boolean) as { name: string; email: string }[];
    if (!entries.length) {
      toast({ title: "No rows found — expected lines of: name,email", variant: "destructive" });
      return;
    }
    setGuestlist((prev) => [...prev, ...entries]);
    toast({ title: `${entries.length} guests added` });
  };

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
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon" aria-label="Back to events"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div className="min-w-0">
          <h1 className="text-2xl font-heading font-bold">{editId ? "Edit Event" : "Create Event"}</h1>
          <p className="text-muted-foreground text-sm">Step {currentIndex + 1} of {steps.length}: {current.label}</p>
        </div>
        <div className="ml-auto shrink-0">{saveStatus}</div>
      </div>

      {/* Rejection banner (edit mode) */}
      {serverEvent?.status === "rejected" && (
        <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A] p-4">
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
          const showCheck = !hasIssues && seen && i !== currentIndex;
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
              {(showError || (hasIssues && seen && i === currentIndex)) && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#AA2C1F]" aria-hidden />
              )}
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
              <Label>Event Title *</Label>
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
                <Label>Start Date *</Label>
                <Input type="date" value={dateVenue.startDate} onChange={e => setDateVenue({ ...dateVenue, startDate: e.target.value })} className={errCls(fieldError("dateVenue", "startDate"))} />
                <FieldErr msg={fieldError("dateVenue", "startDate")} />
              </div>
              <div>
                <Label>Start Time *</Label>
                <Input type="time" value={dateVenue.startTime} onChange={e => setDateVenue({ ...dateVenue, startTime: e.target.value })} className={errCls(fieldError("dateVenue", "startTime"))} />
                <FieldErr msg={fieldError("dateVenue", "startTime")} />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="date" value={dateVenue.endDate} onChange={e => setDateVenue({ ...dateVenue, endDate: e.target.value })} className={errCls(fieldError("dateVenue", "endDate"))} />
                <FieldErr msg={fieldError("dateVenue", "endDate")} />
              </div>
              <div>
                <Label>End Time</Label>
                <Input type="time" value={dateVenue.endTime} onChange={e => setDateVenue({ ...dateVenue, endTime: e.target.value })} className={errCls(fieldError("dateVenue", "endDate"))} />
              </div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">Venue</h3>
              <div>
                <Label>Venue Name *</Label>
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
                  {venues.map(v => <option key={v.id} value={v.name} />)}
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
            <p className="text-xs text-muted-foreground">
              The step list adapts: Seat Map appears only in seat-map mode, Guestlist only when enabled below.
            </p>
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-semibold">Optional Modules</h3>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Pass Mode (Multi-day)</p><p className="text-xs text-muted-foreground">Enable day blocks + full pass logic</p></div>
                <Switch checked={passMode} onCheckedChange={setPassMode} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Tables</p><p className="text-xs text-muted-foreground">Enable table reservations</p></div>
                <Switch checked={tablesEnabled} onCheckedChange={setTablesEnabled} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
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
                <span className="shrink-0 rounded-full border border-[#E8E8C4]/12 bg-black/25 px-2.5 py-1 text-xs text-[#9C9C78] tabular-nums">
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
                  <div key={ticket.id} className="p-4 rounded-lg bg-secondary/50 space-y-3">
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
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Seat Map (only present in seat-map mode) */}
        {current.key === "seatMap" && (
          <>
            <h2 className="text-lg font-semibold">Seat Map</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button disabled className="p-6 rounded-xl border-2 border-border text-center opacity-50 cursor-not-allowed">
                  <p className="font-medium text-sm">Choose Template</p>
                  <p className="text-xs text-muted-foreground mt-1">Select from available layouts</p>
                </button>
                <button disabled className="p-6 rounded-xl border-2 border-border text-center opacity-50 cursor-not-allowed">
                  <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                  <p className="font-medium text-sm">Upload AI Floor-Map</p>
                </button>
                <button disabled className="p-6 rounded-xl border-2 border-border text-center opacity-50 cursor-not-allowed">
                  <p className="font-medium text-sm">Draw Manually</p>
                  <p className="text-xs text-muted-foreground mt-1">Draw sections/boxes</p>
                </button>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Seat-map editor coming soon — your ticket types from the Tickets step are used in the meantime.
              </p>
            </div>
          </>
        )}

        {/* Guestlist (only present when enabled) */}
        {current.key === "guestlist" && (
          <>
            <h2 className="text-lg font-semibold">Guestlist</h2>
            <div className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => guestCsvRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" /> CSV Upload
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-11 sm:h-9"
                  onClick={() => {
                    const blob = new Blob(["name,email\nJane Doe,jane@example.com\nSami K,\n"], { type: "text/csv" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "guestlist-sample.csv";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="h-4 w-4 mr-1" /> Sample CSV
                </Button>
                <input
                  ref={guestCsvRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) parseGuestLines(await f.text());
                    e.target.value = "";
                  }}
                />
              </div>
              <CollapsibleSection title="Bulk paste" storageKey="wizard-guest-bulk">
                <div className="space-y-2">
                  <Label className="text-xs">One guest per line: name, email</Label>
                  <Textarea rows={4} placeholder={"Jane Doe, jane@example.com\nSami K"} value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
                  <Button size="sm" className="h-11 sm:h-9" onClick={() => { parseGuestLines(bulkText); setBulkText(""); }}>
                    <Plus className="h-3 w-3 mr-1" /> Add lines
                  </Button>
                </div>
              </CollapsibleSection>
              <div className="p-4 rounded-lg bg-secondary/50">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div><Label className="text-xs">Name *</Label><Input placeholder="Guest name" value={guestName} onChange={(e) => setGuestName(e.target.value)} /></div>
                  <div><Label className="text-xs">Email (optional)</Label><Input placeholder="guest@email.com" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} /></div>
                </div>
                <Button size="sm" className="h-11 sm:h-9" onClick={addGuest}><Plus className="h-3 w-3 mr-1" /> Add to List</Button>
              </div>
              {guestlist.length > 0 && (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {guestlist.map((g, i) => (
                    <div key={`${g.name}-${i}`} className="flex items-center justify-between px-3 py-2 rounded-lg bg-secondary/40">
                      <span className="text-sm">{g.name} <span className="text-xs text-muted-foreground">{g.email}</span></span>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Remove ${g.name}`} onClick={() => setGuestlist(guestlist.filter((_, j) => j !== i))}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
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
                <div key={i} className="p-3 rounded-lg bg-secondary/50 space-y-2">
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
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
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
                    <div key={url} className="relative">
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

              <ReviewCard title={`Tickets (${tickets.length}) — ${ticketingMode === "seat-map" ? "Seat Map" : "Normal"}`} onEdit={() => goToKey("tickets")}>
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
                    <img key={url} src={url} alt={`Gallery ${i + 1}`} className="h-14 w-14 object-cover rounded-lg" />
                  ))}
                  {media.gallery.length > 6 && <span className="text-xs text-muted-foreground">+{media.gallery.length - 6} more</span>}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {media.gallery.length} gallery image(s){media.promoVideo ? " · promo video linked" : ""}
                </p>
              </ReviewCard>

              {/* Publish blockers */}
              {issues.length > 0 ? (
                <div className="p-4 rounded-lg border border-[#AA2C1F]/40 bg-[#3A0D0A]/30 space-y-2">
                  <p className="text-sm font-medium text-[#E5D4CC] flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> Publish blockers ({issues.length})
                  </p>
                  <ul className="space-y-1.5">
                    {issues.map((iss) => (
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
      {submitAttempted && issues.length > 0 && current.key !== "review" && (
        <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/40 p-4 space-y-2">
          <p className="text-sm font-medium text-[#E5D4CC] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> Fix before submitting ({issues.length})
          </p>
          <ul className="space-y-1.5">
            {issues.map((iss) => (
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
