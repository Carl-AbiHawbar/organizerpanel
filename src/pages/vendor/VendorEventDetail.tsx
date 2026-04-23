import { useState } from "react";
import { useParams } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft, Calendar, MapPin, Users, Ticket, DollarSign, Edit, Share2, Download, Clock, CheckCircle, XCircle, ScanLine, Upload, Plus, Megaphone,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const mockEvent = {
  id: "1", title: "Summer Music Fest", description: "The biggest outdoor music festival.", date: "2025-07-15", time: "18:00",
  venue: "Central Park", address: "New York, NY", status: "live" as const,
  ticketTypes: [
    { id: "1", name: "General Admission", price: 75, sold: 280, capacity: 400, visibility: "public", holds: 10 },
    { id: "2", name: "VIP", price: 150, sold: 45, capacity: 75, visibility: "public", holds: 5 },
    { id: "3", name: "Backstage Pass", price: 300, sold: 15, capacity: 25, visibility: "hidden", holds: 0 },
  ],
  orders: [
    { id: "ORD001", buyerName: "John Doe", email: "john@example.com", ticketType: "General Admission", quantity: 2, amount: 150, date: "2025-01-28", status: "confirmed" },
    { id: "ORD002", buyerName: "Jane Smith", email: "jane@example.com", ticketType: "VIP", quantity: 1, amount: 150, date: "2025-01-27", status: "confirmed" },
    { id: "ORD003", buyerName: "Mike Johnson", email: "mike@example.com", ticketType: "General Admission", quantity: 4, amount: 300, date: "2025-01-26", status: "pending" },
  ],
  attendees: [
    { id: "1", name: "John Doe", email: "john@example.com", ticketType: "General Admission", checkedIn: true, source: "paid" },
    { id: "2", name: "Jane Smith", email: "jane@example.com", ticketType: "VIP", checkedIn: true, source: "paid" },
    { id: "3", name: "Mike Johnson", email: "mike@example.com", ticketType: "General Admission", checkedIn: false, source: "paid" },
    { id: "4", name: "Guest A", email: "", ticketType: "Guestlist", checkedIn: false, source: "guestlist" },
  ],
  prLinks: [
    { id: "1", name: "DJ Ahmed", ticketTypes: ["General Admission", "VIP"], quota: 50, sold: 22, commission: 10, expiry: "2025-07-10", active: true },
    { id: "2", name: "Party Crew", ticketTypes: ["General Admission"], quota: 30, sold: 15, commission: 8, expiry: "2025-07-14", active: true },
  ],
  waitlist: [
    { id: "1", name: "Alex Brown", email: "alex@example.com", date: "2025-01-29" },
    { id: "2", name: "Sara Green", email: "sara@example.com", date: "2025-01-29" },
  ],
  scannerAccounts: [
    { id: "1", name: "Gate Staff 1", tag: "gate:main", lastActive: "2025-01-28 18:15" },
    { id: "2", name: "VIP Gate", tag: "gate:vip", lastActive: "2025-01-28 18:05" },
  ],
};

const statusColors: Record<string, string> = {
  live: "bg-success/10 text-success",
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-destructive/10 text-destructive",
  unpublished: "bg-muted text-muted-foreground",
};

const statusActions: Record<string, { label: string; available: boolean }> = {
  live: { label: "Unpublish", available: true },
  draft: { label: "Publish", available: true },
  pending: { label: "Pending...", available: false },
  rejected: { label: "Republish", available: true },
  unpublished: { label: "Republish", available: true },
};

export default function VendorEventDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const [event] = useState(mockEvent);

  const totalSold = event.ticketTypes.reduce((s, t) => s + t.sold, 0);
  const totalCapacity = event.ticketTypes.reduce((s, t) => s + t.capacity, 0);
  const totalRevenue = event.ticketTypes.reduce((s, t) => s + t.sold * t.price, 0);
  const checkedIn = event.attendees.filter(a => a.checkedIn).length;

  const action = statusActions[event.status];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex items-center gap-3 flex-1">
          <Link to="/vendor/events"><Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button></Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-heading font-bold">{event.title}</h1>
              <Badge variant="secondary" className={statusColors[event.status]}>{event.status}</Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1 flex-wrap">
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(event.date).toLocaleDateString()}</span>
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{event.time}</span>
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{event.venue}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button variant="outline" size="sm"><Share2 className="h-4 w-4 mr-1" /> Share</Button>
          <Link to={`/vendor/events/${id}/edit`}><Button variant="outline" size="sm"><Edit className="h-4 w-4 mr-1" /> Edit</Button></Link>
          <Button
            size="sm"
            className={action.available ? "bg-amber-500 hover:bg-amber-600 text-white" : "bg-muted text-muted-foreground cursor-not-allowed"}
            disabled={!action.available}
            onClick={() => toast({ title: `${action.label} requested` })}
          >
            {action.label}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><Ticket className="h-4 w-4 text-primary" /><span className="text-xs text-muted-foreground">Sold</span></div><p className="text-xl font-bold">{totalSold}/{totalCapacity}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><DollarSign className="h-4 w-4 text-success" /><span className="text-xs text-muted-foreground">Revenue</span></div><p className="text-xl font-bold">${totalRevenue.toLocaleString()}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><Users className="h-4 w-4 text-accent" /><span className="text-xs text-muted-foreground">Attendees</span></div><p className="text-xl font-bold">{event.attendees.length}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><ScanLine className="h-4 w-4 text-success" /><span className="text-xs text-muted-foreground">Check-ins</span></div><p className="text-xl font-bold">{checkedIn}/{event.attendees.length}</p></div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
          {["overview","tickets","guestlist","pr","orders","attendees","waitlist","checkin","media","publish"].map(t => (
            <TabsTrigger key={t} value={t} className="text-xs capitalize">{t === "pr" ? "PR Links" : t === "checkin" ? "Check-in" : t}</TabsTrigger>
          ))}
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="glass-card rounded-xl p-5 space-y-3">
          <h3 className="font-semibold">Overview</h3>
          <p className="text-sm text-muted-foreground">{event.description}</p>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-muted-foreground">Venue:</span> {event.venue}</div>
            <div><span className="text-muted-foreground">Address:</span> {event.address}</div>
          </div>
        </TabsContent>

        {/* Tickets */}
        <TabsContent value="tickets" className="glass-card rounded-xl overflow-hidden">
          <Table>
            <TableHeader><TableRow className="border-border"><TableHead>Type</TableHead><TableHead>Price</TableHead><TableHead>Sold</TableHead><TableHead>Capacity</TableHead><TableHead>Visibility</TableHead><TableHead>Holds</TableHead><TableHead>Revenue</TableHead></TableRow></TableHeader>
            <TableBody>
              {event.ticketTypes.map(t => (
                <TableRow key={t.id} className="border-border">
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>${t.price}</TableCell>
                  <TableCell>{t.sold}</TableCell>
                  <TableCell>{t.capacity}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{t.visibility}</Badge></TableCell>
                  <TableCell>{t.holds}</TableCell>
                  <TableCell className="font-medium">${(t.sold * t.price).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* Guestlist */}
        <TabsContent value="guestlist" className="glass-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Guestlist</h3>
            <div className="flex gap-2">
              <Button variant="outline" size="sm"><Plus className="h-3 w-3 mr-1" /> Add</Button>
              <Button variant="outline" size="sm"><Upload className="h-3 w-3 mr-1" /> Upload</Button>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Guestlist entries appear in the Attendees tab alongside paid attendees.</p>
        </TabsContent>

        {/* PR Links */}
        <TabsContent value="pr" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold">PR Links</h3>
            <Button variant="outline" size="sm"><Plus className="h-3 w-3 mr-1" /> Create Link</Button>
          </div>
          <Table>
            <TableHeader><TableRow className="border-border"><TableHead>PR Name</TableHead><TableHead>Ticket Types</TableHead><TableHead>Quota</TableHead><TableHead>Sold</TableHead><TableHead>Commission</TableHead><TableHead>Expiry</TableHead><TableHead>Active</TableHead></TableRow></TableHeader>
            <TableBody>
              {event.prLinks.map(pr => (
                <TableRow key={pr.id} className="border-border">
                  <TableCell className="font-medium">{pr.name}</TableCell>
                  <TableCell className="text-xs">{pr.ticketTypes.join(", ")}</TableCell>
                  <TableCell>{pr.quota}</TableCell>
                  <TableCell>{pr.sold}</TableCell>
                  <TableCell>{pr.commission}%</TableCell>
                  <TableCell className="text-xs">{pr.expiry}</TableCell>
                  <TableCell><Badge variant="secondary" className={pr.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}>{pr.active ? "Active" : "Inactive"}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* Orders */}
        <TabsContent value="orders" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{event.orders.length} orders</p>
            <Button variant="outline" size="sm"><Download className="h-3 w-3 mr-1" /> Export</Button>
          </div>
          <Table>
            <TableHeader><TableRow className="border-border"><TableHead>ID</TableHead><TableHead>Customer</TableHead><TableHead>Ticket</TableHead><TableHead>Qty</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {event.orders.map(o => (
                <TableRow key={o.id} className="border-border">
                  <TableCell className="font-mono text-xs">{o.id}</TableCell>
                  <TableCell><p className="font-medium text-sm">{o.buyerName}</p><p className="text-xs text-muted-foreground">{o.email}</p></TableCell>
                  <TableCell className="text-sm">{o.ticketType}</TableCell>
                  <TableCell>{o.quantity}</TableCell>
                  <TableCell className="font-medium">${o.amount}</TableCell>
                  <TableCell><Badge variant="secondary" className={o.status === "confirmed" ? "bg-success/10 text-success" : "bg-amber-100 text-amber-700"}>{o.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* Attendees */}
        <TabsContent value="attendees" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{event.attendees.length} attendees</p>
            <Button variant="outline" size="sm"><Download className="h-3 w-3 mr-1" /> Export</Button>
          </div>
          <Table>
            <TableHeader><TableRow className="border-border"><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Ticket</TableHead><TableHead>Source</TableHead><TableHead>Check-in</TableHead></TableRow></TableHeader>
            <TableBody>
              {event.attendees.map(a => (
                <TableRow key={a.id} className="border-border">
                  <TableCell className="font-medium">{a.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{a.email || "—"}</TableCell>
                  <TableCell>{a.ticketType}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{a.source}</Badge></TableCell>
                  <TableCell>{a.checkedIn ? <span className="text-success flex items-center gap-1 text-sm"><CheckCircle className="h-3.5 w-3.5" /> Yes</span> : <span className="text-muted-foreground flex items-center gap-1 text-sm"><XCircle className="h-3.5 w-3.5" /> No</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* Waitlist */}
        <TabsContent value="waitlist" className="glass-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Waitlist</h3>
          <p className="text-xs text-muted-foreground">Shows when sold out. First come first served. System sends time-limited buy link.</p>
          {event.waitlist.map(w => (
            <div key={w.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
              <div><p className="text-sm font-medium">{w.name}</p><p className="text-xs text-muted-foreground">{w.email}</p></div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{w.date}</span>
                <Button variant="outline" size="sm" className="text-xs">Send Link</Button>
              </div>
            </div>
          ))}
        </TabsContent>

        {/* Check-in */}
        <TabsContent value="checkin" className="glass-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Scanner Accounts</h3>
            <Button variant="outline" size="sm"><Plus className="h-3 w-3 mr-1" /> Add Scanner</Button>
          </div>
          {event.scannerAccounts.map(s => (
            <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
              <div><p className="text-sm font-medium">{s.name}</p><Badge variant="outline" className="text-xs mt-1">{s.tag}</Badge></div>
              <span className="text-xs text-muted-foreground">Last active: {s.lastActive}</span>
            </div>
          ))}
        </TabsContent>

        {/* Media */}
        <TabsContent value="media" className="glass-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Media</h3>
          <div className="border-2 border-dashed border-border rounded-xl p-8 text-center">
            <p className="text-sm text-muted-foreground">Upload gallery images & promo video</p>
          </div>
        </TabsContent>

        {/* Publish */}
        <TabsContent value="publish" className="glass-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Publish Review</h3>
          <p className="text-sm text-muted-foreground">PDF-style summary with inline edit links. Submit to go Pending approval.</p>
          <div className="space-y-3">
            {[
              { label: "Title", value: event.title },
              { label: "Date", value: `${event.date} at ${event.time}` },
              { label: "Venue", value: event.venue },
              { label: "Tickets", value: `${event.ticketTypes.length} types, ${totalCapacity} capacity` },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div><p className="text-xs text-muted-foreground">{item.label}</p><p className="text-sm font-medium">{item.value}</p></div>
                <Button variant="ghost" size="sm" className="text-xs"><Edit className="h-3 w-3 mr-1" /> Edit</Button>
              </div>
            ))}
          </div>
          <Button className="bg-primary hover:bg-primary/90" onClick={() => toast({ title: "Submitted for approval" })}>Submit for Approval</Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
