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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface Order {
  id: string;
  eventTitle: string;
  buyerName: string;
  email: string;
  ticketType: string;
  zone: string;
  quantity: number;
  amount: number;
  date: string;
  status: "confirmed" | "pending" | "refunded";
}

const mockOrders: Order[] = [
  { id: "ORD001", eventTitle: "Summer Music Fest", buyerName: "John Doe", email: "john@example.com", ticketType: "Early Bird", zone: "Zone A", quantity: 2, amount: 150, date: "2025-01-28", status: "confirmed" },
  { id: "ORD002", eventTitle: "Tech Summit 2025", buyerName: "Jane Smith", email: "jane@example.com", ticketType: "VIP", zone: "Zone A", quantity: 1, amount: 299, date: "2025-01-27", status: "confirmed" },
  { id: "ORD003", eventTitle: "Comedy Night Live", buyerName: "Mike Johnson", email: "mike@example.com", ticketType: "Wave 1", zone: "Zone B", quantity: 4, amount: 140, date: "2025-01-26", status: "pending" },
  { id: "ORD004", eventTitle: "Summer Music Fest", buyerName: "Sarah Wilson", email: "sarah@example.com", ticketType: "Wave 2", zone: "Zone A", quantity: 2, amount: 600, date: "2025-01-25", status: "confirmed" },
  { id: "ORD005", eventTitle: "Jazz Evening", buyerName: "Tom Brown", email: "tom@example.com", ticketType: "Early Bird", zone: "Zone C", quantity: 1, amount: 120, date: "2025-01-24", status: "refunded" },
  { id: "ORD006", eventTitle: "Tech Summit 2025", buyerName: "Lisa Davis", email: "lisa@example.com", ticketType: "Wave 1", zone: "Zone B", quantity: 3, amount: 450, date: "2025-01-23", status: "confirmed" },
  { id: "ORD007", eventTitle: "Summer Music Fest", buyerName: "Chris Lee", email: "chris@example.com", ticketType: "General", zone: "Standing", quantity: 2, amount: 80, date: "2025-01-22", status: "confirmed" },
  { id: "ORD008", eventTitle: "Tech Summit 2025", buyerName: "Emma White", email: "emma@example.com", ticketType: "VIP", zone: "Zone A", quantity: 1, amount: 299, date: "2025-01-21", status: "confirmed" },
  { id: "ORD009", eventTitle: "Comedy Night Live", buyerName: "David Kim", email: "david@example.com", ticketType: "Wave 2", zone: "Zone C", quantity: 2, amount: 180, date: "2025-01-20", status: "confirmed" },
  { id: "ORD010", eventTitle: "Jazz Evening", buyerName: "Amy Chen", email: "amy@example.com", ticketType: "Early Bird", zone: "Standing", quantity: 4, amount: 200, date: "2025-01-19", status: "confirmed" },
];

const statusColors = {
  confirmed: "bg-success/10 text-success",
  pending: "bg-accent/10 text-accent",
  refunded: "bg-destructive/10 text-destructive",
};

type FilterType = "all" | "tier" | "zone";

const TIERS = ["Early Bird", "Wave 1", "Wave 2", "VIP", "General"];
const ZONES = ["Zone A", "Zone B", "Zone C", "Standing"];

export default function VendorOrders() {
  const [searchQuery, setSearchQuery] = useState("");
  const [orders] = useState<Order[]>(mockOrders);
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [selectedTier, setSelectedTier] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<string>("all");

  // Apply all filters
  const filteredOrders = orders.filter(order => {
    const matchesSearch = 
      order.buyerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.eventTitle.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesTier = filterType !== "tier" || selectedTier === "all" || order.ticketType === selectedTier;
    const matchesZone = filterType !== "zone" || selectedZone === "all" || order.zone === selectedZone;

    return matchesSearch && matchesTier && matchesZone;
  });

  // Calculate stats based on filtered orders
  const confirmedFilteredOrders = filteredOrders.filter(o => o.status === "confirmed");
  const totalRevenue = confirmedFilteredOrders.reduce((sum, o) => sum + o.amount, 0);
  const totalTickets = confirmedFilteredOrders.reduce((sum, o) => sum + o.quantity, 0);
  const totalOrders = filteredOrders.length;
  const confirmedOrders = confirmedFilteredOrders.length;

  // Get breakdown data for the summary table
  const getBreakdownData = () => {
    const confirmedOrders = orders.filter(o => o.status === "confirmed");
    
    if (filterType === "tier") {
      return TIERS.map(tier => {
        const tierOrders = confirmedOrders.filter(o => o.ticketType === tier);
        return {
          name: tier,
          orders: tierOrders.length,
          tickets: tierOrders.reduce((sum, o) => sum + o.quantity, 0),
          revenue: tierOrders.reduce((sum, o) => sum + o.amount, 0),
        };
      }).filter(item => item.orders > 0);
    } else if (filterType === "zone") {
      return ZONES.map(zone => {
        const zoneOrders = confirmedOrders.filter(o => o.zone === zone);
        return {
          name: zone,
          orders: zoneOrders.length,
          tickets: zoneOrders.reduce((sum, o) => sum + o.quantity, 0),
          revenue: zoneOrders.reduce((sum, o) => sum + o.amount, 0),
        };
      }).filter(item => item.orders > 0);
    }
    return [];
  };

  const breakdownData = getBreakdownData();
  const breakdownTotals = {
    orders: breakdownData.reduce((sum, item) => sum + item.orders, 0),
    tickets: breakdownData.reduce((sum, item) => sum + item.tickets, 0),
    revenue: breakdownData.reduce((sum, item) => sum + item.revenue, 0),
  };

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

      {/* Filter Controls */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Filter by:</span>
          </div>
          
          <ToggleGroup 
            type="single" 
            value={filterType} 
            onValueChange={(value) => {
              if (value) {
                setFilterType(value as FilterType);
                setSelectedTier("all");
                setSelectedZone("all");
              }
            }}
            className="bg-muted/50 rounded-lg p-1"
          >
            <ToggleGroupItem value="all" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-white data-[state=on]:shadow-sm">
              All
            </ToggleGroupItem>
            <ToggleGroupItem value="tier" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-white data-[state=on]:shadow-sm">
              By Tier
            </ToggleGroupItem>
            <ToggleGroupItem value="zone" className="text-xs px-3 data-[state=on]:bg-primary data-[state=on]:text-white data-[state=on]:shadow-sm">
              By Zone
            </ToggleGroupItem>
          </ToggleGroup>

          {filterType === "tier" && (
            <Select value={selectedTier} onValueChange={setSelectedTier}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Select tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tiers</SelectItem>
                {TIERS.map(tier => (
                  <SelectItem key={tier} value={tier}>{tier}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {filterType === "zone" && (
            <Select value={selectedZone} onValueChange={setSelectedZone}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Select zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Zones</SelectItem>
                {ZONES.map(zone => (
                  <SelectItem key={zone} value={zone}>{zone}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Orders</p>
          <p className="text-2xl font-bold">{totalOrders}</p>
          {filterType !== "all" && (
            <p className="text-xs text-primary mt-1">Filtered</p>
          )}
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Confirmed</p>
          <p className="text-2xl font-bold">{confirmedOrders}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Tickets</p>
          <p className="text-2xl font-bold">{totalTickets}</p>
        </div>
        <div className="glass-card rounded-xl p-4">
          <p className="text-sm text-muted-foreground">Total Revenue</p>
          <p className="text-2xl font-bold text-success">${totalRevenue.toLocaleString()}</p>
        </div>
      </div>

      {/* Breakdown Table - Show when filter is active */}
      {filterType !== "all" && (
        <div className="glass-card rounded-xl p-5">
          <h2 className="text-lg font-heading font-semibold mb-4">
            {filterType === "tier" ? "Summary by Tier" : "Summary by Zone"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">
                    {filterType === "tier" ? "Tier" : "Zone"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Orders</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Tickets</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {breakdownData.map((item) => (
                  <tr 
                    key={item.name} 
                    className={`border-b border-border/50 hover:bg-muted/50 transition-colors cursor-pointer ${
                      (filterType === "tier" && selectedTier === item.name) || 
                      (filterType === "zone" && selectedZone === item.name) 
                        ? "bg-primary/5" 
                        : ""
                    }`}
                    onClick={() => {
                      if (filterType === "tier") {
                        setSelectedTier(selectedTier === item.name ? "all" : item.name);
                      } else {
                        setSelectedZone(selectedZone === item.name ? "all" : item.name);
                      }
                    }}
                  >
                    <td className="py-3 px-2 font-medium">{item.name}</td>
                    <td className="text-right py-3 px-2">{item.orders}</td>
                    <td className="text-right py-3 px-2">{item.tickets}</td>
                    <td className="text-right py-3 px-2 font-medium text-success">${item.revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Total Summary Card */}
          <div className="mt-4 p-4 bg-primary rounded-xl flex items-center justify-between">
            <span className="font-semibold text-white">Total</span>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-white/70 text-xs">Orders</p>
                <p className="text-white font-bold">{breakdownTotals.orders}</p>
              </div>
              <div className="text-center">
                <p className="text-white/70 text-xs">Tickets</p>
                <p className="text-white font-bold">{breakdownTotals.tickets}</p>
              </div>
              <div className="text-center">
                <p className="text-white/70 text-xs">Revenue</p>
                <p className="text-white font-bold text-lg">${breakdownTotals.revenue.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by order ID, customer, or event..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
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
              <TableHead className="hidden md:table-cell">Tier</TableHead>
              <TableHead className="hidden md:table-cell">Zone</TableHead>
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
                  <Badge variant="outline" className="text-xs">
                    {order.ticketType}
                  </Badge>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <span className="text-sm text-muted-foreground">{order.zone}</span>
                </TableCell>
                <TableCell>
                  <div>
                    <span className="font-semibold">${order.amount}</span>
                    <span className="text-xs text-muted-foreground ml-1">× {order.quantity}</span>
                  </div>
                </TableCell>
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
