import { useState } from "react";
import { Input } from "@/components/ui/input";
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
import { Search, Download, CheckCircle, XCircle, UserCheck } from "lucide-react";

interface Attendee {
  id: string;
  name: string;
  email: string;
  phone: string;
  eventTitle: string;
  ticketType: string;
  orderId: string;
  checkedIn: boolean;
  checkInTime: string | null;
}

const mockAttendees: Attendee[] = [
  { id: "1", name: "John Doe", email: "john@example.com", phone: "+1 555-0101", eventTitle: "Summer Music Fest", ticketType: "General Admission", orderId: "ORD001", checkedIn: true, checkInTime: "2025-01-28 18:15" },
  { id: "2", name: "Jane Smith", email: "jane@example.com", phone: "+1 555-0102", eventTitle: "Summer Music Fest", ticketType: "VIP", orderId: "ORD002", checkedIn: true, checkInTime: "2025-01-28 18:05" },
  { id: "3", name: "Mike Johnson", email: "mike@example.com", phone: "+1 555-0103", eventTitle: "Tech Summit 2025", ticketType: "Standard", orderId: "ORD003", checkedIn: false, checkInTime: null },
  { id: "4", name: "Sarah Wilson", email: "sarah@example.com", phone: "+1 555-0104", eventTitle: "Summer Music Fest", ticketType: "Backstage Pass", orderId: "ORD004", checkedIn: false, checkInTime: null },
  { id: "5", name: "Tom Brown", email: "tom@example.com", phone: "+1 555-0105", eventTitle: "Comedy Night Live", ticketType: "Premium", orderId: "ORD005", checkedIn: true, checkInTime: "2025-01-28 19:30" },
  { id: "6", name: "Lisa Davis", email: "lisa@example.com", phone: "+1 555-0106", eventTitle: "Tech Summit 2025", ticketType: "Standard", orderId: "ORD006", checkedIn: false, checkInTime: null },
];

export default function VendorAttendees() {
  const [searchQuery, setSearchQuery] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>(mockAttendees);

  const filteredAttendees = attendees.filter(attendee =>
    attendee.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    attendee.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    attendee.eventTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalAttendees = attendees.length;
  const checkedIn = attendees.filter(a => a.checkedIn).length;

  const toggleCheckIn = (id: string) => {
    setAttendees(attendees.map(a => 
      a.id === id 
        ? { ...a, checkedIn: !a.checkedIn, checkInTime: !a.checkedIn ? new Date().toISOString() : null }
        : a
    ));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Attendees</h1>
          <p className="text-muted-foreground">Manage check-ins and attendee information</p>
        </div>
        <Button variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Export List
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Attendees</p>
          <p className="text-2xl font-bold">{totalAttendees}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Checked In</p>
          <p className="text-2xl font-bold text-success">{checkedIn}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Pending Check-in</p>
          <p className="text-2xl font-bold text-accent">{totalAttendees - checkedIn}</p>
        </div>
      </div>

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or event..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Attendees Table */}
      <div className="glass-card rounded-xl overflow-hidden">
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
              <TableRow key={attendee.id} className="border-border">
                <TableCell>
                  <div>
                    <p className="font-medium">{attendee.name}</p>
                    <p className="text-xs text-muted-foreground">{attendee.email}</p>
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">{attendee.eventTitle}</TableCell>
                <TableCell className="hidden md:table-cell">
                  <Badge variant="outline">{attendee.ticketType}</Badge>
                </TableCell>
                <TableCell>
                  {attendee.checkedIn ? (
                    <span className="flex items-center gap-1 text-success text-sm">
                      <CheckCircle className="h-4 w-4" />
                      <span className="hidden sm:inline">Checked In</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-muted-foreground text-sm">
                      <XCircle className="h-4 w-4" />
                      <span className="hidden sm:inline">Not Yet</span>
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant={attendee.checkedIn ? "ghost" : "default"}
                    size="sm"
                    onClick={() => toggleCheckIn(attendee.id)}
                    className={attendee.checkedIn ? "" : "bg-primary hover:bg-primary/90"}
                  >
                    <UserCheck className="h-4 w-4 mr-1" />
                    {attendee.checkedIn ? "Undo" : "Check In"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
