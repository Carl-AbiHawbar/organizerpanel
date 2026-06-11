import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, ScanLine, Smartphone, Globe, Wifi, WifiOff, Trash2, CheckCircle, AlertTriangle,
  Camera, X, XCircle, Undo2, DoorOpen,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { VendorLoading } from "@/components/vendor/VendorUi";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import {
  PageHeader,
  FilterChips,
  SearchInput,
  SortMenu,
  EmptyState,
  ErrorState,
  RefreshControl,
  StatusBadge,
  CollapsibleSection,
  Bar,
} from "@/components/vendor/VendorKit";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { fmtNumber, fmtTime, fmtTimeAgo, clampPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  checkinByCode,
  createScanner,
  deleteScanner,
  fetchOrganizerAttendees,
  fetchOrganizerEvents,
  fetchRecentCheckins,
  fetchScanners,
  setAttendeeCheckin,
  type CheckinResult,
  type OrganizerAttendee,
  type OrganizerEventRow,
  type RecentCheckin,
  type ScannerAccount,
} from "@/services/organizerApi";

/* ── BarcodeDetector has no lib.dom types yet — minimal local shape, feature-detected. ── */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorInstance {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined" || !("BarcodeDetector" in window)) return null;
  return (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
}

const cameraScanSupported =
  typeof window !== "undefined" &&
  "BarcodeDetector" in window &&
  typeof navigator !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia);

type ScanOutcome =
  | { kind: "success"; result: CheckinResult }
  | { kind: "duplicate"; result: CheckinResult }
  | { kind: "undone"; buyerName: string }
  | { kind: "error"; message: string; code: string };

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Unknown error");

/* ── Attendee fallback search — mounts (and fetches, softly) only when the section opens. ── */
function AttendeeFinder({
  eventId,
  refreshSignal,
  canCheckin,
  checking,
  onCheckin,
}: {
  eventId: string;
  refreshSignal: number;
  canCheckin: boolean;
  checking: boolean;
  onCheckin: (attendee: OrganizerAttendee) => void;
}) {
  const { data, loading } = useSoftData<OrganizerAttendee[]>(
    () => fetchOrganizerAttendees(eventId === "all" ? undefined : eventId),
    [eventId, refreshSignal]
  );
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!data || needle.length < 2) return [];
    return data
      .filter(
        (a) =>
          a.name.toLowerCase().includes(needle) ||
          (a.email || "").toLowerCase().includes(needle) ||
          (a.phone || "").toLowerCase().includes(needle) ||
          (a.ticketCode || "").toLowerCase().includes(needle)
      )
      .slice(0, 8);
  }, [data, needle]);

  if (!loading && !data) {
    return <p className="text-xs text-muted-foreground">Attendee list unavailable right now.</p>;
  }

  return (
    <div className="space-y-3">
      <SearchInput value={q} onChange={setQ} placeholder="Name, email, phone or ticket code…" />
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading attendees…</p>
      ) : needle.length < 2 ? (
        <p className="text-xs text-muted-foreground">
          Type at least 2 characters to search {data ? `${fmtNumber(data.length)} attendees` : "attendees"}.
        </p>
      ) : matches.length === 0 ? (
        <p className="text-xs text-muted-foreground">No attendees match “{q}”.</p>
      ) : (
        <div className="space-y-2">
          {matches.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-xl border border-[#E8E8C4]/8 bg-black/20 p-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{a.name}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {a.ticketType} × {a.quantity}
                  {eventId === "all" ? ` · ${a.eventTitle}` : ""}
                  {a.ticketCode ? ` · ${a.ticketCode}` : ""}
                </p>
              </div>
              {a.checkedIn ? (
                <Badge variant="secondary" className="bg-success/10 text-success shrink-0">
                  In{a.checkInTime ? ` · ${fmtTime(a.checkInTime)}` : ""}
                </Badge>
              ) : canCheckin ? (
                <Button
                  className="h-11 px-4 shrink-0 bg-primary hover:bg-primary/90"
                  disabled={checking}
                  onClick={() => onCheckin(a)}
                >
                  Check in
                </Button>
              ) : (
                <Badge variant="outline" className="shrink-0">Pending</Badge>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VendorCheckin() {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("checkin", "edit");
  const canUndo = can("attendees", "edit");
  const canFindAttendees = can("attendees", "view");

  const [searchParams] = useSearchParams();

  // Event scope: drives the progress card, recent feed filter, attendee finder and
  // the wrong-event note on scan results. Deep-linkable via ?eventId= from Events.
  const [eventScope, setEventScope] = useState<string>(() => searchParams.get("eventId") || "all");

  // Data (instant-feedback lifecycle: skeleton first load, dim + keep data after)
  const eventsState = useSoftData<OrganizerEventRow[]>(fetchOrganizerEvents, []);
  const scannersState = useOrganizerData<ScannerAccount[]>(fetchScanners, []);
  const recentState = useSoftData<RecentCheckin[]>(fetchRecentCheckins, []);
  const events = eventsState.data;
  const scannersData = scannersState.data;
  const scanners = useMemo(() => scannersData ?? [], [scannersData]);

  // Web scanner state
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [finderBump, setFinderBump] = useState(0);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  // Camera scanning
  const [scanOpen, setScanOpen] = useState(false);
  const [cameraState, setCameraState] = useState<"starting" | "scanning" | "error">("starting");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanPausedRef = useRef(false);

  // Scanner list controls
  const [search, setSearch] = useState("");
  const [scannerStatus, setScannerStatus] = useState("all");
  const [scannerSort, setScannerSort] = useState("lastActive");

  // Create scanner dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEventId, setNewEventId] = useState("all");
  const [newTag, setNewTag] = useState("gate:main");
  const [creating, setCreating] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<ScannerAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const recentRefresh = recentState.refresh;

  /* ── One check-in flow for typed codes, camera scans and attendee-search taps. ── */
  const submitCode = useCallback(
    async (raw: string, opts?: { fromCamera?: boolean }) => {
      const trimmed = raw.trim();
      if (!trimmed || checkingRef.current) return;
      checkingRef.current = true;
      setChecking(true);
      try {
        const result = await checkinByCode(trimmed, "web");
        setOutcome(result.duplicate ? { kind: "duplicate", result } : { kind: "success", result });
        if (!result.duplicate) setCode("");
        setFinderBump((n) => n + 1);
        void recentRefresh();
      } catch (e) {
        const message = errMsg(e);
        setOutcome({ kind: "error", message, code: trimmed });
        toast({ variant: "destructive", title: "Check-in failed", description: message });
      } finally {
        checkingRef.current = false;
        setChecking(false);
        // Door flow: the code box is always ready for the next ticket.
        if (!opts?.fromCamera) window.setTimeout(() => scanInputRef.current?.focus(), 50);
      }
    },
    [recentRefresh, toast]
  );

  const handleUndo = useCallback(async () => {
    if (!outcome || outcome.kind !== "success" || undoing) return;
    const order = outcome.result.order;
    setUndoing(true);
    try {
      await setAttendeeCheckin(order.id, false);
      setOutcome({ kind: "undone", buyerName: order.buyerName });
      setFinderBump((n) => n + 1);
      void recentRefresh();
      toast({ title: "Check-in undone", description: `${order.buyerName} is marked as not checked in.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not undo check-in", description: errMsg(e) });
    } finally {
      setUndoing(false);
    }
  }, [outcome, undoing, recentRefresh, toast]);

  /* ── Camera loop: rear camera + BarcodeDetector(qr_code); tracks stopped on close/unmount. ── */
  useEffect(() => {
    if (!scanOpen) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    const video = videoRef.current;
    setCameraState("starting");
    scanPausedRef.current = false;

    const start = async () => {
      const Ctor = getBarcodeDetectorCtor();
      if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch {
        if (!cancelled) setCameraState("error");
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      if (cancelled) return;
      setCameraState("scanning");
      let detector: BarcodeDetectorInstance;
      try {
        detector = new Ctor({ formats: ["qr_code"] });
      } catch {
        if (!cancelled) setCameraState("error");
        return;
      }
      const tick = async () => {
        if (cancelled) return;
        if (!scanPausedRef.current && video && video.readyState >= 2) {
          try {
            const found = await detector.detect(video);
            const raw = found[0]?.rawValue?.trim();
            if (raw && !cancelled && !scanPausedRef.current) {
              scanPausedRef.current = true;
              navigator.vibrate?.(50);
              void submitCode(raw, { fromCamera: true });
              // Auto-resume scanning shortly after — staff keeps the camera up.
              window.setTimeout(() => {
                scanPausedRef.current = false;
              }, 1500);
            }
          } catch {
            /* a single failed frame shouldn't kill the loop */
          }
        }
        if (!cancelled) timer = window.setTimeout(() => void tick(), 250);
      };
      void tick();
    };
    void start();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      scanPausedRef.current = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
    };
  }, [scanOpen, submitCode]);

  /* ── Passive polling: recent feed every 15s while the tab is visible (no countdowns). ── */
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void recentRefresh();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [recentRefresh]);

  const handleCreateScanner = async () => {
    const name = newName.trim();
    if (!name) {
      toast({ variant: "destructive", title: "Name required", description: "Please enter a scanner name." });
      return;
    }
    setCreating(true);
    try {
      await createScanner({
        name,
        eventId: newEventId === "all" ? undefined : newEventId,
        tag: newTag.trim() || "gate:main",
      });
      toast({ title: "Scanner created", description: `"${name}" is ready to scan.` });
      setCreateOpen(false);
      setNewName("");
      setNewEventId("all");
      setNewTag("gate:main");
      void scannersState.refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Could not create scanner", description: errMsg(e) });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteScanner = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteScanner(deleteTarget.id);
      toast({ title: "Scanner deleted", description: `"${deleteTarget.name}" was removed.` });
      setDeleteTarget(null);
      void scannersState.refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete scanner", description: errMsg(e) });
    } finally {
      setDeleting(false);
    }
  };

  /* ── Derived: door progress for the scoped event(s). ── */
  const progress = useMemo(() => {
    if (!events) return null;
    const rows = eventScope === "all" ? events : events.filter((e) => e.id === eventScope);
    const sold = rows.reduce((s, e) => s + (Number(e.ticketsSold) || 0), 0);
    const ins = rows.reduce((s, e) => s + (Number(e.checkins) || 0), 0);
    return { sold, ins, pct: sold > 0 ? clampPct((ins / sold) * 100) : 0 };
  }, [events, eventScope]);

  const scopedEventTitle = useMemo(
    () => (eventScope !== "all" ? events?.find((e) => e.id === eventScope)?.title : undefined),
    [events, eventScope]
  );

  const wrongEvent =
    Boolean(scopedEventTitle) &&
    outcome != null &&
    (outcome.kind === "success" || outcome.kind === "duplicate") &&
    outcome.result.order.eventTitle !== scopedEventTitle;

  const wrongEventNote = wrongEvent && (outcome.kind === "success" || outcome.kind === "duplicate") ? (
    <p className="flex items-center gap-1.5 text-xs text-amber-400">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      This ticket is for “{outcome.result.order.eventTitle}” — not the selected event.
    </p>
  ) : null;

  /* ── Shared result banner (also shown inside the camera overlay). ── */
  const outcomeBanner = !outcome ? null : outcome.kind === "success" ? (
    <div className="rounded-xl border border-success/30 bg-success/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="flex items-center gap-2 font-semibold text-success text-base">
            <CheckCircle className="h-5 w-5 shrink-0" /> Checked in
          </p>
          <p className="text-sm text-muted-foreground">
            {outcome.result.order.buyerName} · {outcome.result.order.eventTitle} · {outcome.result.order.ticketType} × {outcome.result.order.quantity}
          </p>
          {wrongEventNote}
        </div>
        {canUndo && (
          <Button
            variant="outline"
            className="h-11 shrink-0"
            disabled={undoing}
            onClick={() => void handleUndo()}
          >
            <Undo2 className="h-4 w-4 mr-1.5" />
            {undoing ? "Undoing…" : "Undo"}
          </Button>
        )}
      </div>
    </div>
  ) : outcome.kind === "duplicate" ? (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1">
      <p className="flex items-center gap-2 font-semibold text-amber-400 text-base">
        <AlertTriangle className="h-5 w-5 shrink-0" /> Already checked in
      </p>
      <p className="text-sm text-muted-foreground">
        {outcome.result.order.buyerName} · {outcome.result.order.eventTitle} · {outcome.result.order.ticketType} × {outcome.result.order.quantity}
      </p>
      {wrongEventNote}
    </div>
  ) : outcome.kind === "undone" ? (
    <div className="rounded-xl border border-[#E8E8C4]/15 bg-black/25 p-4 space-y-1">
      <p className="flex items-center gap-2 font-semibold text-[#C9C9A4] text-base">
        <Undo2 className="h-5 w-5 shrink-0" /> Check-in undone
      </p>
      <p className="text-sm text-muted-foreground">{outcome.buyerName} is back to not checked in.</p>
    </div>
  ) : (
    <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/40 p-4 space-y-1">
      <p className="flex items-center gap-2 font-semibold text-[#E5D4CC] text-base">
        <XCircle className="h-5 w-5 shrink-0 text-[#AA2C1F]" /> Check-in failed
      </p>
      <p className="text-sm text-muted-foreground break-words">
        {outcome.message} <span className="font-mono">({outcome.code})</span>
      </p>
    </div>
  );

  /* ── Derived: recent feed scoped to the selected event. ── */
  const recentScoped = useMemo(() => {
    const rows = recentState.data ?? [];
    return eventScope === "all" ? rows : rows.filter((r) => r.eventId === eventScope);
  }, [recentState.data, eventScope]);

  /* ── Derived: scanner list (search + status filter + sort). ── */
  const q = search.toLowerCase();
  const statusCounts = useMemo(() => {
    let online = 0;
    let offline = 0;
    for (const s of scanners) {
      if (s.status === "online") online += 1;
      else offline += 1;
    }
    return { online, offline };
  }, [scanners]);

  const filteredScanners = useMemo(() => {
    const rows = scanners.filter(
      (s) =>
        (scannerStatus === "all" || s.status === scannerStatus) &&
        (s.name.toLowerCase().includes(q) || s.tag.toLowerCase().includes(q) || s.event.toLowerCase().includes(q))
    );
    const sorted = [...rows];
    if (scannerSort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (scannerSort === "scans") {
      sorted.sort((a, b) => (Number(b.scans) || 0) - (Number(a.scans) || 0));
    } else {
      sorted.sort(
        (a, b) =>
          (b.lastActive ? Date.parse(b.lastActive) : 0) - (a.lastActive ? Date.parse(a.lastActive) : 0)
      );
    }
    return sorted;
  }, [scanners, q, scannerStatus, scannerSort]);

  const scannersFiltered = Boolean(search.trim()) || scannerStatus !== "all";

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Check-in"
        subtitle="Scan tickets and manage door staff"
        actions={
          <>
            <RefreshControl
              refreshing={scannersState.refreshing || eventsState.refreshing}
              onRefresh={() => {
                void eventsState.refresh();
                void scannersState.refresh();
                void recentState.refresh();
              }}
              lastUpdated={scannersState.lastUpdated}
            />
            {canEdit && (
              <Button
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90 shrink-0"
                onClick={() => setCreateOpen(true)}
                aria-label="Create scanner account"
              >
                <Plus className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Create Scanner Account</span>
              </Button>
            )}
          </>
        }
      />

      {/* ── Door progress — checked in vs sold for the scoped event(s) ── */}
      {eventsState.loading ? (
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="h-5 w-40 rounded-md bg-[#F6F6D6]/10 animate-pulse mb-3" aria-hidden />
          <div className="h-2 w-full rounded-full bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
        </div>
      ) : events ? (
        <div className={cn("glass-card rounded-2xl p-4 sm:p-5", eventsState.refreshing && "opacity-60")}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-primary/10 shrink-0"><DoorOpen className="h-5 w-5 text-primary" /></div>
              <div className="min-w-0">
                <h3 className="font-semibold text-sm">Door progress</h3>
                <p className="text-xs text-muted-foreground truncate">
                  {scopedEventTitle || "All events"} — also scopes the scanner, recent feed and search
                </p>
              </div>
            </div>
            <Select value={eventScope} onValueChange={setEventScope}>
              <SelectTrigger className="w-full sm:w-72 h-11 sm:h-10" aria-label="Filter by event">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {events.map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>{ev.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {progress && (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-2xl font-semibold tabular-nums">
                  {fmtNumber(progress.ins)}{" "}
                  <span className="text-sm text-muted-foreground font-normal">/ {fmtNumber(progress.sold)} checked in</span>
                </p>
                <span className="text-sm tabular-nums text-[#C9C9A4]">{Math.round(progress.pct)}%</span>
              </div>
              <Bar value={progress.ins} max={progress.sold} className="h-2" />
            </div>
          )}
        </div>
      ) : null}

      {/* ── The scanner — front and center, built for one thumb at the door ── */}
      <div className="glass-card rounded-2xl p-4 sm:p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="p-2 rounded-lg bg-primary/10"><ScanLine className="h-5 w-5 text-primary" /></div>
          <div>
            <h3 className="font-semibold text-sm">Scan a ticket</h3>
            <p className="text-xs text-muted-foreground">Type or paste a TZ-… ticket code or order ID</p>
          </div>
        </div>
        {canEdit ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                ref={scanInputRef}
                placeholder="TZ-…"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void submitCode(code); }}
                disabled={checking}
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                enterKeyHint="go"
                className="h-12 text-base sm:text-lg font-mono tracking-wide"
              />
              <Button
                className="h-12 px-6 bg-primary hover:bg-primary/90 text-base shrink-0"
                disabled={checking || !code.trim()}
                onClick={() => void submitCode(code)}
              >
                <ScanLine className="h-5 w-5 mr-2" />
                {checking ? "Checking…" : "Check in"}
              </Button>
            </div>
            {cameraScanSupported ? (
              <Button
                variant="outline"
                className="h-11 w-full sm:w-auto"
                onClick={() => setScanOpen(true)}
                disabled={checking}
              >
                <Camera className="h-4 w-4 mr-2" /> Scan with camera
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Camera scanning isn’t supported in this browser — type or paste the code above.
              </p>
            )}
            {outcomeBanner}
            {canFindAttendees && (
              <CollapsibleSection title="Find by name" storageKey="checkin-find-by-name">
                <AttendeeFinder
                  eventId={eventScope}
                  refreshSignal={finderBump}
                  canCheckin={canEdit}
                  checking={checking}
                  onCheckin={(a) => void submitCode(a.ticketCode || a.orderId)}
                />
              </CollapsibleSection>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">You need check-in edit access to use the web scanner.</p>
        )}
      </div>

      {/* ── Recent check-ins — polled every 15s while visible, scoped to the event filter ── */}
      <div className="glass-card rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="font-semibold text-sm">
            Recent Check-ins
            {!recentState.loading && recentState.data ? (
              <span className="ml-2 text-xs text-muted-foreground font-normal tabular-nums">
                {recentScoped.length}{eventScope !== "all" ? ` of ${recentState.data.length}` : ""}
              </span>
            ) : null}
          </h3>
          <RefreshControl
            refreshing={recentState.refreshing}
            onRefresh={() => void recentState.refresh()}
            lastUpdated={recentState.lastUpdated}
          />
        </div>
        {recentState.loading ? (
          <div className="space-y-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
            ))}
          </div>
        ) : !recentState.data ? (
          <p className="text-xs text-muted-foreground">Couldn’t load recent check-ins — try Refresh.</p>
        ) : recentScoped.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No check-ins yet{eventScope !== "all" ? " for this event" : ""}.
          </p>
        ) : (
          <div className={cn("space-y-2", recentState.refreshing && "opacity-60")}>
            {recentScoped.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 text-xs border-b border-border/50 last:border-0 pb-2 last:pb-0">
                <div className="min-w-0">
                  <p className="font-medium truncate">{r.buyerName}</p>
                  <p className="text-muted-foreground truncate">{r.eventTitle} · qty {r.qty}</p>
                </div>
                <div className="text-right shrink-0">
                  <Badge variant="outline" className="text-[10px]">{r.source}</Badge>
                  <p className="text-muted-foreground mt-1 tabular-nums">{fmtTimeAgo(r.time)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Scanner accounts: search + status chips + sort ── */}
      <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search scanners…"
            className="flex-1"
          />
          <SortMenu
            value={scannerSort}
            onChange={setScannerSort}
            options={[
              { value: "lastActive", label: "Last active" },
              { value: "name", label: "Name A–Z" },
              { value: "scans", label: "Most scans" },
            ]}
            className="w-full sm:w-auto"
          />
        </div>
        <FilterChips
          aria-label="Filter scanners by status"
          value={scannerStatus}
          onChange={setScannerStatus}
          options={[
            { value: "all", label: "All", count: scanners.length },
            { value: "online", label: "Online", count: statusCounts.online },
            { value: "offline", label: "Offline", count: statusCounts.offline },
          ]}
        />
        {scannersFiltered && !scannersState.loading ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {filteredScanners.length} of {scanners.length} scanners
          </p>
        ) : null}
      </div>

      <div className="glass-card rounded-xl overflow-hidden">
        {scannersState.loading ? (
          <VendorLoading label="Loading scanners…" />
        ) : scannersState.error ? (
          <ErrorState message={scannersState.error} onRetry={() => void scannersState.refresh()} />
        ) : scanners.length === 0 ? (
          <EmptyState
            icon={ScanLine}
            title="No scanner accounts yet"
            hint="Create one for each gate or staff member — scans are tallied per account."
            action={
              canEdit ? (
                <Button className="h-11 bg-primary hover:bg-primary/90" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" /> Create Scanner Account
                </Button>
              ) : undefined
            }
          />
        ) : filteredScanners.length === 0 ? (
          <EmptyState
            icon={ScanLine}
            title="No scanners match"
            hint="Try a different search or clear the filters."
            action={
              <Button variant="outline" className="h-11" onClick={() => { setSearch(""); setScannerStatus("all"); }}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className={cn(scannersState.refreshing && "opacity-60")}>
            {/* Mobile cards */}
            <div className="md:hidden">
              <div className="divide-y divide-border/60">
                {filteredScanners.map((s) => (
                  <div key={s.id} className="p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{s.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{s.event} · {s.tag}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {fmtNumber(s.scans)} scans{s.lastActive ? ` · ${fmtTimeAgo(s.lastActive)}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={s.status} className="shrink-0" />
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(s)}
                        aria-label={`Delete ${s.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead>Scanner</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Tag</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Scans</TableHead>
                    <TableHead>Last Active</TableHead>
                    {canEdit && <TableHead className="w-[60px]"></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredScanners.map((s) => (
                    <TableRow key={s.id} className="border-border">
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.event}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{s.tag}</Badge></TableCell>
                      <TableCell><StatusBadge status={s.status} /></TableCell>
                      <TableCell className="tabular-nums">{fmtNumber(s.scans)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {s.lastActive ? fmtTimeAgo(s.lastActive) : "—"}
                      </TableCell>
                      {canEdit && (
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteTarget(s)}
                            aria-label={`Delete ${s.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* ── Help & scanner app — reference info, collapsed out of the way ── */}
      <CollapsibleSection title="Help & scanner app" storageKey="checkin-help">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="rounded-xl border border-[#E8E8C4]/10 bg-black/20 p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-primary/10"><Smartphone className="h-5 w-5 text-primary" /></div>
              <div>
                <h3 className="font-semibold text-sm">Scanner App (Main)</h3>
                <p className="text-xs text-muted-foreground">Offline-first, syncs when connected</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="text-xs"><Wifi className="h-3 w-3 mr-1" /> Live Updates</Badge>
              <Badge variant="outline" className="text-xs"><WifiOff className="h-3 w-3 mr-1" /> Offline Support</Badge>
            </div>
          </div>
          <div className="rounded-xl border border-[#E8E8C4]/10 bg-black/20 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-accent/10"><Globe className="h-5 w-5 text-accent" /></div>
              <h3 className="font-semibold text-sm">How Scanning Works</h3>
            </div>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>• Scan order QR → show all items in the order</li>
              <li>• Staff selects what to check in (supports partial quantities)</li>
              <li>• Search by name, phone, or order ID</li>
              <li>• Offline: first sync wins, later sync flagged as duplicate</li>
            </ul>
          </div>
        </div>
      </CollapsibleSection>

      {/* ── Camera scan overlay (progressive: only reachable when BarcodeDetector exists) ── */}
      {scanOpen && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col" role="dialog" aria-label="Camera scanner">
          <div className="flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <p className="text-sm font-medium text-[#E8E8C4] flex items-center gap-2">
              <Camera className="h-4 w-4" /> Scan QR code
              {scopedEventTitle ? <span className="text-xs text-[#9C9C78] font-normal truncate">· {scopedEventTitle}</span> : null}
            </p>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close camera"
              className="h-11 w-11 text-[#E8E8C4] hover:text-[#F6F6D6]"
              onClick={() => setScanOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <video
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-cover"
              playsInline
              muted
              autoPlay
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-56 h-56 rounded-2xl border-2 border-[#F6F6D6]/70" aria-hidden />
            </div>
            {cameraState === "starting" && (
              <p className="absolute inset-x-0 bottom-4 text-center text-sm text-[#C9C9A4]">Starting camera…</p>
            )}
            {cameraState === "error" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-black/80">
                <AlertTriangle className="h-8 w-8 text-amber-400" />
                <p className="text-sm text-[#C9C9A4] max-w-xs">
                  Camera unavailable — allow camera access, or close this and type the code instead.
                </p>
                <Button variant="outline" className="h-11" onClick={() => setScanOpen(false)}>Close</Button>
              </div>
            )}
          </div>
          <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2">
            {outcomeBanner}
            <p className="text-xs text-center text-[#9C9C78]">
              Point the camera at the ticket QR — scanning resumes automatically.
            </p>
          </div>
        </div>
      )}

      {/* Create Scanner — responsive (bottom sheet on phones) */}
      <ResponsiveModal
        open={createOpen}
        onOpenChange={(open) => { if (!creating) setCreateOpen(open); }}
        dismissible={!creating}
        title="Create Scanner Account"
        description="Add a scanning staff account for the door."
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button
              className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
              onClick={() => void handleCreateScanner()}
              disabled={creating || !newName.trim()}
            >
              {creating ? "Creating…" : "Create Scanner"}
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="scanner-name">Name</Label>
            <Input
              id="scanner-name"
              placeholder="e.g. Gate Staff 1"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-11 sm:h-10"
            />
          </div>
          <div className="space-y-2">
            <Label>Event</Label>
            <Select value={newEventId} onValueChange={setNewEventId}>
              <SelectTrigger className="h-11 sm:h-10">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {(events ?? []).map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>{ev.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="scanner-tag">Tag</Label>
            <Input
              id="scanner-tag"
              placeholder="gate:main"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              className="h-11 sm:h-10"
            />
          </div>
        </div>
      </ResponsiveModal>

      {/* Delete Scanner — responsive confirm */}
      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}
        title="Delete scanner account?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will no longer be able to scan tickets. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        busyLabel="Deleting…"
        destructive
        busy={deleting}
        onConfirm={handleDeleteScanner}
      />
    </div>
  );
}
