import { BRAND_WHATSAPP_DIGITS } from "./brandContact";

/**
 * WhatsApp click-to-chat URL.
 * Uses `VITE_WHATSAPP_NUMBER` when set at build time; otherwise `BRAND_WHATSAPP_DIGITS` in `brandContact.ts`.
 */
export function getWhatsAppChatUrl(): string | null {
  const raw = import.meta.env.VITE_WHATSAPP_NUMBER;
  const fromEnv =
    raw != null && String(raw).trim() !== "" ? String(raw).replace(/\D/g, "") : "";
  const fromBrand = String(BRAND_WHATSAPP_DIGITS || "").replace(/\D/g, "");
  const digits = fromEnv || fromBrand;
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}`;
}
