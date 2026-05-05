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

export default function CookiesPolicy() {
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
            bannerId={3}
            alt={t("cookies.heroAlt")}
            src="/media/hero-banners/cookies-policy-custom.png"
            lighterOverlay
            borderClassName="ring-[#4a3636]/70"
          />
          <h1 className="text-3xl font-heading font-bold text-white mb-2">
            {t("cookies.title")}
          </h1>
          <p className="text-white/60 text-sm mb-10">
            {t("cookies.lastUpdated")}: {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </p>

          <div className="prose prose-invert prose-sm max-w-none space-y-8 text-white/85">
            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.introTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.intro")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.whatTitle")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.what", "Cookies are small text files that are placed on your device (computer, tablet, or mobile) when you visit a website. They are widely used to make websites work more efficiently, to remember your preferences, and to provide information to the site owners.")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.howTitle", "3. How we use cookies")}
              </h2>
              <p className="leading-relaxed mb-3">
                {t("cookies.howIntro", "We use cookies to:")}
              </p>
              <ul className="list-disc pl-6 space-y-2 text-white/85">
                <li>{t("cookies.use1", "Keep you signed in and manage your session")}</li>
                <li>{t("cookies.use2", "Remember your language and display preferences")}</li>
                <li>{t("cookies.use3", "Understand how you use our site so we can improve it")}</li>
                <li>{t("cookies.use4", "Ensure security and prevent fraud")}</li>
                <li>{t("cookies.use5", "Deliver relevant content and advertising (where applicable)")}</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.typesTitle", "4. Types of cookies we use")}
              </h2>
              <ul className="space-y-4">
                <li>
                  <strong className="text-white">{t("cookies.essential", "Essential cookies")}</strong>
                  <span className="block text-white/75 text-sm mt-1">
                    {t("cookies.essentialDesc", "Required for the website to function. They enable core features such as security, network management, and account access. You cannot opt out of these.")}
                  </span>
                </li>
                <li>
                  <strong className="text-white">{t("cookies.preference", "Preference cookies")}</strong>
                  <span className="block text-white/75 text-sm mt-1">
                    {t("cookies.preferenceDesc", "Remember your choices (e.g. language, region) to give you a more personalised experience.")}
                  </span>
                </li>
                <li>
                  <strong className="text-white">{t("cookies.analytics", "Analytics cookies")}</strong>
                  <span className="block text-white/75 text-sm mt-1">
                    {t("cookies.analyticsDesc", "Help us understand how visitors interact with our website by collecting and reporting information anonymously.")}
                  </span>
                </li>
                <li>
                  <strong className="text-white">{t("cookies.marketing", "Marketing cookies")}</strong>
                  <span className="block text-white/75 text-sm mt-1">
                    {t("cookies.marketingDesc", "May be used to deliver relevant ads and to track the effectiveness of our campaigns. You can opt out via your browser or our cookie settings.")}
                  </span>
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.manageTitle", "5. Managing cookies")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.manage", "You can control and manage cookies through your browser settings. Most browsers allow you to refuse or accept cookies, or to delete existing cookies. Please note that blocking certain cookies may affect how our website works and your user experience.")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.thirdPartyTitle", "6. Third-party cookies")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.thirdParty", "In addition to our own cookies, we may allow trusted third parties (e.g. analytics or payment providers) to place cookies on your device. Their use of cookies is governed by their own privacy and cookie policies.")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.updatesTitle", "7. Updates")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.updates", "We may update this Cookies Policy from time to time. We will post the revised policy on this page and update the “Last updated” date. We encourage you to review this policy periodically.")}
              </p>
            </section>

            <section>
              <h2 className="text-xl font-heading font-semibold text-white mb-3">
                {t("cookies.contactTitle", "8. Contact")}
              </h2>
              <p className="leading-relaxed">
                {t("cookies.contact", "If you have questions about our use of cookies, please contact us via our ")}
                <Link to="/help" className="text-white underline underline-offset-2 hover:text-white/90">
                  {t("footer.helpCenter")}
                </Link>
                {t("cookies.contactOr", " or the contact details provided on our website.")}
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
