import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@/components/RouterLink";
import { useNavigate } from "react-router-dom";
import { Search, CreditCard, Ticket, Users, Calendar, Shield, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/contexts/LanguageContext";
import type { LucideIcon } from "lucide-react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { cn } from "@/lib/utils";

/** lg+ four-column row: top-corner wash; steps down visual left → right (`visualGlowIndex`). */
const ORGANIZER_CORNER_GLOW_ALPHA_LG = [0.18, 0.125, 0.075, 0.038] as const;
const ORGANIZER_CORNER_GLOW_ALPHA_SM = 0.13;

/** Same layout for bottom inline-start corner; softer than top; steps down visual left → right. */
const ORGANIZER_CORNER_GLOW_BOTTOM_ALPHA_LG = [0.085, 0.058, 0.034, 0.017] as const;
const ORGANIZER_CORNER_GLOW_BOTTOM_ALPHA_SM = 0.065;

function HowStepCard({
  step,
  icon: Icon,
  title,
  body,
  visualGlowIndex,
}: {
  step: number;
  icon: LucideIcon;
  title: string;
  body: string;
  /** 0 = visual-left column on desktop (`lg`): strongest rust glow; up to 3 = softest */
  visualGlowIndex: number;
}) {
  const { dir } = useLanguage();
  const bounded = Math.min(Math.max(visualGlowIndex, 0), ORGANIZER_CORNER_GLOW_ALPHA_LG.length - 1);
  const alphaTopLg = ORGANIZER_CORNER_GLOW_ALPHA_LG[bounded];
  const alphaBottomLg = ORGANIZER_CORNER_GLOW_BOTTOM_ALPHA_LG[bounded];

  const cornerRadialTop = (alpha: number) =>
    dir === "rtl"
      ? `radial-gradient(ellipse 118% 92% at 100% 0%, rgba(207,75,58,${alpha}) 0%, transparent 66%)`
      : `radial-gradient(ellipse 118% 92% at 0% 0%, rgba(207,75,58,${alpha}) 0%, transparent 66%)`;

  const cornerRadialBottom = (alpha: number) =>
    dir === "rtl"
      ? `radial-gradient(ellipse 118% 92% at 100% 100%, rgba(207,75,58,${alpha}) 0%, transparent 66%)`
      : `radial-gradient(ellipse 118% 92% at 0% 100%, rgba(207,75,58,${alpha}) 0%, transparent 66%)`;

  const cornerGlowTopClass =
    "pointer-events-none absolute top-0 z-0 h-[min(9.5rem,46%)] w-[min(10.75rem,56%)] ltr:left-0 rtl:right-0";

  const cornerGlowBottomClass =
    "pointer-events-none absolute bottom-0 z-0 h-[min(9.5rem,46%)] w-[min(10.75rem,56%)] ltr:left-0 rtl:right-0";

  return (
    <div className="glass-card explore-filters-shell relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center sm:p-7">
      <div
        aria-hidden
        className={cn(cornerGlowTopClass, "max-lg:block lg:hidden")}
        style={{ background: cornerRadialTop(ORGANIZER_CORNER_GLOW_ALPHA_SM) }}
      />
      <div
        aria-hidden
        className={cn(cornerGlowTopClass, "hidden lg:block")}
        style={{ background: cornerRadialTop(alphaTopLg) }}
      />
      <div
        aria-hidden
        className={cn(cornerGlowBottomClass, "max-lg:block lg:hidden")}
        style={{ background: cornerRadialBottom(ORGANIZER_CORNER_GLOW_BOTTOM_ALPHA_SM) }}
      />
      <div
        aria-hidden
        className={cn(cornerGlowBottomClass, "hidden lg:block")}
        style={{ background: cornerRadialBottom(alphaBottomLg) }}
      />
      {/* Rust accent matches For Event Goers timeline icons (#cf4b3a). */}
      <div className="relative z-[1] flex min-h-0 flex-col text-center">
        <div className="mx-auto mb-1 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#cf4b3a]/40 bg-[#cf4b3a]/10 text-[#cf4b3a]">
          <Icon
            className="h-6 w-6 drop-shadow-[0_0_8px_rgba(207,75,58,0.55)]"
            strokeWidth={1.75}
            aria-hidden
          />
        </div>
        <span className="mx-auto mb-3.5 text-sm font-bold tabular-nums leading-none text-[#ffe3d7]">{step}</span>
        <h3 className="font-heading text-base font-bold text-white">{title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-white/70">{body}</p>
      </div>
    </div>
  );
}

const HOW_IT_WORKS_NAV_GLOW_HIDE_SCROLL_PX = 28;

/**
 * Same explore-page neon (`event-detail-nav-neon-sun--explore`) behind the nav as Festivals /
 * Artists — `z-[49]` under the bar (`z-50`). On How it works only: wrapper fades out after scroll.
 */
function HowItWorksNavCornerGlow() {
  const [atRestTop, setAtRestTop] = useState(() => {
    if (typeof window === "undefined") return true;
    const y = window.scrollY ?? document.documentElement.scrollTop ?? 0;
    return y <= HOW_IT_WORKS_NAV_GLOW_HIDE_SCROLL_PX;
  });

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY ?? document.documentElement.scrollTop ?? 0;
      setAtRestTop(y <= HOW_IT_WORKS_NAV_GLOW_HIDE_SCROLL_PX);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "pointer-events-none fixed inset-0 z-[49] transition-opacity duration-300 ease-out",
        "hidden lg:block",
        atRestTop ? "opacity-100" : "opacity-0",
      )}
      aria-hidden
    >
      <div className="event-detail-nav-neon-sun event-detail-nav-neon-sun--explore event-detail-nav-neon-sun--pulse pointer-events-none fixed top-0" />
    </div>,
    document.body,
  );
}

export default function HowItWorks() {
  const navigate = useNavigate();
  const { t, dir } = useLanguage();

  const buyerSteps: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Search, titleKey: "howItWorks.buyer1Title", descKey: "howItWorks.buyer1Desc" },
    { icon: Ticket, titleKey: "howItWorks.buyer2Title", descKey: "howItWorks.buyer2Desc" },
    { icon: CreditCard, titleKey: "howItWorks.buyer3Title", descKey: "howItWorks.buyer3Desc" },
    { icon: Shield, titleKey: "howItWorks.buyer4Title", descKey: "howItWorks.buyer4Desc" },
  ];

  const organizerSteps: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Users, titleKey: "howItWorks.org1Title", descKey: "howItWorks.org1Desc" },
    { icon: Calendar, titleKey: "howItWorks.org2Title", descKey: "howItWorks.org2Desc" },
    { icon: Ticket, titleKey: "howItWorks.org3Title", descKey: "howItWorks.org3Desc" },
    { icon: CreditCard, titleKey: "howItWorks.org4Title", descKey: "howItWorks.org4Desc" },
  ];

  const whyItems: { icon: LucideIcon; titleKey: string; descKey: string }[] = [
    { icon: Shield, titleKey: "howItWorks.why1Title", descKey: "howItWorks.why1Desc" },
    { icon: Ticket, titleKey: "howItWorks.why2Title", descKey: "howItWorks.why2Desc" },
    { icon: Users, titleKey: "howItWorks.why3Title", descKey: "howItWorks.why3Desc" },
  ];

  return (
    <div className="min-h-screen bg-black">
      <HowItWorksNavCornerGlow />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
      <div className="relative z-0 pb-12 pt-24 md:pt-20">
        <button
          type="button"
          onClick={() => navigate("/")}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4",
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <div className="container mx-auto px-4 pt-6 md:pt-1" dir={dir} aria-label={t("nav.howItWorks")}>
          <div className="mx-auto max-w-6xl">
            <div className={cn("mb-8 flex flex-col gap-2 md:mb-0 md:gap-3")}>
              <div className={cn("hidden w-full md:flex", dir === "rtl" ? "justify-end" : "justify-start")}>
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        <section
          className="relative isolate mt-6 w-full overflow-hidden bg-black/40 backdrop-blur-[3px] md:mt-8"
          aria-labelledby="how-it-works-hero-heading"
        >
          <div className="pointer-events-none absolute inset-0 bg-black/50" aria-hidden />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/85 via-black/35 to-black/75"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.07] via-transparent to-black/55"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 shadow-[inset_0_28px_48px_rgba(0,0,0,0.55),inset_0_-20px_40px_rgba(0,0,0,0.45)]"
            aria-hidden
          />

          <div className="relative z-[1] mx-auto max-w-7xl px-4 py-7 sm:py-8 md:px-8 md:py-10">
            <h1 className="text-center font-heading text-[clamp(1.2rem,3.6vw,2.85rem)] font-bold uppercase leading-none tracking-[0.08em] sm:whitespace-nowrap sm:tracking-[0.08em] [filter:drop-shadow(0_0.08em_0.04em_rgba(0,0,0,0.95))_drop-shadow(0_0.2em_0.28em_rgba(0,0,0,0.55))]">
              <span
                id="how-it-works-hero-heading"
                className="inline-block bg-[linear-gradient(180deg,_#fffaf3_12%,_#f6ecd9_38%,_#e8d4b4_62%,_#1a1713_93%)] bg-clip-text text-transparent"
              >
                {t("howItWorks.pageTitle")}
              </span>
            </h1>
          </div>
        </section>

        <div className="container mx-auto px-4 pt-5 md:pt-6" dir={dir}>
          <div className="mx-auto max-w-6xl space-y-6 md:space-y-7">
            <ScrollReveal className="pt-0 md:pt-1">
              <div className="text-center">
                <h2 className="font-heading text-xl font-bold text-white sm:text-2xl">
                  {t("howItWorks.buyersTitle")}
                </h2>
                <p className="mt-2 text-sm text-white/65 sm:text-base">{t("howItWorks.buyersSubtitle")}</p>
              </div>
              <div className="glass-card explore-filters-shell relative mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7 md:p-8">
                <div
                  className="pointer-events-none absolute -top-px left-1/2 h-px w-32 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#ff4d4d]/90 to-transparent shadow-[0_0_14px_rgba(248,62,62,0.8)] sm:w-44"
                  aria-hidden
                />
                <div className="relative mb-6 mt-4 hidden md:block">
                  <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-[#8f1d1d]/50 via-[#ff4d4d] to-[#8f1d1d]/50 shadow-[0_0_12px_rgba(248,62,62,0.7)]" />
                  <div className="relative grid grid-cols-4">
                    {buyerSteps.map((row, index) => (
                      <div key={row.titleKey} className="relative flex justify-center">
                        <row.icon
                          className={cn(
                            "absolute -top-8 h-6 text-[#cf4b3a] drop-shadow-[0_0_8px_rgba(207,75,58,0.55)]",
                            index === 1 ? "w-7" : "w-6",
                          )}
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#ff6a6a]/80 bg-black text-xl font-extrabold text-[#ffe3d7] shadow-[0_0_0_2px_rgba(255,60,60,0.25),0_0_18px_rgba(255,70,70,0.7)]">
                          {index + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <ol className="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-x-8 md:gap-y-9 xl:grid-cols-4 xl:gap-8">
                  {buyerSteps.map((row, index) => (
                    <li key={row.titleKey} className="text-center">
                      <div className="mb-2.5 flex items-center justify-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-primary/40 bg-primary/15 text-xs font-bold text-primary md:hidden">
                          {index + 1}
                        </span>
                        <row.icon className="h-6 w-6 text-primary md:hidden" strokeWidth={1.75} aria-hidden />
                      </div>
                      <h3 className="font-heading text-base font-bold uppercase tracking-wide text-white">
                        {t(row.titleKey)}
                      </h3>
                      <p className="mx-auto mt-2 max-w-[26ch] text-sm leading-relaxed text-white/70">{t(row.descKey)}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="mt-10 flex justify-center">
                <Button asChild variant="rustGradient" className="h-11 px-8 text-sm font-medium tracking-wide">
                  <Link to="/events">{t("howItWorks.ctaBrowse")}</Link>
                </Button>
              </div>
            </ScrollReveal>

            <ScrollReveal className="pt-10 md:pt-12" delay={70}>
              <div className="text-center">
                <h2 className="font-heading text-xl font-bold text-white sm:text-2xl">
                  {t("howItWorks.organizersTitle")}
                </h2>
                <p className="mt-2 text-sm text-white/65 sm:text-base">{t("howItWorks.organizersSubtitle")}</p>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                {organizerSteps.map((row, index) => (
                  <HowStepCard
                    key={row.titleKey}
                    step={index + 1}
                    visualGlowIndex={dir === "rtl" ? organizerSteps.length - 1 - index : index}
                    icon={row.icon}
                    title={t(row.titleKey)}
                    body={t(row.descKey)}
                  />
                ))}
              </div>
              <div className="mt-10 flex justify-center">
                <Button
                  asChild
                  variant="outline"
                  className="h-11 rounded-full border-white/25 bg-transparent px-8 text-sm font-medium tracking-wide text-white shadow-[inset_10px_0_14px_-8px_rgba(255,255,255,0.22),inset_-10px_0_14px_-8px_rgba(255,255,255,0.22)] hover:bg-white/10"
                >
                  <Link to="/vendor/auth">{t("howItWorks.ctaOrganizer")}</Link>
                </Button>
              </div>
            </ScrollReveal>

            <ScrollReveal className="pt-14 md:pt-16" delay={100}>
              <div className="glass-card explore-filters-shell how-it-works-why-shell mx-auto max-w-5xl rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-10 sm:px-10 sm:py-12">
                <h2
                  id="how-it-works-why-heading"
                  className="text-center font-heading text-xl font-bold uppercase leading-none tracking-[0.08em] text-white sm:text-2xl sm:tracking-[0.08em] [filter:drop-shadow(0_0.08em_0.04em_rgba(0,0,0,0.95))_drop-shadow(0_0.2em_0.28em_rgba(0,0,0,0.55))]"
                >
                  <span className="inline-block bg-[linear-gradient(180deg,_#fffaf3_12%,_#f6ecd9_38%,_#e8d4b4_62%,_#1a1713_93%)] bg-clip-text text-transparent">
                    {t("howItWorks.whyTitle")}
                  </span>
                </h2>
                <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
                  {whyItems.map((row) => (
                    <div
                      key={row.titleKey}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-5 text-center"
                    >
                      <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.08] text-primary">
                        <row.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                      </div>
                      <h3 className="font-heading text-sm font-bold uppercase tracking-wide text-white sm:text-base">
                        {t(row.titleKey)}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/65">{t(row.descKey)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
