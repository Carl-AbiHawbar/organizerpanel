import { Link } from "@/components/RouterLink";
import { Sparkles } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { SubpageGlassPanel } from "@/components/SubpageGlassPanel";

export default function OurStory() {
  const { t } = useLanguage();

  return (
    <BrandSubpageShell
      title={t("footer.ourStory")}
      subtitle={t("pageStory.subtitle")}
      heroBanner={1}
      heroAlt={t("pageStory.heroAlt")}
    >
      <div className="mb-16 grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.35em] text-primary">{t("pageStory.kicker1")}</p>
          <h2 className="font-heading text-3xl font-bold text-white md:text-4xl">{t("pageStory.ch1Title")}</h2>
          <p className="mt-5 leading-relaxed text-white/78">{t("pageStory.ch1Body")}</p>
        </div>
        <div className="relative">
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-primary/30 via-transparent to-white/5 blur-xl" aria-hidden />
          <RasterWebpPicture
            src={heroBannerSrc(2)}
            alt=""
            className="relative z-[1] aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-white/15"
            loading="lazy"
          />
        </div>
      </div>

      <div className="mb-16 grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="order-2 lg:order-1">
          <RasterWebpPicture
            src={heroBannerSrc(3)}
            alt=""
            className="aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-white/15"
            loading="lazy"
          />
        </div>
        <div className="order-1 lg:order-2">
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.35em] text-white/45">{t("pageStory.kicker2")}</p>
          <h2 className="font-heading text-3xl font-bold text-white md:text-4xl">{t("pageStory.ch2Title")}</h2>
          <p className="mt-5 leading-relaxed text-white/78">{t("pageStory.ch2Body")}</p>
        </div>
      </div>

      <blockquote className="relative mx-auto mb-16 max-w-3xl px-4 text-center">
        <Sparkles className="mx-auto mb-4 h-8 w-8 text-primary/80" aria-hidden />
        <p className="font-heading text-xl italic leading-relaxed text-white/90 md:text-2xl">{t("pageStory.quote")}</p>
      </blockquote>

      <div className="mb-12 grid gap-6 sm:grid-cols-2">
        <RasterWebpPicture
          src={heroBannerSrc(4)}
          alt=""
          className="h-56 w-full rounded-2xl object-cover ring-1 ring-white/10 sm:h-64"
          loading="lazy"
        />
        <RasterWebpPicture
          src={heroBannerSrc(5)}
          alt=""
          className="h-56 w-full rounded-2xl object-cover ring-1 ring-white/10 sm:h-64"
          loading="lazy"
        />
      </div>

      <SubpageGlassPanel
        glow="primary-tr"
        className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-8 md:p-12"
      >
        <h2 className="font-heading text-2xl font-bold text-white md:text-3xl">{t("pageStory.ch3Title")}</h2>
        <p className="mt-5 max-w-3xl leading-relaxed text-white/75">{t("pageStory.ch3Body")}</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Link to="/events">
            <Button variant="rustGradient" className="h-11 px-8">
              {t("pageStory.ctaEvents")}
            </Button>
          </Link>
          <Link to="/iamorganizer">
            <Button size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10">
              {t("pageStory.ctaOrganizer")}
            </Button>
          </Link>
        </div>
      </SubpageGlassPanel>
    </BrandSubpageShell>
  );
}
