import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InstallmentsPanel } from "@/components/vendor/InstallmentsPanel";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  AlertTriangle, Archive, ArrowLeft, Calendar, CheckCircle, ChevronLeft, ChevronRight, ClipboardList, Clock, Copy, DollarSign, Download,
  Edit, ExternalLink, Link2, MapPin, Megaphone, MoreHorizontal, Plus, ScanLine, Share2,
  ShoppingCart, Sparkles, Ticket, Trash2, Users, XCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  fetchOrganizerEvent,
  fetchOrganizerOrders,
  fetchOrganizerAttendees,
  fetchPrLinks,
  fetchPrAccounts,
  fetchScanners,
  fetchAnalytics,
  createPrLink,
  patchPrLink,
  deletePrLink,
  setAttendeeCheckin,
  updateOrganizerEvent,
  uploadMedia,
  organizerPublishFlow,
  organizerEventsBulk,
  deleteOrganizerEvent,
  fetchEventPresale,
  updateEventPresale,
  fetchEventPresaleSignups,
  type OrganizerOrder,
  type OrganizerAttendee,
  type PrLink,
  type EventTicketTypeStat,
  type EventShowtimeStat,
  type PresaleField,
  type EventPresaleSignup,
} from "@/services/organizerApi";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { isOrganizerDemoMode } from "@/config/organizerDemo";
import { TagInput, TagChips } from "@/components/vendor/TagInput";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import {
  Bar, CopyButton, DetailRow, DetailSheet, EmptyState, ErrorState, FilterChips, RefreshControl,
  SearchInput, SortMenu, StatCard, StatStrip, StatusBadge, statusLabel,
} from "@/components/vendor/VendorKit";
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import {
  parseGuestList,
  dedupeAgainst,
  guestKey,
  guestTypeLabel,
  guestTypeBadgeClass,
  summarizeGuestTypes,
  normalizeGuestType,
  GUEST_TYPE_SUGGESTIONS,
  type GuestEntry,
} from "@/lib/guestList";
import { readGuestFile } from "@/lib/xlsxReader";
import { cn } from "@/lib/utils";
import { buildOrganizerShareUrl } from "@/lib/prUrl";
import { useSwipe } from "@/hooks/useSwipe";
import { useActiveTabScrollIntoView } from "@/hooks/useActiveTabScrollIntoView";

type EventData = Awaited<ReturnType<typeof fetchOrganizerEvent>>;
const GUEST_PAGE_SIZE = 25;
// IN20 presale tab — sensible starting fields for an organizer who hasn't configured one yet.
const DEFAULT_PRESALE_FIELDS: PresaleField[] = [
  { key: "name", label: "Full name", type: "text", required: true },
  { key: "email", label: "Email", type: "email", required: true },
];

const statusActions: Record<string, { label: string; available: boolean }> = {
  live: { label: "Unpublish", available: true },
  draft: { label: "Publish", available: true },
  pending: { label: "Pending…", available: false },
  rejected: { label: "Republish", available: true },
  unpublished: { label: "Republish", available: true },
  archived: { label: "Unarchive", available: true },
};

function SparkTooltip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; revenue: number; tickets: number } }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E8E8C4]/15 bg-black/60 backdrop-blur-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-[#9C9C78]">{p.label}</p>
      <p className="text-[#F6F6D6] font-medium tabular-nums">{fmtMoney(p.revenue)} · {fmtNumber(p.tickets)} tickets</p>
    </div>
  );
}

export default function VendorEventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { can, me } = useOrganizer();

  // Controlled tabs so a left/right swipe can move between sections and the active
  // trigger auto-scrolls into view. tabKeys mirrors the rendered TabsTriggers.
  const [tab, setTab] = useState("overview");
  const tabKeys = ["overview", "tickets", ...(can("orders", "view") ? ["installments"] : []), "guestlist", "pr", "presale", "orders", "attendees", "checkin", "media", "publish"];
  const goTab = (dir: 1 | -1) => {
    const next = tabKeys[tabKeys.indexOf(tab) + dir];
    if (next) setTab(next);
  };
  const swipeRef = useSwipe<HTMLDivElement>({ onSwipeLeft: () => goTab(1), onSwipeRight: () => goTab(-1) });
  const tabsListRef = useActiveTabScrollIntoView<HTMLDivElement>(tab);

  /* ───────────── data (skeleton on first load, dim + keep on refetch) ───────────── */
  const eventQ = useOrganizerData<EventData>(() => {
    if (!id) throw new Error("Event not found");
    return fetchOrganizerEvent(id);
  }, [id]);
  const ordersQ = useSoftData(() => fetchOrganizerOrders(id), [id]);
  const attendeesQ = useSoftData(() => fetchOrganizerAttendees(id), [id]);
  const prLinksQ = useSoftData(() => fetchPrLinks(id), [id]);
  const scannersQ = useSoftData(() => fetchScanners(), [id]);
  const analyticsQ = useSoftData(() => fetchAnalytics("last-30", id), [id]);
  const prAccountsQ = useSoftData(() => fetchPrAccounts(), []);
  const presaleQ = useSoftData(() => (id ? fetchEventPresale(id) : Promise.resolve(null)), [id]);
  const presaleSignupsQ = useSoftData(() => (id ? fetchEventPresaleSignups(id) : Promise.resolve([])), [id]);

  // Local copies that allow optimistic updates (check-in toggle, tags, PR active…).
  const [ev, setEv] = useState<EventData | null>(null);
  useEffect(() => { if (eventQ.data) setEv(eventQ.data); }, [eventQ.data]);
  const [attendees, setAttendees] = useState<OrganizerAttendee[]>([]);
  useEffect(() => { if (attendeesQ.data) setAttendees(attendeesQ.data); }, [attendeesQ.data]);
  const [prLinks, setPrLinks] = useState<PrLink[]>([]);
  useEffect(() => { if (prLinksQ.data) setPrLinks(prLinksQ.data); }, [prLinksQ.data]);

  // Presale tab (IN20) — editable copy of the event's single presale config, synced
  // whenever a fresh fetch lands (mirrors the prLinks pattern above).
  const [presaleEnabled, setPresaleEnabled] = useState(false);
  const [presaleHeadline, setPresaleHeadline] = useState("");
  const [presaleDescription, setPresaleDescription] = useState("");
  const [presaleFields, setPresaleFields] = useState<PresaleField[]>(DEFAULT_PRESALE_FIELDS);
  const [presaleUrl, setPresaleUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!presaleQ.data) return;
    const p = presaleQ.data.presale;
    setPresaleEnabled(p ? p.enabled : false);
    setPresaleHeadline(p ? p.headline : "");
    setPresaleDescription(p ? p.description : "");
    setPresaleFields(p && p.fields.length ? p.fields : DEFAULT_PRESALE_FIELDS);
    setPresaleUrl(p ? p.publicUrl : null);
  }, [presaleQ.data]);

  // Switching events keeps the data hooks' previous payload (stale-while-revalidate), so
  // clear the local optimistic copies immediately on id change. Otherwise the header/stats
  // and mutation targets would show the PREVIOUS event until the new fetch lands.
  useEffect(() => {
    setEv(null);
    setAttendees([]);
    setPrLinks([]);
    setOrderDetail(null);
    setPresaleUrl(null);
  }, [id]);

  const orders = useMemo(() => ordersQ.data ?? [], [ordersQ.data]);
  const scanners = useMemo(
    () => (scannersQ.data ?? []).filter((sc) => !sc.eventId || sc.eventId === id),
    [scannersQ.data, id]
  );

  const anyRefreshing =
    eventQ.refreshing || ordersQ.refreshing || attendeesQ.refreshing ||
    prLinksQ.refreshing || scannersQ.refreshing || analyticsQ.refreshing;

  const refreshAll = () => {
    void eventQ.refresh();
    void ordersQ.refresh();
    void attendeesQ.refresh();
    void prLinksQ.refresh();
    void scannersQ.refresh();
    void analyticsQ.refresh();
  };

  /* ───────────── ui state ───────────── */
  const [busyAttendee, setBusyAttendee] = useState<string | null>(null);
  const [dupWarn, setDupWarn] = useState<string | null>(null);

  // Orders tab
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [orderSort, setOrderSort] = useState("date_desc");
  const [orderDetail, setOrderDetail] = useState<OrganizerOrder | null>(null);

  // Attendees tab
  const [attSearch, setAttSearch] = useState("");
  const [attFilter, setAttFilter] = useState("all");

  // Guestlist
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestForm, setGuestForm] = useState({ name: "", email: "", type: "normal" });
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestImporting, setGuestImporting] = useState(false);
  const [guestPreview, setGuestPreview] = useState<{ entries: GuestEntry[]; duplicates: number } | null>(null);
  const [removeGuest, setRemoveGuest] = useState<GuestEntry | null>(null);
  const guestFileRef = useRef<HTMLInputElement>(null);
  // Big paginated table controls
  const [guestSearch, setGuestSearch] = useState("");
  const [guestTypeFilter, setGuestTypeFilter] = useState("all");
  const [guestPage, setGuestPage] = useState(0);

  // PR link dialog + row actions
  const [prOpen, setPrOpen] = useState(false);
  const [prForm, setPrForm] = useState({ name: "", commission: "10", quota: "", expiry: "", accountId: "none", tags: [] as string[] });
  const [prBusy, setPrBusy] = useState(false);
  const [prRowBusy, setPrRowBusy] = useState<string | null>(null);
  const [prDelete, setPrDelete] = useState<PrLink | null>(null);
  const [prDeleteBusy, setPrDeleteBusy] = useState(false);

  // Media
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  // Status / lifecycle confirms
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  /* ───────────── derived ───────────── */
  const wizard = (ev?.wizard || {}) as Record<string, unknown>;
  const basics = (wizard.basics || {}) as { description?: string; coverImage?: string };
  const guestlist = useMemo<GuestEntry[]>(() => {
    const w = (ev?.wizard || {}) as Record<string, unknown>;
    return Array.isArray(w.guestlist) ? (w.guestlist as GuestEntry[]) : [];
  }, [ev?.wizard]);

  // Guestlist table: type facets, search + type filter, then client-side pagination.
  const guestTypeSummary = useMemo(() => summarizeGuestTypes(guestlist), [guestlist]);
  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guestlist.filter((g) => {
      if (guestTypeFilter !== "all" && normalizeGuestType(g.type) !== guestTypeFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.email || "").toLowerCase().includes(q) ||
        guestTypeLabel(g.type).toLowerCase().includes(q)
      );
    });
  }, [guestlist, guestSearch, guestTypeFilter]);
  const guestPageCount = Math.max(1, Math.ceil(filteredGuests.length / GUEST_PAGE_SIZE));
  const guestPageSafe = Math.min(guestPage, guestPageCount - 1);
  const pagedGuests = useMemo(
    () => filteredGuests.slice(guestPageSafe * GUEST_PAGE_SIZE, guestPageSafe * GUEST_PAGE_SIZE + GUEST_PAGE_SIZE),
    [filteredGuests, guestPageSafe]
  );
  // Windowed page numbers with ellipses (1 … 4 5 6 … 20), AWS-console style.
  const guestPageNumbers = useMemo<(number | "...")[]>(() => {
    const total = guestPageCount;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);
    const cur = guestPageSafe;
    const pages: (number | "...")[] = [0];
    const start = Math.max(1, cur - 1);
    const end = Math.min(total - 2, cur + 1);
    if (start > 1) pages.push("...");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 2) pages.push("...");
    pages.push(total - 1);
    return pages;
  }, [guestPageCount, guestPageSafe]);
  // Reset to the first page whenever the filter/search narrows the list.
  useEffect(() => {
    setGuestPage(0);
  }, [guestSearch, guestTypeFilter]);

  // Real per-type stats from the API; fallback to wizard tickets for old drafts.
  const ticketTypes: EventTicketTypeStat[] =
    ev?.ticketTypes ??
    ((Array.isArray(wizard.tickets) ? wizard.tickets : []) as { id: string; name: string; price: number; capacity: number; visibility?: string; installments?: { enabled?: boolean } }[]).map(
      (t) => ({ id: t.id, name: t.name, price: Number(t.price) || 0, capacity: Number(t.capacity) || 0, visibility: t.visibility || "public", sold: 0, holds: 0, installmentsEnabled: Boolean(t.installments?.enabled) })
    );

  // IN23: per-showtime sold/revenue for a recurring event (e.g. an 8pm/10pm same-day comedy show)
  // — each occurrence gets its own line since ticket types are shared across an event's showtimes.
  const showtimes: EventShowtimeStat[] = ev?.showtimes ?? [];

  const currency = orders[0]?.currency;

  const orderStatusOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) counts.set(o.status, (counts.get(o.status) || 0) + 1);
    const known = ["confirmed", "pending", "refund_requested", "refunded", "cancelled"];
    const keys = [...known.filter((k) => counts.has(k)), ...[...counts.keys()].filter((k) => !known.includes(k))];
    return [
      { value: "all", label: "All", count: orders.length },
      ...keys.map((k) => ({ value: k, label: statusLabel(k), count: counts.get(k) })),
    ];
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (orderStatus !== "all" && o.status !== orderStatus) return false;
      if (!q) return true;
      return [o.id, o.buyerName, o.email, o.phone, o.ticketCode, o.ticketType]
        .some((v) => (v || "").toLowerCase().includes(q));
    });
    const sorted = [...list];
    switch (orderSort) {
      case "date_asc": sorted.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()); break;
      case "amount_desc": sorted.sort((a, b) => b.amount - a.amount); break;
      case "amount_asc": sorted.sort((a, b) => a.amount - b.amount); break;
      default: sorted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    return sorted;
  }, [orders, orderSearch, orderStatus, orderSort]);

  const filteredAttendees = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return attendees.filter((a) => {
      if (attFilter === "pending" && a.checkedIn) return false;
      if (attFilter === "checked" && !a.checkedIn) return false;
      if (!q) return true;
      return [a.name, a.email, a.phone, a.ticketCode].some((v) => (v || "").toLowerCase().includes(q));
    });
  }, [attendees, attSearch, attFilter]);

  const checkedQty = attendees.filter((a) => a.checkedIn).reduce((s, a) => s + a.quantity, 0);
  const totalQuantity = attendees.reduce((s, a) => s + a.quantity, 0);

  // Sales today, derived client-side from confirmed orders (— when orders unavailable).
  const salesToday = useMemo(() => {
    if (!ordersQ.data) return null;
    const today = new Date().toDateString();
    let amount = 0;
    let tickets = 0;
    for (const o of ordersQ.data) {
      if (o.status !== "confirmed" || !o.date) continue;
      if (new Date(o.date).toDateString() !== today) continue;
      amount += o.amount;
      tickets += Number(o.quantity) || 0;
    }
    return { amount, tickets };
  }, [ordersQ.data]);

  const sparkSeries = analyticsQ.data?.series ?? [];

  /* ───────────── mutations ───────────── */
  const persistWizard = async (patch: Record<string, unknown>) => {
    if (!id || !ev) return;
    const nextWizard = { ...(ev.wizard || {}), ...patch };
    await updateOrganizerEvent(id, { wizard: nextWizard });
    setEv((cur) => (cur ? { ...cur, wizard: nextWizard } : cur));
    void eventQ.refresh();
  };

  // Optimistic tag save — instant chips, rolled back on failure.
  const handleTagsChange = async (tags: string[]) => {
    if (!id || !ev) return;
    const prev = ev.tags || [];
    setEv({ ...ev, tags });
    try {
      await updateOrganizerEvent(id, { tags });
    } catch (e) {
      setEv((cur) => (cur ? { ...cur, tags: prev } : cur));
      toast({ title: e instanceof Error ? e.message : "Could not save tags", variant: "destructive" });
    }
  };

  const doUnpublish = async () => {
    if (!id) return;
    setStatusBusy(true);
    try {
      await organizerPublishFlow(id, "unpublish");
      toast({ title: "Event unpublished (removed from the public site)" });
      setUnpublishOpen(false);
      await eventQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setStatusBusy(false);
    }
  };

  const doUnarchive = async () => {
    if (!id) return;
    setStatusBusy(true);
    try {
      await updateOrganizerEvent(id, { forceStatus: "draft" });
      toast({ title: "Event unarchived", description: "It's back in your list as a draft." });
      await eventQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setStatusBusy(false);
    }
  };

  const runPrimaryAction = async () => {
    if (!id || !ev) return;
    if (ev.status === "live") { setUnpublishOpen(true); return; }
    if (ev.status === "archived") { await doUnarchive(); return; }
    if (!["draft", "rejected", "unpublished"].includes(ev.status)) return;
    setStatusBusy(true);
    try {
      await organizerPublishFlow(id, "submit");
      toast({ title: "Submitted for approval" });
      await eventQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setStatusBusy(false);
    }
  };

  // Less-used actions live in the "More" menu; duplicate/linked go through the bulk endpoint.
  const runMoreAction = async (action: string, doneTitle: string) => {
    if (!id) return;
    try {
      const { results } = await organizerEventsBulk([id], action);
      const err = results.find((r) => r.error)?.error;
      if (err) {
        toast({ title: err, variant: "destructive" });
        return;
      }
      const newId = results.find((r) => r.newId)?.newId;
      toast({ title: doneTitle });
      if (newId) {
        // Linked editions land in the wizard in "new edition" mode so carried-over fields get flagged.
        const edition = action === "linked_edition" ? "&newEdition=1" : "";
        navigate(`/vendor/events/create?edit=${encodeURIComponent(newId)}${edition}`);
        return;
      }
      await eventQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    }
  };

  const doArchive = async () => {
    if (!id) return;
    setArchiving(true);
    try {
      const { results } = await organizerEventsBulk([id], "archive");
      const err = results.find((r) => r.error)?.error;
      if (err) {
        toast({ title: err, variant: "destructive" });
        return;
      }
      toast({ title: "Event archived", description: "Records are kept — you can unarchive any time." });
      setArchiveOpen(false);
      setDeleteOpen(false);
      await eventQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setArchiving(false);
    }
  };

  const confirmDelete = async () => {
    if (!id || !ev) return;
    setDeleting(true);
    try {
      await deleteOrganizerEvent(id, Boolean(me?.user.isRoot) && ev.ticketsSold > 0);
      toast({ title: "Event deleted", description: ev.title });
      navigate("/vendor/events");
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not delete event", variant: "destructive" });
      setDeleting(false);
    }
  };

  const handleShare = async () => {
    if (ev?.publicUrl) {
      // Roadmap SEO Q467: tag the organizer's own share link with UTM params so promoting it
      // on their own socials is trackable, separate from the commission-based PR link system.
      const shareUrl = buildOrganizerShareUrl(ev.publicUrl, ev.id);
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      toast({ title: "Public link copied", description: ev.publicUrl });
    } else {
      toast({ title: "Event is not live yet", description: "Publish it first to get a public link.", variant: "destructive" });
    }
  };

  const handleToggleCheckin = async (a: OrganizerAttendee) => {
    setBusyAttendee(a.orderId);
    setDupWarn(null);
    try {
      const res = await setAttendeeCheckin(a.orderId, !a.checkedIn);
      if (res.duplicate && !a.checkedIn) {
        setDupWarn(a.orderId);
        toast({ title: "Already scanned", description: `${a.name} was checked in earlier.` });
      }
      setAttendees((prev) => prev.map((x) => (x.orderId === a.orderId ? { ...x, checkedIn: !a.checkedIn, checkInTime: !a.checkedIn ? new Date().toISOString() : null } : x)));
      // Keep the header stat + overview bar in sync (no count change on duplicate scans).
      if (!res.duplicate) {
        const delta = !a.checkedIn ? a.quantity : -a.quantity;
        setEv((cur) => (cur ? { ...cur, checkins: Math.max(0, cur.checkins + delta) } : cur));
      }
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Check-in failed", variant: "destructive" });
    } finally {
      setBusyAttendee(null);
    }
  };

  const handleAddGuest = async () => {
    if (!guestForm.name.trim()) {
      toast({ title: "Guest name is required", variant: "destructive" });
      return;
    }
    const entry: GuestEntry = {
      name: guestForm.name.trim(),
      email: guestForm.email.trim() || undefined,
      type: normalizeGuestType(guestForm.type),
    };
    if (guestlist.some((g) => guestKey(g) === guestKey(entry))) {
      toast({ title: "Already on the guestlist", description: entry.name, variant: "destructive" });
      return;
    }
    setGuestBusy(true);
    try {
      await persistWizard({ guestlist: [...guestlist, entry] });
      setGuestOpen(false);
      setGuestForm({ name: "", email: "", type: "normal" });
      toast({ title: "Guest added" });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not add guest", variant: "destructive" });
    } finally {
      setGuestBusy(false);
    }
  };

  // Smart import: read Excel/CSV/text, reorganize into name+type, dedupe, then preview before committing.
  const handleGuestImport = async (file: File) => {
    setGuestImporting(true);
    try {
      const text = await readGuestFile(file);
      const parsed = parseGuestList(text);
      const { added, duplicates } = dedupeAgainst(guestlist, parsed);
      if (!added.length) {
        toast({
          title: duplicates
            ? "Everyone in that file is already on the guestlist"
            : "Couldn't find any names in that file",
          variant: "destructive",
        });
        return;
      }
      setGuestPreview({ entries: added, duplicates });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not read that file", variant: "destructive" });
    } finally {
      setGuestImporting(false);
    }
  };

  const confirmGuestImport = async () => {
    if (!guestPreview) return;
    setGuestBusy(true);
    try {
      await persistWizard({ guestlist: [...guestlist, ...guestPreview.entries] });
      toast({
        title: `${guestPreview.entries.length} guest${guestPreview.entries.length === 1 ? "" : "s"} added`,
        description: guestPreview.duplicates ? `${guestPreview.duplicates} duplicate(s) skipped.` : undefined,
      });
      setGuestPreview(null);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Upload failed", variant: "destructive" });
    } finally {
      setGuestBusy(false);
    }
  };

  const updateGuestType = async (guest: GuestEntry, type: string) => {
    const key = guestKey(guest);
    await persistWizard({
      guestlist: guestlist.map((g) => (guestKey(g) === key ? { ...g, type: normalizeGuestType(type) } : g)),
    }).catch((e) => toast({ title: e instanceof Error ? e.message : "Could not update type", variant: "destructive" }));
  };

  const confirmRemoveGuest = async () => {
    if (!removeGuest) return;
    const key = guestKey(removeGuest);
    setGuestBusy(true);
    try {
      await persistWizard({ guestlist: guestlist.filter((g) => guestKey(g) !== key) });
      toast({ title: "Guest removed" });
      setRemoveGuest(null);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Failed", variant: "destructive" });
    } finally {
      setGuestBusy(false);
    }
  };

  const handleCreatePrLink = async () => {
    if (!prForm.name.trim() || !id) {
      toast({ title: "Link name is required", variant: "destructive" });
      return;
    }
    setPrBusy(true);
    try {
      const res = await createPrLink({
        name: prForm.name.trim(),
        commission: Number(prForm.commission) || 0,
        eventId: id,
        quota: Number(prForm.quota) > 0 ? Number(prForm.quota) : undefined,
        expiry: prForm.expiry || undefined,
        prAccountId: prForm.accountId !== "none" ? prForm.accountId : undefined,
        tags: prForm.tags.length ? prForm.tags : undefined,
      });
      setPrOpen(false);
      setPrForm({ name: "", commission: "10", quota: "", expiry: "", accountId: "none", tags: [] });
      toast({ title: `PR link created — code ${res.code}` });
      await prLinksQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not create link", variant: "destructive" });
    } finally {
      setPrBusy(false);
    }
  };

  const handleTogglePrLink = async (link: PrLink) => {
    const next = !link.active;
    setPrRowBusy(link.id);
    setPrLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, active: next } : l)));
    try {
      await patchPrLink(link.id, { active: next });
    } catch (e) {
      setPrLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, active: link.active } : l)));
      toast({ title: e instanceof Error ? e.message : "Could not update link", variant: "destructive" });
    } finally {
      setPrRowBusy(null);
    }
  };

  const confirmPrDelete = async () => {
    if (!prDelete) return;
    setPrDeleteBusy(true);
    try {
      await deletePrLink(prDelete.id);
      setPrLinks((prev) => prev.filter((l) => l.id !== prDelete.id));
      toast({ title: "PR link deleted", description: prDelete.name });
      setPrDelete(null);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not delete link", variant: "destructive" });
    } finally {
      setPrDeleteBusy(false);
    }
  };

  /* Presale tab (IN20) — one field-list editor + a single save that persists
     enabled/headline/description/fields together (token stays stable server-side). */
  const [presaleBusy, setPresaleBusy] = useState(false);
  const addPresaleField = () => {
    setPresaleFields((prev) => [...prev, { key: "", label: "", type: "text", required: false }]);
  };
  const updatePresaleField = (index: number, patch: Partial<PresaleField>) => {
    setPresaleFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };
  const removePresaleField = (index: number) => {
    setPresaleFields((prev) => prev.filter((_, i) => i !== index));
  };
  const handleSavePresale = async () => {
    if (!id) return;
    if (presaleFields.length === 0) {
      toast({ title: "Add at least one field", variant: "destructive" });
      return;
    }
    setPresaleBusy(true);
    try {
      const res = await updateEventPresale(id, {
        enabled: presaleEnabled,
        headline: presaleHeadline,
        description: presaleDescription,
        fields: presaleFields,
      });
      setPresaleUrl(res.publicUrl);
      toast({ title: "Presale page saved" });
      await presaleQ.refresh();
      await presaleSignupsQ.refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not save presale page", variant: "destructive" });
    } finally {
      setPresaleBusy(false);
    }
  };

  const handleCoverUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Not an image", description: "Use png, jpg, webp or gif.", variant: "destructive" });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "File too large", description: "Cover images must be 8 MB or less.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const res = await uploadMedia(file);
      await persistWizard({ basics: { ...basics, coverImage: res.url } });
      toast({ title: "Cover image updated", description: "The public site shows this image." });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  /* ───────────── first load / not found ───────────── */
  // Show the skeleton on the first load AND whenever we're fetching a different event than
  // the one currently held locally (id switched) — never render the previous event's data.
  if (eventQ.loading || (eventQ.refreshing && (!ev || ev.id !== id))) {
    return (
      <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
          <div className="space-y-2">
            <div className="h-6 w-52 rounded-md bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
            <div className="h-3 w-72 max-w-[60vw] rounded-md bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
          </div>
        </div>
        <StatStrip>
          <StatCard label="Sold" value="" loading />
          <StatCard label="Revenue" value="" loading />
          <StatCard label="Attendees" value="" loading />
          <StatCard label="Check-ins" value="" loading />
        </StatStrip>
        <div className="glass-card rounded-xl p-5 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 rounded-lg bg-[#F6F6D6]/[0.06] animate-pulse" aria-hidden />
          ))}
        </div>
      </div>
    );
  }

  if (!ev || ev.id !== id) {
    return (
      <div className="p-4 sm:p-6 space-y-3">
        <ErrorState message={eventQ.error || "Event not found."} onRetry={() => void eventQ.refresh()} />
        <div className="text-center">
          <Button asChild variant="outline" className="h-11 sm:h-10">
            <Link to="/vendor/events"><ArrowLeft className="h-4 w-4 mr-2" /> Back to events</Link>
          </Button>
        </div>
      </div>
    );
  }

  const totalSold = ev.ticketsSold;
  const totalCapacity = ticketTypes.reduce((s, t) => s + t.capacity, 0) || ev.capacity;
  // Attendee quantities are the best check-in denominator, but the attendees endpoint
  // can be unavailable (no demo branch / no permission) — fall back to tickets sold.
  const checkinDenom = totalQuantity > 0 ? totalQuantity : totalSold;
  const action = statusActions[ev.status] || { label: "—", available: false };
  const canEdit = can("events", "edit");
  const canPr = can("pr", "edit"); // PR endpoints are gated by the "pr" module, not "events"
  const presaleSignups: EventPresaleSignup[] = presaleSignupsQ.data ?? [];
  // Columns come from the SAVED config (not the in-progress edit buffer) so the signups
  // table always matches what visitors actually saw when they submitted.
  const presaleSignupColumns = presaleQ.data?.presale?.fields ?? [];
  const orderFiltersActive = Boolean(orderSearch.trim()) || orderStatus !== "all";
  const attFiltersActive = Boolean(attSearch.trim()) || attFilter !== "all";

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      {/* Header — full-bleed band + hairline on phones, inline row on >=sm. */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:gap-4 -mx-4 px-4 pb-4 border-b border-[#E8E8C4]/10 sm:mx-0 sm:px-0 sm:pb-0 sm:border-0">
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <Link to="/vendor/events"><Button variant="ghost" size="icon" className="shrink-0 -ml-1" aria-label="Back to events"><ArrowLeft className="h-5 w-5" /></Button></Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-heading font-bold truncate leading-[1.14]">{ev.title}</h1>
              <StatusBadge status={ev.status} />
            </div>
            <div className="flex items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1 flex-wrap">
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{ev.date ? fmtDate(ev.date) : "—"}</span>
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{ev.time}</span>
              <span className="flex items-center gap-1 min-w-0"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{ev.venue}</span></span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 -mx-4 px-4 overflow-x-auto flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 sm:mx-0 sm:px-0 sm:overflow-visible sm:flex-wrap">
          <RefreshControl refreshing={anyRefreshing} onRefresh={refreshAll} lastUpdated={eventQ.lastUpdated} />
          <Button variant="outline" size="sm" className="h-9" onClick={() => void handleShare()}><Share2 className="h-4 w-4 mr-1" /> Share</Button>
          {canEdit && (
            <Link to={`/vendor/events/create?edit=${encodeURIComponent(id || "")}`}>
              <Button variant="outline" size="sm" className="h-9"><Edit className="h-4 w-4 mr-1" /> Edit</Button>
            </Link>
          )}
          {canEdit && (
            <Button
              size="sm"
              className={cn(
                "h-9",
                action.available
                  ? "bg-amber-500 hover:bg-amber-600 text-[#13130D] font-semibold shadow-[inset_0_-3px_8px_rgba(0,0,0,0.28),0_6px_18px_rgba(0,0,0,0.6)]"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
              disabled={!action.available || statusBusy}
              onClick={() => void runPrimaryAction()}
            >
              {statusBusy ? "Working…" : action.label}
            </Button>
          )}
          {isOrganizerDemoMode() && me?.user.isRoot && id && ev.status === "pending" && (
            <Button size="sm" variant="secondary" className="text-xs h-9" onClick={async () => {
              try {
                const res = await organizerPublishFlow(id, "approve_sim");
                if (res.publicUrl) {
                  await navigator.clipboard.writeText(res.publicUrl).catch(() => {});
                  toast({ title: "Live! Public link copied", description: res.publicUrl });
                } else {
                  toast({ title: "Approved" });
                }
                await eventQ.refresh();
              } catch (e) {
                toast({ title: e instanceof Error ? e.message : "Failed", variant: "destructive" });
              }
            }}>Approve (dev)</Button>
          )}
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="px-2 h-9" aria-label="More actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {ev.publicUrl && (
                  <DropdownMenuItem onClick={() => window.open(ev.publicUrl, "_blank", "noopener,noreferrer")}>
                    <ExternalLink className="h-4 w-4 mr-2" /> View public page
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => void runMoreAction("duplicate", "Event duplicated")}>
                  <Copy className="h-4 w-4 mr-2" /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void runMoreAction("linked_edition", "Linked edition created")}>
                  <Link2 className="h-4 w-4 mr-2" /> Create linked edition
                </DropdownMenuItem>
                {ev.status !== "archived" && (
                  <DropdownMenuItem onClick={() => setArchiveOpen(true)}>
                    <Archive className="h-4 w-4 mr-2" /> Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4 mr-2" /> Delete event
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Status banner */}
      {ev.status === "rejected" && (
        <div className="rounded-xl border border-[#AA2C1F]/40 bg-[#3A0D0A]/60 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <XCircle className="h-5 w-5 text-[#E5D4CC] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#E5D4CC]">This event was rejected</p>
              <p className="text-sm text-[#E5D4CC]/80 mt-0.5 break-words">
                {ev.rejectionNote || "No reason was provided. Review the details and resubmit."}
              </p>
            </div>
          </div>
          {canEdit && (
            <Button
              className="h-11 sm:h-10 shrink-0 bg-[#E5D4CC] text-[#3A0D0A] hover:bg-[#F0E4DD] font-semibold"
              onClick={() => navigate(`/vendor/events/create?edit=${encodeURIComponent(id || "")}`)}
            >
              <Edit className="h-4 w-4 mr-2" /> Fix & resubmit
            </Button>
          )}
        </div>
      )}
      {ev.status === "pending" && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-200">Pending review</p>
            <p className="text-sm text-amber-200/80 mt-0.5 break-words">
              {ev.pendingNote || "The Tazaker team is reviewing this event. It goes live on the public site once approved — no further action needed from you."}
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className={cn(anyRefreshing && "opacity-60 transition-opacity")}>
        <StatStrip>
          <StatCard
            icon={Ticket}
            label="Sold"
            value={`${fmtNumber(totalSold)} / ${totalCapacity > 0 ? fmtNumber(totalCapacity) : "∞"}`}
            hint={totalCapacity > 0 ? `${Math.min(100, Math.round((totalSold / totalCapacity) * 100))}% of capacity` : "No capacity limit"}
          />
          <StatCard
            icon={DollarSign}
            label="Revenue"
            value={fmtMoney(ev.grossRevenue, currency)}
            hint={typeof ev.netRevenue === "number" ? `Net ${fmtMoney(ev.netRevenue, currency)}` : undefined}
          />
          <StatCard
            icon={Users}
            label="Attendees"
            value={attendeesQ.data ? fmtNumber(attendees.length) : "—"}
            hint={totalQuantity > 0 ? `${fmtNumber(totalQuantity)} tickets` : undefined}
            loading={attendeesQ.loading}
          />
          <StatCard
            icon={ScanLine}
            label="Check-ins"
            value={checkinDenom > 0 ? `${fmtNumber(ev.checkins)} / ${fmtNumber(checkinDenom)}` : fmtNumber(ev.checkins)}
            hint={checkinDenom > 0 ? `${Math.min(100, Math.round((ev.checkins / checkinDenom) * 100))}% in` : undefined}
            loading={attendeesQ.loading}
          />
        </StatStrip>
      </div>

      {/* Tabs — swipe left/right anywhere on the content to move between sections. */}
      <Tabs ref={swipeRef} value={tab} onValueChange={setTab} className="space-y-4">
        {/* One horizontally-scrollable row with an edge fade — thumb-swipable on phones.
            data-noswipe: dragging the bar scrolls it, it never switches the tab under it. */}
        <TabsList
          ref={tabsListRef}
          data-noswipe
          className="w-full justify-start h-auto gap-1 overflow-x-auto overscroll-x-contain flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitMaskImage: "linear-gradient(90deg, #000 92%, transparent)" }}
        >
          {tabKeys.map((t) => (
            <TabsTrigger key={t} value={t} className="text-xs capitalize shrink-0 min-h-[2.25rem]">
              {t === "pr" ? "PR Links" : t === "checkin" ? "Check-in" : t}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-4">
          <div className={cn("glass-card rounded-xl p-5 space-y-4", anyRefreshing && "opacity-60 transition-opacity")}>
            <h3 className="font-semibold">Summary</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Gross revenue</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">{fmtMoney(ev.grossRevenue, currency)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Net revenue</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">
                  {typeof ev.netRevenue === "number" ? fmtMoney(ev.netRevenue, currency) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Sales today</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">
                  {salesToday ? fmtMoney(salesToday.amount, currency) : "—"}
                </p>
                {salesToday && (
                  <p className="text-xs text-muted-foreground">{fmtNumber(salesToday.tickets)} ticket{salesToday.tickets === 1 ? "" : "s"}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Check-in progress</p>
                <p className="text-sm font-medium tabular-nums mt-1">
                  {fmtNumber(ev.checkins)} / {fmtNumber(Math.max(totalQuantity, ev.ticketsSold, 1))}
                </p>
                <Bar value={ev.checkins} max={Math.max(totalQuantity, ev.ticketsSold, 1)} className="mt-1.5" />
              </div>
            </div>
            {sparkSeries.length > 1 && (
              <div className="pt-1">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Revenue — last 30 days</p>
                <div className="h-[120px] -mx-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sparkSeries} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                      <defs>
                        <linearGradient id="evDetailSpark" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F6F6D6" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#F6F6D6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="label" hide />
                      <Tooltip content={<SparkTooltip />} cursor={{ stroke: "#AA2C1F", strokeOpacity: 0.5 }} />
                      <Area type="monotone" dataKey="revenue" stroke="#F6F6D6" strokeWidth={1.5} fill="url(#evDetailSpark)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          <div className={cn("glass-card rounded-xl p-5 space-y-4", eventQ.refreshing && "opacity-60 transition-opacity")}>
            <h3 className="font-semibold">About</h3>
            <p className="text-sm text-muted-foreground">{String(basics.description || "No description yet.")}</p>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-muted-foreground">Venue:</span> {ev.venue || "—"}</div>
              <div><span className="text-muted-foreground">City:</span> {ev.city || "—"}</div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Tags (up to 5)</p>
              {canEdit ? (
                <TagInput value={ev.tags || []} onChange={(tags) => void handleTagsChange(tags)} />
              ) : (
                <TagChips tags={ev.tags} />
              )}
            </div>
            {ev.publicUrl && (
              <p className="text-xs text-muted-foreground break-all">
                Public page: <a href={ev.publicUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">{ev.publicUrl}</a>
              </p>
            )}
          </div>
        </TabsContent>

        {/* Tickets */}
        <TabsContent value="tickets" className="glass-card rounded-xl overflow-hidden">
          {/* IN23: same event, multiple showtimes (e.g. an 8pm/10pm same-day comedy show) — each
              showtime has its own capacity, sold count and revenue since ticket types are shared
              across all of an event's showtimes. */}
          {showtimes.length > 0 ? (
            <div className="border-b border-border p-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold">Showtimes</h3>
                <p className="text-xs text-muted-foreground">Each showtime has its own sell-through and revenue — ticket types are shared across all of them.</p>
              </div>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>Showtime</TableHead><TableHead className="w-[220px]">Sell-through</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {showtimes.map((s) => {
                      const label = new Date(s.date).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
                      const cap = s.capacity ?? 0;
                      return (
                        <TableRow key={s.id} className="border-border">
                          <TableCell className="font-medium">{label}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <Bar value={s.sold} max={cap} className="w-28" />
                              <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                {fmtNumber(s.sold)} / {cap > 0 ? fmtNumber(cap) : "∞"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-right tabular-nums">{fmtMoney(s.revenue, currency)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="md:hidden divide-y divide-border">
                {showtimes.map((s) => {
                  const label = new Date(s.date).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
                  const cap = s.capacity ?? 0;
                  return (
                    <div key={s.id} className="py-2 space-y-2">
                      <p className="font-medium text-sm">{label}</p>
                      <div className="flex items-center gap-2.5">
                        <Bar value={s.sold} max={cap} className="flex-1" />
                        <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{fmtNumber(s.sold)} / {cap > 0 ? fmtNumber(cap) : "∞"}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                        <span>Revenue</span>
                        <span className="text-sm font-medium text-foreground">{fmtMoney(s.revenue, currency)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
          {ticketTypes.length === 0 ? (
            <EmptyState
              icon={Ticket}
              title="No ticket types yet"
              hint="Add ticket types in the event wizard to start selling."
              action={
                canEdit ? (
                  <Button asChild className="h-11 sm:h-10">
                    <Link to={`/vendor/events/create?edit=${encodeURIComponent(id || "")}&step=tickets`}>
                      <Plus className="h-4 w-4 mr-1.5" /> Add ticket types
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={cn(eventQ.refreshing && "opacity-60 transition-opacity")}>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>Type</TableHead><TableHead>Price</TableHead><TableHead className="w-[220px]">Sell-through</TableHead>
                      <TableHead>Visibility</TableHead><TableHead>Holds</TableHead><TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ticketTypes.map((t) => (
                      <TableRow key={t.id} className="border-border">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span>{t.name}</span>
                            {t.installmentsEnabled ? (
                              <Badge variant="outline" className="text-[10px] border-[#AA2C1F]/40 text-[#E5B8A0]">Installments</Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(t.price, currency)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Bar value={t.sold} max={t.capacity} className="w-28" />
                            <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                              {fmtNumber(t.sold)} / {t.capacity > 0 ? fmtNumber(t.capacity) : "∞"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell><Badge variant="outline" className="text-xs">{t.visibility}</Badge></TableCell>
                        <TableCell className="tabular-nums">
                          {t.holds}
                          {t.installmentHolds ? <span className="text-xs text-[#9C9C78]"> · {t.installmentHolds} secured</span> : null}
                        </TableCell>
                        <TableCell className="font-medium text-right tabular-nums">{fmtMoney(t.sold * t.price, currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {ticketTypes.map((t) => (
                  <div key={t.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm truncate">{t.name}</p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {t.installmentsEnabled ? (
                          <Badge variant="outline" className="text-[10px] border-[#AA2C1F]/40 text-[#E5B8A0]">Installments</Badge>
                        ) : null}
                        <Badge variant="outline" className="text-xs">{t.visibility}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Bar value={t.sold} max={t.capacity} className="flex-1" />
                      <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {fmtNumber(t.sold)} / {t.capacity > 0 ? fmtNumber(t.capacity) : "∞"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>{fmtMoney(t.price, currency)} each{t.holds > 0 ? ` · ${t.holds} held` : ""}{t.installmentHolds ? ` · ${t.installmentHolds} secured` : ""}</span>
                      <span className="text-sm font-medium text-foreground">{fmtMoney(t.sold * t.price, currency)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Installments — partial-payment tracker scoped to this event */}
        {can("orders", "view") && (
          <TabsContent value="installments" className="space-y-4">
            <InstallmentsPanel
              eventId={id}
              currency={currency}
              canEdit={can("orders", "edit")}
              ticketTypes={ticketTypes.map((t) => ({
                id: String(t.id),
                name: t.name,
                price: t.price,
                installmentsEnabled: t.installmentsEnabled,
              }))}
            />
          </TabsContent>
        )}

        {/* Guestlist */}
        <TabsContent value="guestlist" className="glass-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-semibold">Guestlist {guestlist.length > 0 && <span className="text-sm text-muted-foreground font-normal">({fmtNumber(guestlist.length)})</span>}</h3>
            <div className="flex gap-2 flex-wrap">
              {guestlist.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => {
                    downloadXlsx(
                      `guestlist-${ev.id}`,
                      [["Name", "Type", "Email"], ...guestlist.map((g) => [g.name, guestTypeLabel(g.type), g.email || ""])],
                      "Guestlist"
                    );
                    toast({ title: `Exported ${guestlist.length} guest${guestlist.length === 1 ? "" : "s"}` });
                  }}
                >
                  <Download className="h-3 w-3 mr-1" /> Export ({fmtNumber(guestlist.length)})
                </Button>
              )}
              {canEdit && (
                <>
                  <Button variant="outline" size="sm" className="h-9" onClick={() => setGuestOpen(true)}><Plus className="h-3 w-3 mr-1" /> Add</Button>
                  <Button size="sm" className="h-9" disabled={guestImporting} onClick={() => guestFileRef.current?.click()}>
                    <Sparkles className="h-3 w-3 mr-1" /> {guestImporting ? "Reading…" : "Smart import"}
                  </Button>
                  <input
                    ref={guestFileRef}
                    type="file"
                    accept=".xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleGuestImport(f);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
            </div>
          </div>
          {guestlist.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No guests yet"
              hint="Add names manually, or use Smart import to drop an Excel/CSV file or paste a rough list — names are sorted into types automatically (anyone without a type becomes Normal)."
            />
          ) : (
            <div className={cn("space-y-3", eventQ.refreshing && "opacity-60 transition-opacity")}>
              {/* Type breakdown */}
              <div className="flex gap-1.5 flex-wrap">
                {guestTypeSummary.map((s) => (
                  <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                    {fmtNumber(s.count)} {guestTypeLabel(s.type)}
                  </Badge>
                ))}
              </div>

              {/* Search + type filter */}
              <div className="flex flex-col sm:flex-row gap-2">
                <SearchInput value={guestSearch} onChange={setGuestSearch} placeholder="Search name, email or type…" className="flex-1" />
              </div>
              {guestTypeSummary.length > 1 && (
                <FilterChips
                  aria-label="Guest type"
                  value={guestTypeFilter}
                  onChange={setGuestTypeFilter}
                  options={[
                    { value: "all", label: "All", count: guestlist.length },
                    ...guestTypeSummary.map((s) => ({ value: s.type, label: guestTypeLabel(s.type), count: s.count })),
                  ]}
                />
              )}

              {filteredGuests.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="No guests match"
                  hint="Try a different search or type filter."
                  action={<Button variant="outline" className="h-11 sm:h-10" onClick={() => { setGuestSearch(""); setGuestTypeFilter("all"); }}>Clear filters</Button>}
                />
              ) : (
                <>
                  <div className="rounded-lg border border-[#F6F6D6]/10 overflow-hidden">
                    {/* Desktop table */}
                    <div className="hidden md:block">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead className="w-[48px] text-xs">#</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead className="w-[170px]">Type</TableHead>
                            <TableHead>Email</TableHead>
                            {canEdit && <TableHead className="w-[80px] text-right">Action</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pagedGuests.map((g, i) => {
                            const rowNo = guestPageSafe * GUEST_PAGE_SIZE + i + 1;
                            const opts = GUEST_TYPE_SUGGESTIONS.includes(normalizeGuestType(g.type))
                              ? GUEST_TYPE_SUGGESTIONS
                              : [normalizeGuestType(g.type), ...GUEST_TYPE_SUGGESTIONS];
                            return (
                              <TableRow key={guestKey(g)} className="border-border">
                                <TableCell className="text-xs text-muted-foreground tabular-nums">{rowNo}</TableCell>
                                <TableCell className="font-medium">{g.name}</TableCell>
                                <TableCell>
                                  {canEdit ? (
                                    <select
                                      className={cn("h-9 w-full rounded-md border bg-background px-2 text-xs capitalize", guestTypeBadgeClass(g.type))}
                                      value={normalizeGuestType(g.type)}
                                      onChange={(e) => void updateGuestType(g, e.target.value)}
                                      aria-label={`Type for ${g.name}`}
                                    >
                                      {opts.map((t) => (
                                        <option key={t} value={t} className="bg-background text-foreground">{guestTypeLabel(t)}</option>
                                      ))}
                                    </select>
                                  ) : (
                                    <Badge variant="outline" className={cn("text-xs", guestTypeBadgeClass(g.type))}>{guestTypeLabel(g.type)}</Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">{g.email || "—"}</TableCell>
                                {canEdit && (
                                  <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" className="h-9 w-9 text-[#9C9C78] hover:text-destructive" aria-label={`Remove ${g.name}`} onClick={() => setRemoveGuest(g)}>
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TableCell>
                                )}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                    {/* Mobile cards */}
                    <div className="md:hidden divide-y divide-border">
                      {pagedGuests.map((g) => (
                        <div key={guestKey(g)} className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium truncate">{g.name}</p>
                              <Badge variant="outline" className={cn("text-[10px] shrink-0", guestTypeBadgeClass(g.type))}>{guestTypeLabel(g.type)}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{g.email || "—"}</p>
                          </div>
                          {canEdit && (
                            <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive shrink-0" aria-label={`Remove ${g.name}`} onClick={() => setRemoveGuest(g)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pager — AWS-style numbered pages */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Showing {fmtNumber(guestPageSafe * GUEST_PAGE_SIZE + 1)}–{fmtNumber(Math.min((guestPageSafe + 1) * GUEST_PAGE_SIZE, filteredGuests.length))} of {fmtNumber(filteredGuests.length)}
                    </p>
                    {guestPageCount > 1 && (
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="icon" className="h-8 w-8" disabled={guestPageSafe === 0} aria-label="Previous page" onClick={() => setGuestPage(guestPageSafe - 1)}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        {guestPageNumbers.map((p, idx) =>
                          p === "..." ? (
                            <span key={`gap-${idx}`} className="px-1 text-xs text-muted-foreground">…</span>
                          ) : (
                            <Button
                              key={p}
                              variant={p === guestPageSafe ? "default" : "outline"}
                              size="icon"
                              className={cn("h-8 w-8 text-xs tabular-nums", p === guestPageSafe && "bg-primary hover:bg-primary/90")}
                              aria-label={`Page ${p + 1}`}
                              aria-current={p === guestPageSafe ? "page" : undefined}
                              onClick={() => setGuestPage(p)}
                            >
                              {p + 1}
                            </Button>
                          )
                        )}
                        <Button variant="outline" size="icon" className="h-8 w-8" disabled={guestPageSafe >= guestPageCount - 1} aria-label="Next page" onClick={() => setGuestPage(guestPageSafe + 1)}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Guestlist entries are stored with the event and visible to door staff.</p>
        </TabsContent>

        {/* PR Links */}
        <TabsContent value="pr" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-semibold">PR Links {prLinks.length > 0 && <span className="text-sm text-muted-foreground font-normal">({prLinks.length})</span>}</h3>
            {canPr && (
              <Button variant="outline" size="sm" className="h-9" onClick={() => setPrOpen(true)}><Plus className="h-3 w-3 mr-1" /> Create Link</Button>
            )}
          </div>
          {prLinks.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No PR links yet"
              hint="Create trackable promo links for your promoters — sales and commission are tracked per link."
            />
          ) : (
            <div className={cn(prLinksQ.refreshing && "opacity-60 transition-opacity")}>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>PR Name</TableHead><TableHead>Code</TableHead><TableHead className="w-[200px]">Sold / Quota</TableHead>
                      <TableHead>Commission</TableHead><TableHead>Expiry</TableHead><TableHead>Active</TableHead><TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {prLinks.map((pr) => (
                      <TableRow key={pr.id} className="border-border">
                        <TableCell>
                          <p className="font-medium">{pr.name}</p>
                          {pr.accountName && <p className="text-xs text-muted-foreground">{pr.accountName}</p>}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{pr.code}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Bar value={pr.sold} max={pr.quota} className="w-24" />
                            <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                              {fmtNumber(pr.sold)} / {pr.quota > 0 ? fmtNumber(pr.quota) : "∞"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums">{pr.commission}%</TableCell>
                        <TableCell className="text-xs">{pr.expiry ? fmtDate(pr.expiry) : "—"}</TableCell>
                        <TableCell>
                          {canPr ? (
                            <Switch
                              checked={pr.active}
                              disabled={prRowBusy === pr.id}
                              onCheckedChange={() => void handleTogglePrLink(pr)}
                              aria-label={`${pr.active ? "Deactivate" : "Activate"} ${pr.name}`}
                            />
                          ) : (
                            <Badge variant="secondary" className={pr.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}>{pr.active ? "Active" : "Inactive"}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {pr.url && <CopyButton text={pr.url} label={`Copy URL for ${pr.name}`} toastTitle="Link copied" />}
                            {canPr && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-[#9C9C78] hover:text-destructive"
                                aria-label={`Delete ${pr.name}`}
                                onClick={() => setPrDelete(pr)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {prLinks.map((pr) => (
                  <div key={pr.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{pr.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{pr.code}{pr.accountName ? ` · ${pr.accountName}` : ""}</p>
                      </div>
                      {canPr ? (
                        <Switch
                          checked={pr.active}
                          disabled={prRowBusy === pr.id}
                          onCheckedChange={() => void handleTogglePrLink(pr)}
                          aria-label={`${pr.active ? "Deactivate" : "Activate"} ${pr.name}`}
                        />
                      ) : (
                        <Badge variant="secondary" className={cn("shrink-0", pr.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>{pr.active ? "Active" : "Inactive"}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Bar value={pr.sold} max={pr.quota} className="flex-1" />
                      <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {fmtNumber(pr.sold)} / {pr.quota > 0 ? fmtNumber(pr.quota) : "∞"} sold
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {pr.commission}% commission{pr.expiry ? ` · expires ${fmtDate(pr.expiry)}` : ""}
                      </span>
                      <div className="flex items-center gap-1">
                        {pr.url && <CopyButton text={pr.url} label={`Copy URL for ${pr.name}`} toastTitle="Link copied" className="h-11 w-11" />}
                        {canPr && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-[#9C9C78] hover:text-destructive"
                            aria-label={`Delete ${pr.name}`}
                            onClick={() => setPrDelete(pr)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Presale signup page (IN20) — mint a public link + form BEFORE tickets go on sale. */}
        <TabsContent value="presale" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
            <h3 className="font-semibold">Presale Signup Page</h3>
            <div className="flex items-center gap-2">
              <Label htmlFor="presale-enabled" className="text-xs text-muted-foreground">
                {presaleEnabled ? "Enabled" : "Disabled"}
              </Label>
              <Switch
                id="presale-enabled"
                checked={presaleEnabled}
                onCheckedChange={setPresaleEnabled}
                disabled={!canEdit || presaleBusy}
                aria-label="Enable presale signup page"
              />
            </div>
          </div>
          <div className={cn("p-4 space-y-5", presaleQ.refreshing && "opacity-60 transition-opacity")}>
            <p className="text-xs text-muted-foreground">
              Collect signups for this event before tickets go on sale — share the public link below and
              visitors fill out the form you configure here.
            </p>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="presale-headline">Headline</Label>
                <Input
                  id="presale-headline"
                  value={presaleHeadline}
                  onChange={(e) => setPresaleHeadline(e.target.value)}
                  placeholder="Tickets go on sale soon — get notified first"
                  maxLength={255}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="presale-description">Description</Label>
                <Textarea
                  id="presale-description"
                  value={presaleDescription}
                  onChange={(e) => setPresaleDescription(e.target.value)}
                  placeholder="Tell people what to expect and when tickets open."
                  rows={3}
                  disabled={!canEdit}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Form fields</Label>
                {canEdit && (
                  <Button variant="outline" size="sm" className="h-8" onClick={addPresaleField}>
                    <Plus className="h-3 w-3 mr-1" /> Add field
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                {presaleFields.map((f, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2.5">
                    <Input
                      value={f.key}
                      onChange={(e) => updatePresaleField(i, { key: e.target.value })}
                      placeholder="key"
                      disabled={!canEdit}
                      className="w-24 h-9 text-xs font-mono"
                      aria-label={`Field ${i + 1} key`}
                    />
                    <Input
                      value={f.label}
                      onChange={(e) => updatePresaleField(i, { label: e.target.value })}
                      placeholder="Label shown to visitors"
                      disabled={!canEdit}
                      className="flex-1 min-w-[140px] h-9 text-sm"
                      aria-label={`Field ${i + 1} label`}
                    />
                    <Select
                      value={f.type}
                      onValueChange={(v) => updatePresaleField(i, { type: v as PresaleField["type"] })}
                      disabled={!canEdit}
                    >
                      <SelectTrigger className="w-28 h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">Text</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="phone">Phone</SelectItem>
                        <SelectItem value="textarea">Long text</SelectItem>
                      </SelectContent>
                    </Select>
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                      <Checkbox
                        checked={f.required}
                        onCheckedChange={(checked) => updatePresaleField(i, { required: Boolean(checked) })}
                        disabled={!canEdit}
                      />
                      Required
                    </label>
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-[#9C9C78] hover:text-destructive"
                        aria-label={`Remove field ${f.label || f.key || i + 1}`}
                        onClick={() => removePresaleField(i)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
                {presaleFields.length === 0 && (
                  <p className="text-xs text-muted-foreground">No fields yet — add at least one so visitors can sign up.</p>
                )}
              </div>
            </div>

            {canEdit && (
              <Button size="sm" className="h-9" disabled={presaleBusy} onClick={() => void handleSavePresale()}>
                {presaleBusy ? "Saving…" : "Save presale page"}
              </Button>
            )}

            {presaleUrl && (
              <div className="flex items-center gap-2 rounded-lg border border-border p-3">
                <Link2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate flex-1">{presaleUrl}</span>
                <CopyButton text={presaleUrl} label="Copy presale link" toastTitle="Presale link copied" />
              </div>
            )}
          </div>

          <div className="border-t border-border">
            <div className="p-4 flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-semibold">
                Signups {presaleSignups.length > 0 && <span className="text-sm text-muted-foreground font-normal">({presaleSignups.length})</span>}
              </h3>
            </div>
            {presaleSignups.length === 0 ? (
              <EmptyState
                icon={Share2}
                title="No signups yet"
                hint="Signups appear here as soon as visitors fill out the presale form."
              />
            ) : (
              <div className={cn("overflow-x-auto", presaleSignupsQ.refreshing && "opacity-60 transition-opacity")}>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      {presaleSignupColumns.map((f) => <TableHead key={f.key}>{f.label || f.key}</TableHead>)}
                      <TableHead>Submitted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {presaleSignups.map((s) => (
                      <TableRow key={s.id} className="border-border">
                        {presaleSignupColumns.map((f) => (
                          <TableCell key={f.key} className="text-sm">{s.data[f.key] ?? "—"}</TableCell>
                        ))}
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmtDateTime(s.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Orders */}
        <TabsContent value="orders" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <SearchInput
                value={orderSearch}
                onChange={setOrderSearch}
                placeholder="Search buyer, email, code…"
                className="flex-1"
              />
              <div className="flex gap-2">
                <SortMenu
                  value={orderSort}
                  onChange={setOrderSort}
                  options={[
                    { value: "date_desc", label: "Newest first" },
                    { value: "date_asc", label: "Oldest first" },
                    { value: "amount_desc", label: "Amount: high to low" },
                    { value: "amount_asc", label: "Amount: low to high" },
                  ]}
                  className="flex-1 sm:flex-none"
                />
                <Button
                  variant="outline"
                  className="h-11 sm:h-10"
                  onClick={() => {
                    if (!filteredOrders.length) {
                      toast({ title: "No orders to export", variant: "destructive" });
                      return;
                    }
                    downloadXlsx(`orders-${ev.id}`, [
                      ["ID", "Customer", "Email", "Phone", "Ticket", "Code", "Qty", "Amount", "Currency", "Status", "Date"],
                      ...filteredOrders.map((o) => [o.id, o.buyerName, o.email || "", o.phone || "", o.ticketType, o.ticketCode || "", o.quantity, o.amount, o.currency, o.status, o.date]),
                    ]);
                    toast({ title: `Exported ${filteredOrders.length} order${filteredOrders.length === 1 ? "" : "s"}` });
                  }}
                >
                  <Download className="h-4 w-4 mr-1.5" /> Export ({filteredOrders.length})
                </Button>
              </div>
            </div>
            <FilterChips value={orderStatus} onChange={setOrderStatus} options={orderStatusOptions} aria-label="Order status filter" />
            {orderFiltersActive && (
              <p className="text-xs text-muted-foreground">Showing {filteredOrders.length} of {orders.length} orders</p>
            )}
          </div>
          {filteredOrders.length === 0 ? (
            orders.length === 0 ? (
              <EmptyState icon={ShoppingCart} title="No orders yet" hint="Orders appear here as soon as tickets sell on the public site." />
            ) : (
              <EmptyState
                icon={ShoppingCart}
                title="No orders match"
                hint="Try a different search or status filter."
                action={<Button variant="outline" className="h-11 sm:h-10" onClick={() => { setOrderSearch(""); setOrderStatus("all"); }}>Clear filters</Button>}
              />
            )
          ) : (
            <div className={cn(ordersQ.refreshing && "opacity-60 transition-opacity")}>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>ID</TableHead><TableHead>Customer</TableHead><TableHead>Ticket</TableHead>
                      <TableHead>Qty</TableHead><TableHead>Amount</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredOrders.map((o) => (
                      <TableRow
                        key={o.id}
                        className="border-border cursor-pointer hover:bg-[#F6F6D6]/[0.04]"
                        onClick={() => setOrderDetail(o)}
                      >
                        <TableCell className="font-mono text-xs">{o.id}</TableCell>
                        <TableCell><p className="font-medium text-sm">{o.buyerName}</p><p className="text-xs text-muted-foreground">{o.email || "—"}</p></TableCell>
                        <TableCell className="text-sm">{o.ticketType || "—"}</TableCell>
                        <TableCell className="tabular-nums">{o.quantity ?? "—"}</TableCell>
                        <TableCell className="font-medium tabular-nums">{fmtMoney(o.amount, o.currency)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmtDateTime(o.date)}</TableCell>
                        <TableCell><StatusBadge status={o.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {filteredOrders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className="w-full text-left p-4 space-y-1.5 active:bg-[#F6F6D6]/5 min-h-[44px]"
                    onClick={() => setOrderDetail(o)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm truncate">{o.buyerName}</p>
                      <StatusBadge status={o.status} className="shrink-0" />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {[o.ticketType ? `${o.ticketType} × ${o.quantity ?? 1}` : null, o.email].filter(Boolean).join(" · ") || "—"}
                    </p>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{fmtDateTime(o.date)}</span>
                      <span className="text-sm font-medium text-foreground tabular-nums">{fmtMoney(o.amount, o.currency)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Attendees */}
        <TabsContent value="attendees" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <p className="text-sm font-medium tabular-nums shrink-0">
                {fmtNumber(checkedQty)} / {fmtNumber(totalQuantity)} in
                <span className="text-muted-foreground font-normal"> · {attendees.length} attendee{attendees.length === 1 ? "" : "s"}</span>
              </p>
              <div className="flex-1" />
              <Button
                variant="outline"
                className="h-11 sm:h-9"
                onClick={() => {
                  if (!filteredAttendees.length) {
                    toast({ title: "No attendees to export", variant: "destructive" });
                    return;
                  }
                  downloadXlsx(`attendees-${ev.id}`, [
                    ["Name", "Email", "Phone", "Ticket", "Qty", "Code", "Order", "Checked in", "Check-in time"],
                    ...filteredAttendees.map((a) => [a.name, a.email, a.phone, a.ticketType, a.quantity, a.ticketCode || "", a.orderId, a.checkedIn ? "yes" : "no", a.checkInTime || ""]),
                  ]);
                  toast({ title: `Exported ${filteredAttendees.length} attendee${filteredAttendees.length === 1 ? "" : "s"}` });
                }}
              >
                <Download className="h-4 w-4 mr-1.5" /> Export ({filteredAttendees.length})
              </Button>
            </div>
            <SearchInput value={attSearch} onChange={setAttSearch} placeholder="Search name, email, phone, code…" />
            <FilterChips
              value={attFilter}
              onChange={setAttFilter}
              aria-label="Attendee check-in filter"
              options={[
                { value: "all", label: "All", count: attendees.length },
                { value: "pending", label: "Pending", count: attendees.filter((a) => !a.checkedIn).length },
                { value: "checked", label: "Checked-in", count: attendees.filter((a) => a.checkedIn).length },
              ]}
            />
            {attFiltersActive && (
              <p className="text-xs text-muted-foreground">Showing {filteredAttendees.length} of {attendees.length} attendees</p>
            )}
          </div>
          {filteredAttendees.length === 0 ? (
            attendees.length === 0 ? (
              <EmptyState icon={Users} title="No attendees yet" hint="Attendees appear here once orders are confirmed." />
            ) : (
              <EmptyState
                icon={Users}
                title="No attendees match"
                hint="Try a different search or filter."
                action={<Button variant="outline" className="h-11 sm:h-10" onClick={() => { setAttSearch(""); setAttFilter("all"); }}>Clear filters</Button>}
              />
            )
          ) : (
            <div className={cn(attendeesQ.refreshing && "opacity-60 transition-opacity")}>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>Name</TableHead><TableHead>Contact</TableHead><TableHead>Ticket</TableHead><TableHead>Check-in</TableHead><TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAttendees.map((a) => (
                      <TableRow key={a.orderId} className="border-border">
                        <TableCell className="font-medium">{a.name}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          <p>{a.email || "—"}</p>
                          {a.phone && <p className="text-xs">{a.phone}</p>}
                        </TableCell>
                        <TableCell>{a.ticketType}{a.quantity > 1 ? ` × ${a.quantity}` : ""}</TableCell>
                        <TableCell>
                          {a.checkedIn ? (
                            <span className="text-success flex items-center gap-1 text-sm">
                              <CheckCircle className="h-3.5 w-3.5" /> {a.checkInTime ? fmtTimeAgo(a.checkInTime) : "Yes"}
                            </span>
                          ) : (
                            <span className="text-muted-foreground flex items-center gap-1 text-sm"><XCircle className="h-3.5 w-3.5" /> No</span>
                          )}
                          {dupWarn === a.orderId && (
                            <span className="flex items-center gap-1 text-xs text-amber-400 mt-1">
                              <AlertTriangle className="h-3 w-3" /> Already scanned earlier
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {can("attendees", "edit") && (
                            <Button variant="outline" size="sm" className="text-xs h-9" disabled={busyAttendee === a.orderId} onClick={() => void handleToggleCheckin(a)}>
                              {busyAttendee === a.orderId ? "…" : a.checkedIn ? "Undo" : "Check In"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {filteredAttendees.map((a) => (
                  <div key={a.orderId} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm truncate">{a.name}</p>
                      {a.checkedIn ? (
                        <span className="text-success flex items-center gap-1 text-xs shrink-0">
                          <CheckCircle className="h-3.5 w-3.5" /> In{a.checkInTime ? ` · ${fmtTimeAgo(a.checkInTime)}` : ""}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs shrink-0">Pending</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {a.ticketType}{a.quantity > 1 ? ` × ${a.quantity}` : ""}{a.ticketCode ? ` · ${a.ticketCode}` : ""}
                    </p>
                    {(a.email || a.phone) && <p className="text-xs text-muted-foreground truncate">{[a.email, a.phone].filter(Boolean).join(" · ")}</p>}
                    {dupWarn === a.orderId && (
                      <p className="flex items-center gap-1.5 text-xs text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" /> Already scanned earlier — duplicate.
                      </p>
                    )}
                    {can("attendees", "edit") && (
                      <Button
                        variant="outline"
                        className="w-full h-11"
                        disabled={busyAttendee === a.orderId}
                        onClick={() => void handleToggleCheckin(a)}
                      >
                        {busyAttendee === a.orderId ? "Working…" : a.checkedIn ? "Undo check-in" : "Check In"}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Check-in */}
        <TabsContent value="checkin" className="glass-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-semibold">Scanner Accounts</h3>
            <Button asChild variant="outline" size="sm" className="h-9">
              <Link to="/vendor/checkin"><ScanLine className="h-3 w-3 mr-1" /> Manage scanners & web check-in</Link>
            </Button>
          </div>
          {scanners.length === 0 && (
            <p className="text-sm text-muted-foreground">No scanner accounts yet — create them in the Check-in module.</p>
          )}
          <div className={cn("space-y-3", scannersQ.refreshing && "opacity-60 transition-opacity")}>
            {scanners.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-black/20 border border-[#F6F6D6]/10 gap-2">
                <div className="min-w-0"><p className="text-sm font-medium truncate">{s.name}</p><Badge variant="outline" className="text-xs mt-1">{s.tag}</Badge></div>
                <span className="text-xs text-muted-foreground text-right shrink-0">
                  {fmtNumber(s.scans)} scans · {s.lastActive ? `Active ${fmtTimeAgo(s.lastActive)}` : "Never active"}
                </span>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Media */}
        <TabsContent value="media" className="glass-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Media</h3>
          <p className="text-xs text-muted-foreground">The cover image is what buyers see on the public Tazaker site.</p>
          <div
            role="button"
            tabIndex={canEdit ? 0 : -1}
            aria-label="Upload or replace the event cover image"
            className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors"
            onClick={() => canEdit && coverFileRef.current?.click()}
            onKeyDown={(e) => {
              if (canEdit && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                coverFileRef.current?.click();
              }
            }}
          >
            {basics.coverImage ? (
              <div className="space-y-2">
                <img src={String(basics.coverImage)} alt="Event cover" className="max-h-48 mx-auto rounded-lg object-cover" />
                <p className="text-xs text-muted-foreground">{uploading ? "Uploading…" : "Click to replace the cover image"}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{uploading ? "Uploading…" : "Click to upload a cover image (png, jpg, webp — max 8 MB)"}</p>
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
        </TabsContent>

        {/* Publish */}
        <TabsContent value="publish" className="glass-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Publish Review</h3>
          <p className="text-sm text-muted-foreground">Review the essentials, then submit for approval.</p>
          <div className="space-y-3">
            {[
              { label: "Title", value: ev.title, step: "basics" },
              { label: "Date", value: `${ev.date ? fmtDate(ev.date) : "—"} at ${ev.time || "—"}`, step: "dateVenue" },
              { label: "Venue", value: ev.venue || "—", step: "dateVenue" },
              { label: "Tickets", value: `${ticketTypes.length} types, ${totalCapacity > 0 ? fmtNumber(totalCapacity) : "unlimited"} capacity`, step: "tickets" },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between p-3 rounded-lg bg-black/20 border border-[#F6F6D6]/10 gap-2">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">{item.label}</p><p className="text-sm font-medium truncate">{item.value}</p></div>
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-9 shrink-0"
                    onClick={() => navigate(`/vendor/events/create?edit=${encodeURIComponent(id || "")}&step=${item.step}`)}
                  >
                    <Edit className="h-3 w-3 mr-1" /> Edit
                  </Button>
                )}
              </div>
            ))}
          </div>
          <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" disabled={!canEdit || !id || ev.status === "pending" || ev.status === "live"} onClick={async () => {
            if (!id) return;
            try {
              await organizerPublishFlow(id, "submit");
              toast({ title: "Submitted for approval" });
              await eventQ.refresh();
            } catch (e) {
              toast({ title: e instanceof Error ? e.message : "Submit failed", variant: "destructive" });
            }
          }}>{ev.status === "pending" ? "Pending approval…" : ev.status === "live" ? "Already live" : "Submit for Approval"}</Button>
        </TabsContent>
      </Tabs>

      {/* Order detail sheet */}
      <DetailSheet
        open={Boolean(orderDetail)}
        onOpenChange={(o) => { if (!o) setOrderDetail(null); }}
        title={orderDetail?.buyerName || "Order"}
        description={orderDetail ? `Order ${orderDetail.id}` : undefined}
        footer={
          orderDetail?.ticketCode ? (
            <CopyButton text={orderDetail.ticketCode} label="Copy ticket code" toastTitle="Ticket code copied" className="w-full h-11 sm:h-10 border border-[#E8E8C4]/15">
              Copy ticket code
            </CopyButton>
          ) : undefined
        }
      >
        {orderDetail && (
          <div className="space-y-1">
            <DetailRow label="Status"><StatusBadge status={orderDetail.status} /></DetailRow>
            <DetailRow label="Date">{fmtDateTime(orderDetail.date)}</DetailRow>
            <DetailRow label="Email">
              {orderDetail.email ? <a className="underline underline-offset-2 break-all" href={`mailto:${orderDetail.email}`}>{orderDetail.email}</a> : "—"}
            </DetailRow>
            <DetailRow label="Phone">
              {orderDetail.phone ? <a className="underline underline-offset-2" href={`tel:${orderDetail.phone}`}>{orderDetail.phone}</a> : "—"}
            </DetailRow>
            <DetailRow label="Ticket code">
              {orderDetail.ticketCode ? (
                <span className="inline-flex items-center gap-0.5 font-mono text-xs">
                  {orderDetail.ticketCode}
                  <CopyButton text={orderDetail.ticketCode} label="Copy ticket code" toastTitle="Ticket code copied" className="h-7 w-7" />
                </span>
              ) : "—"}
            </DetailRow>
            <DetailRow label="Zone">{orderDetail.zone || "—"}</DetailRow>
            <div className="pt-3">
              <p className="text-xs uppercase tracking-wider text-[#6E6E54] mb-2">Items</p>
              <div className="space-y-2">
                {(orderDetail.items ?? []).length === 0 && <p className="text-sm text-muted-foreground">No line items.</p>}
                {(orderDetail.items ?? []).map((it, i) => (
                  <div key={it.id || i} className="flex items-center justify-between gap-2 rounded-lg bg-black/20 border border-[#E8E8C4]/10 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-[#E8E8C4] truncate">{it.name} × {it.quantity}</p>
                      {it.seat && <p className="text-xs text-muted-foreground">Seat {it.seat}</p>}
                    </div>
                    <span className="text-sm tabular-nums shrink-0">{fmtMoney(it.price * it.quantity, orderDetail.currency)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-2">
              <DetailRow label="Subtotal">{fmtMoney(orderDetail.subtotal, orderDetail.currency)}</DetailRow>
              <DetailRow label="Fees">{fmtMoney(orderDetail.fees, orderDetail.currency)}</DetailRow>
              <DetailRow label="Total"><span className="font-semibold">{fmtMoney(orderDetail.amount, orderDetail.currency)}</span></DetailRow>
            </div>
          </div>
        )}
      </DetailSheet>

      {/* Guest add dialog */}
      <ResponsiveModal
        open={guestOpen}
        onOpenChange={(o) => { if (!guestBusy) setGuestOpen(o); }}
        title="Add guest"
        description="Guests get free entry at the door."
        dismissible={!guestBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={guestBusy} onClick={() => setGuestOpen(false)}>Cancel</Button>
            <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" disabled={guestBusy} onClick={() => void handleAddGuest()}>
              {guestBusy ? "Adding…" : "Add guest"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="guest-name">Name *</Label>
            <Input id="guest-name" value={guestForm.name} onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="guest-email">Email (optional)</Label>
            <Input id="guest-email" type="email" value={guestForm.email} onChange={(e) => setGuestForm({ ...guestForm, email: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="guest-type">Type</Label>
            <Input
              id="guest-type"
              list="guest-detail-type-options"
              placeholder="normal"
              value={guestForm.type}
              onChange={(e) => setGuestForm({ ...guestForm, type: e.target.value })}
            />
            <datalist id="guest-detail-type-options">
              {GUEST_TYPE_SUGGESTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
            </datalist>
          </div>
        </div>
      </ResponsiveModal>

      {/* Smart import preview — names reorganized into types before committing */}
      <ResponsiveModal
        open={Boolean(guestPreview)}
        onOpenChange={(o) => { if (!o && !guestBusy) setGuestPreview(null); }}
        title="Review import"
        description={
          guestPreview
            ? `${guestPreview.entries.length} new guest${guestPreview.entries.length === 1 ? "" : "s"} sorted into types${guestPreview.duplicates ? ` — ${guestPreview.duplicates} duplicate${guestPreview.duplicates === 1 ? "" : "s"} skipped` : ""}.`
            : undefined
        }
        dismissible={!guestBusy}
        className="sm:max-w-lg"
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={guestBusy} onClick={() => setGuestPreview(null)}>Cancel</Button>
            <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" disabled={guestBusy} onClick={() => void confirmGuestImport()}>
              {guestBusy ? "Adding…" : `Add ${guestPreview?.entries.length ?? 0} guests`}
            </Button>
          </>
        }
      >
        {guestPreview && (
          <div className="space-y-3">
            <div className="flex gap-1.5 flex-wrap">
              {summarizeGuestTypes(guestPreview.entries).map((s) => (
                <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                  {s.count} {guestTypeLabel(s.type)}
                </Badge>
              ))}
            </div>
            <div className="max-h-72 overflow-y-auto rounded-lg border border-[#E8E8C4]/10">
              <Table>
                <TableHeader className="sticky top-0 bg-[#0b0b07] z-10">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead>Name</TableHead>
                    <TableHead className="w-[120px]">Type</TableHead>
                    <TableHead className="hidden sm:table-cell">Email</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guestPreview.entries.map((g, i) => (
                    <TableRow key={`${g.name}-${i}`} className="border-border">
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-xs", guestTypeBadgeClass(g.type))}>{guestTypeLabel(g.type)}</Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{g.email || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* Guest remove confirm */}
      <ResponsiveConfirm
        open={removeGuest !== null}
        onOpenChange={(o) => { if (!o && !guestBusy) setRemoveGuest(null); }}
        title="Remove guest?"
        description={removeGuest ? `${removeGuest.name} will lose free entry at the door.` : undefined}
        confirmLabel="Remove"
        busyLabel="Removing…"
        destructive
        busy={guestBusy}
        onConfirm={() => void confirmRemoveGuest()}
      />

      {/* PR link dialog */}
      <ResponsiveModal
        open={prOpen}
        onOpenChange={(o) => { if (!prBusy) setPrOpen(o); }}
        title="Create PR link"
        description="Generates a trackable promo code for this event."
        dismissible={!prBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={prBusy} onClick={() => setPrOpen(false)}>Cancel</Button>
            <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" disabled={prBusy} onClick={() => void handleCreatePrLink()}>
              {prBusy ? "Creating…" : "Create link"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="pr-name">Link name *</Label>
            <Input id="pr-name" placeholder="e.g. Sara summer push" value={prForm.name} onChange={(e) => setPrForm({ ...prForm, name: e.target.value })} />
          </div>
          {(prAccountsQ.data?.length ?? 0) > 0 && (
            <div>
              <Label>PR account (optional)</Label>
              <Select value={prForm.accountId} onValueChange={(v) => setPrForm({ ...prForm, accountId: v })}>
                <SelectTrigger className="w-full h-11 sm:h-10"><SelectValue placeholder="No account" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No account</SelectItem>
                  {prAccountsQ.data!.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>{acc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pr-commission">Commission %</Label>
              <Input id="pr-commission" type="number" min={0} max={100} value={prForm.commission} onChange={(e) => setPrForm({ ...prForm, commission: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pr-quota">Quota (optional)</Label>
              <Input id="pr-quota" type="number" min={0} placeholder="Unlimited" value={prForm.quota} onChange={(e) => setPrForm({ ...prForm, quota: e.target.value })} />
            </div>
          </div>
          <div>
            <Label htmlFor="pr-expiry">Expiry (optional)</Label>
            <Input id="pr-expiry" type="date" value={prForm.expiry} onChange={(e) => setPrForm({ ...prForm, expiry: e.target.value })} />
          </div>
          <div>
            <Label>Tags (optional)</Label>
            <TagInput value={prForm.tags} onChange={(tags) => setPrForm({ ...prForm, tags })} placeholder="Add a tag…" />
          </div>
        </div>
      </ResponsiveModal>

      {/* PR link delete confirm */}
      <ResponsiveConfirm
        open={Boolean(prDelete)}
        onOpenChange={(o) => { if (!o && !prDeleteBusy) setPrDelete(null); }}
        title={`Delete PR link "${prDelete?.name ?? ""}"?`}
        description={
          prDelete
            ? `Code ${prDelete.code} stops working immediately${prDelete.sold > 0 ? ` — ${fmtNumber(prDelete.sold)} sale(s) already recorded stay on the books` : ""}. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete link"
        busyLabel="Deleting…"
        destructive
        busy={prDeleteBusy}
        onConfirm={() => void confirmPrDelete()}
      />

      {/* Unpublish confirm (shows tickets sold) */}
      <ResponsiveConfirm
        open={unpublishOpen}
        onOpenChange={(o) => { if (!statusBusy) setUnpublishOpen(o); }}
        title={`Unpublish "${ev.title}"?`}
        description={
          ev.ticketsSold > 0
            ? `The event is removed from the public site and ticket sales stop immediately. ${fmtNumber(ev.ticketsSold)} ticket${ev.ticketsSold === 1 ? "" : "s"} already sold — those buyers keep their tickets.`
            : "The event is removed from the public site and ticket sales stop immediately. No tickets have been sold yet."
        }
        confirmLabel="Unpublish"
        busyLabel="Unpublishing…"
        destructive
        busy={statusBusy}
        onConfirm={() => void doUnpublish()}
      />

      {/* Archive confirm */}
      <ResponsiveConfirm
        open={archiveOpen}
        onOpenChange={(o) => { if (!archiving) setArchiveOpen(o); }}
        title={`Archive "${ev.title}"?`}
        description="The event is removed from sale and hidden from your active list, but all orders and revenue records are kept. You can unarchive it later — it comes back as a draft."
        confirmLabel="Archive"
        busyLabel="Archiving…"
        destructive
        busy={archiving}
        onConfirm={() => void doArchive()}
      />

      {/* Delete confirmation (with "Archive instead") */}
      <ResponsiveModal
        open={deleteOpen}
        onOpenChange={(o) => { if (!deleting && !archiving) setDeleteOpen(o); }}
        title={`Delete "${ev.title}"?`}
        description={
          <>
            The event is removed permanently from your panel{ev.status === "live" ? " and from the public site" : ""}. This cannot be undone.
            {ev.ticketsSold > 0 && (
              <>
                {" "}This event has <strong>{fmtNumber(ev.ticketsSold)} sold ticket(s)</strong> —
                {me?.user.isRoot
                  ? " deleting hides its orders and revenue from the panel. Consider archiving instead to keep the records."
                  : " only the owner can delete it. Archive it instead to keep the records."}
              </>
            )}
          </>
        }
        dismissible={!deleting && !archiving}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={deleting || archiving} onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            {ev.status !== "archived" && (
              <Button variant="outline" className="h-11 sm:h-10" disabled={deleting || archiving} onClick={() => void doArchive()}>
                <Archive className="h-4 w-4 mr-1.5" /> {archiving ? "Archiving…" : "Archive instead"}
              </Button>
            )}
            <Button
              className="h-11 sm:h-10 bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
              disabled={deleting || archiving || (ev.ticketsSold > 0 && !me?.user.isRoot)}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete event"}
            </Button>
          </>
        }
      />
    </div>
  );
}
