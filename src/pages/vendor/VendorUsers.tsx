import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Search, Shield, UserCog, Edit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const MODULES = ["Dashboard", "Events", "Orders", "Attendees", "Check-in", "PR", "Analytics", "Finance", "Settings", "Audit Log"];
type AccessLevel = "none" | "view" | "edit";

interface SubUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: Record<string, AccessLevel>;
  lastLogin: string;
}

const mockUsers: SubUser[] = [
  {
    id: "root",
    name: "Root Admin",
    email: "admin@tazaker.co",
    role: "Owner",
    permissions: Object.fromEntries(MODULES.map(m => [m, "edit" as AccessLevel])),
    lastLogin: "2025-01-28 09:15",
  },
  {
    id: "2",
    name: "Sara Marketing",
    email: "sara@tazaker.co",
    role: "Team",
    permissions: { Dashboard: "view", Events: "view", Orders: "none", Attendees: "none", "Check-in": "none", PR: "edit", Analytics: "view", Finance: "none", Settings: "none", "Audit Log": "none" },
    lastLogin: "2025-01-27 14:30",
  },
  {
    id: "3",
    name: "Ahmed Ops",
    email: "ahmed@tazaker.co",
    role: "Team",
    permissions: { Dashboard: "view", Events: "edit", Orders: "view", Attendees: "edit", "Check-in": "edit", PR: "none", Analytics: "none", Finance: "none", Settings: "none", "Audit Log": "none" },
    lastLogin: "2025-01-28 11:00",
  },
];

const accessColors: Record<AccessLevel, string> = {
  none: "bg-muted text-muted-foreground",
  view: "bg-amber-100 text-amber-700",
  edit: "bg-success/10 text-success",
};

export default function VendorUsers() {
  const [users] = useState(mockUsers);
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Users & Permissions</h1>
          <p className="text-muted-foreground">Manage team members and their access levels</p>
        </div>
        <Button className="bg-primary hover:bg-primary/90"><Plus className="h-4 w-4 mr-2" /> Add User</Button>
      </div>

      {/* IAM Info */}
      <div className="glass-card rounded-xl p-5 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10"><Shield className="h-5 w-5 text-primary" /></div>
        <div>
          <h3 className="font-semibold text-sm">IAM-Style Permissions</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Each user gets <strong>No Access</strong>, <strong>View</strong>, or <strong>Edit</strong> per module.
            Permissions apply immediately upon refresh. Unauthorized access shows an "Access Denied" screen.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="glass-card rounded-xl p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
      </div>

      {/* Users */}
      <div className="space-y-4">
        {filtered.map(user => (
          <div key={user.id} className="glass-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold">
                  {user.name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{user.name}</p>
                    <Badge variant="secondary" className={user.role === "Owner" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}>{user.role}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{user.email} · Last login: {user.lastLogin}</p>
                </div>
              </div>
              {user.role !== "Owner" && (
                <Button variant="outline" size="sm"><Edit className="h-3 w-3 mr-1" /> Edit</Button>
              )}
            </div>
            {/* Permissions Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {MODULES.map(mod => (
                <div key={mod} className="flex items-center justify-between p-2 rounded-lg bg-secondary/50">
                  <span className="text-xs font-medium truncate">{mod}</span>
                  <Badge variant="secondary" className={`text-[10px] ${accessColors[user.permissions[mod] || "none"]}`}>
                    {user.permissions[mod] || "none"}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
