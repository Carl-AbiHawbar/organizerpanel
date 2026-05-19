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

export default function PrivacyPolicy() {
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
            bannerId={2}
            alt={t("privacy.heroAlt")}
            src="/media/hero-banners/privacy-policy-custom.png"
            lighterOverlay
            borderClassName="ring-[#4a3636]/70"
          />
          <h1 className="text-3xl font-heading font-bold text-white mb-2">
            {t("privacy.title")}
          </h1>
          <p className="text-white/60 text-sm mb-10">
            {t("privacy.lastUpdated")}: {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </p>

          <div className="prose prose-invert prose-sm max-w-none space-y-8 text-white/85">
            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.introTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.intro")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.dataTitle")}
              </h2>
              <p className="leading-relaxed mb-3">
                {t("privacy.dataIntro")}
              </p>
              <ul className="list-disc pl-6 space-y-2 text-white/85">
                <li>{t("privacy.data1")}</li>
                <li>{t("privacy.data2")}</li>
                <li>{t("privacy.data3")}</li>
                <li>{t("privacy.data4")}</li>
                <li>{t("privacy.data5")}</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.useTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.use")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.sharingTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.sharing")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.securityTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.security")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.rightsTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.rights")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.cookiesTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.cookies")}{" "}
                <Link to="/cookies" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.cookiesPolicy")}
                </Link>.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.updatesTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.updates")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("privacy.contactTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("privacy.contact")}{" "}
                <Link to="/help" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.helpCenter")}
                </Link>
                {t("privacy.contactOr")}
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
