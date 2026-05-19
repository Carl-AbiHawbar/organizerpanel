import { useState } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { BrandSubpageShell, heroBannerSrc } from "@/components/BrandSubpageShell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { SubpageGlassPanel } from "@/components/SubpageGlassPanel";

const SUPPORT_EMAIL = "support@tazaker.com";

const FAQ_KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export default function Help() {
  const { t, dir } = useLanguage();
  const { toast } = useToast();
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: t("help.toastTitle"),
      description: t("help.toastDesc"),
    });
    setFormData({ name: "", email: "", message: "" });
  };

  return (
    <BrandSubpageShell
      title={t("help.pageTitle")}
      subtitle={t("help.pageSubtitle")}
      heroBanner={1}
      heroAlt={t("help.heroAlt")}
    >
      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        <SubpageGlassPanel
          glow="primary-tr"
          className="rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-primary/40 hover:bg-white/[0.07]"
        >
          <a href={`mailto:${SUPPORT_EMAIL}`} className="group flex flex-col p-6 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform group-hover:scale-105">
              <Mail className="h-6 w-6" />
            </div>
            <h3 className="font-heading font-bold text-white">{t("help.cardEmailTitle")}</h3>
            <p className="mt-2 text-sm text-white/75">{t("help.cardEmailLine")}</p>
            <p className="mt-2 text-xs text-white/50">{t("help.cardEmailHint")}</p>
          </a>
        </SubpageGlassPanel>

        <SubpageGlassPanel glow="white-tr" className="rounded-2xl border border-white/10 bg-white/[0.04] opacity-90">
          <div className="flex flex-col p-6 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
              <MessageCircle className="h-6 w-6" />
            </div>
            <h3 className="font-heading font-bold text-white">{t("help.cardChatTitle")}</h3>
            <p className="mt-2 text-sm text-white/75">{t("help.cardChatLine")}</p>
            <p className="mt-2 text-xs text-white/50">{t("help.cardChatHint")}</p>
          </div>
        </SubpageGlassPanel>

        <SubpageGlassPanel
          glow="emerald-tr"
          className="rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-emerald-500/40 hover:bg-white/[0.07]"
        >
          <a href="tel:+9611234567" className="group flex flex-col p-6 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300 transition-transform group-hover:scale-105">
              <Phone className="h-6 w-6" />
            </div>
            <h3 className="font-heading font-bold text-white">{t("help.cardPhoneTitle")}</h3>
            <p className="mt-2 text-sm text-white/75">{t("help.cardPhoneLine")}</p>
            <p className="mt-2 text-xs text-white/50">{t("help.cardPhoneHint")}</p>
          </a>
        </SubpageGlassPanel>
      </div>

      <div className="mb-14 grid gap-4 sm:grid-cols-2">
        <RasterWebpPicture
          src={heroBannerSrc(4)}
          alt=""
          className="h-48 w-full rounded-2xl object-cover ring-1 ring-white/10 sm:h-56"
          loading="lazy"
        />
        <RasterWebpPicture
          src={heroBannerSrc(5)}
          alt=""
          className="h-48 w-full rounded-2xl object-cover ring-1 ring-white/10 sm:h-56"
          loading="lazy"
        />
      </div>

      <h2 className="mb-8 text-center font-heading text-2xl font-bold text-white md:text-3xl">
        {t("help.faqTitle")}
      </h2>

      <Accordion type="single" collapsible className="mb-14 space-y-3">
        {FAQ_KEYS.map((n) => (
          <AccordionItem
            key={n}
            value={`faq-${n}`}
            className="relative !border-b-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] px-4 data-[state=open]:bg-white/[0.05] md:px-6"
          >
            <div
              className="pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full bg-primary/15 blur-xl"
              aria-hidden
            />
            <AccordionTrigger
              className={cn(
                "relative z-[1] py-4 text-left text-white hover:no-underline [&[data-state=open]>svg]:text-primary",
                dir === "rtl" && "text-right",
              )}
            >
              {t(`help.faq${n}Q` as const)}
            </AccordionTrigger>
            <AccordionContent className="relative z-[1] pb-4 text-sm leading-relaxed text-white/70">
              {t(`help.faq${n}A` as const)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <SubpageGlassPanel
        glow="primary-bl"
        className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/[0.04] p-8"
      >
        <h2 className="text-center font-heading text-2xl font-bold text-white">{t("help.formTitle")}</h2>
        <p className="mb-6 text-center text-sm text-white/65">{t("help.formSubtitle")}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="help-name" className="text-white/90">
              {t("help.nameLabel")}
            </Label>
            <Input
              id="help-name"
              placeholder={t("help.namePh")}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="mt-1.5 border-white/15 bg-black/50 text-white placeholder:text-white/35"
            />
          </div>
          <div>
            <Label htmlFor="help-email" className="text-white/90">
              {t("help.emailLabel")}
            </Label>
            <Input
              id="help-email"
              type="email"
              placeholder={t("help.emailPh")}
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              className="mt-1.5 border-white/15 bg-black/50 text-white placeholder:text-white/35"
            />
          </div>
          <div>
            <Label htmlFor="help-message" className="text-white/90">
              {t("help.messageLabel")}
            </Label>
            <Textarea
              id="help-message"
              placeholder={t("help.messagePh")}
              rows={5}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              required
              className="mt-1.5 border-white/15 bg-black/50 text-white placeholder:text-white/35"
            />
          </div>
          <Button type="submit" variant="rustGradient" className="w-full">
            {t("help.submitCta")}
          </Button>
        </form>
      </SubpageGlassPanel>
    </BrandSubpageShell>
  );
}
