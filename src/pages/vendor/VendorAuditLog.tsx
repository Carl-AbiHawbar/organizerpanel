import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Search, ScrollText } from "lucide-react";

interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  category: string;
  details: string;
}

const mockAuditLog: AuditEntry[] = [
  { id: "1", timestamp: "2025-01-28 14:30", user: "Root Admin", action: "Login", category: "Auth", details: "Successful login from 192.168.1.1" },
  { id: "2", timestamp: "2025-01-28 14:35", user: "Root Admin", action: "Create Event", category: "Events", details: "Created 'Summer Music Fest'" },
  { id: "3", timestamp: "2025-01-28 15:00", user: "Sara Marketing", action: "Edit PR Link", category: "PR", details: "Updated commission for DJ Ahmed to 12%" },
  { id: "4", timestamp: "2025-01-28 15:15", user: "Root Admin", action: "Publish Event", category: "Events", details: "Submitted 'Summer Music Fest' for approval" },
  { id: "5", timestamp: "2025-01-28 16:00", user: "Ahmed Ops", action: "Check-in", category: "Check-in", details: "Checked in 5 attendees at gate:main" },
  { id: "6", timestamp: "2025-01-27 10:00", user: "Root Admin", action: "Add User", category: "Permissions", details: "Created account for 'Sara Marketing'" },
  { id: "7", timestamp: "2025-01-27 10:05", user: "Root Admin", action: "Update Permissions", category: "Permissions", details: "Set Sara's PR access to Edit" },
  { id: "8", timestamp: "2025-01-27 11:30", user: "Root Admin", action: "Edit Ticket", category: "Events", details: "Updated VIP pricing to $150" },
  { id: "9", timestamp: "2025-01-26 09:00", user: "Root Admin", action: "Add Payout Destination", category: "Finance", details: "Added bank account •••4567" },
  { id: "10", timestamp: "2025-01-26 09:30", user: "Root Admin", action: "Request Withdrawal", category: "Finance", details: "Requested $5,000 withdrawal" },
  { id: "11", timestamp: "2025-01-25 14:00", user: "Sara Marketing", action: "Upload Guestlist", category: "Events", details: "Added 50 guests via Excel upload" },
  { id: "12", timestamp: "2025-01-25 16:00", user: "Ahmed Ops", action: "Cancel Order", category: "Orders", details: "Cancelled order ORD005" },
];

const users = ["All Users", "Root Admin", "Sara Marketing", "Ahmed Ops"];

const categoryColors: Record<string, string> = {
  Auth: "bg-primary/10 text-primary",
  Events: "bg-success/10 text-success",
  PR: "bg-accent/10 text-accent",
  "Check-in": "bg-amber-100 text-amber-700",
  Permissions: "bg-primary/10 text-primary",
  Finance: "bg-success/10 text-success",
  Orders: "bg-destructive/10 text-destructive",
};

export default function VendorAuditLog() {
  const [search, setSearch] = useState("");
  const [userFilter, setUserFilter] = useState("All Users");

  const filtered = mockAuditLog.filter(e => {
    const matchSearch = e.action.toLowerCase().includes(search.toLowerCase()) || e.details.toLowerCase().includes(search.toLowerCase());
    const matchUser = userFilter === "All Users" || e.user === userFilter;
    return matchSearch && matchUser;
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Audit Log</h1>
        <p className="text-muted-foreground">Last 30 days of user actions</p>
      </div>

      {/* Info */}
      <div className="glass-card rounded-xl p-4 flex items-start gap-3">
        <ScrollText className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">
          Tracks login/logout, event CRUD, publish, ticket edits, seat map changes, guestlist, PR, commission, permissions, payout, cancel/transfer/resend actions. Retained for 30 days.
        </p>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search actions..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {users.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead>Time</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Action</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead className="hidden lg:table-cell">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(entry => (
              <TableRow key={entry.id} className="border-border">
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{entry.timestamp}</TableCell>
                <TableCell className="text-sm font-medium">{entry.user}</TableCell>
                <TableCell className="text-sm">{entry.action}</TableCell>
                <TableCell className="hidden md:table-cell">
                  <Badge variant="secondary" className={`text-xs ${categoryColors[entry.category] || "bg-muted text-muted-foreground"}`}>{entry.category}</Badge>
                </TableCell>
                <TableCell className="hidden lg:table-cell text-xs text-muted-foreground max-w-xs truncate">{entry.details}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
