import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ScrollText, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchOrganizerAudit, type AuditEntry } from "@/services/organizerApi";
import {
  PageHeader,
  SearchInput,
  FilterChips,
  RefreshControl,
  EmptyState,
  ErrorState,
  CollapsibleSection,
} from "@/components/vendor/VendorKit";
import { fmtDate, fmtNumber, fmtTime, fmtTimeAgo } from "@/lib/format";
import { downloadXlsx } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import { useOrganizer } from "@/contexts/OrganizerContext";
import CheckinInsights from "@/components/vendor/CheckinInsights";
import { analyzeCheckins, type CheckinAuditRow } from "@/lib/checkinAudit";

const categoryColors: Record<string, string> = {
  Auth: "bg-primary/10 text-primary",
  Events: "bg-success/10 text-success",
  Orders: "bg-destructive/10 text-destructive",
  "Check-in": "bg-amber-100 text-amber-700",
  PR: "bg-accent/10 text-accent",
  Analytics: "bg-primary/10 text-primary",
  Finance: "bg-success/10 text-success",
  Team: "bg-primary/10 text-primary",
  Settings: "bg-muted text-muted-foreground",
  Other: "bg-muted text-muted-foreground",
};

const CATEGORY_ORDER = [
  "Auth", "Events", "Orders", "Check-in", "PR", "Analytics", "Finance", "Team", "Settings", "Other",
];

function categoryForAction(action: string): string {
  if (/^(login|logout|signup|password_change|2fa_|backup_codes_|sessions?_|email_change|account_delete)/.test(action)) return "Auth";
  if (/^(event_|publish_|venue_|media_|seatmap_)/.test(action)) return "Events";
  if (/^(refund_|installment_)/.test(action)) return "Orders";
  if (/^(checkin|scanner_)/.test(action)) return "Check-in";
  if (/^pr_/.test(action)) return "PR";
  if (/^report_/.test(action)) return "Analytics";
  if (/^(withdrawal_|payout_)/.test(action)) return "Finance";
  if (/^(team_|permission_)/.test(action)) return "Team";
  if (/^(settings_|notifications_|org_|account_|logo_)/.test(action)) return "Settings";
  return "Other";
}

/* ---------- AWS CloudTrail-style descriptions: who did what to which resource ---------- */

type Detail = Record<string, unknown>;

function parseDetail(raw: string | null): Detail {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Detail) : {};
  } catch {
    return {};
  }
}

const str = (v: unknown) => (v == null ? "" : String(v));
const shortId = (v: unknown) => {
  const s = str(v);
  return s.length > 10 ? `${s.slice(0, 8)}…` : s;
};
/** Quoted display name with a fallback (usually a shortened id) for legacy rows. */
const quoted = (v: unknown, fallback = "") => (str(v) ? `“${str(v)}”` : fallback);
const onOff = (v: unknown) => (v ? "on" : "off");

function formatBytes(v: unknown): string {
  const n = Number(v) || 0;
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

function describeAudit(action: string, d: Detail): string {
  const ev = quoted(d.title, shortId(d.id) || "event");
  switch (action) {
    case "login":
      return `Signed in${d.via === "auto" ? " (auto session)" : d.via === "signup_existing_email" ? " (via signup form)" : d.via === "2fa" ? " (two-factor verified)" : d.via === "2fa_backup" ? " (recovery code)" : ""}${d.email ? ` as ${d.email}` : ""}`;
    case "login_2fa_challenge":
      return `Password accepted — sent a two-factor ${d.method === "email" ? "code by email" : "prompt"}${d.email ? ` for ${d.email}` : ""}`;
    case "login_failed":
      return `Failed sign-in attempt${d.email ? ` for ${d.email}` : ""} — ${d.reason === "2fa_code" ? "wrong two-factor code" : "wrong password"}`;
    case "logout":
      return "Signed out";
    case "signup":
      return `Created account${d.email ? ` ${d.email}` : ""}${d.orgName ? ` and organization ${quoted(d.orgName)}` : ""}`;
    case "org_create":
      return `Organization ${quoted(d.name, "workspace")} was created${d.via === "auto" ? " (default workspace)" : ""}`;
    case "event_create":
      return `Created event ${ev}`;
    case "event_update":
      return d.to
        ? `Updated event ${ev} — status ${str(d.from) || "?"} → ${str(d.to)}${d.forced ? " (forced)" : ""}`
        : `Updated event ${ev}`;
    case "event_delete":
      return `Deleted event ${ev}${d.forced ? " (force-deleted with paid orders)" : ""}`;
    case "event_duplicate":
      return `Duplicated event ${quoted(d.fromTitle, shortId(d.from))} as ${quoted(d.title, shortId(d.to))}`;
    case "event_linked_edition":
      return `Created linked edition ${quoted(d.title, shortId(d.to))} of ${quoted(d.fromTitle, shortId(d.from))}`;
    case "publish_submit":
      return `Submitted event ${ev} for approval`;
    case "event_unpublish":
      return `Unpublished event ${ev} — removed from the public site`;
    case "event_archive":
      return `Archived event ${ev}`;
    case "event_approved":
      return `Approved event ${ev} — now live on the public site`;
    case "event_rejected":
      return `Rejected event ${ev}${d.note ? ` — “${str(d.note)}”` : ""}`;
    case "event_view":
      return `Viewed event ${ev}`;
    case "venue_create":
      return `Added venue ${quoted(d.name)}`;
    case "venue_update":
      return `Updated venue ${quoted(d.name)}`;
    case "venue_delete":
      return `Removed venue ${quoted(d.name)}`;
    case "media_upload":
      return `Uploaded image ${str(d.name)}${d.bytes ? ` (${formatBytes(d.bytes)})` : ""}`;
    case "seatmap_generate":
      return `Generated a seat map with AI${d.edit ? " (edited an existing layout)" : ""}`;
    case "account_export":
      return `Exported ${d.scope === "organization" ? "the full organization dataset" : "personal account data"}`;
    case "refund_approved":
      return `Approved refund${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}${d.amount != null ? ` ($${str(d.amount)})` : ""}`;
    case "refund_denied":
      return `Denied refund request${d.buyer ? ` from ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}`;
    case "installment_plan_create":
      return `Started an installment plan${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.type ? ` — ${str(d.qty) || 1} × ${str(d.type)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}${d.total != null ? ` ($${str(d.total)}, $${str(d.deposit)} deposit)` : ""}`;
    case "installment_payment_record":
      return `Recorded an installment payment${d.buyer ? ` from ${str(d.buyer)}` : ""}${d.amount != null ? ` ($${str(d.amount)}${d.method ? ` ${str(d.method)}` : ""})` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}${d.completed ? " — plan fully paid" : ""}`;
    case "installment_due_extend":
      return `Extended installment due dates${d.days != null ? ` by ${str(d.days)} day(s)` : ""}${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}`;
    case "installment_plan_cancel":
      return `Cancelled an installment plan${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""} — spot released${d.reason ? ` (“${str(d.reason)}”)` : ""}`;
    case "installment_plan_default":
      return `Installment plan ${d.auto ? "auto-defaulted" : "marked defaulted"}${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""} — spot released for resale${d.paid != null && d.total != null ? ` ($${str(d.paid)} of $${str(d.total)} collected)` : ""}`;
    case "installment_resale_record":
      return `Recorded resale of ${str(d.resold) || 0} released spot(s)${d.type ? ` × ${str(d.type)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}${d.price != null ? ` at $${str(d.price)} each` : ""}`;
    case "checkin":
      return `Checked in ${str(d.buyer) || "an attendee"}${d.qty ? ` (×${str(d.qty)})` : ""}${d.event ? ` for ${quoted(d.event)}` : ""}${d.source ? ` via ${str(d.source)}` : ""}${d.scannerId ? ` (gate ${shortId(d.scannerId)})` : ""}`;
    case "checkin_undo":
      return `Reversed a check-in${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` on ${quoted(d.event)}` : ""}`;
    case "checkin_denied":
      return `Denied entry${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` at ${quoted(d.event)}` : ""}${d.reason ? ` — order is ${str(d.reason)}` : ""}`;
    case "checkin_duplicate":
      return `Duplicate ticket scan${d.buyer ? ` for ${str(d.buyer)}` : ""}${d.event ? ` at ${quoted(d.event)}` : ""} — already checked in`;
    case "scanner_create":
      return `Added scanner ${quoted(d.name)}`;
    case "scanner_delete":
      return `Removed scanner ${quoted(d.name, shortId(d.id))}`;
    case "pr_account_create":
      return `Created PR account ${quoted(d.name)}`;
    case "pr_account_update":
      return `Set PR account ${quoted(d.name, shortId(d.id))} to ${str(d.status) || "updated"}`;
    case "pr_account_delete":
      return `Deleted PR account ${quoted(d.name, shortId(d.id))}${Number(d.releasedEvents) ? ` — released holds on ${str(d.releasedEvents)} event(s)` : ""}`;
    case "pr_link_create":
      return `Created PR link ${str(d.code) || shortId(d.id)}${d.name ? ` ${quoted(d.name)}` : ""}${d.via === "allocation" ? " (auto-created with an allocation)" : ""}`;
    case "pr_link_update":
      return `${d.active ? "Activated" : "Deactivated"} PR link ${str(d.code) || shortId(d.id)}${d.name ? ` ${quoted(d.name)}` : ""}`;
    case "pr_link_delete":
      return `Deleted PR link ${str(d.code) || shortId(d.id)}${d.name ? ` ${quoted(d.name)}` : ""}`;
    case "pr_allocation_create":
      return `Allocated ${str(d.qty)} × ${str(d.type) || "tickets"}${d.event ? ` on ${quoted(d.event)}` : ""}${d.account ? ` to ${str(d.account)}` : ""}`;
    case "pr_allocation_update":
      return `Updated allocation${d.type ? ` of ${str(d.qty)} × ${str(d.type)}` : ""}${d.status ? ` — ${str(d.status)}` : ""}${d.sold != null ? ` (${str(d.sold)} sold)` : ""}`;
    case "pr_allocation_delete":
      return `Deleted allocation${d.qty ? ` of ${str(d.qty)}` : ""}${d.type ? ` × ${str(d.type)}` : ""} — hold released to public sale`;
    case "report_create":
      return `Created scheduled report ${quoted(d.name)}`;
    case "report_delete":
      return `Deleted scheduled report ${quoted(d.name, shortId(d.id))}`;
    case "withdrawal_request":
      return `Requested a withdrawal${d.amount != null ? ` of $${str(d.amount)}` : ""}${d.destination ? ` to ${str(d.destination)}` : ""}`;
    case "withdrawal_update":
      return `Withdrawal marked as ${str(d.status) || "updated"}${d.amount != null ? ` ($${str(d.amount)})` : ""}`;
    case "payout_destination_create":
      return `Added payout destination${d.type ? ` — ${str(d.type)}` : ""}${d.details ? ` ${str(d.details)}` : ""}`;
    case "payout_destination_update":
      return `Updated payout destination${d.type ? ` — ${str(d.type)}` : ""}${d.details ? ` ${str(d.details)}` : ""}`;
    case "payout_destination_delete":
      return `Removed payout destination${d.type ? ` — ${str(d.type)}` : ""}${d.details ? ` ${str(d.details)}` : ""}`;
    case "team_user_create": {
      const mods = d.permissions && typeof d.permissions === "object" ? Object.keys(d.permissions as Detail) : [];
      return `Added team member ${str(d.email) || shortId(d.id)}${mods.length ? ` with access to ${mods.join(", ")}` : ""}`;
    }
    case "permission_update": {
      const changed = d.changed && typeof d.changed === "object" ? Object.entries(d.changed as Detail) : [];
      const who = str(d.email) || shortId(d.userId);
      if (!changed.length) return `Changed permissions for ${who}`;
      const shown = changed.slice(0, 3).map(([m, c]) => `${m}: ${str(c)}`).join(", ");
      const more = changed.length > 3 ? ` and ${changed.length - 3} more` : "";
      return `Changed permissions for ${who} — ${shown}${more}`;
    }
    case "team_user_delete":
      return `Removed team member ${str(d.email) || shortId(d.id)}`;
    case "settings_update": {
      const changed = Array.isArray(d.changed) ? (d.changed as unknown[]).map(str) : [];
      if (d.from) {
        const rest = changed.filter((c) => c !== "name");
        return `Renamed organization ${quoted(d.from)} to ${quoted(d.organizationName)}${rest.length ? ` and updated ${rest.join(", ")}` : ""}`;
      }
      return `Updated organization settings${changed.length ? ` — ${changed.join(", ")}` : ""}`;
    }
    case "notifications_update":
      return `Updated notification preferences — order emails ${onOff(d.emailOrders)}, order SMS ${onOff(d.smsOrders)}, marketing ${onOff(d.emailMarketing)}`;
    case "password_change":
      return "Changed account password";
    case "2fa_enabled":
      return d.method === "email"
        ? `Enabled two-factor authentication — email${d.email ? ` to ${str(d.email)}` : ""}`
        : d.method === "totp"
          ? "Enabled two-factor authentication — authenticator app"
          : "Enabled two-factor authentication";
    case "2fa_disabled":
      return "Disabled two-factor authentication";
    case "2fa_backup_used":
      return `Signed in with a recovery code${d.remaining != null ? ` — ${str(d.remaining)} left` : ""}`;
    case "backup_codes_regenerate":
      return `Regenerated two-factor recovery codes${d.count != null ? ` (${str(d.count)} new)` : ""}`;
    case "account_update":
      return `Updated display name${d.displayName ? ` to ${quoted(d.displayName)}` : ""}`;
    case "logo_update":
      return "Updated organization logo";
    case "logo_remove":
      return "Removed organization logo";
    case "email_change":
      return `Changed account email${d.from ? ` from ${str(d.from)}` : ""}${d.to ? ` to ${str(d.to)}` : ""}`;
    case "session_revoke":
      return d.current ? "Signed out of the current session" : "Revoked a sign-in session on another device";
    case "sessions_revoke_others": {
      const n = Number(d.revoked) || 0;
      return `Revoked ${n || "all"} other active sign-in session${n !== 1 ? "s" : ""}`;
    }
    case "account_delete":
      return d.scope === "organization"
        ? `Deleted the organization ${quoted(d.org, "workspace")}`
        : `Deleted own account${d.email ? ` (${str(d.email)})` : ""}`;
    default: {
      // Unknown action: humanize the code and append compact detail pairs.
      const label = action.replace(/_/g, " ");
      const capped = `${(label[0] || "").toUpperCase()}${label.slice(1)}`;
      const pairs = Object.entries(d).slice(0, 3).map(([k, v]) => `${k}: ${str(v)}`).join(", ");
      return pairs ? `${capped} (${pairs})` : capped;
    }
  }
}

/* ---------- Derived row shape: description/category computed once per load ---------- */

interface DecoratedEntry {
  entry: AuditEntry;
  category: string;
  description: string;
  /** Valid timestamp or null (legacy rows). */
  date: Date | null;
  /** Parsed detail JSON, reused by the check-in analysis (avoids a second parse). */
  parsed: Detail;
  /** Lowercased haystack for the search box. */
  blob: string;
}

function decorate(entry: AuditEntry): DecoratedEntry {
  const detail = parseDetail(entry.detail);
  const description = describeAudit(entry.action, detail);
  const category = categoryForAction(entry.action);
  const ts = entry.createdAt ? new Date(entry.createdAt) : null;
  const date = ts && !Number.isNaN(ts.getTime()) ? ts : null;
  return {
    entry,
    category,
    description,
    date,
    parsed: detail,
    blob: [entry.action, description, category, entry.detail || "", entry.userName || entry.userId || ""]
      .join(" ")
      .toLowerCase(),
  };
}

/** Today / Yesterday / "Jun 9, 2026" group label for date headers. */
function dayLabel(date: Date | null): string {
  if (!date) return "Earlier";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return fmtDate(date);
}

const PAGE_SIZE = 50;

const MODE_KEY = "audit-mode";
const initialMode = (): "all" | "checkin" => {
  try {
    return localStorage.getItem(MODE_KEY) === "checkin" ? "checkin" : "all";
  } catch {
    return "all";
  }
};

export default function VendorAuditLog() {
  const { toast } = useToast();
  const { me } = useOrganizer();
  const [search, setSearch] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [category, setCategory] = useState("all");
  // Check-in mode: a per-staff fraud view bolted onto the same page.
  const [mode, setMode] = useState<"all" | "checkin">(initialMode);
  const [actionFilter, setActionFilter] = useState("all");
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  // Accumulated across loads so filtering by one user keeps the rest selectable.
  const [userOptions, setUserOptions] = useState<Map<string, string>>(new Map());
  // Guards against an older request resolving after a newer one (filter races).
  const requestSeq = useRef(0);
  const hasLoaded = useRef(false);

  const load = useCallback(async (userId: string, isRefresh: boolean) => {
    const seq = ++requestSeq.current;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchOrganizerAudit(userId === "all" ? undefined : userId);
      if (seq !== requestSeq.current) return;
      hasLoaded.current = true;
      setRows(data);
      setError(null);
      setLastUpdated(new Date());
      setUserOptions((prev) => {
        const next = new Map(prev);
        data.forEach((r) => {
          if (r.userId) next.set(r.userId, r.userName || next.get(r.userId) || shortId(r.userId));
        });
        return next;
      });
    } catch (e) {
      if (seq !== requestSeq.current) return;
      const message = e instanceof Error ? e.message : "Failed to load audit log";
      if (!hasLoaded.current) setError(message);
      toast({ title: message, variant: "destructive" });
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [toast]);

  useEffect(() => {
    // After the first load, filter changes keep the table visible (dimmed) instead of blanking it.
    load(userFilter, hasLoaded.current);
  }, [userFilter, load]);

  // Reset pagination whenever the visible set changes shape.
  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [search, category, userFilter, mode, actionFilter, selectedStaff]);

  // Persist the mode so the owner lands back where they left off.
  useEffect(() => {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  const changeMode = (m: "all" | "checkin") => {
    setMode(m);
    if (m === "all") {
      setActionFilter("all");
      setSelectedStaff(null);
    }
  };

  // Compute descriptions/categories once per load; newest first for coherent date groups.
  const decorated = useMemo(() => {
    const out = rows.map(decorate);
    out.sort((a, b) => (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0));
    return out;
  }, [rows]);

  const searchFiltered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return decorated;
    return decorated.filter((d) => d.blob.includes(needle));
  }, [decorated, search]);

  // Chip counts reflect the current search + user scope so they stay truthful.
  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    searchFiltered.forEach((d) => counts.set(d.category, (counts.get(d.category) || 0) + 1));
    const opts = [{ value: "all", label: "All", count: searchFiltered.length }];
    CATEGORY_ORDER.forEach((cat) => {
      const count = counts.get(cat) || 0;
      if (count > 0 || category === cat) opts.push({ value: cat, label: cat, count });
    });
    return opts;
  }, [searchFiltered, category]);

  // In check-in mode the category is pinned to "Check-in"; the chips row is hidden.
  const effectiveCategory = mode === "checkin" ? "Check-in" : category;

  const filtered = useMemo(() => {
    let list =
      effectiveCategory === "all" ? searchFiltered : searchFiltered.filter((d) => d.category === effectiveCategory);
    if (mode === "checkin") {
      if (actionFilter !== "all") list = list.filter((d) => d.entry.action === actionFilter);
      if (selectedStaff) list = list.filter((d) => d.entry.userId === selectedStaff);
    }
    return list;
  }, [searchFiltered, effectiveCategory, mode, actionFilter, selectedStaff]);

  const visible = useMemo(() => filtered.slice(0, shown), [filtered, shown]);

  // Check-in analysis spans every staffer in the search scope, ignoring the drill-down filters
  // (so the scoreboard stays a full team comparison even while you read one person's rows).
  const checkinRows = useMemo<CheckinAuditRow[]>(
    () =>
      searchFiltered
        .filter((d) => d.category === "Check-in")
        .map((d) => ({
          id: d.entry.id,
          userId: d.entry.userId,
          userName: d.entry.userName ?? null,
          action: d.entry.action,
          date: d.date,
          detail: d.parsed,
        })),
    [searchFiltered]
  );
  const checkinAnalysis = useMemo(() => analyzeCheckins(checkinRows, me?.user.id ?? null), [checkinRows, me]);

  // Date group headers (Today / Yesterday / older) over the paginated slice.
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: DecoratedEntry[] }[] = [];
    visible.forEach((d) => {
      const key = d.date ? d.date.toDateString() : "unknown";
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(d);
      else out.push({ key, label: dayLabel(d.date), items: [d] });
    });
    return out;
  }, [visible]);

  const filtersActive =
    search.trim() !== "" ||
    category !== "all" ||
    (mode === "checkin" && (actionFilter !== "all" || selectedStaff !== null));

  const clearFilters = () => {
    setSearch("");
    setCategory("all");
    setActionFilter("all");
    setSelectedStaff(null);
  };

  const exportCsv = () => {
    const body = filtered.map((d) => [
      d.entry.createdAt || "",
      d.entry.userName || d.entry.userId || "System",
      d.category,
      d.entry.action,
      d.description,
      d.entry.detail || "",
    ]);
    downloadXlsx(`audit-log-${new Date().toISOString().slice(0, 10)}`, [
      ["Time", "User", "Category", "Action", "Description", "Detail"],
      ...body,
    ]);
    toast({ title: `Exported ${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}` });
  };

  const userLabel = (d: DecoratedEntry) =>
    d.entry.userName || (d.entry.userId ? shortId(d.entry.userId) : "System");

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="Audit Log"
        subtitle={
          mode === "checkin"
            ? "Check-ins by staff — spot who let whom in, and any abuse"
            : "Last 30 days of activity — who did what, across your whole team"
        }
        actions={
          <>
            <div className="flex rounded-lg border border-[#F6F6D6]/10 bg-[#F6F6D6]/5 p-0.5">
              {(["all", "checkin"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => changeMode(m)}
                  className={cn(
                    "px-3 h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap",
                    mode === m ? "bg-[#F6F6D6]/15 text-[#F6F6D6]" : "text-muted-foreground hover:text-[#F6F6D6]"
                  )}
                  aria-pressed={mode === m}
                >
                  {m === "all" ? "All activity" : "Check-ins"}
                </button>
              ))}
            </div>
            <RefreshControl
              refreshing={loading || refreshing}
              onRefresh={() => void load(userFilter, true)}
              lastUpdated={lastUpdated}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={loading || filtered.length === 0}
              className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
            >
              <Download className="h-4 w-4" />
              <span className="ml-1.5">Export ({fmtNumber(filtered.length)})</span>
            </Button>
          </>
        }
      />

      <CollapsibleSection
        title={
          <span className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-[#9C9C78]" /> What gets recorded
          </span>
        }
        storageKey="audit-about"
      >
        <p className="text-xs text-muted-foreground">
          Every action is recorded with the team member who performed it: sign-ins and sign-outs, event changes and
          publishing, check-ins and denied entries, PR accounts and allocations, refunds, payouts, team and permission
          changes, and settings. Retained for 30 days.
        </p>
      </CollapsibleSection>

      <div className="glass-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search activity..."
            className="flex-1"
          />
          <Select value={userFilter} onValueChange={setUserFilter}>
            <SelectTrigger className="w-full sm:w-56 h-11 sm:h-10" aria-label="Filter by user">
              <SelectValue placeholder="User" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All users</SelectItem>
              {[...userOptions.entries()].map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {mode === "all" ? (
          <FilterChips
            value={category}
            onChange={setCategory}
            options={categoryOptions}
            aria-label="Filter by category"
          />
        ) : null}
        {!loading && filtersActive ? (
          <p className="text-xs text-muted-foreground">
            Showing {fmtNumber(filtered.length)} of {fmtNumber(rows.length)} entries
          </p>
        ) : null}
      </div>

      {mode === "checkin" && !error && checkinRows.length > 0 ? (
        <CheckinInsights
          analysis={checkinAnalysis}
          rows={checkinRows}
          search={search}
          actionFilter={actionFilter}
          onActionFilter={setActionFilter}
          selectedStaff={selectedStaff}
          onSelectStaff={setSelectedStaff}
        />
      ) : null}

      <div className="glass-card rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3" aria-hidden>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-12 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
            ))}
          </div>
        ) : error && rows.length === 0 ? (
          <ErrorState message={error} onRetry={() => void load(userFilter, false)} />
        ) : filtered.length === 0 ? (
          rows.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title={userFilter === "all" ? "No activity recorded yet" : "No activity for this user"}
              hint={
                userFilter === "all"
                  ? "Actions your team performs in this panel will show up here within seconds."
                  : "This team member has no recorded actions in the last 30 days."
              }
              action={
                userFilter !== "all" ? (
                  <Button variant="outline" className="h-11 sm:h-10" onClick={() => setUserFilter("all")}>
                    Show all users
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <EmptyState
              icon={ScrollText}
              title="No activity matches your filters"
              hint="Try a different search term or category."
              action={
                <Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          )
        ) : (
          <>
            {/* Mobile: stacked cards under date headers */}
            <div className={`md:hidden p-3 space-y-4 ${refreshing ? "opacity-60" : ""}`}>
              {groups.map((group, gi) => (
                <div key={`${group.key}-${gi}`}>
                  <p className="px-1 mb-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
                    {group.label}
                  </p>
                  <div className="space-y-2">
                    {group.items.map((d) => (
                      <div
                        key={d.entry.id}
                        className="rounded-xl bg-black/20 border border-[#F6F6D6]/10 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="secondary"
                            className={`text-xs ${categoryColors[d.category] || categoryColors.Other}`}
                          >
                            {d.category}
                          </Badge>
                          <span
                            className="text-[11px] text-muted-foreground whitespace-nowrap"
                            title={d.date ? d.date.toLocaleString() : undefined}
                          >
                            {d.date ? fmtTimeAgo(d.date) : "—"}
                          </span>
                        </div>
                        <p className="text-sm leading-snug mt-2">{d.description}</p>
                        <div className="flex items-center justify-between gap-2 mt-1.5">
                          <span className="text-xs font-medium text-[#C9C9A4] truncate" title={d.entry.userId || undefined}>
                            {userLabel(d)}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground truncate">
                            {d.entry.action}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table with date group header rows */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead>Time</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Activity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className={refreshing ? "opacity-60" : undefined}>
                  {groups.map((group, gi) => (
                    <Fragment key={`${group.key}-${gi}`}>
                      <TableRow className="border-border bg-black/20 hover:bg-black/20">
                        <TableCell
                          colSpan={3}
                          className="py-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium"
                        >
                          {group.label}
                        </TableCell>
                      </TableRow>
                      {group.items.map((d) => (
                        <TableRow key={d.entry.id} className="border-border">
                          <TableCell
                            className="text-xs text-muted-foreground whitespace-nowrap align-top"
                            title={d.date ? d.date.toLocaleString() : undefined}
                          >
                            {d.date ? fmtTime(d.date) : "—"}
                          </TableCell>
                          <TableCell
                            className="text-sm font-medium align-top whitespace-nowrap"
                            title={d.entry.userId || undefined}
                          >
                            {userLabel(d)}
                          </TableCell>
                          <TableCell className="align-top" title={d.entry.detail || undefined}>
                            <div className="flex items-start gap-2 flex-wrap">
                              <Badge
                                variant="secondary"
                                className={`text-xs flex-shrink-0 mt-0.5 ${categoryColors[d.category] || categoryColors.Other}`}
                              >
                                {d.category}
                              </Badge>
                              <p className="text-sm leading-snug">{d.description}</p>
                            </div>
                            <p className="font-mono text-[11px] text-muted-foreground mt-1">{d.entry.action}</p>
                          </TableCell>
                        </TableRow>
                      ))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>

            {filtered.length > shown ? (
              <div className="p-3 border-t border-border flex justify-center">
                <Button
                  variant="outline"
                  className="h-11 w-full sm:w-auto"
                  onClick={() => setShown((s) => s + PAGE_SIZE)}
                >
                  Show more ({fmtNumber(filtered.length - shown)} remaining)
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
