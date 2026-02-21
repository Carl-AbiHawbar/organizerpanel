import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Search, Plus, ScanLine, Smartphone, Globe, Wifi, WifiOff } from "lucide-react";

const mockScanners = [
  { id: "1", name: "Gate Staff 1", event: "Summer Music Fest", tag: "gate:main", status: "online", scans: 142 },
  { id: "2", name: "VIP Gate", event: "Summer Music Fest", tag: "gate:vip", status: "online", scans: 38 },
  { id: "3", name: "Staff Ahmed", event: "Tech Summit 2025", tag: "gate:main", status: "offline", scans: 0 },
];

export default function VendorCheckin() {
  const [search, setSearch] = useState("");

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Check-in</h1>
          <p className="text-muted-foreground">Manage scanning staff and check-in tools</p>
        </div>
        <Button className="bg-primary hover:bg-primary/90"><Plus className="h-4 w-4 mr-2" /> Create Scanner Account</Button>
      </div>

      {/* Scanner Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-primary/10"><Smartphone className="h-5 w-5 text-primary" /></div>
            <div>
              <h3 className="font-semibold text-sm">Scanner App (Main)</h3>
              <p className="text-xs text-muted-foreground">Offline-first, syncs when connected</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline" className="text-xs"><Wifi className="h-3 w-3 mr-1" /> Live Updates</Badge>
            <Badge variant="outline" className="text-xs"><WifiOff className="h-3 w-3 mr-1" /> Offline Support</Badge>
          </div>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-accent/10"><Globe className="h-5 w-5 text-accent" /></div>
            <div>
              <h3 className="font-semibold text-sm">Web Scanner (Backup)</h3>
              <p className="text-xs text-muted-foreground">Browser-based fallback scanner</p>
            </div>
          </div>
          <Button variant="outline" size="sm">Open Web Scanner</Button>
        </div>
      </div>

      {/* Scanning Behavior Info */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-semibold text-sm mb-2">How Scanning Works</h3>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>• Scan order QR → show all items in the order</li>
          <li>• Staff selects what to check in (supports partial quantities)</li>
          <li>• Can add "door notes" per attendee</li>
          <li>• Search by name, phone, or order ID</li>
          <li>• Offline: first sync wins, later sync flagged as duplicate</li>
        </ul>
      </div>

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search scanners..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
      </div>

      {/* Scanner Accounts Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead>Scanner</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Scans</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockScanners.map(s => (
              <TableRow key={s.id} className="border-border">
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.event}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{s.tag}</Badge></TableCell>
                <TableCell>
                  <Badge variant="secondary" className={s.status === "online" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}>
                    {s.status}
                  </Badge>
                </TableCell>
                <TableCell>{s.scans}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
