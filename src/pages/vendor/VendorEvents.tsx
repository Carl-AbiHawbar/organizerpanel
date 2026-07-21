import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LongPressMenu, RowActionsButton, groupActions, type RowAction,
} from "@/components/vendor/RowActions";
import {
  Archive,
  ArchiveRestore,
  Banknote,
  Calendar,
  CalendarCheck,
  CalendarX,
  ChevronDown,
  ClipboardCopy,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Link2,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  ScanLine,
  SearchX,
  ShoppingCart,
  Ticket,
  Trash2,
  Upload,
  Users,
  X as XIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  deleteOrganizerEvent,
  fetchOrganizerEvents,
  organizerEventsBulk,
  updateOrganizerEvent,
  type OrganizerEventRow,
} from "@/services/organizerApi";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { TagChips } from "@/components/vendor/TagInput";
import {
  Bar,
  EmptyState,
  ErrorState,
  FilterChips,
  PageHeader,
  RefreshControl,
  SearchInput,
  SortMenu,
  StatCard,
  StatStrip,
  StatusBadge,
} from "@/components/vendor/VendorKit";
import { ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { VenueManagerDialog } from "@/components/vendor/VenueManager";
import { useOrganizerData } from "@/hooks/useOrganizerData";
import { downloadXlsx } from "@/lib/xlsx";
import { fmtDate, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buildOrganizerShareUrl } from "@/lib/prUrl";

type EventRow = OrganizerEventRow;

const modeLabels: Record<string, string> = {
  normal: "Normal",
  "seat-map": "Seat Map",
  both: "Normal + Seat Map",
  pass: "Pass Mode",
};

const STATUS_VALUES = ["draft", "pending", "live", "rejected", "unpublished", "archived"] as const;

const SORT_OPTIONS = [
  { value: "date", label: "Event date" },
  { value: "revenue", label: "Revenue" },
  { value: "sold", label: "Sold %" },
  { value: "updated", label: "Last updated" },
];

type BulkConfirmAction = "Delete" | "Archive" | "Unpublish";

const BULK_CONFIRM_COPY: Record<BulkConfirmAction, { title: (n: number) => string; description: string; confirmLabel: string; busyLabel: string }> = {
  Delete: {
    title: (n) => `Delete ${n} selected event${n === 1 ? "" : "s"}?`,
    description:
      "They are removed permanently from your panel and the public site. Events with paid orders are skipped automatically — archive those instead. This cannot be undone.",
    confirmLabel: "Delete events",
    busyLabel: "Deleting…",
  },
  Archive: {
    title: (n) => `Archive ${n} selected event${n === 1 ? "" : "s"}?`,
    description:
      "Archived events leave the public site and move under the Archived filter. You can unarchive them later — they come back as drafts.",
    confirmLabel: "Archive events",
    busyLabel: "Archiving…",
  },
  Unpublish: {
    title: (n) => `Unpublish ${n} selected event${n === 1 ? "" : "s"}?`,
    description:
      "They are removed from the public site immediately. Only live events are affected — others are skipped. Tickets already sold remain valid.",
    confirmLabel: "Unpublish events",
    busyLabel: "Unpublishing…",
  },
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function VendorEvents() {
  const navigate = useNavigate();
  const { can, me } = useOrganizer();
  const isRoot = Boolean(me?.user.isRoot);
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [timeFilter, setTimeFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [sortKey, setSortKey] = useState<string>("date");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EventRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirmAction | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  /** Per-row in-flight flags — the row's kebab shows a spinner, nothing global reloads. */
  const [rowBusy, setRowBusy] = useState<Record<string, boolean>>({});
  const [venuesOpen, setVenuesOpen] = useState(false);

  const { data, loading, refreshing, error, refresh, lastUpdated } = useOrganizerData(async () => {
    const rows = await fetchOrganizerEvents();
    return rows.map((e) => ({
      ...e,
      ticketingMode: e.ticketingMode === "seat_map" ? "seat-map" : e.ticketingMode,
    }));
  }, []);
  const events: EventRow[] = useMemo(() => data ?? [], [data]);

  const setBusyFor = (id: string, busy: boolean) =>
    setRowBusy((prev) => ({ ...prev, [id]: busy }));

  const allTags = useMemo(() => {
    const s = new Set<string>();
    events.forEach((e) => (e.tags || []).forEach((t) => s.add(t)));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [events]);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [events]); // eslint-disable-line react-hooks/exhaustive-deps

  const { filtered, statusCounts, timeCounts } = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const eventTime = (e: EventRow) => {
      const t = e.date ? new Date(e.date).getTime() : NaN;
      return Number.isNaN(t) ? null : t;
    };
    // Undated drafts count as upcoming — they're future work, not history.
    const isUpcoming = (e: EventRow) => {
      const t = eventTime(e);
      return t == null || t >= todayStart;
    };
    const matchSearch = (e: EventRow) =>
      e.title.toLowerCase().includes(q) ||
      (e.venue || "").toLowerCase().includes(q) ||
      (e.city || "").toLowerCase().includes(q) ||
      (e.tags || []).some((t) => t.toLowerCase().includes(q));
    const matchTag = (e: EventRow) =>
      !tagFilter || (e.tags || []).some((t) => t.toLowerCase() === tagFilter.toLowerCase());
    const matchTime = (e: EventRow) =>
      timeFilter === "all" || (timeFilter === "upcoming" ? isUpcoming(e) : !isUpcoming(e));
    const matchStatus = (e: EventRow) => statusFilter === "all" || e.status === statusFilter;

    // Faceted counts: each chip row reflects every OTHER active filter.
    const counts: Record<string, number> = {};
    let statusAll = 0;
    events.forEach((e) => {
      if (matchSearch(e) && matchTag(e) && matchTime(e)) {
        counts[e.status] = (counts[e.status] || 0) + 1;
        statusAll += 1;
      }
    });
    counts.all = statusAll;

    let upcoming = 0;
    let timeAll = 0;
    events.forEach((e) => {
      if (matchSearch(e) && matchTag(e) && matchStatus(e)) {
        timeAll += 1;
        if (isUpcoming(e)) upcoming += 1;
      }
    });

    const result = events.filter((e) => matchSearch(e) && matchTag(e) && matchTime(e) && matchStatus(e));
    return {
      filtered: result,
      statusCounts: counts,
      timeCounts: { upcoming, past: timeAll - upcoming, all: timeAll },
    };
  }, [events, searchQuery, statusFilter, tagFilter, timeFilter, todayStart]);

  const sorted = useMemo(() => {
    const eventTime = (e: EventRow) => {
      const t = e.date ? new Date(e.date).getTime() : NaN;
      return Number.isNaN(t) ? null : t;
    };
    const isUpcoming = (e: EventRow) => {
      const t = eventTime(e);
      return t == null || t >= todayStart;
    };
    const soldPct = (e: EventRow) => (e.capacity > 0 ? e.ticketsSold / e.capacity : 0);
    const arr = [...filtered];
    switch (sortKey) {
      case "revenue":
        arr.sort((a, b) => b.grossRevenue - a.grossRevenue);
        break;
      case "sold":
        arr.sort((a, b) => soldPct(b) - soldPct(a) || b.ticketsSold - a.ticketsSold);
        break;
      case "updated":
        arr.sort(
          (a, b) =>
            (b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0) -
            (a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0)
        );
        break;
      default:
        // Soonest upcoming first, then past events (most recent first).
        arr.sort((a, b) => {
          const au = isUpcoming(a);
          const bu = isUpcoming(b);
          if (au !== bu) return au ? -1 : 1;
          const at = eventTime(a) ?? Number.MAX_SAFE_INTEGER;
          const bt = eventTime(b) ?? Number.MAX_SAFE_INTEGER;
          return au ? at - bt : bt - at;
        });
    }
    return arr;
  }, [filtered, sortKey, todayStart]);

  // Reconcile selection when filters change — never act on rows the user can't see.
  const visibleIdsKey = useMemo(() => sorted.map((e) => e.id).join("|"), [sorted]);
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.length === 0) return prev;
      const visible = new Set(visibleIdsKey.split("|"));
      const next = prev.filter((id) => visible.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [visibleIdsKey]);

  const stats = useMemo(() => {
    let live = 0;
    let sold = 0;
    let gross = 0;
    let checkins = 0;
    events.forEach((e) => {
      if (e.status === "live") live += 1;
      sold += e.ticketsSold || 0;
      gross += e.grossRevenue || 0;
      checkins += e.checkins || 0;
    });
    return { live, sold, gross, checkins };
  }, [events]);

  const selectedEvents = useMemo(() => events.filter((e) => selectedIds.includes(e.id)), [events, selectedIds]);
  const canPublishSel = selectedEvents.some((e) => ["draft", "rejected", "unpublished"].includes(e.status));
  const canUnpublishSel = selectedEvents.some((e) => e.status === "live");
  const canArchiveSel = selectedEvents.some((e) => e.status !== "archived");

  const allSelected = sorted.length > 0 && sorted.every((e) => selectedIds.includes(e.id));
  const canEdit = can("events", "edit");

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(sorted.map((e) => e.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectMode = () => {
    if (selectMode) setSelectedIds([]);
    setSelectMode(!selectMode);
  };

  const filtersActive =
    searchQuery.trim() !== "" || statusFilter !== "all" || tagFilter !== "" || timeFilter !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setTagFilter("");
    setTimeFilter("all");
  };

  const mapAction = (label: string): string | null => {
    if (label === "Publish") return "submit";
    if (label === "Unpublish") return "unpublish";
    if (label === "Duplicate") return "duplicate";
    if (label === "Create Linked Edition") return "linked_edition";
    if (label === "Archive") return "archive";
    if (label === "Delete") return "delete";
    return null;
  };

  // The bulk endpoint applies submit/unpublish/archive to EVERY id it receives,
  // so a mixed selection must be scoped client-side — e.g. bulk Publish must not
  // knock a selected live event back to pending.
  const eligibleIds = (label: string): string[] => {
    switch (label) {
      case "Publish":
        return selectedEvents.filter((e) => ["draft", "rejected", "unpublished"].includes(e.status)).map((e) => e.id);
      case "Unpublish":
        return selectedEvents.filter((e) => e.status === "live").map((e) => e.id);
      case "Archive":
        return selectedEvents.filter((e) => e.status !== "archived").map((e) => e.id);
      case "Delete":
        // Non-root organizers can't delete events with sold tickets — pre-filter them so
        // the confirm count matches what will actually be deleted (server still validates).
        return isRoot ? selectedIds : selectedEvents.filter((e) => e.ticketsSold === 0).map((e) => e.id);
      default:
        return selectedIds;
    }
  };

  const handleBulkAction = async (label: string) => {
    const action = mapAction(label);
    const ids = eligibleIds(label);
    if (!action || ids.length === 0) return;
    if (!can("events", "edit")) {
      toast({ title: "You need edit access on Events.", variant: "destructive" });
      return;
    }
    setBulkBusy(true);
    try {
      const { results } = await organizerEventsBulk(ids, action);
      const failures = results.filter((r) => r.error);
      if (failures.length) {
        const titleById = new Map(events.map((e) => [e.id, e.title] as const));
        const names = failures
          .slice(0, 3)
          .map((f) => titleById.get(f.id) || f.id)
          .join(", ");
        toast({
          title: `${label}: ${results.length - failures.length} of ${results.length} done`,
          description: `Failed for ${names}${failures.length > 3 ? ` +${failures.length - 3} more` : ""}${
            failures[0]?.error ? ` — ${failures[0].error}` : ""
          }`,
          variant: "destructive",
        });
        // Keep the failed ones selected so they're easy to retry.
        setSelectedIds(failures.map((f) => f.id));
      } else {
        toast({ title: `${label} completed`, description: `${results.length} event${results.length === 1 ? "" : "s"}` });
        setSelectedIds([]);
      }
      const firstNew = results.find((r) => r.newId)?.newId;
      if (firstNew && (action === "duplicate" || action === "linked_edition")) {
        const edition = action === "linked_edition" ? "&newEdition=1" : "";
        navigate(`/vendor/events/create?edit=${encodeURIComponent(firstNew)}${edition}`);
      }
      await refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Bulk action failed", variant: "destructive" });
    } finally {
      setBulkBusy(false);
    }
  };

  const openRow = (id: string) => {
    navigate(`/vendor/events/${encodeURIComponent(id)}`);
  };

  // Single-row action via the same bulk endpoint (submit/unpublish/duplicate/linked_edition/archive).
  const runRowAction = async (event: EventRow, action: string, doneTitle: string) => {
    if (!can("events", "edit")) {
      toast({ title: "You need edit access on Events.", variant: "destructive" });
      return;
    }
    setBusyFor(event.id, true);
    try {
      const { results } = await organizerEventsBulk([event.id], action);
      const err = results.find((r) => r.error)?.error;
      if (err) {
        toast({ title: err, variant: "destructive" });
      } else {
        toast({ title: doneTitle, description: event.title });
        const newId = results.find((r) => r.newId)?.newId;
        if (newId) {
          const edition = action === "linked_edition" ? "&newEdition=1" : "";
          navigate(`/vendor/events/create?edit=${encodeURIComponent(newId)}${edition}`);
        }
      }
      await refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    } finally {
      setBusyFor(event.id, false);
    }
  };

  // Unarchive = forceStatus 'draft' (supported by server + demo backend).
  const unarchiveEvent = async (event: EventRow) => {
    if (!can("events", "edit")) {
      toast({ title: "You need edit access on Events.", variant: "destructive" });
      return;
    }
    setBusyFor(event.id, true);
    try {
      await updateOrganizerEvent(event.id, { forceStatus: "draft" });
      toast({ title: "Event unarchived", description: `${event.title} is back as a draft.` });
      await refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not unarchive event", variant: "destructive" });
    } finally {
      setBusyFor(event.id, false);
    }
  };

  const copyPublicLink = async (event: EventRow) => {
    if (!event.publicUrl) return;
    try {
      // Roadmap SEO Q467: tag the organizer's own share link with UTM params so promoting it
      // on their own socials is trackable, separate from the commission-based PR link system.
      await navigator.clipboard.writeText(buildOrganizerShareUrl(event.publicUrl, event.id));
      toast({ title: "Public link copied", description: event.title });
    } catch {
      toast({ title: "Could not copy link", variant: "destructive" });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.ticketsSold > 0 && !isRoot) {
      toast({
        title: "Only the owner can delete events with sales",
        description: "Archive it instead to keep the records.",
        variant: "destructive",
      });
      return;
    }
    setDeleting(true);
    try {
      // Events with paid orders are protected server-side; the owner force-deletes.
      await deleteOrganizerEvent(deleteTarget.id, isRoot && deleteTarget.ticketsSold > 0);
      toast({ title: "Event deleted", description: deleteTarget.title });
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((i) => i !== deleteTarget.id));
      await refresh();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not delete event", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    const rows: unknown[][] = [
      ["Title", "Date", "Time", "Venue", "City", "Status", "Mode", "Tags", "Tickets sold", "Capacity", "Gross revenue", "Check-ins", "Last updated", "Public URL"],
      ...sorted.map((e) => [
        e.title,
        e.date || "",
        e.time || "",
        e.venue || "",
        e.city || "",
        e.status,
        modeLabels[e.ticketingMode] || e.ticketingMode,
        (e.tags || []).join("; "),
        e.ticketsSold,
        e.capacity > 0 ? e.capacity : "Unlimited",
        e.grossRevenue,
        e.checkins,
        e.lastUpdated || "",
        e.publicUrl || "",
      ]),
    ];
    downloadXlsx(`events-${new Date().toISOString().slice(0, 10)}`, rows, "Events");
    toast({ title: `Exported ${sorted.length} event${sorted.length === 1 ? "" : "s"}` });
  };

  const hasDeepLinks = can("orders") || can("attendees") || can("checkin");

  // Single source of truth for a row's actions — feeds both the ⋮ button and the
  // press-and-hold finger menu so they never drift.
  const eventActions = (event: EventRow): RowAction[] =>
    groupActions([
      [
        { key: "open", label: "Open", icon: Eye, onSelect: () => openRow(event.id) },
        can("events", "edit") && {
          key: "edit",
          label: "Edit",
          icon: Pencil,
          onSelect: () => navigate(`/vendor/events/create?edit=${encodeURIComponent(event.id)}`),
        },
        event.publicUrl && {
          key: "public",
          label: "View public page",
          icon: ExternalLink,
          onSelect: () => window.open(event.publicUrl, "_blank", "noopener,noreferrer"),
        },
        event.status === "live" && event.publicUrl && {
          key: "copy",
          label: "Copy public link",
          icon: ClipboardCopy,
          onSelect: () => void copyPublicLink(event),
        },
      ],
      hasDeepLinks
        ? [
            can("orders") && {
              key: "orders",
              label: "Orders",
              icon: ShoppingCart,
              onSelect: () => navigate(`/vendor/orders?eventId=${encodeURIComponent(event.id)}`),
            },
            can("attendees") && {
              key: "attendees",
              label: "Attendees",
              icon: Users,
              onSelect: () => navigate(`/vendor/attendees?eventId=${encodeURIComponent(event.id)}`),
            },
            can("checkin") && {
              key: "checkin",
              label: "Check-in",
              icon: ScanLine,
              onSelect: () => navigate(`/vendor/checkin?eventId=${encodeURIComponent(event.id)}`),
            },
          ]
        : [],
      can("events", "edit")
        ? [
            ["draft", "rejected", "unpublished"].includes(event.status) && {
              key: "submit",
              label: "Submit for approval",
              icon: Upload,
              onSelect: () => void runRowAction(event, "submit", "Submitted for approval"),
            },
            event.status === "live" && {
              key: "unpublish",
              label: "Unpublish",
              icon: XIcon,
              onSelect: () => void runRowAction(event, "unpublish", "Event unpublished"),
            },
            event.status === "archived" && {
              key: "unarchive",
              label: "Unarchive",
              icon: ArchiveRestore,
              onSelect: () => void unarchiveEvent(event),
            },
            { key: "duplicate", label: "Duplicate", icon: Copy, onSelect: () => void runRowAction(event, "duplicate", "Event duplicated") },
            {
              key: "linked",
              label: "Create linked edition",
              icon: Link2,
              onSelect: () => void runRowAction(event, "linked_edition", "Linked edition created"),
            },
            event.status !== "archived" && {
              key: "archive",
              label: "Archive",
              icon: Archive,
              onSelect: () => void runRowAction(event, "archive", "Event archived"),
            },
          ]
        : [],
      can("events", "edit")
        ? [{ key: "delete", label: "Delete", icon: Trash2, destructive: true, onSelect: () => setDeleteTarget(event) }]
        : [],
    ]);

  const rowMenu = (event: EventRow) => (
    <RowActionsButton
      items={eventActions(event)}
      busy={Boolean(rowBusy[event.id])}
      label={`Actions for ${event.title}`}
    />
  );

  const statusOptions = [
    { value: "all", label: "All", count: statusCounts.all || 0 },
    ...STATUS_VALUES.map((s) => ({ value: s, label: capitalize(s), count: statusCounts[s] || 0 })),
  ];

  const timeOptions = [
    { value: "upcoming", label: "Upcoming", count: timeCounts.upcoming },
    { value: "past", label: "Past", count: timeCounts.past },
    { value: "all", label: "All dates", count: timeCounts.all },
  ];

  const tagOptions = useMemo(
    () => [{ value: "", label: "All tags" }, ...allTags.map((t) => ({ value: t, label: t }))],
    [allTags]
  );

  const deleteBlocked = Boolean(deleteTarget && deleteTarget.ticketsSold > 0 && !isRoot);

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Events"
        subtitle="Manage and track your events"
        actions={
          <>
            <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} lastUpdated={lastUpdated} />
            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
              onClick={() => setVenuesOpen(true)}
            >
              <MapPin className="h-4 w-4" />
              <span className="ml-1.5">Venues</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
              onClick={exportCsv}
              disabled={loading || sorted.length === 0}
            >
              <Download className="h-4 w-4" />
              <span className="ml-1.5">Export ({sorted.length})</span>
            </Button>
            {can("events", "edit") && (
              <Link to="/vendor/events/create" className="hidden sm:block">
                <Button className="bg-primary hover:bg-primary/90 h-9">
                  <Plus className="h-4 w-4 mr-2" /> Create Event
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* Stats from loaded rows — each card deep-links to the relevant view. */}
      <StatStrip>
        <StatCard
          label="Live events"
          value={fmtNumber(stats.live)}
          hint={`of ${fmtNumber(events.length)} total`}
          icon={CalendarCheck}
          loading={loading}
          onClick={() => {
            setStatusFilter("live");
            setTimeFilter("all");
          }}
        />
        <StatCard
          label="Tickets sold"
          value={fmtNumber(stats.sold)}
          icon={Ticket}
          loading={loading}
          to={can("orders") ? "/vendor/orders" : undefined}
        />
        <StatCard
          label="Gross revenue"
          value={fmtMoney(stats.gross)}
          icon={Banknote}
          loading={loading}
          to={can("finance") ? "/vendor/finance" : undefined}
        />
        <StatCard
          label="Check-ins"
          value={fmtNumber(stats.checkins)}
          hint={stats.sold > 0 ? `${Math.round((stats.checkins / stats.sold) * 100)}% of sold tickets` : undefined}
          icon={ScanLine}
          loading={loading}
          to={can("checkin") ? "/vendor/checkin" : undefined}
        />
      </StatStrip>

      <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search events, venues, cities, tags…"
            className="flex-1 lg:max-w-sm"
          />
          <div className="flex items-center gap-2 flex-wrap">
            <SortMenu value={sortKey} onChange={setSortKey} options={SORT_OPTIONS} />
            {can("events", "edit") && (
              <Button variant="outline" className="h-11 sm:h-10 md:hidden" onClick={toggleSelectMode}>
                <ListChecks className="h-4 w-4 mr-1.5" />
                {selectMode ? "Done" : "Select"}
              </Button>
            )}
            {selectedIds.length > 0 && can("events", "edit") && (
              <div className="flex items-center gap-2 lg:ml-auto">
                <span className="text-sm text-muted-foreground tabular-nums">{selectedIds.length} selected</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" className="bg-primary hover:bg-primary/90 h-11 sm:h-9" disabled={bulkBusy}>
                      {bulkBusy ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
                      Actions <ChevronDown className="h-3 w-3 ml-1" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                      onClick={() => {
                        const id = selectedIds[0];
                        if (id) openRow(id);
                      }}
                    >
                      <Eye className="h-4 w-4 mr-2" /> Open / Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={!canPublishSel} onClick={() => void handleBulkAction("Publish")}>
                      <Upload className="h-4 w-4 mr-2" /> Publish
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={!canUnpublishSel} onClick={() => setBulkConfirm("Unpublish")}>
                      <XIcon className="h-4 w-4 mr-2" /> Unpublish
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => void handleBulkAction("Duplicate")}>
                      <Copy className="h-4 w-4 mr-2" /> Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void handleBulkAction("Create Linked Edition")}>
                      <Link2 className="h-4 w-4 mr-2" /> Create Linked Edition
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={!canArchiveSel} onClick={() => setBulkConfirm("Archive")}>
                      <Archive className="h-4 w-4 mr-2" /> Archive
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setBulkConfirm("Delete")}
                    >
                      <Trash2 className="h-4 w-4 mr-2" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 text-muted-foreground"
                  onClick={() => setSelectedIds([])}
                >
                  Clear
                </Button>
              </div>
            )}
          </div>
        </div>

        <FilterChips aria-label="Filter by date" value={timeFilter} onChange={setTimeFilter} options={timeOptions} />
        <FilterChips
          aria-label="Filter by status"
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={statusOptions}
        />

        {/* Tag filter — appears once any event is tagged. Dropdown on phones, chips on desktop. */}
        {allTags.length > 0 && (
          <FilterChips
            aria-label="Filter by tag"
            label="Tags"
            mobileVariant="dropdown"
            value={tagFilter}
            onChange={setTagFilter}
            options={tagOptions}
          />
        )}
      </div>

      {filtersActive && !loading && (
        <p className="text-xs text-muted-foreground tabular-nums">
          Showing {fmtNumber(sorted.length)} of {fmtNumber(events.length)} events
        </p>
      )}

      <div className={cn("glass-card rounded-xl overflow-hidden transition-opacity", refreshing && "opacity-60")}>
        {loading ? (
          <div className="p-4 space-y-3" aria-hidden>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-[#F6F6D6]/[0.06] animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : sorted.length === 0 ? (
          events.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              title="No events yet"
              hint="Create your first event to start selling tickets."
              action={
                can("events", "edit") ? (
                  <Link to="/vendor/events/create">
                    <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10">
                      <Plus className="h-4 w-4 mr-2" /> Create Event
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No events match your filters"
              hint="Try a different search, status or date range."
              action={
                <Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          )
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-border/60">
              {sorted.map((event) => (
                <LongPressMenu key={event.id} items={eventActions(event)} enabled={!selectMode}>
                <div
                  className="p-4 flex gap-3 active:bg-muted/20"
                  onClick={() => (selectMode ? toggleOne(event.id) : openRow(event.id))}
                >
                  {selectMode && (
                    <div className="pt-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        className="h-5 w-5"
                        checked={selectedIds.includes(event.id)}
                        onCheckedChange={() => toggleOne(event.id)}
                        aria-label={`Select ${event.title}`}
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm leading-snug">{event.title}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-2.5 mt-1 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {event.date ? fmtDate(event.date) : "No date"}
                          </span>
                          {event.venue && (
                            <span className="inline-flex items-center gap-1 min-w-0">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate max-w-[140px]">{event.venue}</span>
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <StatusBadge status={event.status} />
                        {rowMenu(event)}
                      </div>
                    </div>
                    <TagChips tags={event.tags} />
                    <div className="flex items-center gap-2.5">
                      <Bar value={event.ticketsSold} max={event.capacity} className="flex-1" />
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {fmtNumber(event.ticketsSold)}/{event.capacity > 0 ? fmtNumber(event.capacity) : "∞"}
                      </span>
                      <span className="text-xs font-semibold tabular-nums">{fmtMoney(event.grossRevenue)}</span>
                    </div>
                    {event.status === "pending" && (
                      <p className="text-xs text-amber-500">
                        Pending approval{event.pendingNote ? ` — ${event.pendingNote}` : ""}
                      </p>
                    )}
                    {event.status === "rejected" && event.rejectionNote && (
                      <p className="text-xs text-destructive">{event.rejectionNote}</p>
                    )}
                  </div>
                </div>
                </LongPressMenu>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={toggleAll}
                        disabled={!can("events", "edit")}
                        aria-label="Select all events"
                      />
                    </TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead className="hidden md:table-cell">Date/Time</TableHead>
                    <TableHead className="hidden lg:table-cell">Venue/City</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden xl:table-cell">Mode</TableHead>
                    <TableHead className="hidden sm:table-cell">Sold</TableHead>
                    <TableHead className="hidden md:table-cell">Revenue</TableHead>
                    <TableHead className="hidden xl:table-cell">Check-ins</TableHead>
                    <TableHead className="hidden lg:table-cell">Updated</TableHead>
                    <TableHead className="w-10 text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((event) => (
                    <TableRow
                      key={event.id}
                      data-state={selectedIds.includes(event.id) ? "selected" : undefined}
                      className="border-border cursor-pointer hover:bg-muted/30"
                      onClick={() => (canEdit ? toggleOne(event.id) : openRow(event.id))}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.includes(event.id)}
                          onCheckedChange={() => toggleOne(event.id)}
                          disabled={!can("events", "edit")}
                          aria-label={`Select ${event.title}`}
                        />
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/vendor/events/${event.id}`}
                            className="font-medium hover:text-primary hover:underline transition-colors"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {event.title}
                          </Link>
                          {event.publicUrl && (
                            <a
                              href={event.publicUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-muted-foreground hover:text-primary transition-colors"
                              title="Open public page"
                              aria-label={`Open public page for ${event.title}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </span>
                        {event.status === "pending" && (
                          <p className="text-xs text-amber-600 mt-0.5">
                            Pending approval{event.pendingNote ? ` — ${event.pendingNote}` : ""}
                          </p>
                        )}
                        {event.status === "rejected" && event.rejectionNote && (
                          <p className="text-xs text-destructive mt-0.5">{event.rejectionNote}</p>
                        )}
                        <TagChips tags={event.tags} className="mt-1" />
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {event.date ? fmtDate(event.date) : "—"}
                        <br />
                        <span className="text-xs">{event.time || ""}</span>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">
                        {event.venue || "—"}
                        <br />
                        <span className="text-xs text-muted-foreground">{event.city}</span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={event.status} />
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                        {modeLabels[event.ticketingMode] || event.ticketingMode}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex items-center gap-2">
                          <Bar value={event.ticketsSold} max={event.capacity} className="w-12" />
                          <span className="text-xs tabular-nums">
                            {fmtNumber(event.ticketsSold)}/{event.capacity > 0 ? fmtNumber(event.capacity) : "∞"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-medium text-sm tabular-nums">
                        {fmtMoney(event.grossRevenue)}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-sm text-muted-foreground tabular-nums">
                        {fmtNumber(event.checkins)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground whitespace-nowrap">
                        {event.lastUpdated ? fmtTimeAgo(event.lastUpdated) : "—"}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        {rowMenu(event)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {/* Bulk action confirmation (Delete / Archive / Unpublish) */}
      <ResponsiveConfirm
        open={bulkConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !bulkBusy) setBulkConfirm(null);
        }}
        title={bulkConfirm ? BULK_CONFIRM_COPY[bulkConfirm].title(eligibleIds(bulkConfirm).length) : ""}
        description={bulkConfirm ? BULK_CONFIRM_COPY[bulkConfirm].description : undefined}
        confirmLabel={bulkConfirm ? BULK_CONFIRM_COPY[bulkConfirm].confirmLabel : "Confirm"}
        busyLabel={bulkConfirm ? BULK_CONFIRM_COPY[bulkConfirm].busyLabel : undefined}
        destructive
        busy={bulkBusy}
        confirmDisabled={bulkConfirm ? eligibleIds(bulkConfirm).length === 0 : false}
        onConfirm={async () => {
          if (!bulkConfirm) return;
          const label = bulkConfirm;
          await handleBulkAction(label);
          setBulkConfirm(null);
        }}
      />

      {/* Single delete confirmation */}
      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description={
          <>
            The event is removed permanently from your panel
            {deleteTarget?.status === "live" ? " and from the public site" : ""}. This cannot be undone.
            {deleteTarget && deleteTarget.ticketsSold > 0 && (
              <>
                {" "}
                This event has <strong>{deleteTarget.ticketsSold} sold ticket(s)</strong> —
                {isRoot
                  ? " deleting hides its orders and revenue from the panel. Consider archiving instead to keep the records."
                  : " only the owner can delete it. Archive it instead to keep the records."}
              </>
            )}
          </>
        }
        confirmLabel={deleteBlocked ? "Owner only" : "Delete event"}
        busyLabel="Deleting…"
        destructive
        busy={deleting}
        confirmDisabled={deleteBlocked}
        onConfirm={confirmDelete}
      />

      <VenueManagerDialog open={venuesOpen} onOpenChange={setVenuesOpen} />

      {/* Phone-only create entry — the header button is hidden below sm; sits above the
          mobile bottom nav (~4.5rem) so it never overlaps it. */}
      {can("events", "edit") && (
        <Link
          to="/vendor/events/create"
          aria-label="Create event"
          className="sm:hidden fixed right-4 z-40 bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
        >
          <Button className="bg-primary hover:bg-primary/90 h-14 w-14 rounded-full p-0 shadow-lg shadow-black/40">
            <Plus className="h-6 w-6" />
          </Button>
        </Link>
      )}
    </div>
  );
}
