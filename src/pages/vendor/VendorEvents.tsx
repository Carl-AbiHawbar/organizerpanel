import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, Eye, Edit, MoreHorizontal, Calendar, MapPin } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Event {
  id: string;
  title: string;
  date: string;
  venue: string;
  status: "draft" | "published" | "ended" | "cancelled";
  ticketsSold: number;
  capacity: number;
  revenue: number;
}

const mockEvents: Event[] = [
  { id: "1", title: "Summer Music Fest", date: "2025-07-15", venue: "Central Park", status: "published", ticketsSold: 340, capacity: 500, revenue: 25500 },
  { id: "2", title: "Tech Summit 2025", date: "2025-06-20", venue: "Convention Center", status: "published", ticketsSold: 156, capacity: 200, revenue: 46644 },
  { id: "3", title: "Comedy Night Live", date: "2025-05-28", venue: "Comedy Club", status: "published", ticketsSold: 89, capacity: 150, revenue: 3115 },
  { id: "4", title: "Jazz Evening", date: "2025-04-15", venue: "Jazz Lounge", status: "draft", ticketsSold: 0, capacity: 100, revenue: 0 },
  { id: "5", title: "Art Exhibition", date: "2025-03-10", venue: "Art Gallery", status: "ended", ticketsSold: 250, capacity: 300, revenue: 12500 },
];

const statusColors: Record<Event["status"], string> = {
  draft: "bg-muted text-muted-foreground",
  published: "bg-success/10 text-success",
  ended: "bg-accent/10 text-accent",
  cancelled: "bg-destructive/10 text-destructive",
};

export default function VendorEvents() {
  const [searchQuery, setSearchQuery] = useState("");
  const [events] = useState<Event[]>(mockEvents);

  const filteredEvents = events.filter(event =>
    event.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
            <Plus className="h-4 w-4 mr-2" />
            Create Event
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search events..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">All Events</Button>
            <Button variant="ghost" size="sm">Published</Button>
            <Button variant="ghost" size="sm">Draft</Button>
            <Button variant="ghost" size="sm">Ended</Button>
          </div>
        </div>
      </div>

      {/* Events Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Event</TableHead>
              <TableHead className="hidden md:table-cell">Date</TableHead>
              <TableHead className="hidden lg:table-cell">Venue</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Tickets</TableHead>
              <TableHead className="hidden md:table-cell">Revenue</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvents.map((event) => (
              <TableRow key={event.id} className="border-border">
                <TableCell>
                  <div>
                    <Link to={`/vendor/events/${event.id}`} className="font-medium hover:text-primary transition-colors">
                      {event.title}
                    </Link>
                    <div className="md:hidden text-xs text-muted-foreground mt-1 flex items-center gap-2">
                      <Calendar className="h-3 w-3" />
                      {new Date(event.date).toLocaleDateString()}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">
                  {new Date(event.date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric"
                  })}
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {event.venue}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className={statusColors[event.status]}>
                    {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                  </Badge>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${(event.ticketsSold / event.capacity) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {event.ticketsSold}/{event.capacity}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell font-medium">
                  ${event.revenue.toLocaleString()}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link to={`/vendor/events/${event.id}`} className="flex items-center">
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to={`/vendor/events/${event.id}/edit`} className="flex items-center">
                          <Edit className="h-4 w-4 mr-2" />
                          Edit Event
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
