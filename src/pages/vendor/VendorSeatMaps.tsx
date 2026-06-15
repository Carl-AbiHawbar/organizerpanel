/**
 * VendorSeatMaps — the Seat Map Studio.
 *
 * A standalone "playground" where organizers draw reusable floor plans (assigned
 * seating, tables, GA zones, stage/objects) priced by colour-coded tiers. Lists the
 * saved-map library and swaps to the full editor when one is open (?map=<id>). Maps
 * persist to localStorage (no seat-map backend endpoint exists yet), so the library
 * is per-browser — exporting JSON lets organizers move a map between machines.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader, EmptyState } from "@/components/vendor/VendorKit";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { fmtNumber, fmtTimeAgo } from "@/lib/format";
import {
  deleteSeatMap,
  duplicateSeatMap,
  getSeatMap,
  loadSeatMaps,
  mapTotals,
  parseSeatMapJson,
  saveSeatMap,
  SEAT_MAP_TEMPLATES,
  UNPRICED_COLOR,
  worldAABB,
  type PriceCategory,
  type SeatMap,
} from "@/lib/seatMap";
import { SeatMapEditor } from "@/components/vendor/seatmap/SeatMapEditor";
import { SeatMapTemplatePicker } from "@/components/vendor/seatmap/SeatMapTemplatePicker";
import { Armchair, Copy, Download, MapPin, Pencil, Plus, Sparkles, SquareDashed, Trash2, Upload, Users } from "lucide-react";
import { RowActionsButton, LongPressMenu, groupActions } from "@/components/vendor/RowActions";

function colorOf(id: string | null | undefined, cats: PriceCategory[]): string {
  if (!id) return UNPRICED_COLOR;
  return cats.find((c) => c.id === id)?.color ?? UNPRICED_COLOR;
}

/** Cheap, non-interactive mini-preview drawn from element bounding boxes. */
function Thumbnail({ map }: { map: SeatMap }) {
  const box = useMemo(() => {
    if (map.elements.length === 0) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of map.elements) {
      const a = worldAABB(el);
      minX = Math.min(minX, a.x);
      minY = Math.min(minY, a.y);
      maxX = Math.max(maxX, a.x + a.w);
      maxY = Math.max(maxY, a.y + a.h);
    }
    const pad = 30;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
  }, [map.elements]);

  if (!box) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[#3a3a2c]">
        <Armchair className="h-8 w-8" />
      </div>
    );
  }
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} preserveAspectRatio="xMidYMid meet" className="h-full w-full">
      {map.elements.map((el) => {
        const b = worldAABB(el);
        const color = colorOf(el.categoryId, map.categories);
        if (el.type === "table") {
          return <circle key={el.id} cx={b.x + b.w / 2} cy={b.y + b.h / 2} r={Math.min(b.w, b.h) / 2} fill={color} fillOpacity={0.85} />;
        }
        if (el.type === "zone") {
          return <rect key={el.id} x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={3} />;
        }
        if (el.type === "object") {
          return <rect key={el.id} x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill="#26261a" stroke="#5a5a44" strokeWidth={2} />;
        }
        if (el.type === "label") return null;
        return <rect key={el.id} x={b.x} y={b.y} width={b.w} height={b.h} rx={6} fill={color} fillOpacity={0.8} />;
      })}
    </svg>
  );
}

/** A single library/draft card — thumbnail, meta, tier dots and an actions menu. */
function MapCard({
  m,
  canEdit,
  isDraft,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  m: SeatMap;
  canEdit: boolean;
  isDraft?: boolean;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (m: SeatMap) => void;
}) {
  const totals = mapTotals(m);
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(m, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(m.name || "seat-map").replace(/[^\w-]+/g, "-").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const actions = groupActions([
    [
      { key: "open", label: !canEdit ? "Open (view)" : isDraft ? "Resume editing" : "Open editor", icon: Pencil, onSelect: () => onOpen(m.id) },
      canEdit && { key: "duplicate", label: "Duplicate", icon: Copy, onSelect: () => onDuplicate(m.id) },
      { key: "export", label: "Export JSON", icon: Download, onSelect: exportJson },
    ],
    canEdit ? [{ key: "delete", label: "Delete", icon: Trash2, destructive: true, onSelect: () => onDelete(m) }] : [],
  ]);
  return (
    <LongPressMenu items={actions} className="vendor-panel rounded-2xl overflow-hidden flex flex-col group">
      <button
        type="button"
        onClick={() => onOpen(m.id)}
        className="relative h-40 w-full border-b border-[#E8E8C4]/10 bg-[radial-gradient(circle_at_50%_30%,#14140d,#0a0a06)] p-3"
        aria-label={`Open ${m.name}`}
      >
        <Thumbnail map={m} />
        {isDraft && (
          <span className="absolute top-2 left-2 rounded-md bg-[#F5AA14]/15 border border-[#F5AA14]/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5AA14] backdrop-blur-sm">
            Draft
          </span>
        )}
        <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] text-[#C9C9A4] tabular-nums backdrop-blur-sm">
          {fmtNumber(totals.total)} cap · {totals.elements} items
        </span>
      </button>
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#F6F6D6] truncate">{m.name || "Untitled map"}</p>
          <p className="text-xs text-[#9C9C78] truncate flex items-center gap-1">
            {m.venueName ? (
              <>
                <MapPin className="h-3 w-3 shrink-0" /> {m.venueName}
              </>
            ) : (
              <>
                <Users className="h-3 w-3 shrink-0" /> {fmtNumber(totals.total)} capacity
              </>
            )}
          </p>
          <p className="text-[11px] text-[#6E6E54] mt-0.5">Updated {fmtTimeAgo(m.updatedAt)}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {totals.byCategory
            .filter((b) => b.capacity > 0)
            .slice(0, 4)
            .map((b) => (
              <span key={b.category.id} className="h-3 w-3 rounded-full" style={{ backgroundColor: b.category.color }} title={b.category.name} />
            ))}
          <RowActionsButton items={actions} label={`Actions for ${m.name}`} className="text-[#9C9C78]" />
        </div>
      </div>
    </LongPressMenu>
  );
}

export default function VendorSeatMaps() {
  const [params, setParams] = useSearchParams();
  const editId = params.get("map");
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("events", "edit");
  const importRef = useRef<HTMLInputElement>(null);

  const [maps, setMaps] = useState<SeatMap[]>(() => loadSeatMaps());
  const [deleteTarget, setDeleteTarget] = useState<SeatMap | null>(null);
  const reload = () => setMaps(loadSeatMaps());

  // loadSeatMaps() is already newest-first, so each bucket stays newest-first too.
  const drafts = useMemo(() => maps.filter((m) => m.draft), [maps]);
  const savedMaps = useMemo(() => maps.filter((m) => !m.draft), [maps]);

  const editingMap = editId ? getSeatMap(editId) : null;

  // Opened a map that no longer exists (stale link) → bounce back to the library.
  useEffect(() => {
    if (editId && !getSeatMap(editId)) {
      const next = new URLSearchParams(params);
      next.delete("map");
      setParams(next, { replace: true });
      toast({ title: "That seat map was not found", variant: "destructive" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const open = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("map", id);
    setParams(next);
  };
  const close = () => {
    const next = new URLSearchParams(params);
    next.delete("map");
    next.delete("describe");
    setParams(next);
    reload();
  };

  const createFrom = (templateId: string) => {
    try {
      const tmpl = SEAT_MAP_TEMPLATES.find((t) => t.id === templateId) ?? SEAT_MAP_TEMPLATES[0];
      const created = saveSeatMap(tmpl.build());
      reload();
      open(created.id);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Couldn't create seat map", variant: "destructive" });
    }
  };

  // Start a blank map and drop the organizer straight into the "Describe with AI" panel.
  const createAndDescribe = () => {
    try {
      const blank = SEAT_MAP_TEMPLATES.find((t) => t.id === "blank") ?? SEAT_MAP_TEMPLATES[0];
      const created = saveSeatMap(blank.build());
      reload();
      const next = new URLSearchParams(params);
      next.set("map", created.id);
      next.set("describe", "1");
      setParams(next);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Couldn't create seat map", variant: "destructive" });
    }
  };

  const onImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseSeatMapJson(text);
      const saved = saveSeatMap(parsed);
      reload();
      open(saved.id);
      toast({ title: "Seat map imported", description: saved.name });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Could not import file", variant: "destructive" });
    }
  };

  const onDuplicate = (id: string) => {
    const copy = duplicateSeatMap(id);
    reload();
    if (copy) toast({ title: "Duplicated", description: copy.name });
    else toast({ title: "Couldn't duplicate — browser storage may be full", variant: "destructive" });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteSeatMap(deleteTarget.id);
    setDeleteTarget(null);
    reload();
  };

  if (editingMap) {
    return <SeatMapEditor key={editingMap.id} initialMap={editingMap} onBack={close} autoChat={params.get("describe") === "1"} />;
  }

  const newMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-10 bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] hover:opacity-90 border-0 font-semibold">
          <Plus className="h-4 w-4 mr-1.5" /> New seat map
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 vendor-panel border-[#E8E8C4]/15 text-[#E8E8C4]">
        <DropdownMenuItem onClick={createAndDescribe} className="flex items-start gap-2.5 py-2.5">
          <Sparkles className="h-4 w-4 mt-0.5 shrink-0 text-[#F5AA14]" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-[#F6F6D6]">Describe with AI</span>
            <span className="text-xs text-[#9C9C78]">Type the room in plain words — we draw it</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
        <DropdownMenuItem onClick={() => createFrom("blank")} className="flex items-start gap-2.5 py-2.5">
          <SquareDashed className="h-4 w-4 mt-0.5 shrink-0 text-[#9C9C78]" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-[#F6F6D6]">Blank canvas</span>
            <span className="text-xs text-[#9C9C78]">Start from an empty floor</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-[#E8E8C4]/10" />
        <DropdownMenuItem onClick={() => importRef.current?.click()}>
          <Upload className="h-4 w-4 mr-2" /> Import from JSON…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <PageHeader
        title="Seat Map Studio"
        subtitle="Design reusable floor plans — assigned seating, tables, standing zones, stage & decor — priced by colour-coded tiers for any event."
        actions={canEdit ? newMenu : undefined}
      />

      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImport(f);
          e.target.value = "";
        }}
      />

      {canEdit && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[#F6F6D6]">Start a new seat map</h2>
            <p className="text-xs text-[#9C9C78]">Pick a layout close to your event — or start from scratch. You can reshape everything afterwards.</p>
          </div>
          <SeatMapTemplatePicker onPick={createFrom} onDescribe={createAndDescribe} initialCount={10} />
        </section>
      )}

      {drafts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#F6F6D6]">Drafts</h2>
            <span className="rounded-full bg-[#F5AA14]/12 px-2 py-0.5 text-[11px] font-medium text-[#F5AA14]">{drafts.length}</span>
          </div>
          <p className="-mt-1.5 text-xs text-[#9C9C78]">Auto-saved while you draw — pick up where you left off, even after a refresh. Newest first.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {drafts.map((m) => (
              <MapCard key={m.id} m={m} canEdit={canEdit} isDraft onOpen={open} onDuplicate={onDuplicate} onDelete={setDeleteTarget} />
            ))}
          </div>
        </section>
      )}

      {savedMaps.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#F6F6D6]">Your seat maps</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedMaps.map((m) => (
              <MapCard key={m.id} m={m} canEdit={canEdit} onOpen={open} onDuplicate={onDuplicate} onDelete={setDeleteTarget} />
            ))}
          </div>
        </section>
      ) : (
        !canEdit && drafts.length === 0 && (
          <EmptyState icon={Armchair} title="No seat maps yet" hint="No seat maps have been created yet." />
        )
      )}

      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name ?? ""}"?`}
        description="This permanently removes the seat map from this browser. Export it first if you want a backup."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
