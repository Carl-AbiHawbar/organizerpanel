import { useMemo, useState } from "react";
import { smartMatch } from "@/lib/smartSearch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchInput, CollapsibleSection } from "@/components/vendor/VendorKit";
import { guestTypeBadgeClass, guestTypeLabel } from "@/lib/guestList";
import { fmtNumber, fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSoftData } from "@/hooks/useOrganizerData";
import {
  fetchGuestlistCheckin,
  setGuestlistSlotCheckin,
  type GuestlistCheckinRow,
} from "@/services/organizerApi";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, UserPlus } from "lucide-react";

function GuestDoorRow({
  guest,
  canEdit,
  busy,
  onToggle,
}: {
  guest: GuestlistCheckinRow;
  canEdit: boolean;
  busy: string | null;
  onToggle: (guestKey: string, slot: number, checked: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-tzc-f6f6d6/10 bg-black/20 p-3 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium break-words min-w-0">{guest.name}</p>
            <Badge variant="outline" className={cn("text-[10px]", guestTypeBadgeClass(guest.type))}>
              {guestTypeLabel(guest.type)}
            </Badge>
            {guest.plusOnes > 0 && (
              <Badge variant="outline" className="text-[10px] tabular-nums">
                +{guest.plusOnes}
              </Badge>
            )}
          </div>
          {guest.email ? <p className="text-xs text-muted-foreground break-all mt-0.5">{guest.email}</p> : null}
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs font-medium tabular-nums">
            {fmtNumber(guest.checkedCount)} / {fmtNumber(guest.totalSlots)} in
          </p>
          {guest.allCheckedIn ? (
            <Badge className="mt-1 bg-success/15 text-success border-success/25">Complete</Badge>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {guest.slots.map((slot) => {
          const slotBusy = busy === `${guest.key}:${slot.slot}`;
          const isMain = slot.slot === 0;
          return (
            <button
              key={slot.slot}
              type="button"
              disabled={!canEdit || slotBusy}
              onClick={() => onToggle(guest.key, slot.slot, !slot.checkedIn)}
              className={cn(
                "min-h-11 rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:opacity-60",
                slot.checkedIn
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-tzc-f6f6d6/15 bg-tzc-f6f6d6/[0.03] text-tzc-e8e8c4 hover:border-tzc-f6f6d6/30 hover:bg-tzc-f6f6d6/[0.06]"
              )}
              aria-pressed={slot.checkedIn}
              aria-label={`${slot.label}${slot.checkedIn ? " — checked in" : " — tap to check in"}`}
            >
              <span className="flex items-center gap-1.5">
                {slot.checkedIn ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <UserPlus className="h-3.5 w-3.5 shrink-0 opacity-70" />}
                <span className="font-medium">{isMain ? "Guest" : `+${slot.slot}`}</span>
              </span>
              <span className="block break-words text-[11px] opacity-80 mt-0.5">{isMain ? guest.name : slot.label}</span>
              {slot.checkedIn && slot.checkInTime ? (
                <span className="block text-[10px] opacity-70 mt-0.5 tabular-nums">{fmtTime(slot.checkInTime)}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function GuestlistDoorCheckin({
  eventId,
  refreshSignal,
  canEdit,
}: {
  eventId: string;
  refreshSignal?: number;
  canEdit: boolean;
}) {
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data, loading, refresh } = useSoftData<GuestlistCheckinRow[]>(
    () => fetchGuestlistCheckin(eventId),
    [eventId, refreshSignal ?? 0]
  );

  const needle = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!data) return [];
    if (!needle) return data.slice(0, 12);
    return data
      .filter((g) => smartMatch(`${g.name} ${g.email || ""} ${guestTypeLabel(g.type)}`, needle))
      .slice(0, 12);
  }, [data, needle]);

  const toggleSlot = async (guestKey: string, slot: number, checked: boolean) => {
    const key = `${guestKey}:${slot}`;
    setBusy(key);
    try {
      const res = await setGuestlistSlotCheckin({ eventId, guestKey, slot, checked });
      await refresh();
      if (res.duplicate && checked) {
        toast({ title: "Already checked in", description: res.label });
        return;
      }
      toast({
        title: checked ? "Checked in" : "Check-in removed",
        description: res.label,
      });
    } catch (e) {
      toast({
        title: "Guestlist check-in failed",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return <p className="text-xs text-muted-foreground">Loading guestlist…</p>;
  }
  if (!data?.length) {
    return (
      <p className="text-xs text-muted-foreground">
        No guestlist for this event — add guests under Event → Guestlist first.
      </p>
    );
  }

  return (
    <CollapsibleSection title="Guestlist at the door" storageKey="checkin-guestlist-door" defaultOpen>
      <div className="space-y-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search guestlist name or email…" />
        {!canEdit ? (
          <p className="text-xs text-muted-foreground">You need check-in edit access to admit guestlist entries.</p>
        ) : null}
        {matches.length === 0 ? (
          <p className="text-xs text-muted-foreground">No guests match “{q}”.</p>
        ) : (
          <div className="space-y-3">
            {matches.map((guest) => (
              <GuestDoorRow
                key={guest.key}
                guest={guest}
                canEdit={canEdit}
                busy={busy}
                onToggle={toggleSlot}
              />
            ))}
          </div>
        )}
        {!needle && data.length > 12 ? (
          <p className="text-[11px] text-muted-foreground">Showing first 12 — search to find others ({fmtNumber(data.length)} total).</p>
        ) : null}
      </div>
    </CollapsibleSection>
  );
}
