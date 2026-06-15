import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { CollapsibleSection } from "@/components/vendor/VendorKit";
import { ShieldAlert, UserCheck, Undo2, Ban, Copy, X } from "lucide-react";
import { fmtNumber, fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CheckinAnalysis, CheckinAuditRow, StaffFlag, StaffStat } from "@/lib/checkinAudit";

/* ---------- shared bits ---------- */

function FlagBadge({ flag }: { flag: StaffFlag }) {
  const cls = flag.level === "red" ? "bg-destructive/10 text-destructive" : "bg-amber-100 text-amber-700";
  return (
    <Badge variant="secondary" className={cn("text-[10px] font-medium", cls)} title={flag.tip}>
      {flag.label}
    </Badge>
  );
}

function ManualBar({ s }: { s: StaffStat }) {
  const sourced = s.manualCount + s.scannerCount;
  if (!sourced) return <span className="text-[11px] text-muted-foreground">—</span>;
  const manualPct = Math.round((s.manualCount / sourced) * 100);
  return (
    <div className="space-y-1 min-w-[84px]" title={`${s.manualCount} by hand · ${s.scannerCount} scanned`}>
      <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden flex">
        <div className="h-full bg-amber-400/80" style={{ width: `${manualPct}%` }} />
        <div className="h-full bg-[#9C9C78]/50" style={{ width: `${100 - manualPct}%` }} />
      </div>
      <span className="text-[10px] text-muted-foreground">{manualPct}% by hand</span>
    </div>
  );
}

const fmtClock = (d: Date | null) => (d ? fmtTime(d) : "—");

/* ---------- reverse lookup ("who let THIS person in") ---------- */

function actionLine(r: CheckinAuditRow): { icon: typeof UserCheck; text: string; tone: string } {
  const who = r.userName || "Unknown staff";
  const src = String(r.detail.source || "");
  switch (r.action) {
    case "checkin":
      return { icon: UserCheck, text: `Admitted by ${who}${src ? ` (${src})` : ""}`, tone: "text-success" };
    case "checkin_undo":
      return { icon: Undo2, text: `Reversed by ${who}`, tone: "text-muted-foreground" };
    case "checkin_denied":
      return { icon: Ban, text: `Denied — ${String(r.detail.reason || "blocked")} — by ${who}`, tone: "text-destructive" };
    case "checkin_duplicate":
      return { icon: Copy, text: `Duplicate scan by ${who}`, tone: "text-amber-500" };
    default:
      return { icon: UserCheck, text: `${r.action} by ${who}`, tone: "text-muted-foreground" };
  }
}

function ReverseLookup({ rows }: { rows: CheckinAuditRow[] }) {
  const orders = useMemo(() => {
    const byOrder = new Map<string, CheckinAuditRow[]>();
    for (const r of rows) {
      const oid = String(r.detail.orderId || r.id);
      const bucket = byOrder.get(oid) || [];
      bucket.push(r);
      byOrder.set(oid, bucket);
    }
    return [...byOrder.entries()]
      .map(([oid, list]) => ({
        oid,
        list: list.slice().sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0)),
        last: Math.max(...list.map((r) => r.date?.getTime() || 0)),
      }))
      .sort((a, b) => b.last - a.last)
      .slice(0, 6);
  }, [rows]);

  if (!orders.length) return null;

  return (
    <div className="glass-card rounded-xl p-4 space-y-3">
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-medium">
        Who let them in {orders.length === 6 ? "(top 6 matches)" : ""}
      </p>
      <div className="space-y-2">
        {orders.map(({ oid, list }) => {
          const buyer = String(list[0].detail.buyer || "Guest");
          const event = String(list[0].detail.event || "");
          return (
            <div key={oid} className="rounded-xl bg-black/20 border border-[#F6F6D6]/10 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{buyer}</span>
                {event ? <span className="text-[11px] text-muted-foreground truncate">{event}</span> : null}
              </div>
              <div className="mt-2 space-y-1">
                {list.map((r) => {
                  const { icon: Icon, text, tone } = actionLine(r);
                  return (
                    <div key={r.id} className="flex items-center gap-2 text-xs">
                      <Icon className={cn("h-3.5 w-3.5 flex-shrink-0", tone)} />
                      <span className="text-muted-foreground whitespace-nowrap">{fmtClock(r.date)}</span>
                      <span className="truncate">{text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- pair lists (forced / re-used) ---------- */

function PairLists({ analysis }: { analysis: CheckinAnalysis }) {
  const { forcedEntries, reusedTickets } = analysis;
  return (
    <>
      {forcedEntries.length > 0 ? (
        <CollapsibleSection
          title={
            <span className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-4 w-4" /> Refused &amp; forced in ({forcedEntries.length})
            </span>
          }
          storageKey="audit-forced"
        >
          <div className="space-y-2">
            {forcedEntries.map((f, i) => (
              <div key={`${f.orderId}-${i}`} className="rounded-lg bg-black/20 border border-[#AA2C1F]/30 p-2.5 text-xs">
                <p className="leading-snug">
                  <span className="font-medium">{f.buyer || "A ticket"}</span> was{" "}
                  {f.blockedAction === "checkin_duplicate" ? "already used" : `denied (${f.reason})`} at{" "}
                  {fmtClock(f.blockedAt)}, then <span className="font-medium text-destructive">admitted by {f.admittedByName}</span>{" "}
                  at {fmtClock(f.admittedAt)}
                  {f.event ? <span className="text-muted-foreground"> · {f.event}</span> : null}
                </p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      ) : null}

      {reusedTickets.length > 0 ? (
        <CollapsibleSection
          title={
            <span className="flex items-center gap-2 text-amber-500">
              <Undo2 className="h-4 w-4" /> Re-used tickets ({reusedTickets.length})
            </span>
          }
          storageKey="audit-reused"
        >
          <div className="space-y-2">
            {reusedTickets.map((r, i) => (
              <div key={`${r.orderId}-${i}`} className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-2.5 text-xs">
                <p className="leading-snug">
                  <span className="font-medium">{r.buyer || "A ticket"}</span> — checked in, reversed by{" "}
                  {r.undoByName} at {fmtClock(r.undoAt)}, then re-admitted by{" "}
                  <span className="font-medium">{r.recheckByName}</span> at {fmtClock(r.recheckAt)}
                  {r.sameStaff ? <span className="text-amber-500"> · same staffer</span> : null}
                </p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      ) : null}
    </>
  );
}

/* ---------- scoreboard ---------- */

const HeadFlags = ({ s }: { s: StaffStat }) =>
  s.flags.length ? (
    <div className="flex flex-wrap gap-1 justify-end">
      {s.flags.map((f, i) => (
        <FlagBadge key={i} flag={f} />
      ))}
    </div>
  ) : (
    <span className="text-[11px] text-muted-foreground">Clean</span>
  );

interface Props {
  analysis: CheckinAnalysis;
  /** Search-scoped check-in rows, for the reverse lookup. */
  rows: CheckinAuditRow[];
  search: string;
  actionFilter: string;
  onActionFilter: (a: string) => void;
  selectedStaff: string | null;
  onSelectStaff: (id: string | null) => void;
}

export default function CheckinInsights({
  analysis,
  rows,
  search,
  actionFilter,
  onActionFilter,
  selectedStaff,
  onSelectStaff,
}: Props) {
  const { summary, staff } = analysis;
  const [showSelf, setShowSelf] = useState(false);

  const pills = [
    { key: "checkin", label: "Admitted", value: summary.admitted },
    { key: "checkin_undo", label: "Reversed", value: summary.reversed },
    { key: "checkin_denied", label: "Denied", value: summary.denied },
    { key: "checkin_duplicate", label: "Duplicates", value: summary.duplicates },
  ];

  const visibleStaff = staff.filter((s) => showSelf || !s.isSelf);
  const hasSelf = staff.some((s) => s.isSelf);

  const togglePill = (key: string) => onActionFilter(actionFilter === key ? "all" : key);

  return (
    <div className="space-y-4">
      {/* Summary band */}
      <div className="glass-card rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {pills.map((p) => {
            const active = actionFilter === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => togglePill(p.key)}
                className={cn(
                  "text-left rounded-xl border px-3 py-2.5 transition-colors",
                  active
                    ? "bg-[#F6F6D6]/12 border-[#F6F6D6]/30"
                    : "bg-[#F6F6D6]/5 border-[#F6F6D6]/10 hover:bg-[#F6F6D6]/10"
                )}
                aria-pressed={active}
              >
                <span className="block text-lg font-semibold tabular-nums">{fmtNumber(p.value)}</span>
                <span className="block text-[11px] text-muted-foreground">{p.label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {summary.flaggedCount > 0 ? (
            <span className="text-amber-500 font-medium">
              {summary.flaggedCount} staffer{summary.flaggedCount === 1 ? "" : "s"} flagged
            </span>
          ) : (
            <span className="text-success">No staff flagged</span>
          )}
          {summary.teamManualBaseline != null ? (
            <span>Team manual baseline: {Math.round(summary.teamManualBaseline * 100)}%</span>
          ) : null}
          {summary.unattributed > 0 ? <span>{summary.unattributed} system / unattributed</span> : null}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Counts cover the most recent 200 actions across the last 30 days — totals may be partial on a busy night.
        </p>
      </div>

      {search.trim() ? <ReverseLookup rows={rows} /> : null}

      {/* Per-staff scoreboard */}
      {staff.length > 0 ? (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-2 p-3 border-b border-border">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground font-medium">
              Check-ins by staff — worst first
            </p>
            {hasSelf ? (
              <button
                type="button"
                onClick={() => setShowSelf((v) => !v)}
                className="text-[11px] text-muted-foreground hover:text-[#F6F6D6]"
              >
                {showSelf ? "Hide my activity" : "Show my activity"}
              </button>
            ) : null}
          </div>

          {visibleStaff.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">
              Only your own check-ins so far — tap “Show my activity” to see them.
            </p>
          ) : null}

          {/* Desktop table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Staff</TableHead>
                  <TableHead className="text-right">Admitted</TableHead>
                  <TableHead>By hand</TableHead>
                  <TableHead className="text-right">Reversed</TableHead>
                  <TableHead className="text-right">Denied</TableHead>
                  <TableHead className="text-right">Dup</TableHead>
                  <TableHead className="text-right">Events</TableHead>
                  <TableHead>Last</TableHead>
                  <TableHead className="text-right">Flags</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleStaff.map((s) => {
                  const selected = selectedStaff === s.userId;
                  return (
                    <TableRow
                      key={s.userId}
                      onClick={() => onSelectStaff(selected ? null : s.userId)}
                      className={cn(
                        "border-border cursor-pointer",
                        selected ? "bg-[#F6F6D6]/10" : "hover:bg-[#F6F6D6]/5"
                      )}
                    >
                      <TableCell className="font-medium whitespace-nowrap">
                        {s.name}
                        {s.isSelf ? <span className="ml-1.5 text-[10px] text-muted-foreground">(you)</span> : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{fmtNumber(s.admitted)}</TableCell>
                      <TableCell><ManualBar s={s} /></TableCell>
                      <TableCell className="text-right tabular-nums">{s.undo || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.denied || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.dup || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.events}</TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmtClock(s.last)}</TableCell>
                      <TableCell className="text-right"><HeadFlags s={s} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden p-3 space-y-2">
            {visibleStaff.map((s) => {
              const selected = selectedStaff === s.userId;
              return (
                <button
                  key={s.userId}
                  type="button"
                  onClick={() => onSelectStaff(selected ? null : s.userId)}
                  className={cn(
                    "w-full text-left rounded-xl border p-3.5",
                    selected ? "bg-[#F6F6D6]/10 border-[#F6F6D6]/30" : "bg-black/20 border-[#F6F6D6]/10"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">
                      {s.name}
                      {s.isSelf ? <span className="ml-1.5 text-[10px] text-muted-foreground">(you)</span> : null}
                    </span>
                    <span className="text-sm tabular-nums">
                      {fmtNumber(s.admitted)} <span className="text-[11px] text-muted-foreground">in</span>
                    </span>
                  </div>
                  <div className="mt-2"><ManualBar s={s} /></div>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                    {s.undo ? <span>{s.undo} reversed</span> : null}
                    {s.denied ? <span>{s.denied} denied</span> : null}
                    {s.dup ? <span>{s.dup} dup</span> : null}
                    <span>{s.events} event{s.events === 1 ? "" : "s"}</span>
                  </div>
                  {s.flags.length ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {s.flags.map((f, i) => (
                        <FlagBadge key={i} flag={f} />
                      ))}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {selectedStaff ? (
        <button
          type="button"
          onClick={() => onSelectStaff(null)}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[#F6F6D6]"
        >
          <X className="h-3.5 w-3.5" /> Clear staff filter — showing only this person's rows below
        </button>
      ) : null}

      <PairLists analysis={analysis} />
    </div>
  );
}
