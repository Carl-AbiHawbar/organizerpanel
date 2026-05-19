import { useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

const NAV_FOOTER_BG = "#232323";
const HERO_MEDIA_V = "?v=3";

export type HeroBannerId = 1 | 2 | 3 | 4 | 5;

export function heroBannerSrc(id: HeroBannerId): string {
  return `/media/hero-banners/hero-banner-${id}.png${HERO_MEDIA_V}`;
}

type BrandSubpageShellProps = {
  title: string;
  subtitle?: string;
  heroBanner: HeroBannerId;
  heroAlt: string;
  children: ReactNode;
};

export function BrandSubpageShell({ title, subtitle, heroBanner, heroAlt, children }: BrandSubpageShellProps) {
  const navigate = useNavigate();
  const { dir } = useLanguage();
  const heroSrc = heroBannerSrc(heroBanner);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-black">
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="relative z-0 pt-24">
        {/* Same placement as explore list pages (Artists / Festivals): top corner below nav */}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/");
          }}
          className={cn(
            "absolute top-[4.25rem] z-20 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4",
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <section className="relative z-0 min-h-[min(48vh,400px)] w-full overflow-hidden">
          <RasterWebpPicture
            src={heroSrc}
            alt={heroAlt}
            className="absolute inset-0 h-full w-full object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/25" aria-hidden />
          <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-transparent to-black/45" aria-hidden />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_0%,_rgba(0,0,0,0.35)_100%)]" aria-hidden />

          <div className="relative flex min-h-[min(48vh,400px)] flex-col justify-end px-4 pb-10 pt-16 md:px-10">
            <h1 className="max-w-4xl font-heading text-3xl font-bold leading-tight text-white drop-shadow-md md:text-5xl md:leading-[1.08]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 md:text-lg">{subtitle}</p>
            ) : null}
          </div>
        </section>

        <div className="container mx-auto max-w-5xl px-4 pb-24 pt-12">
          <div className={cn("mb-5 hidden w-full md:flex", dir === "rtl" ? "justify-end" : "justify-start")}>
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) navigate(-1);
                else navigate("/");
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Go back"
            >
              {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
            </button>
          </div>
          {children}
        </div>
      </div>

      <Footer />
    </div>
  );
}
