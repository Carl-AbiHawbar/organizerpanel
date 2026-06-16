/**
 * SeatMapInspector — the contextual right panel (desktop) / bottom sheet (mobile).
 *
 * Shows map settings + pricing categories + a live capacity/revenue summary when
 * nothing is selected, and type-specific properties when one or more elements are.
 * It is purely presentational: every change calls back into the editor, which owns
 * the map state and undo history.
 */
import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { fmtMoney, fmtNumber } from "@/lib/format";
import {
  CATEGORY_PALETTE,
  elementCapacity,
  mapTotals,
  OBJECT_KINDS,
  type ObjectKind,
  type PriceCategory,
  type SeatMap,
  type SeatMapElement,
} from "@/lib/seatMap";
import {
  Armchair,
  Boxes,
  CircleDot,
  Copy,
  ImagePlus,
  Lock,
  LockOpen,
  RotateCw,
  Square,
  Tag,
  Trash2,
  Type,
  Users,
} from "lucide-react";

export interface SeatMapInspectorProps {
  map: SeatMap;
  selected: SeatMapElement[];
  venues: { id: string; name: string }[];
  canEdit: boolean;
  onUpdateMap: (patch: Partial<SeatMap>, coalesceKey?: string) => void;
  onAddCategory: () => void;
  onUpdateCategory: (id: string, patch: Partial<PriceCategory>, coalesceKey?: string) => void;
  onRemoveCategory: (id: string) => void;
  onPatchElement: (id: string, patch: Partial<SeatMapElement>, coalesceKey?: string) => void;
  onAssignCategory: (categoryId: string | null) => void;
  onRotateSelected: (delta: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleLock: () => void;
  onClearAisles: (id: string) => void;
  onUploadBackground: (file: File) => void;
  onClearBackground: () => void;
  onClearAll: () => void;
}

const TYPE_META: Record<SeatMapElement["type"], { label: string; icon: typeof Armchair; sellable: boolean }> = {
  seatRows: { label: "Seating section", icon: Armchair, sellable: true },
  table: { label: "Table", icon: CircleDot, sellable: true },
  zone: { label: "Standing zone", icon: Boxes, sellable: true },
  object: { label: "Object", icon: Square, sellable: false },
  label: { label: "Text label", icon: Type, sellable: false },
};

/* ─────────────────────────── small field primitives ─────────────────────────── */

function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9C9C78]">{title}</p>
        {right}
      </div>
      {children}
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => {
          const n = e.target.value === "" ? 0 : Number(e.target.value);
          onChange(Number.isNaN(n) ? 0 : n);
        }}
        className="h-9"
      />
    </div>
  );
}

function Seg<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="inline-flex rounded-lg border border-[#E8E8C4]/15 bg-black/30 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "px-3 h-8 rounded-md text-xs font-medium transition-colors disabled:opacity-50",
            value === o.value ? "bg-[#F6F6D6] text-[#13130D]" : "text-[#9C9C78] hover:text-[#E8E8C4]"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Category picker swatches — also used to assign the selected elements a tier. */
function CategorySwatches({
  categories,
  activeId,
  onPick,
  includeNone,
}: {
  categories: PriceCategory[];
  activeId: string | null | undefined;
  onPick: (id: string | null) => void;
  includeNone?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {includeNone && (
        <button
          type="button"
          onClick={() => onPick(null)}
          className={cn(
            "h-8 rounded-md border px-2 text-xs",
            !activeId ? "border-[#F6F6D6] text-[#F6F6D6]" : "border-[#E8E8C4]/15 text-[#9C9C78] hover:text-[#E8E8C4]"
          )}
        >
          None
        </button>
      )}
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onPick(c.id)}
          title={`${c.name} · ${fmtMoney(c.price)}`}
          className={cn(
            "flex items-center gap-1.5 h-8 rounded-md border px-2 text-xs transition-colors",
            activeId === c.id ? "border-[#F6F6D6] text-[#F6F6D6]" : "border-[#E8E8C4]/15 text-[#C9C9A4] hover:text-[#E8E8C4]"
          )}
        >
          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.color }} />
          <span className="max-w-[90px] truncate">{c.name}</span>
        </button>
      ))}
    </div>
  );
}

const selectCls = "w-full h-9 rounded-md border border-input bg-background px-3 text-sm";

/* ─────────────────────────── element editors ─────────────────────────── */

function ElementEditor({
  el,
  categories,
  canEdit,
  onPatch,
  onClearAisles,
}: {
  el: SeatMapElement;
  categories: PriceCategory[];
  canEdit: boolean;
  onPatch: SeatMapInspectorProps["onPatchElement"];
  onClearAisles: (id: string) => void;
}) {
  const ck = (field: string) => `${el.id}:${field}`;
  if (el.type === "seatRows") {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Rows" value={el.rows} min={1} max={100} onChange={(v) => onPatch(el.id, { rows: Math.max(1, Math.round(v)) }, ck("rows"))} disabled={!canEdit} />
          <NumField label="Seats / row" value={el.cols} min={1} max={120} onChange={(v) => onPatch(el.id, { cols: Math.max(1, Math.round(v)) }, ck("cols"))} disabled={!canEdit} />
          <NumField label="Seat gap" value={el.seatSpacing} min={12} max={80} onChange={(v) => onPatch(el.id, { seatSpacing: Math.max(1, v) }, ck("ss"))} disabled={!canEdit} />
          <NumField label="Row gap" value={el.rowSpacing} min={14} max={120} onChange={(v) => onPatch(el.id, { rowSpacing: Math.max(1, v) }, ck("rs"))} disabled={!canEdit} />
          <NumField label="Seat size" value={el.seatRadius} min={4} max={24} onChange={(v) => onPatch(el.id, { seatRadius: Math.max(1, v) }, ck("sr"))} disabled={!canEdit} />
          <NumField label="Curve" value={el.curve} min={-200} max={200} step={5} onChange={(v) => onPatch(el.id, { curve: v }, ck("curve"))} disabled={!canEdit} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="text-xs">Row labels</Label>
            <div className="mt-1">
              <Seg
                value={el.rowLabel}
                options={[{ value: "alpha", label: "A,B,C" }, { value: "numeric", label: "1,2,3" }]}
                onChange={(v) => onPatch(el.id, { rowLabel: v }, ck("rl"))}
                disabled={!canEdit}
              />
            </div>
          </div>
          <NumField label="Start row #" value={el.rowStart} min={0} onChange={(v) => onPatch(el.id, { rowStart: Math.max(0, Math.round(v)) }, ck("rstart"))} disabled={!canEdit} />
          <NumField label="Start seat #" value={el.seatStart} min={0} onChange={(v) => onPatch(el.id, { seatStart: Math.max(0, Math.round(v)) }, ck("sstart"))} disabled={!canEdit} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-black/20 border border-[#F6F6D6]/10 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E8E8C4]">Skip letters I & O</p>
              <p className="text-[11px] text-[#6E6E54]">Theatre convention (avoids 1 / 0 mix-ups)</p>
            </div>
            <Switch checked={el.skipIO ?? true} disabled={!canEdit || el.rowLabel !== "alpha"} onCheckedChange={(v) => onPatch(el.id, { skipIO: v }, ck("skipio"))} />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-black/20 border border-[#F6F6D6]/10 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E8E8C4]">Centre aisle</p>
              <p className="text-[11px] text-[#6E6E54]">Walkway gap down the middle of the block</p>
            </div>
            <Switch
              checked={(el.aisles?.length ?? 0) > 0}
              disabled={!canEdit}
              onCheckedChange={(v) => onPatch(el.id, { aisles: v ? [Math.ceil(el.cols / 2)] : [] }, ck("aisles"))}
            />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-black/20 border border-[#F6F6D6]/10 px-3 py-2">
          <span className="text-xs text-[#C9C9A4]">{fmtNumber(elementCapacity(el))} seats{el.skip.length ? ` · ${el.skip.length} blocked` : ""}</span>
          {el.skip.length > 0 && canEdit && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onClearAisles(el.id)}>
              Restore seats
            </Button>
          )}
        </div>
        <p className="text-[11px] text-[#6E6E54] leading-relaxed">
          Tip: pick the <span className="text-[#C9C9A4]">Block seats</span> tool, then click seats to remove broken seats or carve custom gaps.
        </p>
      </div>
    );
  }
  if (el.type === "table") {
    return (
      <div className="space-y-3">
        <div>
          <Label className="text-xs">Shape</Label>
          <div className="mt-1">
            <Seg
              value={el.shape}
              options={[{ value: "round", label: "Round" }, { value: "rect", label: "Banquet" }]}
              onChange={(v) => onPatch(el.id, { shape: v }, ck("shape"))}
              disabled={!canEdit}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Seats" value={el.seats} min={1} max={40} onChange={(v) => onPatch(el.id, { seats: Math.max(1, Math.round(v)) }, ck("seats"))} disabled={!canEdit} />
          <NumField label={el.shape === "round" ? "Diameter" : "Width"} value={el.width} min={40} max={400} onChange={(v) => onPatch(el.id, { width: Math.max(1, v) }, ck("w"))} disabled={!canEdit} />
          {el.shape === "rect" && (
            <NumField label="Depth" value={el.height} min={30} max={300} onChange={(v) => onPatch(el.id, { height: Math.max(1, v) }, ck("h"))} disabled={!canEdit} />
          )}
        </div>
      </div>
    );
  }
  if (el.type === "zone") {
    return (
      <div className="space-y-3">
        <div>
          <Label className="text-xs">Shape</Label>
          <div className="mt-1">
            <Seg
              value={el.shape}
              options={[{ value: "rect", label: "Rectangle" }, { value: "ellipse", label: "Ellipse" }]}
              onChange={(v) => onPatch(el.id, { shape: v }, ck("shape"))}
              disabled={!canEdit}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Width" value={el.width} min={40} onChange={(v) => onPatch(el.id, { width: Math.max(1, v) }, ck("w"))} disabled={!canEdit} />
          <NumField label="Height" value={el.height} min={40} onChange={(v) => onPatch(el.id, { height: Math.max(1, v) }, ck("h"))} disabled={!canEdit} />
        </div>
        <NumField label="Standing capacity" value={el.capacity} min={0} onChange={(v) => onPatch(el.id, { capacity: Math.max(0, Math.round(v)) }, ck("cap"))} disabled={!canEdit} />
      </div>
    );
  }
  if (el.type === "object") {
    return (
      <div className="space-y-3">
        <div>
          <Label className="text-xs">Kind</Label>
          <select
            className={selectCls}
            value={el.kind}
            disabled={!canEdit}
            onChange={(e) => onPatch(el.id, { kind: e.target.value as ObjectKind }, ck("kind"))}
          >
            {OBJECT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label className="text-xs">Shape</Label>
          <div className="mt-1">
            <Seg
              value={el.shape}
              options={[{ value: "rect", label: "Rectangle" }, { value: "ellipse", label: "Ellipse" }]}
              onChange={(v) => onPatch(el.id, { shape: v }, ck("shape"))}
              disabled={!canEdit}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Width" value={el.width} min={20} onChange={(v) => onPatch(el.id, { width: Math.max(1, v) }, ck("w"))} disabled={!canEdit} />
          <NumField label="Height" value={el.height} min={20} onChange={(v) => onPatch(el.id, { height: Math.max(1, v) }, ck("h"))} disabled={!canEdit} />
        </div>
      </div>
    );
  }
  // text label
  return (
    <div className="space-y-3">
      <div>
        <Label className="text-xs">Text</Label>
        <Input value={el.text} disabled={!canEdit} onChange={(e) => onPatch(el.id, { text: e.target.value }, ck("text"))} className="h-9" />
      </div>
      <NumField label="Font size" value={el.fontSize} min={8} max={120} onChange={(v) => onPatch(el.id, { fontSize: Math.max(1, v) }, ck("fs"))} disabled={!canEdit} />
    </div>
  );
}

/* ─────────────────────────── main inspector ─────────────────────────── */

export function SeatMapInspector(props: SeatMapInspectorProps) {
  const { map, selected, venues, canEdit } = props;
  const bgInputRef = useRef<HTMLInputElement>(null);
  const totals = mapTotals(map);

  /* ── Multiple selected ── */
  if (selected.length > 1) {
    return (
      <div className="space-y-5">
        <Section title={`${selected.length} selected`}>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="h-9" onClick={props.onDuplicate} disabled={!canEdit}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Duplicate
            </Button>
            <Button variant="outline" size="sm" className="h-9" onClick={() => props.onRotateSelected(15)} disabled={!canEdit}>
              <RotateCw className="h-3.5 w-3.5 mr-1.5" /> Rotate
            </Button>
            <Button variant="outline" size="sm" className="h-9 text-destructive" onClick={props.onDelete} disabled={!canEdit}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
            </Button>
          </div>
        </Section>
        <Section title="Assign pricing tier">
          <CategorySwatches categories={map.categories} activeId={undefined} onPick={props.onAssignCategory} includeNone />
        </Section>
      </div>
    );
  }

  /* ── Single element ── */
  if (selected.length === 1) {
    const el = selected[0];
    const meta = TYPE_META[el.type];
    const Icon = meta.icon;
    const hasLabel = el.type !== "seatRows" && el.type !== "label";
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#F6F6D6]/8 border border-[#F6F6D6]/10 text-[#E8E8C4]">
              <Icon className="h-4 w-4" />
            </span>
            <p className="text-sm font-semibold text-[#F6F6D6] truncate">{meta.label}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-8 w-8" title={el.locked ? "Unlock" : "Lock"} onClick={props.onToggleLock} disabled={!canEdit}>
              {el.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" title="Duplicate" onClick={props.onDuplicate} disabled={!canEdit}>
              <Copy className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" onClick={props.onDelete} disabled={!canEdit}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {hasLabel && (
          <div>
            <Label className="text-xs">Label</Label>
            <Input
              value={el.label ?? ""}
              disabled={!canEdit}
              onChange={(e) => props.onPatchElement(el.id, { label: e.target.value }, `${el.id}:label`)}
              className="h-9"
              placeholder="Name shown on the map"
            />
          </div>
        )}

        <ElementEditor el={el} categories={map.categories} canEdit={canEdit} onPatch={props.onPatchElement} onClearAisles={props.onClearAisles} />

        {meta.sellable && (
          <Section title="Pricing tier">
            <CategorySwatches categories={map.categories} activeId={el.categoryId} onPick={props.onAssignCategory} includeNone />
          </Section>
        )}

        <Section title="Transform">
          <div className="flex items-center gap-2">
            <NumField label="Rotation°" value={Math.round(el.rotation || 0)} onChange={(v) => props.onPatchElement(el.id, { rotation: ((Math.round(v) % 360) + 360) % 360 }, `${el.id}:rot`)} disabled={!canEdit} />
            <div className="flex items-end gap-1 pb-px">
              <Button variant="outline" size="sm" className="h-9 px-2" onClick={() => props.onRotateSelected(-15)} disabled={!canEdit}>-15°</Button>
              <Button variant="outline" size="sm" className="h-9 px-2" onClick={() => props.onRotateSelected(15)} disabled={!canEdit}>+15°</Button>
              <Button variant="outline" size="sm" className="h-9 px-2" onClick={() => props.onRotateSelected(90)} disabled={!canEdit}>90°</Button>
            </div>
          </div>
        </Section>
      </div>
    );
  }

  /* ── Nothing selected → map settings ── */
  return (
    <div className="space-y-6">
      <Section title="Map">
        <div className="space-y-2.5">
          <div>
            <Label className="text-xs">Name</Label>
            <Input value={map.name} disabled={!canEdit} onChange={(e) => props.onUpdateMap({ name: e.target.value }, "map:name")} className="h-9" />
          </div>
          <div>
            <Label className="text-xs">Venue</Label>
            <Input
              list="seatmap-venues"
              value={map.venueName ?? ""}
              disabled={!canEdit}
              onChange={(e) => props.onUpdateMap({ venueName: e.target.value }, "map:venue")}
              className="h-9"
              placeholder="Link to a saved venue (optional)"
            />
            <datalist id="seatmap-venues">
              {venues.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.name}
                </option>
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <NumField label="Width" value={map.width} min={400} step={20} onChange={(v) => props.onUpdateMap({ width: Math.max(400, Math.round(v)) }, "map:w")} disabled={!canEdit} />
            <NumField label="Height" value={map.height} min={400} step={20} onChange={(v) => props.onUpdateMap({ height: Math.max(400, Math.round(v)) }, "map:h")} disabled={!canEdit} />
            <NumField label="Grid" value={map.gridSize} min={5} max={100} step={5} onChange={(v) => props.onUpdateMap({ gridSize: Math.max(5, Math.round(v)) }, "map:grid")} disabled={!canEdit} />
          </div>
        </div>
      </Section>

      <Section title="Floor plan image" right={map.backgroundUrl ? (
        <button type="button" className="text-xs text-[#9C9C78] hover:text-[#E8E8C4]" onClick={props.onClearBackground} disabled={!canEdit}>Remove</button>
      ) : undefined}>
        <input
          ref={bgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) props.onUploadBackground(f);
            e.target.value = "";
          }}
        />
        <Button variant="outline" size="sm" className="h-9 w-full" onClick={() => bgInputRef.current?.click()} disabled={!canEdit}>
          <ImagePlus className="h-4 w-4 mr-1.5" /> {map.backgroundUrl ? "Replace image" : "Upload reference floor plan"}
        </Button>
        {map.backgroundUrl && (
          <div className="pt-1">
            <Label className="text-xs">Opacity</Label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={map.backgroundOpacity ?? 0.5}
              disabled={!canEdit}
              onChange={(e) => props.onUpdateMap({ backgroundOpacity: Number(e.target.value) }, "map:bgop")}
              className="w-full accent-[#AA2C1F]"
            />
          </div>
        )}
      </Section>

      <Section
        title="Pricing tiers"
        right={
          canEdit ? (
            <button type="button" className="text-xs text-primary hover:underline" onClick={props.onAddCategory}>
              + Add tier
            </button>
          ) : undefined
        }
      >
        <div className="space-y-2">
          {map.categories.map((c) => (
            <div key={c.id} className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-5 w-5 rounded-full shrink-0 border border-black/40" style={{ backgroundColor: c.color }} />
                <Input
                  value={c.name}
                  disabled={!canEdit}
                  onChange={(e) => props.onUpdateCategory(c.id, { name: e.target.value }, `${c.id}:name`)}
                  className="h-8 flex-1"
                />
                <div className="relative w-20">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[#6E6E54]">$</span>
                  <Input
                    type="number"
                    min={0}
                    value={c.price}
                    disabled={!canEdit}
                    onChange={(e) => props.onUpdateCategory(c.id, { price: Math.max(0, Number(e.target.value) || 0) }, `${c.id}:price`)}
                    className="h-8 pl-5"
                  />
                </div>
                {map.categories.length > 1 && canEdit && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => props.onRemoveCategory(c.id)} title="Remove tier">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-1">
                  {CATEGORY_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => props.onUpdateCategory(c.id, { color: hex })}
                      className={cn("h-5 w-5 rounded-full border", c.color === hex ? "border-[#F6F6D6]" : "border-transparent")}
                      style={{ backgroundColor: hex }}
                      aria-label={`Use colour ${hex}`}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Capacity & revenue">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Total capacity" value={fmtNumber(totals.total)} icon={Users} />
          <Stat label="Potential" value={fmtMoney(totals.revenue)} icon={Tag} />
          <Stat label="Seated" value={fmtNumber(totals.seated)} icon={Armchair} />
          <Stat label="Table seats" value={fmtNumber(totals.tableSeats)} icon={CircleDot} />
          <Stat label="Standing" value={fmtNumber(totals.standing)} icon={Boxes} />
          <Stat label="Elements" value={fmtNumber(totals.elements)} icon={Square} />
        </div>
        {totals.byCategory.some((b) => b.capacity > 0) && (
          <div className="mt-2 space-y-1.5">
            {totals.byCategory
              .filter((b) => b.capacity > 0)
              .map((b) => (
                <div key={b.category.id} className="flex items-center gap-2 text-xs">
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: b.category.color }} />
                  <span className="flex-1 truncate text-[#C9C9A4]">{b.category.name}</span>
                  <span className="tabular-nums text-[#9C9C78]">{fmtNumber(b.capacity)} · {fmtMoney(b.revenue)}</span>
                </div>
              ))}
            {totals.uncategorized > 0 && (
              <p className="text-[11px] text-amber-300/90">{fmtNumber(totals.uncategorized)} seats have no pricing tier yet.</p>
            )}
          </div>
        )}
      </Section>

      {canEdit && map.elements.length > 0 && (
        <Section title="Danger zone">
          <Button variant="outline" size="sm" className="h-9 w-full text-destructive border-destructive/30" onClick={props.onClearAll}>
            <Trash2 className="h-4 w-4 mr-1.5" /> Clear all elements
          </Button>
        </Section>
      )}
    </div>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Armchair }) {
  return (
    <div className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-2.5">
      <div className="flex items-center gap-1.5 text-[#9C9C78]">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[10px] uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-base font-semibold text-[#F6F6D6] tabular-nums mt-0.5">{value}</p>
    </div>
  );
}
