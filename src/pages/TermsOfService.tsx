import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { SubpageCompactHero } from "@/components/SubpageCompactHero";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

const NAV_FOOTER_BG = "#232323";

export default function TermsOfService() {
  const navigate = useNavigate();
  const { t, dir } = useLanguage();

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
      <Navigation
        solidBackground
        logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png"
        lightBackdropForMenu
      />

      <div className="relative z-0 pb-20 pt-24">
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

        <section className="container mx-auto px-4">
        <div className="mx-auto max-w-[720px] pt-6 md:pt-1">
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
          <SubpageCompactHero
            bannerId={4}
            alt={t("terms.heroAlt")}
            src="/media/hero-banners/terms-of-service-custom.png"
            lighterOverlay
            borderClassName="ring-[#4a3636]/70"
          />
          <h1 className="mb-2 font-heading text-3xl font-bold text-white">{t("terms.title")}</h1>
          <p className="mb-10 text-sm text-white/60">
            {t("terms.lastUpdated")}:{" "}
            {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </p>

          <div className="prose prose-invert prose-sm max-w-none space-y-8 text-white/85">
            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.introTitle")}</h2>
              <p className="leading-relaxed">{t("terms.intro")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.agreementTitle")}</h2>
              <p className="leading-relaxed">{t("terms.agreement")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.platformTitle")}</h2>
              <p className="leading-relaxed">{t("terms.platform")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.accountsTitle")}</h2>
              <p className="leading-relaxed">{t("terms.accounts")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.ticketingTitle")}</h2>
              <p className="leading-relaxed">{t("terms.ticketing")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.conductTitle")}</h2>
              <p className="leading-relaxed">{t("terms.conduct")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.ipTitle")}</h2>
              <p className="leading-relaxed">{t("terms.ip")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.disclaimerTitle")}</h2>
              <p className="leading-relaxed">{t("terms.disclaimer")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.limitationTitle")}</h2>
              <p className="leading-relaxed">{t("terms.limitation")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.lawTitle")}</h2>
              <p className="leading-relaxed">{t("terms.law")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.relatedTitle")}</h2>
              <p className="leading-relaxed">
                {t("terms.relatedLead")}
                <Link to="/privacy" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.privacyPolicy")}
                </Link>
                {t("terms.relatedMid")}
                <Link to="/cookies" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.cookiesPolicy")}
                </Link>
                .
              </p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.changesTitle")}</h2>
              <p className="leading-relaxed">{t("terms.changes")}</p>
            </section>

            <section>
              <h2 className="mb-3 font-heading text-xl font-semibold text-white">{t("terms.contactTitle")}</h2>
              <p className="leading-relaxed">
                {t("terms.contact")}{" "}
                <Link to="/help" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.helpCenter")}
                </Link>
                {t("terms.contactOr")}
              </p>
            </section>
          </div>
        </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
