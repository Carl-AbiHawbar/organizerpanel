import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, ChevronDown, Eye, Copy, Link2, Upload, X as XIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchOrganizerEvents, organizerEventsBulk } from "@/services/organizerApi";
import { useOrganizer } from "@/contexts/OrganizerContext";

type EventRow = {
  id: string;
  title: string;
  pendingNote?: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  status: string;
  rejectionNote?: string;
  ticketingMode: string;
  ticketsSold: number;
  capacity: number;
  grossRevenue: number;
  checkins: number;
  lastUpdated: string;
};

const statusStyles: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-100 text-amber-700",
  live: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
  unpublished: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
};

const modeLabels: Record<string, string> = {
  normal: "Normal",
  "seat-map": "Seat Map",
  pass: "Pass Mode",
};

export default function VendorEvents() {
  const navigate = useNavigate();
  const { can } = useOrganizer();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const rows = await fetchOrganizerEvents();
      setEvents(
        rows.map((e) => ({
          ...e,
          ticketingMode: e.ticketingMode === "seat_map" ? "seat-map" : e.ticketingMode,
        }))
      );
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Failed to load events", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      const matchSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === "all" || e.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [events, searchQuery, statusFilter]);

  const allSelected = filtered.length > 0 && filtered.every((e) => selectedIds.includes(e.id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filtered.map((e) => e.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const mapAction = (label: string): string | null => {
    if (label === "Publish") return "submit";
    if (label === "Unpublish") return "unpublish";
    if (label === "Duplicate") return "duplicate";
    if (label === "Create Linked Edition") return "linked_edition";
    return null;
  };

  const handleBulkAction = async (label: string) => {
    const action = mapAction(label);
    if (!action || selectedIds.length === 0) return;
    if ((label === "Publish" || label === "Duplicate" || label === "Create Linked Edition") && !can("events", "edit")) {
      toast({ title: "You need edit access on Events.", variant: "destructive" });
      return;
    }
    try {
      const { results } = await organizerEventsBulk(selectedIds, action);
      const errs = results.filter((r) => r.error).map((r) => r.error);
      if (errs.length) toast({ title: errs[0] || "Some actions failed", variant: "destructive" });
      else toast({ title: `${label} completed` });
      const firstNew = results.find((r) => r.newId)?.newId;
      if (firstNew && (action === "duplicate" || action === "linked_edition")) {
        navigate(`/vendor/events/create?edit=${encodeURIComponent(firstNew)}`);
      }
      setSelectedIds([]);
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Bulk action failed", variant: "destructive" });
    }
  };

  const openRow = (id: string) => {
    navigate(`/vendor/events/${encodeURIComponent(id)}`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Events</h1>
          <p className="text-muted-foreground">Manage and track your events</p>
        </div>
        {can("events", "edit") && (
          <Link to="/vendor/events/create">
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" /> Create Event
            </Button>
          </Link>
        )}
      </div>

      <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {["all", "draft", "pending", "live", "rejected", "unpublished"].map((s) => (
            <Button key={s} variant={statusFilter === s ? "default" : "ghost"} size="sm" className="text-xs h-8" onClick={() => setStatusFilter(s)}>
              {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </Button>
          ))}
        </div>
        {selectedIds.length > 0 && can("events", "edit") && (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-sm text-muted-foreground">{selectedIds.length} selected</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8">
                  Actions <ChevronDown className="h-3 w-3 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    const id = selectedIds[0];
                    if (id) openRow(id);
                  }}
                >
                  <Eye className="h-4 w-4 mr-2" /> Open / Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleBulkAction("Publish")}>
                  <Upload className="h-4 w-4 mr-2" /> Publish
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleBulkAction("Unpublish")}>
                  <XIcon className="h-4 w-4 mr-2" /> Unpublish
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleBulkAction("Duplicate")}>
                  <Copy className="h-4 w-4 mr-2" /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleBulkAction("Create Linked Edition")}>
                  <Link2 className="h-4 w-4 mr-2" /> Create Linked Edition
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <div className="glass-card rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-sm text-muted-foreground text-center">Loading events…</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-10">
                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} disabled={!can("events", "edit")} />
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((event) => (
                  <TableRow
                    key={event.id}
                    className="border-border cursor-pointer hover:bg-muted/30"
                    onClick={() => openRow(event.id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.includes(event.id)}
                        onCheckedChange={() => toggleOne(event.id)}
                        disabled={!can("events", "edit")}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/vendor/events/${event.id}`}
                        className="font-medium hover:text-primary transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {event.title}
                      </Link>
                      {event.status === "pending" && <p className="text-xs text-amber-600 mt-0.5">Pending approval</p>}
                      {event.status === "rejected" && event.rejectionNote && (
                        <p className="text-xs text-destructive mt-0.5">{event.rejectionNote}</p>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {event.date ? new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      <br />
                      <span className="text-xs">{event.time || ""}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {event.venue || "—"}
                      <br />
                      <span className="text-xs text-muted-foreground">{event.city}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={statusStyles[event.status] || "bg-muted"}>
                        {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                      {modeLabels[event.ticketingMode] || event.ticketingMode}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${event.capacity ? (event.ticketsSold / event.capacity) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="text-xs">
                          {event.ticketsSold}/{event.capacity}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell font-medium text-sm">
                      ${event.grossRevenue.toLocaleString()}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">{event.checkins}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                      {event.lastUpdated ? new Date(event.lastUpdated).toLocaleDateString() : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
