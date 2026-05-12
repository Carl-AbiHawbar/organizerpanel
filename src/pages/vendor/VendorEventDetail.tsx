import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft, Calendar, MapPin, Users, Ticket, DollarSign, Edit, Share2, Download, Clock, CheckCircle, XCircle, ScanLine, Upload, Plus, Megaphone,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchOrganizerEvent, fetchOrganizerOrders, organizerPublishFlow } from "@/services/organizerApi";
import { useOrganizer } from "@/contexts/OrganizerContext";

type TicketRow = { id: string; name: string; price: number; sold: number; capacity: number; visibility: string; holds: number };
type OrderRow = { id: string; buyerName: string; email: string; ticketType: string; quantity: number; amount: number; date: string; status: string };
type AttendeeRow = { id: string; name: string; email: string; ticketType: string; checkedIn: boolean; source: "paid" | "guestlist" };
type PrRow = { id: string; name: string; ticketTypes: string[]; quota: number; sold: number; commission: number; expiry: string; active: boolean };
type WaitRow = { id: string; name: string; email: string; date: string };
type ScannerRow = { id: string; name: string; tag: string; lastActive: string };

type UiEvent = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  status: string;
  grossRevenue: number;
  ticketsSold: number;
  ticketTypes: TicketRow[];
  orders: OrderRow[];
  attendees: AttendeeRow[];
  prLinks: PrRow[];
  waitlist: WaitRow[];
  scannerAccounts: ScannerRow[];
};

function buildUi(ev: Awaited<ReturnType<typeof fetchOrganizerEvent>>, orderRows: Awaited<ReturnType<typeof fetchOrganizerOrders>>): UiEvent {
  const w = (ev.wizard || {}) as Record<string, unknown>;
  const basics = (w.basics || {}) as { description?: string };
  const tickets = (Array.isArray(w.tickets) ? w.tickets : []) as {
    id: string;
    name: string;
    price: number;
    capacity: number;
    visibility?: string;
  }[];
  const ticketTypes: TicketRow[] = tickets.map((t) => ({
    id: t.id,
    name: t.name,
    price: Number(t.price) || 0,
    sold: 0,
    capacity: Number(t.capacity) || 0,
    visibility: t.visibility || "public",
    holds: 0,
  }));
  const soldTotal = ev.ticketsSold ?? 0;
  if (ticketTypes.length) {
    ticketTypes[0] = { ...ticketTypes[0], sold: soldTotal };
  }
  const orders: OrderRow[] = orderRows.map((o) => ({
    id: o.id,
    buyerName: o.buyerName,
    email: o.email || "",
    ticketType: "—",
    quantity: 1,
    amount: o.amount,
    date: o.date,
    status: o.status,
  }));
  const attendees: AttendeeRow[] = orders.map((o, i) => ({
    id: `a-${i}`,
    name: o.buyerName,
    email: o.email,
    ticketType: o.ticketType,
    checkedIn: false,
    source: "paid",
  }));
  const rawPr = (Array.isArray(w.prLinks) ? w.prLinks : []) as { name?: string; commission?: number }[];
  const names = ticketTypes.map((t) => t.name);
  const prLinks: PrRow[] = rawPr.map((p, i) => ({
    id: `pr-${i}`,
    name: p.name || "PR Link",
    ticketTypes: names.length ? names : ["General"],
    quota: 0,
    sold: 0,
    commission: Number(p.commission) || 0,
    expiry: "—",
    active: true,
  }));
  return {
    id: ev.id,
    title: ev.title,
    description: String(basics.description || ""),
    date: ev.date || "",
    time: ev.time || "",
    venue: ev.venue || "",
    address: ev.city || "",
    status: ev.status,
    grossRevenue: ev.grossRevenue ?? 0,
    ticketsSold: ev.ticketsSold ?? 0,
    ticketTypes,
    orders,
    attendees,
    prLinks,
    waitlist: [],
    scannerAccounts: [],
  };
}

const statusColors: Record<string, string> = {
  live: "bg-success/10 text-success",
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-destructive/10 text-destructive",
  unpublished: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
};

const statusActions: Record<string, { label: string; available: boolean }> = {
  live: { label: "Unpublish", available: true },
  draft: { label: "Publish", available: true },
  pending: { label: "Pending…", available: false },
  rejected: { label: "Republish", available: true },
  unpublished: { label: "Republish", available: true },
  archived: { label: "Archived", available: false },
};

export default function VendorEventDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { can, me } = useOrganizer();
  const [raw, setRaw] = useState<Awaited<ReturnType<typeof fetchOrganizerEvent>> | null>(null);
  const [orderRows, setOrderRows] = useState<Awaited<ReturnType<typeof fetchOrganizerOrders>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [ev, orders] = await Promise.all([fetchOrganizerEvent(id), fetchOrganizerOrders(id)]);
        if (!cancelled) {
          setRaw(ev);
          setOrderRows(orders);
        }
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Failed to load event", variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, toast]);

  const event = useMemo(() => (raw ? buildUi(raw, orderRows) : null), [raw, orderRows]);

  const runPrimaryAction = async () => {
    if (!id || !event) return;
    const st = event.status;
    try {
      if (st === "live") {
        await organizerPublishFlow(id, "unpublish");
        toast({ title: "Event unpublished (sales paused)" });
      } else if (st === "draft" || st === "rejected" || st === "unpublished") {
        await organizerPublishFlow(id, "submit");
        toast({ title: "Submitted for approval" });
      }
      const ev = await fetchOrganizerEvent(id);
      const orders = await fetchOrganizerOrders(id);
      setRaw(ev);
      setOrderRows(orders);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Action failed", variant: "destructive" });
    }
  };

  if (loading || !event) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm">
        {loading ? "Loading event…" : "Event not found."}
      </div>
    );
  }

  const totalSold = event.ticketsSold;
  const totalCapacity = event.ticketTypes.reduce((s, t) => s + t.capacity, 0);
  const totalRevenue = event.grossRevenue;
  const checkedIn = event.attendees.filter((a) => a.checkedIn).length;

  const action = statusActions[event.status] || { label: "—", available: false };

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
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{event.date ? new Date(event.date).toLocaleDateString() : "—"}</span>
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{event.time}</span>
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{event.venue}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button variant="outline" size="sm"><Share2 className="h-4 w-4 mr-1" /> Share</Button>
          <Link to={`/vendor/events/create?edit=${encodeURIComponent(id || "")}`}>
            <Button variant="outline" size="sm"><Edit className="h-4 w-4 mr-1" /> Edit</Button>
          </Link>
          {can("events", "edit") && (
          <Button
            size="sm"
            className={action.available ? "bg-amber-500 hover:bg-amber-600 text-white" : "bg-muted text-muted-foreground cursor-not-allowed"}
            disabled={!action.available}
            onClick={() => void runPrimaryAction()}
          >
            {action.label}
          </Button>
          )}
          {me?.user.isRoot && id && (
            <Button size="sm" variant="secondary" className="text-xs" onClick={async () => {
              try {
                await organizerPublishFlow(id, "approve_sim");
                toast({ title: "Approved (dev)" });
                setRaw(await fetchOrganizerEvent(id));
              } catch (e) {
                toast({ title: e instanceof Error ? e.message : "Failed", variant: "destructive" });
              }
            }}>Approve (dev)</Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><Ticket className="h-4 w-4 text-primary" /><span className="text-xs text-muted-foreground">Sold</span></div><p className="text-xl font-bold">{totalSold}/{totalCapacity}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><DollarSign className="h-4 w-4 text-success" /><span className="text-xs text-muted-foreground">Revenue</span></div><p className="text-xl font-bold">${totalRevenue.toLocaleString()}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><Users className="h-4 w-4 text-accent" /><span className="text-xs text-muted-foreground">Attendees</span></div><p className="text-xl font-bold">{event.attendees.length}</p></div>
        <div className="glass-card rounded-xl p-4"><div className="flex items-center gap-2 mb-1"><ScanLine className="h-4 w-4 text-success" /><span className="text-xs text-muted-foreground">Check-ins</span></div><p className="text-xl font-bold">{checkedIn}/{Math.max(event.attendees.length, 1)}</p></div>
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
          {event.waitlist.length === 0 && (
            <p className="text-sm text-muted-foreground">No waitlist entries (shows when event is sold out).</p>
          )}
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
          {event.scannerAccounts.length === 0 && (
            <p className="text-sm text-muted-foreground">No scanner accounts yet. Add staff for gate:vip, gate:main, etc.</p>
          )}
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
          <Button className="bg-primary hover:bg-primary/90" disabled={!can("events", "edit") || !id} onClick={async () => {
            if (!id) return;
            try {
              await organizerPublishFlow(id, "submit");
              toast({ title: "Submitted for approval" });
              setRaw(await fetchOrganizerEvent(id));
            } catch (e) {
              toast({ title: e instanceof Error ? e.message : "Submit failed", variant: "destructive" });
            }
          }}>Submit for Approval</Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
