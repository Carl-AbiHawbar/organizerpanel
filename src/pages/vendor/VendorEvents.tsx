import { useState } from "react";
import { Link } from "@/components/RouterLink";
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
import { Plus, Search, ChevronDown, Eye, Pencil, Copy, Link2, Upload, X as XIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Event {
  id: string;
  title: string;
  pendingNote?: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  status: "draft" | "pending" | "live" | "rejected" | "unpublished";
  rejectionNote?: string;
  ticketingMode: "normal" | "seat-map" | "pass";
  ticketsSold: number;
  capacity: number;
  grossRevenue: number;
  checkins: number;
  lastUpdated: string;
}

const mockEvents: Event[] = [
  { id: "1", title: "Summer Music Fest", date: "2025-07-15", time: "18:00", venue: "Central Park", city: "New York", status: "live", ticketingMode: "normal", ticketsSold: 340, capacity: 500, grossRevenue: 25500, checkins: 0, lastUpdated: "2025-01-28" },
  { id: "2", title: "Tech Summit 2025", date: "2025-06-20", time: "09:00", venue: "Convention Center", city: "San Francisco", status: "live", ticketingMode: "seat-map", ticketsSold: 156, capacity: 200, grossRevenue: 46644, checkins: 0, lastUpdated: "2025-01-27" },
  { id: "3", title: "Comedy Night Live", date: "2025-05-28", time: "20:00", venue: "Comedy Club", city: "Los Angeles", status: "pending", ticketingMode: "normal", ticketsSold: 89, capacity: 150, grossRevenue: 3115, checkins: 0, lastUpdated: "2025-01-26" },
  { id: "4", title: "Jazz Evening", date: "2025-04-15", time: "19:00", venue: "Jazz Lounge", city: "Chicago", status: "draft", ticketingMode: "normal", ticketsSold: 0, capacity: 100, grossRevenue: 0, checkins: 0, lastUpdated: "2025-01-25" },
  { id: "5", title: "Art Exhibition", date: "2025-03-10", time: "10:00", venue: "Art Gallery", city: "Miami", status: "rejected", rejectionNote: "Missing venue license", ticketingMode: "normal", ticketsSold: 0, capacity: 300, grossRevenue: 0, checkins: 0, lastUpdated: "2025-01-20" },
  { id: "6", title: "Beach Party 2024", date: "2024-12-31", time: "22:00", venue: "Sunset Beach", city: "Miami", status: "unpublished", ticketingMode: "pass", ticketsSold: 250, capacity: 400, grossRevenue: 12500, checkins: 230, lastUpdated: "2024-12-30" },
];

const statusStyles: Record<Event["status"], string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-100 text-amber-700",
  live: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
  unpublished: "bg-muted text-muted-foreground",
};

const modeLabels: Record<Event["ticketingMode"], string> = {
  normal: "Normal",
  "seat-map": "Seat Map",
  pass: "Pass Mode",
};

export default function VendorEvents() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const { toast } = useToast();

  const filtered = mockEvents.filter(e => {
    const matchSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = statusFilter === "all" || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const allSelected = filtered.length > 0 && filtered.every(e => selectedIds.includes(e.id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filtered.map(e => e.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleBulkAction = (action: string) => {
    toast({ title: `${action} applied to ${selectedIds.length} event(s)` });
    setSelectedIds([]);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Events</h1>
          <p className="text-muted-foreground">Manage and track your events</p>
        </div>
        <Link to="/vendor/events/create">
          <Button className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" /> Create Event
          </Button>
        </Link>
      </div>

      {/* Filters + Bulk Actions */}
      <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search events..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {["all", "draft", "pending", "live", "rejected", "unpublished"].map(s => (
            <Button key={s} variant={statusFilter === s ? "default" : "ghost"} size="sm" className="text-xs h-8" onClick={() => setStatusFilter(s)}>
              {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </Button>
          ))}
        </div>
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-sm text-muted-foreground">{selectedIds.length} selected</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8">
                  Actions <ChevronDown className="h-3 w-3 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleBulkAction("Publish")}><Upload className="h-4 w-4 mr-2" /> Publish</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkAction("Unpublish")}><XIcon className="h-4 w-4 mr-2" /> Unpublish</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleBulkAction("Duplicate")}><Copy className="h-4 w-4 mr-2" /> Duplicate</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkAction("Create Linked Edition")}><Link2 className="h-4 w-4 mr-2" /> Create Linked Edition</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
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
                <TableRow key={event.id} className="border-border cursor-pointer hover:bg-muted/30" onClick={() => {}}>
                  <TableCell onClick={e => e.stopPropagation()}>
                    <Checkbox checked={selectedIds.includes(event.id)} onCheckedChange={() => toggleOne(event.id)} />
                  </TableCell>
                  <TableCell>
                    <Link to={`/vendor/events/${event.id}`} className="font-medium hover:text-primary transition-colors">
                      {event.title}
                    </Link>
                    {event.status === "pending" && <p className="text-xs text-amber-600 mt-0.5">Pending approval</p>}
                    {event.status === "rejected" && event.rejectionNote && (
                      <p className="text-xs text-destructive mt-0.5">{event.rejectionNote}</p>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    {new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    <br /><span className="text-xs">{event.time}</span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm">
                    {event.venue}<br /><span className="text-xs text-muted-foreground">{event.city}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={statusStyles[event.status]}>
                      {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">{modeLabels[event.ticketingMode]}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${event.capacity ? (event.ticketsSold / event.capacity) * 100 : 0}%` }} />
                      </div>
                      <span className="text-xs">{event.ticketsSold}/{event.capacity}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell font-medium text-sm">${event.grossRevenue.toLocaleString()}</TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">{event.checkins}</TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">{new Date(event.lastUpdated).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
