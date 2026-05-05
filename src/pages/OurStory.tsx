import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

const NAV_FOOTER_BG = "#232323";

/**
 * First character of chapter body — Roman serif, bold, rust red.
 * `tall`: scale on Y only (origin bottom) so the letter stretches upward, not wider.
 */
function ChapterLead({ letter, tall }: { letter: string; tall?: boolean }) {
  return (
    <span
      className={cn(
        "font-serif font-bold not-italic !text-[#cf4b3a] [-webkit-text-fill-color:#cf4b3a]",
        tall &&
          "inline-block origin-bottom translate-y-[0.14em] scale-x-100 scale-y-[1.32] motion-reduce:translate-y-0 motion-reduce:scale-y-100",
      )}
      style={{
        color: "#cf4b3a",
        WebkitTextFillColor: "#cf4b3a",
      }}
    >
      {letter}
    </span>
  );
}

const TITLE_GRADIENT_CREAM_RUST =
  "bg-[linear-gradient(180deg,_#fffaf3_8%,_#f6ecd9_38%,_#e8d4b4_60%,_#cf4b3a_100%)] bg-clip-text text-transparent";

const TITLE_GRADIENT_CREAM =
  "bg-[linear-gradient(180deg,_#fffaf3_12%,_#f6ecd9_38%,_#e8d4b4_62%,_#1a1713_93%)] bg-clip-text text-transparent";

const TITLE_DROP_SHADOW =
  "[filter:drop-shadow(0_0.08em_0.04em_rgba(0,0,0,0.95))_drop-shadow(0_0.2em_0.28em_rgba(0,0,0,0.55))]";

/** 8-point asymmetric burst, painted with the same cream → rust ramp as the title. */
function BurstStar({ className, style }: { className?: string; style?: CSSProperties }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={style}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="8%" stopColor="#fffaf3" />
          <stop offset="38%" stopColor="#f6ecd9" />
          <stop offset="60%" stopColor="#e8d4b4" />
          <stop offset="100%" stopColor="#cf4b3a" />
        </linearGradient>
      </defs>
      <path
        d="M50 0 L54 41 L72 22 L58 46 L100 50 L58 54 L72 78 L54 59 L50 100 L46 59 L28 78 L42 54 L0 50 L42 46 L28 22 L46 41 Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

const OUR_STORY_NAV_GOLD_HIDE_SCROLL_PX = 28;

/** Minimal champagne-gold wash behind the nav (under `z-50`); fades out after scroll — Our Story only. */
function OurStoryNavGoldGlow() {
  const { dir } = useLanguage();
  const [atRestTop, setAtRestTop] = useState(() => {
    if (typeof window === "undefined") return true;
    const y = window.scrollY ?? document.documentElement.scrollTop ?? 0;
    return y <= OUR_STORY_NAV_GOLD_HIDE_SCROLL_PX;
  });

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY ?? document.documentElement.scrollTop ?? 0;
      setAtRestTop(y <= OUR_STORY_NAV_GOLD_HIDE_SCROLL_PX);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (typeof document === "undefined") return null;

  const goldLayers =
    dir === "rtl"
      ? {
          background: `
            radial-gradient(ellipse 95% 60% at 100% 0%, hsla(53, 46%, 88%, 0.21) 0%, transparent 52%),
            radial-gradient(ellipse 75% 50% at 94% 6%, hsla(51, 38%, 91%, 0.16) 0%, transparent 48%),
            radial-gradient(ellipse 150% 110% at 72% 32%, hsla(52, 32%, 90%, 0.095) 0%, transparent 62%),
            radial-gradient(ellipse 185% 130% at 55% 52%, hsla(48, 24%, 93%, 0.058) 0%, transparent 72%)
          `,
        }
      : {
          background: `
            radial-gradient(ellipse 95% 60% at 0% 0%, hsla(53, 46%, 88%, 0.21) 0%, transparent 52%),
            radial-gradient(ellipse 75% 50% at 6% 6%, hsla(51, 38%, 91%, 0.16) 0%, transparent 48%),
            radial-gradient(ellipse 150% 110% at 28% 32%, hsla(52, 32%, 90%, 0.095) 0%, transparent 62%),
            radial-gradient(ellipse 185% 130% at 45% 52%, hsla(48, 24%, 93%, 0.058) 0%, transparent 72%)
          `,
        };

  return createPortal(
    <div
      className={cn(
        "pointer-events-none fixed inset-0 z-[49] transition-opacity duration-300 ease-out",
        "hidden lg:block",
        atRestTop ? "opacity-100" : "opacity-0",
      )}
      aria-hidden
    >
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[min(48rem,78vh)] w-full [filter:blur(0.8px)]"
        style={goldLayers}
      />
    </div>,
    document.body,
  );
}

function ChapterLabel({ numeral, eyebrow }: { numeral: string; eyebrow: string }) {
  return (
    <div className="mb-7 flex items-center justify-center gap-3 font-mono text-[0.66rem] uppercase tracking-[0.4em] text-[#cf4b3a] sm:text-xs">
      <span aria-hidden className="h-px w-9 bg-[#cf4b3a]/45 sm:w-14" />
      <span className="font-bold">{numeral}</span>
      <span aria-hidden className="text-[#cf4b3a]/55">·</span>
      <span className="text-white/55">{eyebrow}</span>
      <span aria-hidden className="h-px w-9 bg-[#cf4b3a]/45 sm:w-14" />
    </div>
  );
}

function ChapterShell({
  children,
  contentAlign = "center",
}: {
  children: ReactNode;
  /** `start` / `end` pin the prose column and use extra padding on that side (mirror of each other); default centers. */
  contentAlign?: "center" | "start" | "end";
}) {
  return (
    <section
      className={cn(
        "relative py-14 sm:py-20",
        contentAlign === "start" && "pe-5 ps-14 sm:pe-8 sm:ps-20",
        contentAlign === "end" && "ps-5 pe-14 sm:ps-8 sm:pe-20",
        contentAlign === "center" && "px-5",
      )}
    >
      <div
        className={cn(
          "max-w-3xl",
          contentAlign === "start" && "ms-0 me-auto",
          contentAlign === "end" && "ms-auto me-0",
          contentAlign === "center" && "mx-auto",
        )}
      >
        {children}
      </div>
    </section>
  );
}

export default function OurStory() {
  const navigate = useNavigate();
  const { dir } = useLanguage();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-black text-white antialiased">
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
      <OurStoryNavGoldGlow />

      <main className="relative z-0">
        {/* Same back-arrow shell as explore list pages (Artists / Concerts / Festivals) */}
        <div className="relative z-0 pb-12 pt-24 md:pt-20">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
            className={cn(
              "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
              dir === "rtl" ? "right-4 left-auto" : "left-4",
            )}
            aria-label="Go back"
          >
            {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>

          {/* HERO — solid black (no photo) */}
          <section className="relative isolate flex min-h-[min(86vh,720px)] w-full flex-col overflow-hidden bg-black">
            <div className="container mx-auto flex min-h-[min(86vh,720px)] w-full flex-1 flex-col px-4 pt-5 md:pt-0">
              <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 sm:px-8">
                <div
                  className={cn(
                    "hidden w-full shrink-0 md:-mb-1 md:flex",
                    dir === "rtl" ? "justify-end" : "justify-start",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                    aria-label="Go back"
                  >
                    {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                  </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col justify-end pb-16 md:pb-20">
                  <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.42em] text-[#ffe3d7] backdrop-blur-sm sm:text-[0.7rem]">
                    <Sparkles className="h-3.5 w-3.5 text-[#cf4b3a]" aria-hidden />
                    Tazaker
                  </div>
                  <div className="flex items-end gap-3 sm:gap-5">
                    <h1
                      className={cn(
                        "min-w-0 flex-1 font-heading text-[clamp(2.6rem,9vw,6.25rem)] font-bold uppercase leading-[0.92] tracking-tight",
                        TITLE_DROP_SHADOW,
                        dir === "rtl" && "text-end",
                      )}
                    >
                      <span className={cn("inline-block", TITLE_GRADIENT_CREAM_RUST)}>Our Story</span>
                    </h1>
                    <div
                      className={cn(
                        "relative shrink-0 self-stretch",
                        "h-[clamp(2.6rem,9vw,6.25rem)] w-[clamp(4rem,12vw,7.5rem)]",
                        TITLE_DROP_SHADOW,
                        dir === "rtl" && "order-first",
                      )}
                      aria-hidden
                    >
                      <BurstStar
                        className={cn(
                          "absolute bottom-[8%] w-[clamp(1.5rem,3.4vw,2.6rem)]",
                          "ltr:right-[16%] rtl:left-[16%]",
                        )}
                        style={{ transform: "rotate(6deg)" }}
                      />
                      <BurstStar
                        className={cn(
                          "absolute top-[12%] w-[clamp(1rem,2.3vw,1.65rem)]",
                          "ltr:right-[55%] rtl:left-[55%]",
                        )}
                        style={{ transform: "rotate(-14deg)" }}
                      />
                      <BurstStar
                        className={cn(
                          "absolute top-[6%] w-[clamp(0.7rem,1.55vw,1.05rem)]",
                          "ltr:right-[6%] rtl:left-[6%]",
                        )}
                        style={{ transform: "rotate(22deg)" }}
                      />
                    </div>
                  </div>
                  <p className="mt-7 max-w-2xl font-heading text-lg italic leading-relaxed text-white/85 sm:text-xl md:text-[1.6rem] md:leading-[1.35]">
                    We are Tazaker, and we build the bridge between people and unforgettable events.
                  </p>
                  <div className="mt-12 flex items-center gap-3 text-[0.66rem] uppercase tracking-[0.4em] text-white/45">
                    <span aria-hidden className="block h-px w-10 bg-white/40" />
                    Scroll
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Chapter I — pulled-quote belief */}
        <ChapterShell>
          <ScrollReveal>
            <ChapterLabel numeral="I" eyebrow="A simple belief" />
            <blockquote className="relative ps-6 sm:ps-10">
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-1 w-px bg-gradient-to-b from-[#cf4b3a]/0 via-[#cf4b3a]/70 to-[#cf4b3a]/0",
                  dir === "rtl" ? "right-0" : "left-0",
                )}
              />
              <p className="font-heading text-2xl italic leading-relaxed text-white/95 sm:text-3xl md:text-[2.1rem] md:leading-[1.28]">
                Tazaker was born from a simple belief: buying a ticket should never feel like a task. It should feel
                like the first step into the experience.
              </p>
            </blockquote>
          </ScrollReveal>
        </ChapterShell>

        {/* Chapter II — two worlds */}
        <ChapterShell contentAlign="start">
          <ScrollReveal delay={60}>
            <ChapterLabel numeral="II" eyebrow="Two worlds, one team" />
            <p className="text-base leading-[1.85] text-white/80 sm:text-lg">
              <span className="inline-flex items-end gap-0">
                <ChapterLead letter="B" tall />
                <span>ehind </span>
              </span>
              Tazaker is a team of developers, engineers, designers,
              and event lovers who saw the same problem from two different worlds. As engineers, we noticed the gaps:
              slow booking flows, confusing ticket systems, messy check-ins, scattered event management, and platforms
              that made organizing harder than it should be. As people who love nightlife, concerts, gatherings,
              festivals, and live experiences, we knew how much better it could feel.
            </p>
            <div
              aria-hidden
              className="mx-auto mt-10 h-px w-24 bg-gradient-to-r from-transparent via-[#cf4b3a]/55 to-transparent"
            />
          </ScrollReveal>
        </ChapterShell>

        {/* Chapter III — built with magic */}
        <ChapterShell contentAlign="end">
          <ScrollReveal delay={60}>
            <ChapterLabel numeral="III" eyebrow="Built with precision, care, and a little magic" />
            <p className="text-base leading-[1.85] text-white/82 sm:text-lg">
              <span className="inline-flex items-end gap-0 whitespace-nowrap">
                <ChapterLead letter="S" tall />
                <span>o</span>
              </span>{" "}
              we started building Tazaker as a ticketing platform made
              with precision, care, and a little bit of magic. Every ticket, every event page, every booking flow,
              every scan at the door, and every organizer tool is designed to make the journey smoother for everyone
              involved.
            </p>
          </ScrollReveal>
        </ChapterShell>

        {/* Chapter IV — perfectionists */}
        <ChapterShell>
          <ScrollReveal delay={60}>
            <ChapterLabel numeral="IV" eyebrow="The details most people never see" />
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.035] p-6 backdrop-blur-sm sm:p-8">
              <span
                aria-hidden
                className="pointer-events-none absolute -top-px h-px w-24 bg-gradient-to-r from-transparent via-[#cf4b3a]/65 to-transparent ltr:left-6 rtl:right-6"
              />
              <p className="text-base leading-[1.85] text-white/85 sm:text-lg">
                We are perfectionists by nature. We think about the small details most people never see: the speed of
                checkout, the clarity of a ticket, the trust behind a QR code, the calm of a clean dashboard, and the
                relief of an organizer watching everything work exactly as planned.
              </p>
            </div>
          </ScrollReveal>
        </ChapterShell>

        {/* Chapter V — lovers of the scene */}
        <ChapterShell>
          <ScrollReveal delay={60}>
            <ChapterLabel numeral="V" eyebrow="Lovers of the scene" />
            <p className="text-center font-heading text-xl italic leading-relaxed text-white/90 sm:text-2xl md:text-[1.7rem] md:leading-[1.45]">
              But we are not only builders of systems. We are also lovers of the scene. We understand the rush before a
              big night, the energy of a packed venue, the pressure behind the door, and the beauty of turning an idea
              into a real event filled with real people.
            </p>
          </ScrollReveal>
        </ChapterShell>

        {/* Manifesto — That is why Tazaker exists */}
        <section className="relative isolate overflow-hidden px-5 py-20 sm:py-28">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_55%_at_50%_45%,rgba(207,75,58,0.18),transparent_70%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
          <div className="mx-auto max-w-3xl text-center">
            <ScrollReveal>
              <h2
                className={cn(
                  "text-center font-heading text-3xl font-bold leading-snug sm:text-5xl md:text-6xl",
                  TITLE_DROP_SHADOW,
                )}
              >
                <span className={cn("inline-block", TITLE_GRADIENT_CREAM)}>
                  That is why Tazaker exists.
                </span>
              </h2>
              <ul className="mx-auto mt-12 max-w-xl space-y-4 text-start text-base leading-relaxed text-white/90 sm:text-lg">
                {[
                  "To help organizers sell smarter.",
                  "To help guests book easier.",
                  "To make ticketing feel modern, reliable, and effortless.",
                  "To turn the chaos of events into something beautifully organized.",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3.5">
                    <span
                      aria-hidden
                      className="mt-[0.4em] h-[1.15em] w-px shrink-0 rounded-full bg-gradient-to-b from-[#cf4b3a]/0 via-[#cf4b3a]/80 to-[#cf4b3a]/0 shadow-[0_0_12px_rgba(207,75,58,0.35)]"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </ScrollReveal>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
        </section>

        {/* Our belief — divider + hero quote */}
        <section className="relative px-5 py-20 sm:py-28">
          <div className="mx-auto max-w-3xl">
            <ScrollReveal>
              <div className="mb-8 flex items-center justify-center gap-3 font-mono text-[0.66rem] uppercase tracking-[0.42em] text-white/55 sm:text-xs">
                <span aria-hidden className="h-px w-12 bg-white/30 sm:w-16" />
                Our belief
                <span aria-hidden className="h-px w-12 bg-white/30 sm:w-16" />
              </div>
              <Sparkles className="mx-auto mb-7 h-7 w-7 text-[#cf4b3a]/85" aria-hidden />
              <p
                className={cn(
                  "text-center font-heading text-2xl font-bold leading-snug sm:text-3xl md:text-4xl",
                  TITLE_DROP_SHADOW,
                )}
              >
                <span className={cn("inline-block", TITLE_GRADIENT_CREAM)}>
                  A ticket is more than a code on a screen.
                </span>
              </p>
              <p className="mx-auto mt-7 max-w-2xl text-center text-base leading-relaxed text-white/80 sm:text-lg">
                It is a promise, a plan, a doorway, and sometimes the beginning of a story people will remember.
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* The next chapter is yours */}
        <section className="relative isolate overflow-hidden px-5 pb-28 pt-12 sm:pb-32 sm:pt-16">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_30%,rgba(255,250,243,0.07),transparent_70%)]"
          />
          <div className="mx-auto max-w-3xl text-center">
            <ScrollReveal>
              <h2
                className={cn(
                  "font-heading text-3xl font-bold uppercase tracking-[0.06em] sm:text-5xl md:text-6xl",
                  TITLE_DROP_SHADOW,
                )}
              >
                <span className={cn("inline-block", TITLE_GRADIENT_CREAM_RUST)}>The next chapter is yours.</span>
              </h2>
              <p className="mx-auto mt-9 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
                Whether you are creating an event, booking a table, scanning guests, selling tickets, or discovering
                your next night out, Tazaker is here to make every step feel seamless.
              </p>
              <div
                aria-hidden
                className="mx-auto mt-12 h-px w-24 bg-gradient-to-r from-transparent via-[#cf4b3a]/55 to-transparent"
              />
            </ScrollReveal>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
