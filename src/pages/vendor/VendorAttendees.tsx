import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle,
  ChevronRight,
  Download,
  ScanLine,
  SearchX,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import {
  CopyButton,
  DetailRow,
  DetailSheet,
  EmptyState,
  ErrorState,
  FilterChips,
  PageHeader,
  RefreshControl,
  SearchInput,
  SortMenu,
  StatCard,
} from "@/components/vendor/VendorKit";
import { downloadXlsx } from "@/lib/xlsx";
import { fmtDateTime, fmtNumber, fmtTime, fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  fetchOrganizerAttendees,
  fetchOrganizerEvents,
  setAttendeeCheckin,
  type OrganizerAttendee,
} from "@/services/organizerApi";

type StatusFilter = "all" | "pending" | "in";
type SortKey = "recent" | "name";

const AUTO_REFRESH_MS = 20_000;

function exportAttendeesCsv(rows: OrganizerAttendee[]) {
  const header = [
    "Name",
    "Email",
    "Phone",
    "Event",
    "Ticket Type",
    "Quantity",
    "Ticket Code",
    "Order ID",
    "Checked In",
    "Check-in Time",
  ];
  downloadXlsx(`attendees-${new Date().toISOString().slice(0, 10)}`, [
    header,
    ...rows.map((a) => [
      a.name,
      a.email,
      a.phone,
      a.eventTitle,
      a.ticketType,
      a.quantity,
      a.ticketCode ?? "",
      a.orderId,
      a.checkedIn ? "Yes" : "No",
      a.checkInTime ? new Date(a.checkInTime).toLocaleString() : "",
    ]),
  ]);
}

export default function VendorAttendees() {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("attendees", "edit");

  /* ── Filters / sort state. ?eventId= deep-links (Events page kebab) preselect the event. ── */
  const [searchParams, setSearchParams] = useSearchParams();
  const urlEventId = searchParams.get("eventId") || "all";
  const [eventFilter, setEventFilter] = useState(urlEventId);
  useEffect(() => {
    setEventFilter(urlEventId);
  }, [urlEventId]);
  const changeEventFilter = (value: string) => {
    setEventFilter(value);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === "all") next.delete("eventId");
        else next.set("eventId", value);
        return next;
      },
      { replace: true }
    );
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [ticketFilter, setTicketFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("recent");

  /* ── Data: keep previous list visible (dimmed) on event switch / refresh. ── */
  const {
    data: attendeesData,
    loading,
    refreshing,
    error,
    refresh,
    lastUpdated,
  } = useOrganizerData(
    () => fetchOrganizerAttendees(eventFilter === "all" ? undefined : eventFilter),
    [eventFilter]
  );

  /* ── Mutation bookkeeping (declared before the data-sync effect, which reads the ref) ── */
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const busyIdsRef = useRef(busyIds);
  busyIdsRef.current = busyIds;

  // Local copy so optimistic check-in toggles update rows instantly; resyncs on every fetch.
  // Rows with an in-flight mutation keep their optimistic check-in fields — a poll response
  // snapshotted before the mutation must not flip them back.
  const [attendees, setAttendees] = useState<OrganizerAttendee[]>([]);
  useEffect(() => {
    if (!attendeesData) return;
    setAttendees((prev) => {
      const busy = busyIdsRef.current;
      if (busy.size === 0) return attendeesData;
      const prevById = new Map(prev.map((a) => [a.id, a]));
      return attendeesData.map((a) => {
        if (!busy.has(a.id)) return a;
        const local = prevById.get(a.id);
        return local ? { ...a, checkedIn: local.checkedIn, checkInTime: local.checkInTime } : a;
      });
    });
  }, [attendeesData]);

  // Events for the filter select — secondary fetch, soft-fail (select degrades to "All events").
  const eventsFetcher = useCallback(() => fetchOrganizerEvents(), []);
  const { data: eventsData } = useSoftData(eventsFetcher, []);
  const events = useMemo(
    () => (eventsData ?? []).map((e) => ({ id: e.id, title: e.title })),
    [eventsData]
  );

  // Amber flash for duplicate-scan rows.
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const flashTimers = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    const timers = flashTimers.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  const flashRow = (id: string) => {
    setFlashIds((s) => new Set(s).add(id));
    window.clearTimeout(flashTimers.current.get(id));
    flashTimers.current.set(
      id,
      window.setTimeout(() => {
        setFlashIds((s) => {
          const n = new Set(s);
          n.delete(id);
          return n;
        });
      }, 2500)
    );
  };

  /* ── Passive 20s polling for door freshness: paused while hidden, never blanks the list. ── */
  useEffect(() => {
    const tick = () => {
      if (!document.hidden && busyIdsRef.current.size === 0) void refresh();
    };
    const id = window.setInterval(tick, AUTO_REFRESH_MS);
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  /* ── Derived: search → facet chips → sort ── */
  const searched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.eventTitle.toLowerCase().includes(q) ||
        (a.phone || "").toLowerCase().includes(q) ||
        (a.ticketCode || "").toLowerCase().includes(q)
    );
  }, [attendees, searchQuery]);

  const ticketTypes = useMemo(
    () => Array.from(new Set(attendees.map((a) => a.ticketType).filter(Boolean))).sort(),
    [attendees]
  );
  useEffect(() => {
    if (ticketFilter !== "all" && attendees.length > 0 && !ticketTypes.includes(ticketFilter)) {
      setTicketFilter("all");
    }
  }, [ticketTypes, ticketFilter, attendees.length]);

  const byStatus = useCallback(
    (list: OrganizerAttendee[]) =>
      statusFilter === "all"
        ? list
        : list.filter((a) => (statusFilter === "in" ? a.checkedIn : !a.checkedIn)),
    [statusFilter]
  );
  const byTicket = useCallback(
    (list: OrganizerAttendee[]) =>
      ticketFilter === "all" ? list : list.filter((a) => a.ticketType === ticketFilter),
    [ticketFilter]
  );

  const statusBase = useMemo(() => byTicket(searched), [byTicket, searched]);
  const statusOptions = useMemo(
    () => [
      { value: "all", label: "All", count: statusBase.length },
      { value: "pending", label: "Pending", count: statusBase.filter((a) => !a.checkedIn).length },
      { value: "in", label: "Checked in", count: statusBase.filter((a) => a.checkedIn).length },
    ],
    [statusBase]
  );
  const ticketBase = useMemo(() => byStatus(searched), [byStatus, searched]);
  const ticketOptions = useMemo(
    () => [
      { value: "all", label: "All types", count: ticketBase.length },
      ...ticketTypes.map((t) => ({
        value: t,
        label: t,
        count: ticketBase.filter((a) => a.ticketType === t).length,
      })),
    ],
    [ticketBase, ticketTypes]
  );

  const filteredAttendees = useMemo(() => {
    const list = [...byTicket(byStatus(searched))];
    if (sortKey === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      // Recent check-in first — door default; pending rows fall to the bottom A-Z.
      list.sort((a, b) => {
        const ta = a.checkInTime ? Date.parse(a.checkInTime) : 0;
        const tb = b.checkInTime ? Date.parse(b.checkInTime) : 0;
        if (tb !== ta) return tb - ta;
        return a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [byStatus, byTicket, searched, sortKey]);

  const totalAttendees = attendees.length;
  const checkedIn = attendees.filter((a) => a.checkedIn).length;
  const pendingCount = totalAttendees - checkedIn;
  const isFiltered =
    searchQuery.trim() !== "" || statusFilter !== "all" || ticketFilter !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setTicketFilter("all");
  };

  /* ── Detail sheet ── */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const selected = useMemo(
    () => attendees.find((a) => a.id === selectedId) ?? null,
    [attendees, selectedId]
  );
  const openSheet = (attendee: OrganizerAttendee) => {
    setSelectedId(attendee.id);
    setSheetOpen(true);
  };

  /* ── Check-in toggle (optimistic, per-row busy, duplicate surfaced) ── */
  const toggleCheckIn = async (attendee: OrganizerAttendee) => {
    if (!canEdit || busyIds.has(attendee.id)) return;
    const next = !attendee.checkedIn;
    setBusyIds((s) => new Set(s).add(attendee.id));
    setAttendees((list) =>
      list.map((a) =>
        a.id === attendee.id
          ? { ...a, checkedIn: next, checkInTime: next ? new Date().toISOString() : null }
          : a
      )
    );
    try {
      const res = await setAttendeeCheckin(attendee.orderId, next);
      if (next && res.duplicate) {
        flashRow(attendee.id);
        toast({
          title: "Already scanned",
          description: `${attendee.name} was checked in earlier — ticket scanned twice.`,
        });
      }
      // Converge on server truth (real check-in time, other rows on the same order) and
      // invalidate any poll response that was already in flight before this mutation.
      void refresh();
    } catch (e) {
      // Revert this row on failure
      setAttendees((list) =>
        list.map((a) =>
          a.id === attendee.id
            ? { ...a, checkedIn: attendee.checkedIn, checkInTime: attendee.checkInTime }
            : a
        )
      );
      toast({
        variant: "destructive",
        title: next ? "Check-in failed" : "Undo failed",
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setBusyIds((s) => {
        const n = new Set(s);
        n.delete(attendee.id);
        return n;
      });
    }
  };

  const handleExport = () => {
    if (filteredAttendees.length === 0) {
      toast({
        variant: "destructive",
        title: "Nothing to export",
        description: "No attendees match the current filters.",
      });
      return;
    }
    exportAttendeesCsv(filteredAttendees);
    toast({
      title: "Export ready",
      description: `${fmtNumber(filteredAttendees.length)} attendee${filteredAttendees.length === 1 ? "" : "s"} exported.`,
    });
  };

  const checkInButton = (attendee: OrganizerAttendee, mobile: boolean) =>
    canEdit ? (
      <Button
        variant={attendee.checkedIn ? (mobile ? "outline" : "ghost") : "default"}
        size="sm"
        disabled={busyIds.has(attendee.id)}
        onClick={(e) => {
          e.stopPropagation();
          void toggleCheckIn(attendee);
        }}
        className={cn(
          mobile ? "h-11 min-w-[6.5rem] shrink-0" : "h-9",
          !attendee.checkedIn && "bg-primary hover:bg-primary/90"
        )}
      >
        {attendee.checkedIn ? (
          <>
            <XCircle className="h-4 w-4 mr-1" /> Undo
          </>
        ) : (
          <>
            <UserCheck className="h-4 w-4 mr-1" /> Check In
          </>
        )}
      </Button>
    ) : attendee.checkedIn ? (
      <CheckCircle className="h-5 w-5 text-success shrink-0" aria-label="Checked in" />
    ) : (
      <XCircle className="h-5 w-5 text-muted-foreground shrink-0" aria-label="Not checked in" />
    );

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      {/* Header */}
      <PageHeader
        title="Attendees"
        subtitle="Manage check-ins and attendee information"
        actions={
          <>
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              lastUpdated={lastUpdated}
            />
            <Button asChild variant="outline" className="h-9">
              <Link to="/vendor/checkin" aria-label="Scan tickets">
                <ScanLine className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Scan tickets →</span>
              </Link>
            </Button>
            <Button
              variant="outline"
              onClick={handleExport}
              className="h-9 shrink-0"
              aria-label={`Export ${filteredAttendees.length} attendees as Excel`}
            >
              <Download className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Export ({fmtNumber(filteredAttendees.length)})</span>
              <span className="sm:hidden text-xs tabular-nums">({fmtNumber(filteredAttendees.length)})</span>
            </Button>
          </>
        }
      />

      {/* Compact stat line on phones — one glance at the door */}
      <div className="sm:hidden glass-card rounded-xl px-4 py-3">
        {loading ? (
          <div className="h-5 w-48 rounded bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
        ) : (
          <p className="text-sm tabular-nums text-[#E8E8C4]">
            <span className="font-semibold text-[#F6F6D6]">{fmtNumber(totalAttendees)}</span> total
            <span className="text-[#6E6E54]"> · </span>
            <span className="font-semibold text-success">{fmtNumber(checkedIn)}</span> in
            <span className="text-[#6E6E54]"> · </span>
            <span className="font-semibold text-[#F6F6D6]">{fmtNumber(pendingCount)}</span> pending
          </p>
        )}
      </div>

      {/* Stat cards on >=sm */}
      <div className="hidden sm:grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Total" value={fmtNumber(totalAttendees)} icon={Users} loading={loading} />
        <StatCard
          label="Checked In"
          value={fmtNumber(checkedIn)}
          hint={totalAttendees > 0 ? `${Math.round((checkedIn / totalAttendees) * 100)}% of list` : undefined}
          icon={CheckCircle}
          loading={loading}
          to={can("checkin") ? "/vendor/checkin" : undefined}
        />
        <StatCard label="Pending" value={fmtNumber(pendingCount)} icon={XCircle} loading={loading} />
      </div>

      {/* Search & filters — sticky under the top bar on phones for door staff */}
      <div className="sticky top-[3.75rem] z-40 -mx-4 px-4 py-2 sm:-mx-6 sm:px-6 bg-[#050503]/90 backdrop-blur-md md:static md:z-auto md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none">
        <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search name, email, phone, or ticket code…"
              className="flex-1"
            />
            <Select value={eventFilter} onValueChange={changeEventFilter}>
              <SelectTrigger className="w-full sm:w-[220px] h-11 sm:h-10" aria-label="Filter by event">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {eventFilter !== "all" && !events.some((e) => e.id === eventFilter) ? (
                  <SelectItem value={eventFilter}>Selected event</SelectItem>
                ) : null}
                {events.map((event) => (
                  <SelectItem key={event.id} value={event.id}>
                    {event.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SortMenu
              value={sortKey}
              onChange={(v) => setSortKey(v as SortKey)}
              options={[
                { value: "recent", label: "Recent check-in" },
                { value: "name", label: "Name A-Z" },
              ]}
            />
          </div>
          <FilterChips
            aria-label="Check-in status"
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as StatusFilter)}
            options={statusOptions}
          />
          {ticketTypes.length > 1 ? (
            <FilterChips
              aria-label="Ticket type"
              value={ticketFilter}
              onChange={setTicketFilter}
              options={ticketOptions}
            />
          ) : null}
        </div>
      </div>

      {/* Result count */}
      {!loading ? (
        <p className="text-xs text-[#6E6E54] tabular-nums" aria-live="polite">
          {isFiltered
            ? `Showing ${fmtNumber(filteredAttendees.length)} of ${fmtNumber(totalAttendees)} attendees`
            : `${fmtNumber(totalAttendees)} attendee${totalAttendees === 1 ? "" : "s"}`}
          {totalAttendees > 0 ? ` · ${fmtNumber(checkedIn)} / ${fmtNumber(totalAttendees)} in` : ""}
        </p>
      ) : null}

      {/* Attendees */}
      <div
        className={cn(
          "glass-card rounded-xl overflow-hidden transition-opacity",
          refreshing && "opacity-60"
        )}
      >
        {loading ? (
          <div className="divide-y divide-border/60" aria-hidden>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center gap-3">
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 rounded bg-[#F6F6D6]/10 animate-pulse" />
                  <div className="h-3 w-56 max-w-full rounded bg-[#F6F6D6]/[0.06] animate-pulse" />
                </div>
                <div className="h-9 w-24 rounded-lg bg-[#F6F6D6]/10 animate-pulse" />
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : totalAttendees === 0 ? (
          <EmptyState
            icon={Users}
            title="No attendees yet"
            hint={
              eventFilter === "all"
                ? "Attendees appear here as soon as tickets are sold."
                : "No tickets sold for this event yet."
            }
            action={
              eventFilter !== "all" ? (
                <Button variant="outline" className="h-11 sm:h-10" onClick={() => changeEventFilter("all")}>
                  Show all events
                </Button>
              ) : undefined
            }
          />
        ) : filteredAttendees.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No attendees match"
            hint="Try a different search or clear the filters."
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            {/* Mobile cards — door-friendly: one glance, one big button */}
            <div className="md:hidden">
              <div className="divide-y divide-border/60">
                {filteredAttendees.map((attendee) => (
                  <div
                    key={attendee.id}
                    className={cn(
                      "p-3 flex items-center gap-2 transition-colors duration-700",
                      flashIds.has(attendee.id) && "bg-amber-500/10"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openSheet(attendee)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left rounded-lg py-1 -my-1 active:bg-[#F6F6D6]/5"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{attendee.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{attendee.eventTitle}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {attendee.ticketType}
                          {attendee.quantity > 1 ? ` × ${attendee.quantity}` : ""}
                          {attendee.checkedIn && attendee.checkInTime && (
                            <span className="text-success"> · in at {fmtTime(attendee.checkInTime)}</span>
                          )}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[#6E6E54] shrink-0" aria-hidden />
                    </button>
                    {checkInButton(attendee, true)}
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead>Attendee</TableHead>
                    <TableHead className="hidden lg:table-cell">Event</TableHead>
                    <TableHead className="hidden md:table-cell">Ticket</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[100px]">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAttendees.map((attendee) => (
                    <TableRow
                      key={attendee.id}
                      onClick={() => openSheet(attendee)}
                      className={cn(
                        "border-border cursor-pointer transition-colors duration-700",
                        flashIds.has(attendee.id) && "bg-amber-500/10"
                      )}
                    >
                      <TableCell>
                        <div>
                          <p className="font-medium">{attendee.name}</p>
                          <p className="text-xs text-muted-foreground">{attendee.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{attendee.eventTitle}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="outline">
                          {attendee.quantity > 1
                            ? `${attendee.ticketType} × ${attendee.quantity}`
                            : attendee.ticketType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {attendee.checkedIn ? (
                          <div>
                            <span className="flex items-center gap-1 text-success text-sm">
                              <CheckCircle className="h-4 w-4" />
                              <span className="hidden sm:inline">Checked In</span>
                            </span>
                            {attendee.checkInTime && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {fmtDateTime(attendee.checkInTime)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="flex items-center gap-1 text-muted-foreground text-sm">
                            <XCircle className="h-4 w-4" />
                            <span className="hidden sm:inline">Not Yet</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {canEdit ? (
                          checkInButton(attendee, false)
                        ) : attendee.checkedIn ? (
                          <CheckCircle className="h-5 w-5 text-success" aria-label="Checked in" />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {/* Attendee drilldown */}
      <DetailSheet
        open={sheetOpen && !!selected}
        onOpenChange={setSheetOpen}
        title={selected?.name ?? "Attendee"}
        description={selected?.eventTitle}
        footer={
          canEdit && selected ? (
            <Button
              className={cn(
                "h-11 w-full",
                selected.checkedIn
                  ? "bg-[#F6F6D6]/10 text-[#E8E8C4] border border-[#E8E8C4]/15 hover:bg-[#F6F6D6]/15"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              )}
              disabled={busyIds.has(selected.id)}
              onClick={() => void toggleCheckIn(selected)}
            >
              {busyIds.has(selected.id) ? (
                "Working…"
              ) : selected.checkedIn ? (
                <>
                  <XCircle className="h-4 w-4 mr-2" /> Undo check-in
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 mr-2" /> Check in
                </>
              )}
            </Button>
          ) : undefined
        }
      >
        {selected ? (
          <div>
            <DetailRow label="Status">
              {selected.checkedIn ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckCircle className="h-4 w-4" /> Checked in
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <XCircle className="h-4 w-4" /> Pending
                </span>
              )}
            </DetailRow>
            {selected.checkInTime ? (
              <DetailRow label="Check-in time">
                {fmtDateTime(selected.checkInTime)}
                <span className="block text-xs text-[#6E6E54]">{fmtTimeAgo(selected.checkInTime)}</span>
              </DetailRow>
            ) : null}
            <DetailRow label="Event">{selected.eventTitle}</DetailRow>
            <DetailRow label="Ticket">
              {selected.ticketType}
              {selected.quantity > 1 ? ` × ${selected.quantity}` : ""}
            </DetailRow>
            <DetailRow label="Email">
              {selected.email ? (
                <span className="inline-flex items-center gap-1">
                  <a
                    href={`mailto:${selected.email}`}
                    className="underline decoration-[#6E6E54] underline-offset-2 break-all hover:text-[#F6F6D6]"
                  >
                    {selected.email}
                  </a>
                  <CopyButton text={selected.email} label="Copy email" className="h-11 w-11 sm:h-8 sm:w-8 -my-1.5" />
                </span>
              ) : (
                "—"
              )}
            </DetailRow>
            <DetailRow label="Phone">
              {selected.phone ? (
                <span className="inline-flex items-center gap-1">
                  <a
                    href={`tel:${selected.phone}`}
                    className="underline decoration-[#6E6E54] underline-offset-2 hover:text-[#F6F6D6]"
                  >
                    {selected.phone}
                  </a>
                  <CopyButton text={selected.phone} label="Copy phone" className="h-11 w-11 sm:h-8 sm:w-8 -my-1.5" />
                </span>
              ) : (
                "—"
              )}
            </DetailRow>
            <DetailRow label="Ticket code">
              {selected.ticketCode ? (
                <span className="inline-flex items-center gap-1">
                  <span className="font-mono text-xs">{selected.ticketCode}</span>
                  <CopyButton text={selected.ticketCode} label="Copy ticket code" className="h-11 w-11 sm:h-8 sm:w-8 -my-1.5" />
                </span>
              ) : (
                "—"
              )}
            </DetailRow>
            <DetailRow label="Order">
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs">{selected.orderId}</span>
                <CopyButton text={selected.orderId} label="Copy order ID" className="h-11 w-11 sm:h-8 sm:w-8 -my-1.5" />
              </span>
            </DetailRow>
          </div>
        ) : null}
      </DetailSheet>
    </div>
  );
}
