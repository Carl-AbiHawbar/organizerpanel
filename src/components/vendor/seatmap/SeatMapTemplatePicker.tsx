/**
 * SeatMapTemplatePicker — the "fast list" of starting templates.
 *
 * Shows a compact grid of seat-map templates that the organizer can scan quickly:
 * a search box, category filter chips, and a "See more" toggle that keeps the list
 * short by default (only the first `initialCount` show) and expands to the full
 * library on demand. Reused by the empty state and the "Browse templates" dialog.
 */
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  SEAT_MAP_TEMPLATES,
  SEAT_MAP_TEMPLATE_CATEGORIES,
  type SeatMapTemplate,
  type SeatMapTemplateCategory,
} from "@/lib/seatMap";
import {
  Armchair,
  ChevronDown,
  LayoutGrid,
  Music,
  Plus,
  Presentation,
  Search,
  Sparkles,
  SquareDashed,
  Utensils,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICON: Record<SeatMapTemplateCategory, LucideIcon> = {
  Seated: Armchair,
  Tables: Utensils,
  Standing: Music,
  Conference: Presentation,
  Blank: SquareDashed,
};

type Filter = "All" | SeatMapTemplateCategory;

// "Blank" isn't a gallery card — it's the always-present "Create from scratch" tile.
const FILTERS: Filter[] = ["All", ...SEAT_MAP_TEMPLATE_CATEGORIES.filter((c) => c !== "Blank")];

const BLANK_ID = SEAT_MAP_TEMPLATES.find((t) => t.category === "Blank")?.id ?? "blank";

function matches(t: SeatMapTemplate, q: string): boolean {
  if (!q) return true;
  const hay = `${t.name} ${t.description} ${t.category} ${(t.keywords ?? []).join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((term) => hay.includes(term));
}

interface SeatMapTemplatePickerProps {
  /** Create a map from the chosen template id. */
  onPick: (templateId: string) => void;
  /** Optional "Describe with AI" featured card shown first. */
  onDescribe?: () => void;
  /** How many cards to show before "See more" (default 8). */
  initialCount?: number;
  /** Tighter cards for use inside a dialog. */
  dense?: boolean;
  className?: string;
}

export function SeatMapTemplatePicker({
  onPick,
  onDescribe,
  initialCount = 8,
  dense = false,
  className,
}: SeatMapTemplatePickerProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    return SEAT_MAP_TEMPLATES.filter(
      (t) => t.category !== "Blank" && (filter === "All" || t.category === filter) && matches(t, query),
    );
  }, [query, filter]);

  // A search or category filter is itself a narrowing action — show every match,
  // never hide results behind "See more". Only the unfiltered list is truncated.
  const narrowed = query.trim() !== "" || filter !== "All";
  const visible = narrowed || expanded ? filtered : filtered.slice(0, initialCount);
  const hidden = filtered.length - visible.length;

  return (
    <div className={cn("space-y-3", className)}>
      {/* Search + category chips */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c7c5c]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates — wedding, arena, classroom…"
            className="h-10 pl-9 bg-black/30 border-[#E8E8C4]/15 text-[#E8E8C4] placeholder:text-[#6f6f52]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors border",
                  active
                    ? "bg-[#F6F6D6] text-[#13130D] border-transparent"
                    : "bg-[#F6F6D6]/[0.04] text-[#9C9C78] border-[#E8E8C4]/12 hover:text-[#E8E8C4] hover:border-[#E8E8C4]/25",
                )}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {/* Card grid */}
      <div className={cn("grid gap-2.5", dense ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4")}>
        {!narrowed && (
          <button
            type="button"
            onClick={() => onPick(BLANK_ID)}
            className="rounded-2xl p-3.5 text-left transition-colors border border-[#E8E8C4]/25 bg-gradient-to-br from-[#F6F6D6]/[0.08] to-transparent hover:border-[#E8E8C4]/45"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#F6F6D6]/12 border border-[#F6F6D6]/20 text-[#F6F6D6]">
              <Plus className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm font-semibold text-[#F6F6D6]">Create from scratch</p>
            <p className="mt-0.5 text-xs text-[#9C9C78] leading-relaxed">Start with an empty floor and build it your way.</p>
          </button>
        )}
        {onDescribe && !narrowed && (
          <button
            type="button"
            onClick={onDescribe}
            className="rounded-2xl p-3.5 text-left transition-colors border border-[#F5AA14]/30 bg-gradient-to-br from-[#F5AA14]/[0.07] to-transparent hover:border-[#F5AA14]/50"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#F5AA14]/15 border border-[#F5AA14]/25 text-[#F5AA14]">
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm font-semibold text-[#F6F6D6]">Describe with AI</p>
            <p className="mt-0.5 text-xs text-[#9C9C78] leading-relaxed">Tell us the room in plain words and we draw the first version.</p>
          </button>
        )}

        {visible.map((t) => {
          const Icon = CATEGORY_ICON[t.category] ?? LayoutGrid;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onPick(t.id)}
              className="vendor-stat-card rounded-2xl p-3.5 text-left transition-colors hover:border-[#DCDCB0]/30"
            >
              <span className="section-icon !h-9 !w-9">
                <Icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-[#F6F6D6]">{t.name}</p>
              <p className="mt-0.5 text-xs text-[#9C9C78] leading-relaxed line-clamp-2">{t.description}</p>
            </button>
          );
        })}
      </div>

      {/* Empty + see-more */}
      {filtered.length === 0 && (
        <p className="py-6 text-center text-sm text-[#7c7c5c]">No templates match "{query}".</p>
      )}

      {!narrowed && hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E8E8C4]/12 bg-[#F6F6D6]/[0.03] py-2.5 text-sm font-medium text-[#C9C9A4] transition-colors hover:bg-[#F6F6D6]/[0.06] hover:text-[#F6F6D6]"
        >
          See {hidden} more template{hidden === 1 ? "" : "s"}
          <ChevronDown className="h-4 w-4" />
        </button>
      )}
      {!narrowed && expanded && filtered.length > initialCount && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-medium text-[#7c7c5c] transition-colors hover:text-[#C9C9A4]"
        >
          Show less
        </button>
      )}
    </div>
  );
}
