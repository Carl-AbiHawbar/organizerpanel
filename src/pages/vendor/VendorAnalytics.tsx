import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, TrendingUp, Users, Ticket, DollarSign, Calendar, Download, FileText, Plus, Mail } from "lucide-react";

const monthlyData = [
  { month: "Sep", revenue: 12500, tickets: 180 },
  { month: "Oct", revenue: 18200, tickets: 245 },
  { month: "Nov", revenue: 21500, tickets: 310 },
  { month: "Dec", revenue: 28900, tickets: 420 },
  { month: "Jan", revenue: 45780, tickets: 456 },
];

const topEvents = [
  { name: "Summer Music Fest", tickets: 340, revenue: 25500 },
  { name: "Tech Summit 2025", tickets: 156, revenue: 46644 },
  { name: "Comedy Night Live", tickets: 89, revenue: 3115 },
];

const scheduledReports = [
  { id: "1", name: "Daily Sales Summary", frequency: "Daily", recipients: "admin@tazaker.co", lastSent: "2025-01-28" },
  { id: "2", name: "Weekly Revenue Report", frequency: "Weekly", recipients: "admin@tazaker.co, sara@tazaker.co", lastSent: "2025-01-27" },
  { id: "3", name: "Post-Event Summary", frequency: "Post-event", recipients: "admin@tazaker.co", lastSent: "2024-12-31" },
];

const repeatAttendees = [
  { name: "John Doe", email: "john@example.com", eventsAttended: 5, totalSpent: 750 },
  { name: "Jane Smith", email: "jane@example.com", eventsAttended: 4, totalSpent: 620 },
  { name: "Mike Johnson", email: "mike@example.com", eventsAttended: 3, totalSpent: 390 },
];

export default function VendorAnalytics() {
  const [timeFilter, setTimeFilter] = useState("last-30");
  const [eventFilter, setEventFilter] = useState("all");

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Analytics</h1>
          <p className="text-muted-foreground">Track performance and insights</p>
        </div>
        <div className="flex gap-2">
          <Select value="csv"><SelectTrigger className="w-28"><SelectValue placeholder="Export" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="csv">CSV</SelectItem>
              <SelectItem value="excel">Excel</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline"><Download className="h-4 w-4 mr-1" /> Export</Button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-xl p-4 flex flex-wrap gap-4">
        <Select value={timeFilter} onValueChange={setTimeFilter}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="last-7">Last 7 days</SelectItem>
            <SelectItem value="last-30">Last 30 days</SelectItem>
            <SelectItem value="last-90">Last 90 days</SelectItem>
            <SelectItem value="all-time">All time</SelectItem>
          </SelectContent>
        </Select>
        <Select value={eventFilter} onValueChange={setEventFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            <SelectItem value="summer">Summer Music Fest</SelectItem>
            <SelectItem value="tech">Tech Summit 2025</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="reports">Scheduled Reports</TabsTrigger>
          <TabsTrigger value="insights">Attendee Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Revenue", value: "$126,880", change: "+58%", icon: DollarSign, color: "bg-primary/10 text-primary" },
              { label: "Tickets Sold", value: "1,611", change: "+42%", icon: Ticket, color: "bg-accent/10 text-accent" },
              { label: "Unique Attendees", value: "1,456", change: "+35%", icon: Users, color: "bg-success/10 text-success" },
              { label: "Total Events", value: "12", change: "+3 new", icon: Calendar, color: "bg-primary/10 text-primary" },
            ].map(s => (
              <div key={s.label} className="glass-card rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3"><div className={`p-2 rounded-lg ${s.color}`}><s.icon className="h-4 w-4" /></div></div>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="text-xs text-success flex items-center gap-1 mt-1"><TrendingUp className="h-3 w-3" /> {s.change}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-xl p-5">
              <h2 className="font-semibold mb-4">Revenue Trend</h2>
              <div className="space-y-3">
                {monthlyData.map(d => (
                  <div key={d.month} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-10">{d.month}</span>
                    <div className="flex-1 h-8 bg-muted rounded-lg overflow-hidden relative">
                      <div className="h-full bg-gradient-to-r from-primary to-primary/60 rounded-lg" style={{ width: `${(d.revenue / 50000) * 100}%` }} />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium">${(d.revenue / 1000).toFixed(1)}k</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass-card rounded-xl p-5">
              <h2 className="font-semibold mb-4">Top Events</h2>
              <div className="space-y-3">
                {topEvents.map((e, i) => (
                  <div key={e.name} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">{i + 1}</div>
                    <div className="flex-1"><p className="font-medium text-sm">{e.name}</p><p className="text-xs text-muted-foreground">{e.tickets} tickets</p></div>
                    <p className="font-semibold text-sm">${e.revenue.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Scheduled Reports */}
        <TabsContent value="reports" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Scheduled Reports</h2>
            <Button variant="outline" size="sm"><Plus className="h-3 w-3 mr-1" /> Create Report</Button>
          </div>
          <div className="space-y-3">
            {scheduledReports.map(r => (
              <div key={r.id} className="glass-card rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10"><FileText className="h-4 w-4 text-primary" /></div>
                  <div>
                    <p className="font-medium text-sm">{r.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className="text-xs">{r.frequency}</Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" /> {r.recipients}</span>
                    </div>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">Last: {r.lastSent}</span>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Attendee Insights */}
        <TabsContent value="insights" className="space-y-4">
          <h2 className="font-semibold">Repeat Attendees</h2>
          <p className="text-sm text-muted-foreground">People who attend multiple events (org-wide view)</p>
          <div className="glass-card rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left p-3 font-medium text-muted-foreground">Name</th><th className="text-left p-3 font-medium text-muted-foreground">Email</th><th className="text-right p-3 font-medium text-muted-foreground">Events</th><th className="text-right p-3 font-medium text-muted-foreground">Total Spent</th></tr></thead>
              <tbody>
                {repeatAttendees.map(a => (
                  <tr key={a.email} className="border-b border-border/50">
                    <td className="p-3 font-medium">{a.name}</td>
                    <td className="p-3 text-muted-foreground">{a.email}</td>
                    <td className="p-3 text-right">{a.eventsAttended}</td>
                    <td className="p-3 text-right font-medium">${a.totalSpent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
