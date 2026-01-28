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
import { Search, Download, Filter } from "lucide-react";

interface Order {
  id: string;
  eventTitle: string;
  buyerName: string;
  email: string;
  ticketType: string;
  quantity: number;
  amount: number;
  date: string;
  status: "confirmed" | "pending" | "refunded";
}

const mockOrders: Order[] = [
  { id: "ORD001", eventTitle: "Summer Music Fest", buyerName: "John Doe", email: "john@example.com", ticketType: "General Admission", quantity: 2, amount: 150, date: "2025-01-28", status: "confirmed" },
  { id: "ORD002", eventTitle: "Tech Summit 2025", buyerName: "Jane Smith", email: "jane@example.com", ticketType: "VIP", quantity: 1, amount: 299, date: "2025-01-27", status: "confirmed" },
  { id: "ORD003", eventTitle: "Comedy Night Live", buyerName: "Mike Johnson", email: "mike@example.com", ticketType: "Standard", quantity: 4, amount: 140, date: "2025-01-26", status: "pending" },
  { id: "ORD004", eventTitle: "Summer Music Fest", buyerName: "Sarah Wilson", email: "sarah@example.com", ticketType: "Backstage Pass", quantity: 2, amount: 600, date: "2025-01-25", status: "confirmed" },
  { id: "ORD005", eventTitle: "Jazz Evening", buyerName: "Tom Brown", email: "tom@example.com", ticketType: "Premium", quantity: 1, amount: 120, date: "2025-01-24", status: "refunded" },
  { id: "ORD006", eventTitle: "Tech Summit 2025", buyerName: "Lisa Davis", email: "lisa@example.com", ticketType: "Standard", quantity: 3, amount: 450, date: "2025-01-23", status: "confirmed" },
];

const statusColors = {
  confirmed: "bg-success/10 text-success",
  pending: "bg-accent/10 text-accent",
  refunded: "bg-destructive/10 text-destructive",
};

export default function VendorOrders() {
  const [searchQuery, setSearchQuery] = useState("");
  const [orders] = useState<Order[]>(mockOrders);

  const filteredOrders = orders.filter(order =>
    order.buyerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.eventTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalRevenue = orders.filter(o => o.status === "confirmed").reduce((sum, o) => sum + o.amount, 0);
  const totalOrders = orders.length;
  const confirmedOrders = orders.filter(o => o.status === "confirmed").length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Orders</h1>
          <p className="text-muted-foreground">Track and manage all ticket orders</p>
        </div>
        <Button variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Export All
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Orders</p>
          <p className="text-2xl font-bold">{totalOrders}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Confirmed Orders</p>
          <p className="text-2xl font-bold">{confirmedOrders}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Revenue</p>
          <p className="text-2xl font-bold">${totalRevenue.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by order ID, customer, or event..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Order ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden lg:table-cell">Event</TableHead>
              <TableHead className="hidden md:table-cell">Ticket</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.map((order) => (
              <TableRow key={order.id} className="border-border">
                <TableCell className="font-mono text-xs">{order.id}</TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium text-sm">{order.buyerName}</p>
                    <p className="text-xs text-muted-foreground hidden sm:block">{order.email}</p>
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">{order.eventTitle}</TableCell>
                <TableCell className="hidden md:table-cell">
                  <span className="text-sm">{order.ticketType} × {order.quantity}</span>
                </TableCell>
                <TableCell className="font-semibold">${order.amount}</TableCell>
                <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">
                  {new Date(order.date).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className={statusColors[order.status]}>
                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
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
