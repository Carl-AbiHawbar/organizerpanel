import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Shield, Edit, Trash2, MoreHorizontal, Users as UsersIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useOrganizerData } from "@/hooks/useOrganizerData";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import {
  PageHeader,
  SearchInput,
  EmptyState,
  ErrorState,
  RefreshControl,
  CollapsibleSection,
  CopyButton,
} from "@/components/vendor/VendorKit";
import { fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  createOrganizerTeamMember,
  deleteOrganizerTeamMember,
  fetchOrganizerTeam,
  patchOrganizerTeamMember,
  type PermissionLevel,
  type TeamMember,
} from "@/services/organizerApi";

// Canonical lower-case module keys (what the backend + access gate use) with display labels.
const MODULES: [string, string][] = [
  ["dashboard", "Dashboard"],
  ["events", "Events"],
  ["orders", "Orders"],
  ["attendees", "Attendees"],
  ["checkin", "Check-in"],
  ["pr", "PR"],
  ["analytics", "Analytics"],
  ["finance", "Finance"],
  ["users", "Users"],
  ["settings", "Settings"],
  ["audit", "Audit Log"],
];

const accessColors: Record<PermissionLevel, string> = {
  none: "bg-muted text-muted-foreground",
  view: "bg-amber-100 text-amber-700",
  edit: "bg-success/10 text-success",
};

/** Build a full permission map: every module at `base`, with explicit overrides. */
const fillPerms = (
  base: PermissionLevel,
  overrides: Partial<Record<string, PermissionLevel>> = {}
): Record<string, PermissionLevel> =>
  Object.fromEntries(MODULES.map(([k]) => [k, overrides[k] ?? base])) as Record<string, PermissionLevel>;

const defaultPerms = (): Record<string, PermissionLevel> => fillPerms("view");

/**
 * Role presets — purely client-side sugar that fills the grid before the same
 * createOrganizerTeamMember/patchOrganizerTeamMember call. Always still editable.
 */
const TEMPLATES: { key: string; label: string; perms: Record<string, PermissionLevel> }[] = [
  { key: "door", label: "Door staff", perms: fillPerms("none", { checkin: "edit", attendees: "view" }) },
  { key: "boxoffice", label: "Box office", perms: fillPerms("none", { orders: "edit", attendees: "edit", events: "view" }) },
  { key: "marketing", label: "Marketing/PR", perms: fillPerms("none", { pr: "edit", events: "view", analytics: "view" }) },
  { key: "finance", label: "Finance", perms: fillPerms("none", { finance: "edit", analytics: "view", orders: "view" }) },
  { key: "manager", label: "Manager", perms: fillPerms("view", { events: "edit", orders: "edit", checkin: "edit" }) },
  { key: "full", label: "Full access", perms: fillPerms("edit") },
  { key: "viewonly", label: "View only", perms: fillPerms("view") },
];

const permsMatch = (a: Record<string, PermissionLevel>, b: Record<string, PermissionLevel>) =>
  MODULES.every(([k]) => (a[k] || "none") === (b[k] || "none"));

/** Template chips + "Set all" row + per-module grid. Used by both add & edit dialogs. */
function PermissionEditor({
  value,
  onChange,
}: {
  value: Record<string, PermissionLevel>;
  onChange: (next: Record<string, PermissionLevel>) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-[#6E6E54] mb-1.5">Quick templates</p>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map((t) => {
            const active = permsMatch(value, t.perms);
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...t.perms })}
                className={cn(
                  "inline-flex items-center rounded-full border px-3 min-h-[2.25rem] text-xs transition-colors",
                  active
                    ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC] font-medium"
                    : "border-[#E8E8C4]/12 bg-black/25 text-[#9C9C78] hover:text-[#E8E8C4] active:bg-[#F6F6D6]/5"
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-secondary/50 border border-[#E8E8C4]/[0.06]">
        <span className="text-xs font-medium text-[#C9C9A4]">Set all modules</span>
        <div className="flex gap-1.5">
          {(["none", "view", "edit"] as PermissionLevel[]).map((lvl) => (
            <Button
              key={lvl}
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs capitalize border-[#E8E8C4]/25"
              onClick={() => onChange(fillPerms(lvl))}
            >
              {lvl === "none" ? "None" : lvl === "view" ? "View" : "Edit"}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
        {MODULES.map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-secondary/50">
            <span className="text-xs font-medium">{label}</span>
            <Select
              value={value[key] || "none"}
              onValueChange={(v) => onChange({ ...value, [key]: v as PermissionLevel })}
            >
              <SelectTrigger className="h-8 w-24 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="view">View</SelectItem>
                <SelectItem value="edit">Edit</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function VendorUsers() {
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const { me } = useOrganizer();
  const isRoot = Boolean(me?.user.isRoot);

  const {
    data,
    loading,
    refreshing,
    error,
    refresh,
    lastUpdated,
  } = useOrganizerData<TeamMember[]>(() => fetchOrganizerTeam(), []);
  const users = useMemo(() => data ?? [], [data]);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addBusy, setAddBusy] = useState(false);
  const [addForm, setAddForm] = useState({ email: "", password: "", displayName: "" });
  const [addPerms, setAddPerms] = useState<Record<string, PermissionLevel>>(defaultPerms());

  // Edit dialog
  const [editUser, setEditUser] = useState<TeamMember | null>(null);
  const [editPerms, setEditPerms] = useState<Record<string, PermissionLevel>>({});
  const [editBusy, setEditBusy] = useState(false);

  // Remove confirm
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, search]);

  const handleAdd = async () => {
    if (!addForm.email || !addForm.password) {
      toast({ title: "Email and password are required", variant: "destructive" });
      return;
    }
    if (addForm.password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setAddBusy(true);
    try {
      await createOrganizerTeamMember({
        email: addForm.email,
        password: addForm.password,
        displayName: addForm.displayName || undefined,
        permissions: addPerms,
      });
      setAddOpen(false);
      setAddForm({ email: "", password: "", displayName: "" });
      setAddPerms(defaultPerms());
      toast({ title: "Team member added" });
      void refresh();
    } catch (e) {
      toast({ title: "Could not add user", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setAddBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    setEditBusy(true);
    try {
      await patchOrganizerTeamMember(editUser.id, editPerms as Record<string, PermissionLevel>);
      setEditUser(null);
      toast({ title: "Permissions updated" });
      void refresh();
    } catch (e) {
      toast({ title: "Could not update permissions", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setEditBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await deleteOrganizerTeamMember(removeTarget.id);
      toast({ title: "Team member removed", description: removeTarget.email });
      setRemoveTarget(null);
      void refresh();
    } catch (e) {
      toast({ title: "Could not remove user", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setRemoving(false);
    }
  };

  const permItems = (user: TeamMember) =>
    MODULES.map(([key, label]) => {
      const lvl: PermissionLevel = user.isRoot ? "edit" : user.permissions[key] || "none";
      return (
        <div key={key} className="flex items-center justify-between gap-1 p-2 rounded-lg bg-secondary/50 min-w-0">
          <span className="text-xs font-medium truncate">{label}</span>
          <Badge variant="secondary" className={`text-[10px] shrink-0 ${accessColors[lvl]}`}>
            {lvl}
          </Badge>
        </div>
      );
    });

  const accessSummary = (user: TeamMember) => {
    if (user.isRoot) return "Full access";
    const editCount = MODULES.filter(([k]) => (user.permissions[k] || "none") === "edit").length;
    const viewCount = MODULES.filter(([k]) => (user.permissions[k] || "none") === "view").length;
    if (editCount === 0 && viewCount === 0) return "No access";
    return [editCount > 0 ? `${editCount} edit` : null, viewCount > 0 ? `${viewCount} view` : null]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Users & Permissions"
        subtitle="Manage team members and their access levels"
        actions={
          <>
            <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} lastUpdated={lastUpdated} />
            {isRoot && (
              <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4 mr-2" /> Add User
              </Button>
            )}
          </>
        }
      />

      {/* IAM Info */}
      <div className="glass-card rounded-xl p-5 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10"><Shield className="h-5 w-5 text-primary" /></div>
        <div>
          <h3 className="font-semibold text-sm">IAM-Style Permissions</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Each user gets <strong>No Access</strong>, <strong>View</strong>, or <strong>Edit</strong> per module.
            Permissions apply immediately upon refresh. Unauthorized access shows an "Access Denied" screen.
            The owner account always has full access.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="glass-card rounded-xl p-4 space-y-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search users..." />
        {!loading && !error && (
          <p className="text-xs text-[#6E6E54] tabular-nums">
            {search.trim()
              ? `Showing ${filtered.length} of ${users.length}`
              : `${users.length} team ${users.length === 1 ? "member" : "members"}`}
          </p>
        )}
      </div>

      {/* Users */}
      {loading ? (
        <div className="space-y-4" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass-card rounded-xl p-5 space-y-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F6F6D6]/10" />
                <div className="space-y-2">
                  <div className="h-4 w-36 rounded bg-[#F6F6D6]/10" />
                  <div className="h-3 w-52 rounded bg-[#F6F6D6]/10" />
                </div>
              </div>
              <div className="h-10 rounded-lg bg-[#F6F6D6]/5" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="glass-card rounded-xl">
          <ErrorState message={error} onRetry={() => void refresh()} />
        </div>
      ) : users.length === 0 ? (
        <div className="glass-card rounded-xl">
          <EmptyState
            icon={UsersIcon}
            title="No team members yet"
            hint="Invite teammates and control exactly what each person can see or change."
            action={
              isRoot ? (
                <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" /> Add User
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-xl">
          <EmptyState
            icon={UsersIcon}
            title="No users match your search"
            hint={`Nothing matched "${search.trim()}".`}
            action={
              <Button variant="outline" className="h-11 sm:h-10" onClick={() => setSearch("")}>
                Clear search
              </Button>
            }
          />
        </div>
      ) : (
        <div className={cn("space-y-4 transition-opacity", refreshing && "opacity-60")}>
          {filtered.map((user) => (
            <div key={user.id} className="glass-card rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold shrink-0">
                    {(user.displayName || user.email).charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{user.displayName}</p>
                      <Badge variant="secondary" className={user.isRoot ? "bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40" : "bg-muted text-muted-foreground"}>
                        {user.isRoot ? "Owner" : "Team"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-0.5 min-w-0">
                      <p className="text-xs text-muted-foreground truncate">
                        {user.email}
                        <span title={user.lastLogin ? new Date(user.lastLogin).toLocaleString() : undefined}>
                          {" "}· Last login: {user.lastLogin ? fmtTimeAgo(user.lastLogin) : "Never"}
                        </span>
                      </p>
                      <CopyButton
                        text={user.email}
                        label={`Copy email for ${user.displayName || user.email}`}
                        toastTitle="Email copied"
                        className="h-8 w-8 shrink-0"
                      />
                    </div>
                  </div>
                </div>
                {isRoot && !user.isRoot && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-11 w-11 sm:h-9 sm:w-9 shrink-0" aria-label={`Actions for ${user.displayName}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditUser(user);
                          setEditPerms({ ...fillPerms("none"), ...user.permissions });
                        }}
                      >
                        <Edit className="h-4 w-4 mr-2" /> Edit permissions
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setRemoveTarget(user)}>
                        <Trash2 className="h-4 w-4 mr-2" /> Remove from team
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              {/* Permissions: visible grid on desktop, disclosure on phones */}
              <div className="hidden md:grid grid-cols-3 lg:grid-cols-5 gap-2">{permItems(user)}</div>
              <div className="md:hidden">
                <CollapsibleSection
                  title="Access details"
                  badge={
                    <Badge variant="secondary" className="text-[10px] bg-[#F6F6D6]/10 text-[#9C9C78]">
                      {accessSummary(user)}
                    </Badge>
                  }
                >
                  <div className="grid grid-cols-2 gap-2">{permItems(user)}</div>
                </CollapsibleSection>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add user dialog */}
      <ResponsiveModal
        open={addOpen}
        onOpenChange={(open) => {
          if (!open && addBusy) return;
          setAddOpen(open);
        }}
        title="Add team member"
        description="They sign in with these credentials. Set per-module access below."
        className="sm:max-w-lg"
        dismissible={!addBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10 border-[#E8E8C4]/25" disabled={addBusy} onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={addBusy} onClick={() => void handleAdd()}>
              {addBusy ? "Adding…" : "Add user"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="add-email">Email *</Label>
              <Input id="add-email" type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="add-name">Display name</Label>
              <Input id="add-name" value={addForm.displayName} onChange={(e) => setAddForm({ ...addForm, displayName: e.target.value })} />
            </div>
          </div>
          <div>
            <Label htmlFor="add-pass">Password * (min 6 characters)</Label>
            <Input id="add-pass" type="password" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} />
          </div>
          <div>
            <Label>Permissions</Label>
            <div className="mt-1.5">
              <PermissionEditor value={addPerms} onChange={setAddPerms} />
            </div>
          </div>
        </div>
      </ResponsiveModal>

      {/* Edit permissions dialog */}
      <ResponsiveModal
        open={Boolean(editUser)}
        onOpenChange={(open) => {
          if (!open && editBusy) return;
          if (!open) setEditUser(null);
        }}
        title={`Edit permissions — ${editUser?.displayName ?? ""}`}
        description="Changes apply on their next page load."
        className="sm:max-w-lg"
        dismissible={!editBusy}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10 border-[#E8E8C4]/25" disabled={editBusy} onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={editBusy} onClick={() => void handleSaveEdit()}>
              {editBusy ? "Saving…" : "Save permissions"}
            </Button>
          </>
        }
      >
        <PermissionEditor value={editPerms} onChange={setEditPerms} />
      </ResponsiveModal>

      {/* Remove member confirmation */}
      <ResponsiveConfirm
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open && !removing) setRemoveTarget(null);
        }}
        title={`Remove ${removeTarget?.displayName || "this member"} from the team?`}
        description={removeTarget ? `${removeTarget.email} loses access to this panel immediately. This cannot be undone.` : undefined}
        confirmLabel="Remove member"
        busyLabel="Removing…"
        destructive
        busy={removing}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
