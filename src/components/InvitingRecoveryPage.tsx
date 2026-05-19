import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TazakerLogo } from "@/components/TazakerLogo";
import { cn } from "@/lib/utils";

type Primary =
  | { kind: "button"; label: string; onClick: () => void; icon?: LucideIcon }
  | { kind: "link"; label: string; to: string; icon?: LucideIcon };

export interface InvitingRecoveryPageProps {
  title: string;
  subtitle: string;
  primary: Primary;
  secondary?: { label: string; to: string };
  /** Optional small technical line (e.g. dev mode). */
  footnote?: string;
}

export function InvitingRecoveryPage({ title, subtitle, primary, secondary, footnote }: InvitingRecoveryPageProps) {
  const PrimaryIcon = primary.icon;

  return (
    <div
      className={cn(
        "min-h-screen flex flex-col items-center justify-center px-5 py-16",
        "bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,hsl(354_85%_92%)_0%,transparent_55%),linear-gradient(180deg,hsl(40_35%_97%)_0%,hsl(0_0%_100%)_45%,hsl(40_25%_96%)_100%)]"
      )}
    >
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-[hsl(354_30%_88%)] bg-white/90 shadow-[0_24px_80px_-24px_hsl(354_50%_20%/0.18)] backdrop-blur-sm">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 100% 0%, hsl(354 85% 55% / 0.12), transparent 55%), radial-gradient(ellipse 70% 50% at 0% 100%, hsl(43 55% 70% / 0.2), transparent 50%)",
          }}
        />
        <div className="relative px-8 py-10 sm:px-10 sm:py-12 text-center">
          <div className="mb-8 flex justify-center">
            <TazakerLogo size="md" showText inverted={false} />
          </div>
          <h1 className="mb-3 font-heading text-xl sm:text-2xl tracking-[0.12em] text-[hsl(0_0%_12%)] normal-case">
            {title}
          </h1>
          <p className="mb-8 text-[15px] leading-relaxed text-[hsl(0_0%_38%)] font-light">{subtitle}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-3">
            {primary.kind === "button" ? (
              <Button
                type="button"
                size="lg"
                className="rounded-full px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
                onClick={primary.onClick}
              >
                {PrimaryIcon && <PrimaryIcon className="mr-2 h-4 w-4" aria-hidden />}
                {primary.label}
              </Button>
            ) : (
              <Button asChild size="lg" className="rounded-full px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-md">
                <Link to={primary.to}>
                  {PrimaryIcon && <PrimaryIcon className="mr-2 h-4 w-4" aria-hidden />}
                  {primary.label}
                </Link>
              </Button>
            )}
            {secondary && (
              <Button asChild variant="outline" size="lg" className="rounded-full px-8 border-[hsl(354_25%_85%)] text-foreground hover:bg-[hsl(354_40%_97%)]">
                <Link to={secondary.to}>{secondary.label}</Link>
              </Button>
            )}
          </div>
          {footnote ? (
            <p className="mt-8 text-left text-[11px] leading-snug text-muted-foreground font-mono break-all opacity-90">{footnote}</p>
          ) : null}
          <p className={cn("text-xs text-muted-foreground font-light", footnote ? "mt-4" : "mt-8")}>
            Need help?{" "}
            <Link to="/help" className="text-primary underline-offset-4 hover:underline">
              Visit support
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
