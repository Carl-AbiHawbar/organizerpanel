import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, X, ScanLine, KeyRound } from "lucide-react";
import { resolveDefaultVendorPath, useOrganizer } from "@/contexts/OrganizerContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { ORG_DISPLAY } from "@/lib/organizerBrand";
import type { PermissionLevel } from "@/services/organizerApi";

const WELCOME_KEY = "orgpanel:staff-welcome:v1";

/** Nav modules we surface in the welcome chip list (order matches sidebar). */
const MODULE_KEYS: { module: string; labelKey: string }[] = [
  { module: "dashboard", labelKey: "layout.navDashboard" },
  { module: "events", labelKey: "layout.navEvents" },
  { module: "orders", labelKey: "layout.navOrders" },
  { module: "attendees", labelKey: "layout.navAttendees" },
  { module: "checkin", labelKey: "layout.navCheckin" },
  { module: "pr", labelKey: "layout.navPr" },
  { module: "analytics", labelKey: "layout.navAnalytics" },
  { module: "finance", labelKey: "layout.navFinance" },
  { module: "users", labelKey: "layout.navUsers" },
  { module: "settings", labelKey: "layout.navSettings" },
  { module: "audit", labelKey: "layout.navAudit" },
];

function welcomeSeenKey(userId: string) {
  return `${WELCOME_KEY}:${userId}`;
}

/**
 * One-time welcome for non-root team members: explains what they can access and
 * nudges them to change the password the owner set for them.
 */
export default function StaffWelcomeBanner() {
  const { me, can } = useOrganizer();
  const { t } = useLanguage();
  const userId = me?.user.id;
  const [dismissed, setDismissed] = useState(() => {
    if (!userId || typeof window === "undefined") return true;
    return localStorage.getItem(welcomeSeenKey(userId)) === "1";
  });

  const accessChips = useMemo(() => {
    if (!me || me.user.isRoot) return [];
    return MODULE_KEYS.filter(({ module }) => (me.permissions[module] || "none") !== "none").map(
      ({ module, labelKey }) => ({
        module,
        label: t(labelKey),
        level: (me.permissions[module] || "none") as PermissionLevel,
      })
    );
  }, [me, t]);

  if (!me || me.user.isRoot || dismissed || accessChips.length === 0) return null;

  const firstName = (me.user.displayName || me.user.email).split(" ")[0];
  const orgName = me.org.name || t("layout.organizerFallback");
  const homeHref = resolveDefaultVendorPath(can, me.user.role);
  const primaryIsCheckin = can("checkin", "view");

  const dismiss = () => {
    if (userId) {
      try {
        localStorage.setItem(welcomeSeenKey(userId), "1");
      } catch {
        /* ignore */
      }
    }
    setDismissed(true);
  };

  return (
    <div className="mx-4 sm:mx-6 mt-4 sm:mt-5 mb-1">
      <div className="glass-card rounded-xl border border-tzc-dcdcb0/20 bg-gradient-to-r from-tzc-f6f6d6/[0.08] to-transparent p-4 sm:p-5 relative">
        <button
          type="button"
          onClick={dismiss}
          className="absolute top-3 right-3 h-9 w-9 inline-flex items-center justify-center rounded-lg text-tzc-9c9c78 hover:text-tzc-f6f6d6 hover:bg-tzc-f6f6d6/5"
          aria-label={t("layout.close")}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div className="shrink-0 p-2 rounded-xl bg-tzc-f6f6d6/10">
            <Sparkles className="h-5 w-5 text-tzc-dcdcb0" />
          </div>
          <div className="min-w-0 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-tzc-f6f6d6" style={{ fontFamily: ORG_DISPLAY }}>
                {t("layout.staffWelcomeTitle", { name: firstName })}
              </h2>
              <p className="text-sm text-tzc-c9c9a4 font-light mt-1 leading-relaxed">
                {t("layout.staffWelcomeBody", { org: orgName })}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {accessChips.map((c) => (
                <Badge
                  key={c.module}
                  variant="secondary"
                  className={
                    c.level === "edit"
                      ? "bg-success/10 text-success border border-success/20"
                      : "bg-amber-500/10 text-amber-200/90 border border-amber-500/20"
                  }
                >
                  {c.label}
                  <span className="opacity-70 ml-1">{c.level === "edit" ? "· edit" : "· view"}</span>
                </Badge>
              ))}
            </div>

            <p className="text-xs text-tzc-9c9c78 flex items-start gap-1.5">
              <KeyRound className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              {t("layout.staffWelcomePassword")}{" "}
              <Link to="/vendor/account" className="text-tzc-dcdcb0 underline underline-offset-2 hover:text-tzc-f6f6d6">
                {t("layout.accountSettings")}
              </Link>
            </p>

            <div className="flex flex-wrap gap-2 pt-0.5">
              {primaryIsCheckin ? (
                <Button
                  asChild
                  size="sm"
                  className="h-10 sm:h-9 bg-primary hover:bg-primary/90"
                >
                  <Link to="/vendor/checkin" onClick={dismiss}>
                    <ScanLine className="h-4 w-4 mr-1.5" />
                    {t("layout.staffWelcomeCheckin")}
                  </Link>
                </Button>
              ) : (
                <Button asChild size="sm" className="h-10 sm:h-9 bg-primary hover:bg-primary/90">
                  <Link to={homeHref} onClick={dismiss}>
                    {t("layout.staffWelcomeStart")}
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-10 sm:h-9 border-tzc-e8e8c4/25"
                onClick={dismiss}
              >
                {t("layout.staffWelcomeDismiss")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
