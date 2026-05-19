import { cn } from "@/lib/utils";

/** Blurred orb presets matching Refunds / Help / Contact subpage cards (footer theme). */
export const SUBPAGE_GLASS_GLOW: Record<string, string> = {
  "primary-tr": "absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/20 blur-2xl",
  "primary-tr-sm": "absolute -right-5 -top-5 h-24 w-24 rounded-full bg-primary/18 blur-xl",
  "primary-bl": "absolute -left-8 bottom-0 h-32 w-32 rounded-full bg-primary/15 blur-2xl",
  "primary-bl-sm": "absolute -left-5 bottom-0 h-24 w-24 rounded-full bg-primary/12 blur-xl",
  "amber-bl": "absolute -left-6 bottom-0 h-28 w-28 rounded-full bg-amber-400/15 blur-2xl",
  "emerald-tr": "absolute -right-6 -top-6 h-28 w-28 rounded-full bg-emerald-400/12 blur-2xl",
  /** Footer help / Contact cards — soft white corner neon */
  "white-tr": "absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-3xl",
  "white-bl": "absolute -left-8 bottom-0 h-32 w-32 rounded-full bg-white/[0.09] blur-2xl",
};

export type SubpageGlassGlow = keyof typeof SUBPAGE_GLASS_GLOW | "none";

type SubpageGlassPanelProps = {
  children: React.ReactNode;
  /** Outer shell: border, background, padding, layout. */
  className?: string;
  glow?: SubpageGlassGlow;
};

/**
 * Footer / brand subpage card shell: soft frosted panel + blurred color orb (same language as Refunds).
 */
export function SubpageGlassPanel({ children, className, glow = "primary-tr" }: SubpageGlassPanelProps) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      {glow !== "none" ? (
        <div className={cn("pointer-events-none", SUBPAGE_GLASS_GLOW[glow])} aria-hidden />
      ) : null}
      <div className="relative z-[1]">{children}</div>
    </div>
  );
}
