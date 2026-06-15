import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ResponsiveModal } from "@/components/vendor/ResponsiveModal";
import { downloadWorkbook, type SheetSpec } from "@/lib/xlsx";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

/**
 * One downloadable dataset. `build()` is only called at download time so heavy
 * row construction stays lazy. `available: false` renders the row disabled with
 * an explanatory note instead of letting the user pick empty data.
 */
export interface ExportDataset {
  id: string;
  label: string;
  description: string;
  /** Tab name in the workbook (sanitized by the xlsx writer). */
  sheetName: string;
  available: boolean;
  build: () => unknown[][];
  /** Shown in place of the description when unavailable. */
  unavailableNote?: string;
}

export interface ExportGroup {
  id: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  datasets: ExportDataset[];
}

interface ExportDataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: ExportGroup[];
  /** Base filename (no extension). */
  fileName: string;
  /** Small line describing what the current filters scope the export to. */
  scopeHint?: string;
  /** Fired after a successful download with the number of sheets written. */
  onExported?: (count: number) => void;
}

/**
 * Pick-what-you-want export picker. Nothing is selected by default — the user
 * must choose at least one dataset. Each chosen dataset becomes its own sheet in
 * a single Excel workbook.
 */
export function ExportDataDialog({
  open,
  onOpenChange,
  groups,
  fileName,
  scopeHint,
  onExported,
}: ExportDataDialogProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // Always start from a clean slate every time the dialog opens.
  useEffect(() => {
    if (open) setSelected(new Set());
  }, [open]);

  const allDatasets = useMemo(() => groups.flatMap((g) => g.datasets), [groups]);
  const availableIds = useMemo(
    () => allDatasets.filter((d) => d.available).map((d) => d.id),
    [allDatasets]
  );
  const totalAvailable = availableIds.length;
  const selectedCount = useMemo(
    () => availableIds.filter((id) => selected.has(id)).length,
    [availableIds, selected]
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleGroup = (group: ExportGroup) => {
    const ids = group.datasets.filter((d) => d.available).map((d) => d.id);
    if (ids.length === 0) return;
    const allOn = ids.every((id) => selected.has(id));
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (allOn ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(availableIds));
  const clear = () => setSelected(new Set());

  const handleDownload = () => {
    // Row construction (d.build) and workbook generation/download can throw — never leave the
    // dialog hanging silently; surface a clear error and keep it open so the user can retry.
    try {
      const sheets: SheetSpec[] = [];
      for (const d of allDatasets) {
        if (!d.available || !selected.has(d.id)) continue;
        sheets.push({ name: d.sheetName, rows: d.build() });
      }
      if (sheets.length === 0) return;
      downloadWorkbook(fileName, sheets);
      onExported?.(sheets.length);
      onOpenChange(false);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Export failed",
        description: err instanceof Error ? err.message : "Could not build the file. Please try again.",
      });
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title="Export data"
      description="Pick exactly what you need. Each choice becomes its own sheet in one Excel file."
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="h-11 sm:h-10 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={handleDownload}
            disabled={selectedCount === 0}
          >
            <Download className="h-4 w-4 mr-1.5" />
            {selectedCount === 0 ? "Download" : `Download (${selectedCount})`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {/* Selection toolbar */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#F6F6D6]/10 bg-[#F6F6D6]/[0.03] px-3 py-2">
          <p className="text-xs text-[#9C9C78] tabular-nums">
            <span className="font-semibold text-[#F6F6D6]">{selectedCount}</span> of {totalAvailable} selected
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-[#9C9C78] hover:text-[#F6F6D6]"
              onClick={selectAll}
              disabled={totalAvailable === 0 || selectedCount === totalAvailable}
            >
              Select all
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-[#9C9C78] hover:text-[#F6F6D6]"
              onClick={clear}
              disabled={selectedCount === 0}
            >
              Clear
            </Button>
          </div>
        </div>

        {scopeHint ? (
          <p className="text-[11px] text-[#6E6E54] font-light px-0.5">
            Exports follow your current filters · {scopeHint}
          </p>
        ) : null}

        {/* Grouped datasets */}
        <div className="space-y-5 sm:max-h-[52vh] sm:overflow-y-auto sm:-mr-1 sm:pr-1">
          {groups.map((group) => {
            const Icon = group.icon;
            const groupAvailable = group.datasets.filter((d) => d.available).length;
            const groupSelected = group.datasets.filter((d) => d.available && selected.has(d.id)).length;
            return (
              <div key={group.id} className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F6F6D6] leading-tight">{group.label}</h3>
                    {group.hint ? <p className="text-[11px] text-[#6E6E54] font-light">{group.hint}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    disabled={groupAvailable === 0}
                    className="ml-auto text-[11px] text-[#9C9C78] hover:text-[#F6F6D6] disabled:opacity-40 disabled:hover:text-[#9C9C78] tabular-nums shrink-0"
                  >
                    {groupSelected}/{groupAvailable}
                  </button>
                </div>

                <div className="space-y-1.5">
                  {group.datasets.map((ds) => {
                    const checked = ds.available && selected.has(ds.id);
                    return (
                      <label
                        key={ds.id}
                        htmlFor={`export-${ds.id}`}
                        className={cn(
                          "flex items-start gap-3 rounded-lg border p-3 transition-colors",
                          ds.available
                            ? checked
                              ? "border-primary/40 bg-primary/5 cursor-pointer"
                              : "border-[#F6F6D6]/10 bg-[#F6F6D6]/[0.03] hover:bg-[#F6F6D6]/[0.06] cursor-pointer"
                            : "border-[#F6F6D6]/5 opacity-50 cursor-not-allowed"
                        )}
                      >
                        <Checkbox
                          id={`export-${ds.id}`}
                          checked={checked}
                          disabled={!ds.available}
                          onCheckedChange={() => ds.available && toggle(ds.id)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F6F6D6] leading-tight">{ds.label}</p>
                          <p className="text-xs text-[#9C9C78] font-light mt-0.5 leading-snug">
                            {ds.available
                              ? ds.description
                              : ds.unavailableNote ?? "No data for the current filters."}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ResponsiveModal>
  );
}
