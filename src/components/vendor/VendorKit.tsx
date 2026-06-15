/**
 * VendorKit — shared building blocks for every organizer panel page.
 * Mobile-first: 44px touch targets, bottom sheets on phones, edge-faded chip rows,
 * instant refresh (no cooldowns) with "Updated Xm ago" labels.
 */
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { ResponsiveModal } from "@/components/vendor/ResponsiveModal";
import { useIsMobile } from "@/hooks/useMediaQuery";
import type { PanelPrefs } from "@/hooks/usePanelPrefs";
import { useToast } from "@/hooks/use-toast";
import { fmtTimeAgo, clampPct } from "@/lib/format";
import { useActiveTabScrollIntoView } from "@/hooks/useActiveTabScrollIntoView";
import { cn } from "@/lib/utils";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import { useLanguage } from "@/contexts/LanguageContext";

/* ─────────────────────────── Page header ─────────────────────────── */

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-assistant-band
      className={cn(
        "flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3",
        // Mobile: a full-bleed hairline turns the title + actions into one distinct
        // header band, clearly divided from the content below. Removed from >=sm,
        // where the familiar inline row returns.
        "-mx-4 px-4 pb-4 border-b border-[#E8E8C4]/10 sm:mx-0 sm:px-0 sm:pb-0 sm:border-0",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-heading text-[#F6F6D6] leading-[1.14]" style={{ fontFamily: ORG_DISPLAY }}>
          {title}
        </h1>
        {subtitle ? <p className="text-sm text-[#9C9C78] font-light mt-1.5 sm:mt-0.5">{subtitle}</p> : null}
      </div>
      {actions ? (
        <div
          data-assistant-anchor
          className={cn(
            "flex items-center gap-2",
            // Mobile: one tidy, edge-to-edge scrollable toolbar instead of a wrapping
            // jumble of mixed-height buttons. overscroll-x-contain stops an overshoot
            // at the strip edge from triggering iOS Safari's back-swipe.
            "-mx-4 px-4 overflow-x-auto overscroll-x-contain flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0",
            // Desktop: inline, right-aligned, allowed to wrap.
            "sm:mx-0 sm:px-0 sm:overflow-visible sm:flex-wrap sm:justify-end sm:shrink-0"
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/* ─────────────────────────── Section icon ─────────────────────────── */

/**
 * Carved icon tile for section headers. Echoes .vendor-stat-card (cream rim-light on
 * top, black floor below) so the badge melts into the card instead of floating as a
 * flat tint chip. Monochrome by default; `tone="danger"` warms to the brand rust —
 * reserve it for genuine danger zones, never for protective sections like Security.
 */
export function SectionIcon({
  icon: Icon,
  tone = "default",
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  tone?: "default" | "danger";
  className?: string;
}) {
  return (
    <span className={cn("section-icon", tone === "danger" && "section-icon-danger", className)} aria-hidden>
      <Icon className="h-5 w-5" />
    </span>
  );
}

/* ─────────────────────────── KPI cards ─────────────────────────── */

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  /** Render a loading shimmer instead of the value. */
  loading?: boolean;
  /** Makes the card a deep link. */
  to?: string;
  onClick?: () => void;
  className?: string;
}

export function StatCard({ label, value, hint, icon: Icon, loading, to, onClick, className }: StatCardProps) {
  const body = (
    <div
      className={cn(
        "vendor-stat-card group relative overflow-hidden rounded-xl sm:rounded-2xl h-full",
        (to || onClick) && "transition-colors hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5 cursor-pointer",
        className
      )}
    >
      <div className="relative p-3 sm:p-4">
        <div className="flex items-start justify-between gap-2 mb-1.5 sm:mb-2.5">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#C9C9A4]/80 font-medium">{label}</span>
          {Icon ? (
            <span className="p-1 sm:p-1.5 rounded-md sm:rounded-lg bg-black/20 border border-[#F6F6D6]/[0.06]">
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#E8E8C4]/90" />
            </span>
          ) : null}
        </div>
        {loading ? (
          <div className="h-6 sm:h-7 w-20 sm:w-24 rounded-md bg-[#F6F6D6]/10 animate-pulse" aria-hidden />
        ) : (
          <p
            className="text-lg sm:text-2xl font-semibold text-[#F6F6D6] tabular-nums truncate"
            title={typeof value === "string" || typeof value === "number" ? String(value) : undefined}
          >
            {value}
          </p>
        )}
        {hint && !loading ? (
          <p
            className="text-[11px] sm:text-xs text-[#9C9C78] mt-0.5 sm:mt-1 font-light truncate"
            title={typeof hint === "string" ? hint : undefined}
          >
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
  if (to) {
    return (
      <Link to={to} className="block h-full min-w-0">
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="block h-full min-w-0 w-full text-left">
        {body}
      </button>
    );
  }
  return body;
}

/**
 * Wrap StatCards: a plain responsive grid at every width — 2 columns on phones
 * (everything visible at once, no horizontal slideshow to scroll through), then
 * the wider grids from >=sm. No horizontal axis, so it stays swipe-to-change-tab.
 */
export function StatStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3",
        // Odd card count: let the lone last card fill the row instead of leaving a gap (phones only).
        "max-sm:[&>*:last-child:nth-child(odd)]:col-span-2",
        "sm:grid-cols-2 lg:grid-cols-4 sm:gap-4",
        className
      )}
    >
      {children}
    </div>
  );
}

/* ─────────────────────────── Filters & search ─────────────────────────── */

export interface FilterChipOption {
  value: string;
  label: string;
  count?: number;
}

/** Short title for the mobile dropdown trigger, derived from the aria-label. */
function deriveFilterTitle(ariaLabel?: string): string {
  if (!ariaLabel) return "Filter";
  const s = ariaLabel
    .replace(/^filter\s+(by\s+)?/i, "")
    .replace(/\s+filter$/i, "")
    .trim();
  if (!s) return "Filter";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function FilterChips({
  value,
  onChange,
  options,
  className,
  label,
  mobileVariant = "auto",
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: FilterChipOption[];
  className?: string;
  /** Title shown on the mobile dropdown trigger. Falls back to the aria-label. */
  label?: string;
  /** How the filter collapses on phones. "auto": ≤4 options → segmented, else dropdown. */
  mobileVariant?: "auto" | "segmented" | "dropdown";
  "aria-label"?: string;
}) {
  // Keep the selected chip scrolled into view (e.g. a far-right event filter never
  // hides behind the edge fade after you pick it).
  const listRef = useActiveTabScrollIntoView<HTMLDivElement>(value);

  const activeIndex = options.findIndex((o) => o.value === value);
  const activeOption = activeIndex >= 0 ? options[activeIndex] : undefined;
  // The first option is treated as the neutral/"all" state.
  const isDefault = activeIndex <= 0;
  const title = label ?? deriveFilterTitle(ariaLabel);
  const useSegmented =
    mobileVariant === "segmented" || (mobileVariant === "auto" && options.length <= 4);

  return (
    <>
      {/* Desktop: horizontal chip row (excluded from swipe-to-change-tab). */}
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        data-noswipe
        className={cn(
          "hidden md:flex gap-2 overflow-x-auto overscroll-x-contain pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          className
        )}
        style={{ WebkitMaskImage: "linear-gradient(90deg, #000 92%, transparent)" }}
      >
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-4 min-h-[2.5rem] text-sm transition-colors",
                active
                  ? "border-[#AA2C1F]/40 bg-[#3A0D0A]/50 text-[#E5D4CC] font-medium"
                  : "border-[#E8E8C4]/12 bg-black/25 text-[#9C9C78] hover:text-[#E8E8C4] active:bg-[#F6F6D6]/5"
              )}
            >
              {opt.label}
              {typeof opt.count === "number" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none",
                    active ? "bg-[#E5D4CC]/15 text-[#E5D4CC]" : "bg-[#F6F6D6]/10 text-[#9C9C78]"
                  )}
                >
                  {opt.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Phone: nothing scrolls. Few options → full-width segmented toggle;
          many options → a compact dropdown picker. Everything stays on screen. */}
      {useSegmented ? (
        <div
          role="tablist"
          aria-label={ariaLabel}
          className={cn(
            "md:hidden flex gap-1 rounded-xl border border-[#E8E8C4]/12 bg-black/25 p-1",
            className
          )}
        >
          {options.map((opt) => {
            const active = value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(opt.value)}
                className={cn(
                  "flex-1 min-w-0 inline-flex items-center justify-center gap-1 rounded-lg px-1.5 min-h-[2.25rem] text-sm transition-colors",
                  active
                    ? "bg-[#3A0D0A]/60 text-[#E5D4CC] font-medium"
                    : "text-[#9C9C78] active:bg-[#F6F6D6]/5"
                )}
              >
                <span className="truncate">{opt.label}</span>
                {typeof opt.count === "number" ? (
                  <span className="shrink-0 text-[10px] tabular-nums leading-none opacity-70">
                    {opt.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : (
        <div className={cn("md:hidden", className)}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                aria-label={ariaLabel}
                className={cn(
                  "h-11 w-full justify-between gap-1.5 px-3 text-sm",
                  !isDefault &&
                    "border-[#AA2C1F]/40 bg-[#3A0D0A]/40 text-[#E5D4CC] hover:bg-[#3A0D0A]/50"
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="truncate">
                    {title ? (
                      <>
                        <span className="text-[#9C9C78]">{title}:</span>{" "}
                        {activeOption?.label ?? ""}
                      </>
                    ) : (
                      activeOption?.label ?? ""
                    )}
                  </span>
                  {typeof activeOption?.count === "number" ? (
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums leading-none",
                        isDefault ? "bg-[#F6F6D6]/10 text-[#9C9C78]" : "bg-[#E5D4CC]/15 text-[#E5D4CC]"
                      )}
                    >
                      {activeOption.count}
                    </span>
                  ) : null}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="max-h-[60vh] w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto"
            >
              {options.map((opt) => {
                const active = value === opt.value;
                return (
                  <DropdownMenuItem
                    key={opt.value}
                    onClick={() => onChange(opt.value)}
                    className="justify-between gap-3"
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {typeof opt.count === "number" ? (
                        <span className="text-[10px] tabular-nums leading-none text-[#9C9C78]">
                          {opt.count}
                        </span>
                      ) : null}
                      {active ? <Check className="h-4 w-4" /> : null}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
  inputClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
}) {
  const { t } = useLanguage();
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6E54] pointer-events-none" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn("pl-10 pr-9 h-11 sm:h-10", inputClassName)}
      />
      {value ? (
        <button
          type="button"
          aria-label={t("kit.clearSearch")}
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#6E6E54] hover:text-[#E8E8C4]"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export interface SortOption {
  value: string;
  label: string;
}

export function SortMenu({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SortOption[];
  className?: string;
}) {
  const { t } = useLanguage();
  const current = options.find((o) => o.value === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn("h-11 sm:h-10 gap-1.5 text-sm", className)}>
          <ArrowUpDown className="h-3.5 w-3.5" />
          <span>{current?.label ?? t("kit.sort")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => onChange(o.value)} className="justify-between">
            {o.label}
            {o.value === value ? <Check className="h-4 w-4" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ─────────────────────────── States ─────────────────────────── */

export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 py-10 px-4 text-center", className)}>
      {Icon ? <Icon className="h-8 w-8 text-[#6E6E54]" /> : null}
      <p className="text-sm font-medium text-[#C9C9A4]">{title}</p>
      {hint ? <p className="text-xs text-[#9C9C78] font-light max-w-sm">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-10 px-4 text-center", className)}>
      <AlertCircle className="h-8 w-8 text-[#AA2C1F]" />
      <p className="text-sm text-[#C9C9A4]">{message || t("kit.errorDefault")}</p>
      {onRetry ? (
        <Button variant="outline" className="h-11 sm:h-10" onClick={onRetry}>
          <RefreshCw className="h-4 w-4 mr-2" /> {t("kit.retry")}
        </Button>
      ) : null}
    </div>
  );
}

/* ─────────────────────────── Refresh / freshness ─────────────────────────── */

/**
 * Instant refresh + "Updated Xm ago". Never a countdown: the button only disables
 * while a fetch is actually in flight. The label re-renders once a minute.
 */
export function RefreshControl({
  refreshing,
  onRefresh,
  lastUpdated,
  className,
}: {
  refreshing: boolean;
  onRefresh: () => void;
  lastUpdated: Date | null;
  className?: string;
}) {
  const { t } = useLanguage();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const ago = lastUpdated ? fmtTimeAgo(lastUpdated) : "";
  // Compact freshness for the phone pill: "5m ago" → "5m", "just now" → "now".
  const agoShort = ago.replace(/\s*ago$/, "").replace("just now", "now");
  return (
    <>
      {/* Mobile: a single self-contained pill — refresh + freshness together, no
          floating timestamp text cluttering the header toolbar. */}
      <Button
        variant="outline"
        size="sm"
        onClick={onRefresh}
        disabled={refreshing}
        aria-label={lastUpdated ? t("kit.updatedAgo", { ago }) : t("kit.refresh")}
        className={cn(
          "sm:hidden h-9 gap-1.5 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]",
          className
        )}
      >
        <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        {agoShort ? <span className="text-xs tabular-nums">{agoShort}</span> : null}
      </Button>

      {/* Desktop: timestamp caption beside a labelled refresh button. */}
      <div className={cn("hidden sm:flex items-center gap-2", className)}>
        {lastUpdated ? (
          <span className="text-xs text-[#6E6E54] tabular-nums whitespace-nowrap">
            {t("kit.updatedAgo", { ago })}
          </span>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={t("kit.refresh")}
          className="h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          <span className="ml-1.5">{t("kit.refresh")}</span>
        </Button>
      </div>
    </>
  );
}

/* ─────────────────────────── Detail sheet ─────────────────────────── */

/**
 * Row-tap detail surface: bottom sheet on phones, right-side panel on desktop.
 * Put secondary/dense info here instead of cramming it into rows.
 */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const isMobile = useIsMobile();
  const { t } = useLanguage();
  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction={isMobile ? "bottom" : "right"}>
      <DrawerContent side={isMobile ? "bottom" : "right"} hideHandle={!isMobile}>
        <DrawerHeader className={cn(!isMobile && "border-b border-[#E8E8C4]/10")}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DrawerTitle className="truncate">{title}</DrawerTitle>
              {description ? <DrawerDescription>{description}</DrawerDescription> : null}
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("kit.close")}
              className="h-9 w-9 -mr-1 text-[#9C9C78] shrink-0"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>
        {footer ? (
          <div className="border-t border-[#E8E8C4]/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
            {footer}
          </div>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}

/** Label/value row for DetailSheet bodies. */
export function DetailRow({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 py-2.5 border-b border-[#E8E8C4]/[0.06] last:border-0", className)}>
      <span className="text-xs uppercase tracking-wider text-[#6E6E54] pt-0.5 shrink-0">{label}</span>
      <span className="text-sm text-[#E8E8C4] text-right min-w-0 break-words">{children}</span>
    </div>
  );
}

/* ─────────────────────────── Rows & bits ─────────────────────────── */

/** Tappable list row with chevron + pressed state — replaces hover-only affordances. */
export function RowCard({
  onClick,
  children,
  className,
  chevron = true,
}: {
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  chevron?: boolean;
}) {
  // Only show interactive affordances (hover, pointer, chevron, focusability) when
  // there's actually something to click — otherwise it reads as a dead button.
  const interactive = Boolean(onClick);
  const cls = cn(
    "w-full flex items-center gap-3 text-left rounded-xl bg-black/20 border border-[#E8E8C4]/8 p-3.5 transition-colors",
    interactive && "cursor-pointer hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5",
    className
  );
  const inner = (
    <>
      <div className="flex-1 min-w-0">{children}</div>
      {interactive && chevron ? <ChevronRight className="h-4 w-4 text-[#6E6E54] shrink-0" /> : null}
    </>
  );
  if (!interactive) return <div className={cls}>{inner}</div>;
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/** Clamped progress bar in the brand gradient. */
export function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = clampPct(max > 0 ? (value / max) * 100 : 0);
  return (
    <div className={cn("h-1.5 w-full bg-black/40 rounded-full overflow-hidden", className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#F6F6D6] to-[#DCDCB0]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  live: "bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40",
  draft: "bg-secondary text-secondary-foreground",
  pending: "bg-amber-100 text-amber-700",
  refund_requested: "bg-amber-100 text-amber-700",
  rejected: "bg-destructive/10 text-destructive",
  unpublished: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
  confirmed: "bg-success/10 text-success",
  paid: "bg-success/10 text-success",
  active: "bg-success/10 text-success",
  online: "bg-success/10 text-success",
  approved: "bg-primary/10 text-primary",
  refunded: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  closed: "bg-muted text-muted-foreground",
  offline: "bg-muted text-muted-foreground",
  completed: "bg-success/10 text-success",
  overdue: "bg-amber-100 text-amber-700",
  defaulted: "bg-destructive/10 text-destructive",
};

export function statusLabel(status: string): string {
  const s = String(status || "").replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Shared status badge: one color map + label humanizer for the whole panel. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { t } = useLanguage();
  const style = STATUS_STYLES[status] || "bg-muted text-muted-foreground";
  // t() echoes the key back when no translation exists — fall back to the
  // humanized raw status so unknown statuses still render something readable.
  const key = `kit.status.${status}`;
  const translated = t(key);
  return (
    <Badge variant="secondary" className={cn("text-xs", style, className)}>
      {translated === key ? statusLabel(status) : translated}
    </Badge>
  );
}

/* ─────────────────────────── Disclosure ─────────────────────────── */

/** "More details" disclosure; remembers open state when storageKey is given. */
export function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
  storageKey,
  className,
  badge,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  storageKey?: string;
  className?: string;
  badge?: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(() => {
    if (!storageKey) return defaultOpen;
    try {
      const raw = localStorage.getItem(`orgpanel:section:${storageKey}`);
      return raw == null ? defaultOpen : raw === "1";
    } catch {
      return defaultOpen;
    }
  });
  const toggle = () => {
    setOpen((o) => {
      const next = !o;
      if (storageKey) {
        try {
          localStorage.setItem(`orgpanel:section:${storageKey}`, next ? "1" : "0");
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  };
  return (
    <div className={cn("rounded-xl border border-[#E8E8C4]/10 bg-black/20 overflow-hidden", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-4 min-h-[2.75rem] text-sm text-[#C9C9A4] hover:text-[#E8E8C4] active:bg-[#F6F6D6]/5"
      >
        <span className="flex items-center gap-2 font-medium">
          {title}
          {badge}
        </span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open ? <div className="px-4 pb-4 pt-1">{children}</div> : null}
    </div>
  );
}

/* ─────────────────────────── Copy ─────────────────────────── */

export function CopyButton({
  text,
  label,
  toastTitle,
  className,
  children,
}: {
  text: string;
  label?: string;
  toastTitle?: string;
  className?: string;
  children?: ReactNode;
}) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({ title: toastTitle ?? t("kit.copied") });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ title: t("kit.copyFailed"), variant: "destructive" });
    }
  };
  return (
    <Button
      type="button"
      variant="ghost"
      size={children ? "sm" : "icon"}
      aria-label={label || t("kit.copy")}
      onClick={() => void copy()}
      className={cn(children ? "h-9" : "h-9 w-9", "text-[#9C9C78] hover:text-[#F6F6D6]", className)}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {children ? <span className="ml-1.5">{children}</span> : null}
    </Button>
  );
}

/* ─────────────────────────── Customize panel ─────────────────────────── */

/**
 * Gear button + responsive sheet of switches for usePanelPrefs — the "show by toggle"
 * pattern. Keeps default views lean while power users opt into more.
 */
export function CustomizePanelButton({
  prefs,
  title,
  description,
  className,
}: {
  prefs: PanelPrefs;
  title?: string;
  description?: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const resolvedTitle = title ?? t("kit.customizeTitle");
  const resolvedDescription = description ?? t("kit.customizeDesc");
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={resolvedTitle}
        className={cn(
          "h-9 bg-[#F6F6D6]/5 border-[#F6F6D6]/10 text-[#C9C9A4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]",
          className
        )}
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="ml-1.5 hidden sm:inline">{t("kit.customize")}</span>
        {prefs.customized ? <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-[#AA2C1F]" aria-hidden /> : null}
      </Button>
      <ResponsiveModal
        open={open}
        onOpenChange={setOpen}
        title={resolvedTitle}
        description={resolvedDescription}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button variant="ghost" size="sm" className="text-[#9C9C78]" onClick={prefs.reset} disabled={!prefs.customized}>
              {t("kit.resetDefaults")}
            </Button>
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setOpen(false)}>
              {t("kit.done")}
            </Button>
          </div>
        }
      >
        <div className="space-y-1 py-1">
          {Object.entries(prefs.sections).map(([key, def]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-[#F6F6D6]/[0.04]"
            >
              <span className="min-w-0">
                {/* t() echoes unknown keys verbatim, so pages may pass either i18n keys or plain strings. */}
                <span className="block text-sm text-[#E8E8C4]">{t(def.label)}</span>
                {def.description ? (
                  <span className="block text-xs text-[#6E6E54] font-light">{t(def.description)}</span>
                ) : null}
              </span>
              <Switch checked={prefs.visible[key]} onCheckedChange={() => prefs.toggle(key)} aria-label={t(def.label)} />
            </div>
          ))}
        </div>
      </ResponsiveModal>
    </>
  );
}
