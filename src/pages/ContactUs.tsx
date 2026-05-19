import { useState } from "react";
import { Link } from "@/components/RouterLink";
import { Mail, MessageCircle, HelpCircle } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { getWhatsAppChatUrl } from "@/config/whatsapp";
import { SubpageGlassPanel } from "@/components/SubpageGlassPanel";

const SUPPORT_EMAIL = "support@tazaker.com";

export default function ContactUs() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const wa = getWhatsAppChatUrl();
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: t("pageContact.toastTitle"),
      description: t("pageContact.toastDesc"),
    });
    setForm({ name: "", email: "", message: "" });
  };

  return (
    <BrandSubpageShell
      title={t("footer.contactUs")}
      subtitle={t("pageContact.subtitle")}
      heroBanner={2}
      heroAlt={t("pageContact.heroAlt")}
    >
      <p className="mb-10 max-w-3xl text-lg leading-relaxed text-white/80">{t("pageContact.intro")}</p>

      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        <SubpageGlassPanel
          glow="primary-tr"
          className="rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-primary/40 hover:bg-white/[0.07]"
        >
          <a href={`mailto:${SUPPORT_EMAIL}`} className="group flex flex-col p-6">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform group-hover:scale-105">
              <Mail className="h-6 w-6" />
            </div>
            <h2 className="font-heading text-lg font-bold text-white">{t("pageContact.cardEmailTitle")}</h2>
            <p className="mt-1 text-sm text-white/55">{t("pageContact.cardEmailHint")}</p>
            <span className="mt-3 font-mono text-sm text-primary">{SUPPORT_EMAIL}</span>
          </a>
        </SubpageGlassPanel>

        <SubpageGlassPanel
          glow="white-tr"
          className="rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-white/25 hover:bg-white/[0.07]"
        >
          <Link to="/help" className="group flex flex-col p-6">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition-transform group-hover:scale-105">
              <HelpCircle className="h-6 w-6" />
            </div>
            <h2 className="font-heading text-lg font-bold text-white">{t("pageContact.cardHelpTitle")}</h2>
            <p className="mt-1 text-sm text-white/55">{t("pageContact.cardHelpHint")}</p>
            <span className="mt-3 text-sm font-medium text-white/90 underline-offset-2 group-hover:underline">
              {t("footer.helpCenter")} →
            </span>
          </Link>
        </SubpageGlassPanel>

        {wa ? (
          <SubpageGlassPanel
            glow="emerald-tr"
            className="rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-emerald-500/40 hover:bg-white/[0.07]"
          >
            <a href={wa} target="_blank" rel="noopener noreferrer" className="group flex flex-col p-6">
              <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 transition-transform group-hover:scale-105">
                <MessageCircle className="h-6 w-6" />
              </div>
              <h2 className="font-heading text-lg font-bold text-white">{t("pageContact.cardWaTitle")}</h2>
              <p className="mt-1 text-sm text-white/55">{t("pageContact.cardWaHint")}</p>
              <span className="mt-3 text-sm font-medium text-emerald-400/95">WhatsApp</span>
            </a>
          </SubpageGlassPanel>
        ) : (
          <SubpageGlassPanel glow="none" className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] opacity-70">
            <div className="flex flex-col p-6">
              <MessageCircle className="mb-3 h-6 w-6 text-white/40" />
              <p className="text-sm text-white/50">{t("pageContact.waUnavailable")}</p>
            </div>
          </SubpageGlassPanel>
        )}
      </div>

      <div className="relative mb-12 overflow-hidden rounded-2xl ring-1 ring-white/12">
        <RasterWebpPicture
          src={heroBannerSrc(3)}
          alt=""
          className="h-40 w-full object-cover md:h-52"
          loading="lazy"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
          aria-hidden
        />
      </div>

      <SubpageGlassPanel
        glow="primary-bl"
        className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.06)_inset] md:p-10"
      >
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold text-white">{t("pageContact.formTitle")}</h2>
            <p className="mt-1 text-sm text-white/55">{t("pageContact.formHint")}</p>
          </div>
          <RasterWebpPicture
            src={heroBannerSrc(1)}
            alt=""
            className="hidden h-20 w-32 rounded-lg object-cover opacity-80 ring-1 ring-white/10 md:block"
            loading="lazy"
          />
        </div>
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cu-name" className="text-white/80">
                {t("pageContact.nameLabel")}
              </Label>
              <Input
                id="cu-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="border-white/15 bg-black/40 text-white placeholder:text-white/35"
                placeholder={t("pageContact.namePh")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cu-email" className="text-white/80">
                {t("pageContact.emailLabel")}
              </Label>
              <Input
                id="cu-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="border-white/15 bg-black/40 text-white placeholder:text-white/35"
                placeholder={t("pageContact.emailPh")}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-msg" className="text-white/80">
              {t("pageContact.messageLabel")}
            </Label>
            <Textarea
              id="cu-msg"
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="min-h-[140px] border-white/15 bg-black/40 text-white placeholder:text-white/35"
              placeholder={t("pageContact.messagePh")}
              required
            />
          </div>
          <Button type="submit" variant="rustGradient">
            {t("pageContact.submit")}
          </Button>
        </form>
      </SubpageGlassPanel>
    </BrandSubpageShell>
  );
}
