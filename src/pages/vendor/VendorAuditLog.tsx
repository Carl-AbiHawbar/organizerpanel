import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Search, ScrollText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchOrganizerAudit } from "@/services/organizerApi";

const categoryColors: Record<string, string> = {
  Auth: "bg-primary/10 text-primary",
  Events: "bg-success/10 text-success",
  PR: "bg-accent/10 text-accent",
  "Check-in": "bg-amber-100 text-amber-700",
  Permissions: "bg-primary/10 text-primary",
  Finance: "bg-success/10 text-success",
  Orders: "bg-destructive/10 text-destructive",
  Other: "bg-muted text-muted-foreground",
};

function categoryForAction(action: string): string {
  if (action.includes("login")) return "Auth";
  if (action.includes("event") || action.includes("publish") || action.includes("venue")) return "Events";
  if (action.includes("permission") || action.includes("team")) return "Permissions";
  if (action.includes("finance") || action.includes("wallet") || action.includes("withdraw")) return "Finance";
  return "Other";
}

export default function VendorAuditLog() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [rows, setRows] = useState<{ id: number; userId: string | null; action: string; detail: string | null; createdAt: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await fetchOrganizerAudit(userFilter === "all" ? undefined : userFilter);
        if (!cancelled) setRows(data);
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Failed to load audit log", variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
  }, [userFilter, toast]);

  const userIds = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => {
      if (r.userId) s.add(r.userId);
    });
    return ["all", ...Array.from(s)];
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((e) => {
      const d = (e.detail || "").toLowerCase();
      const matchSearch =
        e.action.toLowerCase().includes(search.toLowerCase()) || d.includes(search.toLowerCase());
      return matchSearch;
    });
  }, [rows, search]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Audit Log</h1>
        <p className="text-muted-foreground">Last 30 days of user actions</p>
      </div>

      <div className="glass-card rounded-xl p-4 flex items-start gap-3">
        <ScrollText className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">
          Tracks login, event changes, publish, permissions, payouts, and other organizer actions. Retained for 30 days.
        </p>
      </div>

      <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search actions..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="User" />
          </SelectTrigger>
          <SelectContent>
            {userIds.map((u) => (
              <SelectItem key={u} value={u}>
                {u === "all" ? "All users" : u}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="glass-card rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-sm text-muted-foreground text-center">Loading…</p>
        ) : (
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
              {filtered.map((entry) => {
                const cat = categoryForAction(entry.action);
                return (
                  <TableRow key={entry.id} className="border-border">
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—"}
                    </TableCell>
                    <TableCell className="text-sm font-medium">{entry.userId || "—"}</TableCell>
                    <TableCell className="text-sm">{entry.action}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="secondary" className={`text-xs ${categoryColors[cat] || categoryColors.Other}`}>
                        {cat}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground max-w-xs truncate">
                      {entry.detail || "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
