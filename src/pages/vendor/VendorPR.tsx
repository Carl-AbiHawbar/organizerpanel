import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Search, Plus, Download, Megaphone } from "lucide-react";

const mockPRUsers = [
  { id: "1", name: "DJ Ahmed", email: "ahmed@pr.co", activeLinks: 3, ticketsSold: 87, commissionOwed: 1305, topEvent: "Summer Music Fest", status: "active" },
  { id: "2", name: "Party Crew", email: "crew@pr.co", activeLinks: 2, ticketsSold: 45, commissionOwed: 540, topEvent: "Comedy Night Live", status: "active" },
  { id: "3", name: "Night Vibes", email: "vibes@pr.co", activeLinks: 0, ticketsSold: 12, commissionOwed: 0, topEvent: "Jazz Evening", status: "inactive" },
  { id: "4", name: "Lina Events", email: "lina@pr.co", activeLinks: 1, ticketsSold: 62, commissionOwed: 930, topEvent: "Summer Music Fest", status: "active" },
];

export default function VendorPR() {
  const [search, setSearch] = useState("");

  const filtered = mockPRUsers.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase())
  );

  const totalCommission = mockPRUsers.reduce((s, p) => s + p.commissionOwed, 0);
  const totalSold = mockPRUsers.reduce((s, p) => s + p.ticketsSold, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">PR</h1>
          <p className="text-muted-foreground">Manage PR accounts, links, and commissions</p>
        </div>
        <Button className="bg-primary hover:bg-primary/90"><Plus className="h-4 w-4 mr-2" /> Create PR Account</Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total PR Users</p>
          <p className="text-2xl font-bold">{mockPRUsers.length}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total PR Sales</p>
          <p className="text-2xl font-bold">{totalSold} tickets</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Commission Owed</p>
          <p className="text-2xl font-bold text-primary">${totalCommission.toLocaleString()}</p>
        </div>
      </div>

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search PR users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
      </div>

      {/* Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead>PR Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="hidden md:table-cell">Active Links</TableHead>
              <TableHead>Sold</TableHead>
              <TableHead>Commission</TableHead>
              <TableHead className="hidden lg:table-cell">Top Event</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(p => (
              <TableRow key={p.id} className="border-border">
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{p.email}</TableCell>
                <TableCell className="hidden md:table-cell">{p.activeLinks}</TableCell>
                <TableCell>{p.ticketsSold}</TableCell>
                <TableCell className="font-medium">${p.commissionOwed.toLocaleString()}</TableCell>
                <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{p.topEvent}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className={p.status === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}>
                    {p.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
