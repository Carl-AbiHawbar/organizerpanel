import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ORG_DISPLAY } from "@/lib/organizerBrand";

export function VendorPage({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("vendor-page space-y-6", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1
            className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[#F5EDE8]"
            style={{ fontFamily: ORG_DISPLAY }}
          >
            {title}
          </h1>
          {subtitle && <p className="text-sm text-[#C4B0A8]/90 font-light max-w-2xl">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function VendorPanel({
  children,
  className,
  padding = true,
}: {
  children: ReactNode;
  className?: string;
  padding?: boolean;
}) {
  return <div className={cn("vendor-panel rounded-2xl", padding && "p-5 sm:p-6", className)}>{children}</div>;
}

export function VendorStatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "rust",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "rust" | "cream" | "gold" | "green";
}) {
  const accents = {
    rust: "from-[#AA2C1F]/25 to-[#E04A2F]/10",
    cream: "from-[#E5D4CC]/15 to-transparent",
    gold: "from-amber-500/20 to-transparent",
    green: "from-emerald-500/20 to-transparent",
  };
  return (
    <div className="vendor-stat-card group relative overflow-hidden rounded-2xl">
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-80", accents[accent])} />
      <div className="relative p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#C4B0A8]/80 font-medium">{label}</span>
          <div className="p-2 rounded-xl bg-black/20 border border-white/[0.06]">
            <Icon className="h-4 w-4 text-[#E5D4CC]/90" />
          </div>
        </div>
        <p className="text-2xl sm:text-[1.65rem] font-semibold text-[#F5EDE8] tabular-nums tracking-tight">{value}</p>
        {hint && <p className="text-xs text-[#A89088] mt-1.5 font-light">{hint}</p>}
      </div>
    </div>
  );
}

export function VendorLoading({ label = "Loading your control room…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
      <div className="vendor-loading-ring" aria-hidden />
      <p className="text-sm text-[#C4B0A8]/80 font-light tracking-wide">{label}</p>
    </div>
  );
}
