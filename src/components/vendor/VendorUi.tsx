import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import { useLanguage } from "@/contexts/LanguageContext";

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
    <div className={cn("vendor-page space-y-4 sm:space-y-6", className)}>
      <div
        data-assistant-band
        className={cn(
          "flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4",
          // Mobile: a full-bleed hairline divides the greeting + actions from the
          // dashboard content, matching every other page's header band.
          "-mx-4 px-4 pb-4 border-b border-[#E8E8C4]/10 sm:mx-0 sm:px-0 sm:pb-0 sm:border-0"
        )}
      >
        <div className="min-w-0">
          <h1
            className="text-2xl sm:text-[1.75rem] font-bold tracking-[0.02em] text-[#F6F6D6] leading-[1.14]"
            style={{ fontFamily: ORG_DISPLAY }}
          >
            {title}
          </h1>
          {subtitle && <p className="text-sm text-[#C9C9A4]/90 font-light max-w-2xl mt-1.5 sm:mt-1">{subtitle}</p>}
        </div>
        {actions && (
          <div
            data-assistant-anchor
            className={cn(
              "flex items-center gap-2",
              "-mx-4 px-4 overflow-x-auto overscroll-x-contain flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0",
              "sm:mx-0 sm:px-0 sm:overflow-visible sm:flex-wrap sm:justify-end sm:shrink-0"
            )}
          >
            {actions}
          </div>
        )}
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
  // Monochrome: every accent is a cream-shade gradient at a different intensity.
  const accents = {
    rust: "from-[#F6F6D6]/20 to-[#F6F6D6]/5",
    cream: "from-[#F6F6D6]/14 to-transparent",
    gold: "from-[#F6F6D6]/10 to-transparent",
    green: "from-[#F6F6D6]/16 to-transparent",
  };
  return (
    <div className="vendor-stat-card group relative overflow-hidden rounded-2xl">
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-80", accents[accent])} />
      <div className="relative p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#C9C9A4]/80 font-medium">{label}</span>
          <div className="p-2 rounded-xl bg-black/20 border border-[#F6F6D6]/[0.06]">
            <Icon className="h-4 w-4 text-[#E8E8C4]/90" />
          </div>
        </div>
        <p className="text-2xl sm:text-[1.65rem] font-semibold text-[#F6F6D6] tabular-nums tracking-normal">{value}</p>
        {hint && <p className="text-xs text-[#9C9C78] mt-1.5 font-light">{hint}</p>}
      </div>
    </div>
  );
}

export function VendorLoading({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
      <div className="vendor-loading-ring" aria-hidden />
      <p className="text-sm text-[#C9C9A4]/80 font-light tracking-wide">{label ?? t("kit.loadingControlRoom")}</p>
    </div>
  );
}

/**
 * Lightweight content-pane skeleton used as the inner Suspense fallback while a panel's
 * code chunk downloads. Mirrors the common panel shape (title → stat cards → table) so
 * the swap to the real panel causes minimal layout shift, instead of a centered spinner.
 */
export function VendorContentLoading() {
  const { t } = useLanguage();
  return (
    <div className="vendor-page space-y-6 animate-pulse p-4 sm:p-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("kit.loading")}</span>
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-[#F6F6D6]/10" />
        <div className="h-4 w-80 max-w-full rounded bg-[#F6F6D6]/[0.06]" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="vendor-stat-card h-24 rounded-2xl bg-[#F6F6D6]/[0.04]" />
        ))}
      </div>
      <div className="vendor-panel rounded-2xl h-64 bg-[#F6F6D6]/[0.03]" />
    </div>
  );
}
