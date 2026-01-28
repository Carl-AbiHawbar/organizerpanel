import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Ticket,
  DollarSign,
  Edit,
  Share2,
  Download,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";

interface EventDetail {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  status: "draft" | "published" | "ended";
  ticketTypes: Array<{
    id: string;
    name: string;
    price: number;
    sold: number;
    capacity: number;
  }>;
  orders: Array<{
    id: string;
    buyerName: string;
    email: string;
    ticketType: string;
    quantity: number;
    amount: number;
    date: string;
    status: "confirmed" | "pending" | "cancelled";
  }>;
  attendees: Array<{
    id: string;
    name: string;
    email: string;
    ticketType: string;
    checkedIn: boolean;
  }>;
}

const mockEvent: EventDetail = {
  id: "1",
  title: "Summer Music Fest",
  description: "The biggest outdoor music festival of the summer featuring top artists and bands.",
  date: "2025-07-15",
  time: "18:00",
  venue: "Central Park",
  address: "New York, NY 10024",
  status: "published",
  ticketTypes: [
    { id: "1", name: "General Admission", price: 75, sold: 280, capacity: 400 },
    { id: "2", name: "VIP", price: 150, sold: 45, capacity: 75 },
    { id: "3", name: "Backstage Pass", price: 300, sold: 15, capacity: 25 },
  ],
  orders: [
    { id: "ORD001", buyerName: "John Doe", email: "john@example.com", ticketType: "General Admission", quantity: 2, amount: 150, date: "2025-01-28", status: "confirmed" },
    { id: "ORD002", buyerName: "Jane Smith", email: "jane@example.com", ticketType: "VIP", quantity: 1, amount: 150, date: "2025-01-27", status: "confirmed" },
    { id: "ORD003", buyerName: "Mike Johnson", email: "mike@example.com", ticketType: "General Admission", quantity: 4, amount: 300, date: "2025-01-26", status: "pending" },
    { id: "ORD004", buyerName: "Sarah Wilson", email: "sarah@example.com", ticketType: "Backstage Pass", quantity: 2, amount: 600, date: "2025-01-25", status: "confirmed" },
  ],
  attendees: [
    { id: "1", name: "John Doe", email: "john@example.com", ticketType: "General Admission", checkedIn: true },
    { id: "2", name: "Jane Smith", email: "jane@example.com", ticketType: "VIP", checkedIn: true },
    { id: "3", name: "Mike Johnson", email: "mike@example.com", ticketType: "General Admission", checkedIn: false },
    { id: "4", name: "Sarah Wilson", email: "sarah@example.com", ticketType: "Backstage Pass", checkedIn: false },
  ],
};

export default function VendorEventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setEvent(mockEvent);
      setLoading(false);
    }, 300);
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="animate-pulse text-muted-foreground">Loading event...</div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Event not found</p>
      </div>
    );
  }

  const totalSold = event.ticketTypes.reduce((sum, t) => sum + t.sold, 0);
  const totalCapacity = event.ticketTypes.reduce((sum, t) => sum + t.capacity, 0);
  const totalRevenue = event.ticketTypes.reduce((sum, t) => sum + t.sold * t.price, 0);
  const checkedInCount = event.attendees.filter(a => a.checkedIn).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-heading font-bold">{event.title}</h1>
            <Badge variant="secondary" className="bg-success/10 text-success">
              {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {new Date(event.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {event.time}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {event.venue}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
          <Link to={`/vendor/events/${id}/edit`}>
            <Button variant="outline" size="sm">
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Ticket className="h-4 w-4 text-primary" />
            <span className="text-sm text-muted-foreground">Tickets Sold</span>
          </div>
          <p className="text-2xl font-bold">{totalSold}/{totalCapacity}</p>
          <div className="w-full h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${(totalSold / totalCapacity) * 100}%` }} />
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="h-4 w-4 text-success" />
            <span className="text-sm text-muted-foreground">Revenue</span>
          </div>
          <p className="text-2xl font-bold">${totalRevenue.toLocaleString()}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="h-4 w-4 text-accent" />
            <span className="text-sm text-muted-foreground">Attendees</span>
          </div>
          <p className="text-2xl font-bold">{event.attendees.length}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="h-4 w-4 text-success" />
            <span className="text-sm text-muted-foreground">Checked In</span>
          </div>
          <p className="text-2xl font-bold">{checkedInCount}/{event.attendees.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="tickets" className="space-y-4">
        <TabsList>
          <TabsTrigger value="tickets">Ticket Types</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="attendees">Attendees</TabsTrigger>
        </TabsList>

        <TabsContent value="tickets" className="glass-card rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>Ticket Type</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Sold</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {event.ticketTypes.map((ticket) => (
                <TableRow key={ticket.id} className="border-border">
                  <TableCell className="font-medium">{ticket.name}</TableCell>
                  <TableCell>${ticket.price}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${(ticket.sold / ticket.capacity) * 100}%` }} />
                      </div>
                      <span>{ticket.sold}</span>
                    </div>
                  </TableCell>
                  <TableCell>{ticket.capacity}</TableCell>
                  <TableCell className="font-medium">${(ticket.sold * ticket.price).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="orders" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{event.orders.length} orders</p>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Ticket Type</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {event.orders.map((order) => (
                <TableRow key={order.id} className="border-border">
                  <TableCell className="font-mono text-xs">{order.id}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{order.buyerName}</p>
                      <p className="text-xs text-muted-foreground">{order.email}</p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{order.ticketType}</TableCell>
                  <TableCell>{order.quantity}</TableCell>
                  <TableCell className="font-medium">${order.amount}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={order.status === "confirmed" ? "bg-success/10 text-success" : order.status === "pending" ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive"}>
                      {order.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="attendees" className="glass-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{event.attendees.length} attendees</p>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead>Ticket Type</TableHead>
                <TableHead>Check-in</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {event.attendees.map((attendee) => (
                <TableRow key={attendee.id} className="border-border">
                  <TableCell className="font-medium">{attendee.name}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{attendee.email}</TableCell>
                  <TableCell>{attendee.ticketType}</TableCell>
                  <TableCell>
                    {attendee.checkedIn ? (
                      <span className="flex items-center gap-1 text-success text-sm">
                        <CheckCircle className="h-4 w-4" /> Checked In
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-muted-foreground text-sm">
                        <XCircle className="h-4 w-4" /> Not Yet
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </div>
  );
}
