import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  localizedCountryName,
  localizedDialCode,
  toWesternDigits,
  type CountryPhoneOption,
  type PhoneLang,
} from "@/config/authPhoneCountries";

/** Per-language UI strings for the dropdown chrome (search box + empty state + trigger aria-label). */
const UI_TEXT: Record<PhoneLang, { search: string; empty: string; aria: string }> = {
  en: { search: "Type a name or code…", empty: "No match", aria: "Country dial code" },
  ar: { search: "اكتب اسمًا أو رمزًا…", empty: "لا يوجد تطابق", aria: "رمز اتصال الدولة" },
  fr: { search: "Tapez un nom ou un code…", empty: "Aucun résultat", aria: "Indicatif téléphonique du pays" },
};

/**
 * cmdk scorer for the phone-country list. Returns 0 to hide a row, or a positive
 * score (higher ranks earlier — cmdk auto-highlights the first/highest row).
 *
 *  - If the query contains ANY digit → dial-code search by leading digits, the
 *    `+` is ignored and Arabic-Indic digits (٠-٩) are normalized to Western:
 *    "9"/"٩" matches every +9xx, "961"/"٩٦١" → Lebanon.
 *  - Otherwise → country-name search against BOTH the English and the localized
 *    name, so typing in either language finds the row. Prefix match outranks a
 *    mid-string match.
 *
 * `keywords` carries [englishName, localizedName, dialCode] for each row (see the
 * CommandItem below).
 */
function scoreCountry(_value: string, search: string, keywords?: string[]): number {
  const q = toWesternDigits(search).trim();
  if (!q) return 1;
  const enName = (keywords?.[0] ?? "").toLowerCase();
  const locName = (keywords?.[1] ?? "").toLowerCase();
  const dialDigits = (keywords?.[2] ?? "").replace(/\D/g, "");

  if (/\d/.test(q)) {
    const qDigits = q.replace(/\D/g, "");
    return qDigits && dialDigits.startsWith(qDigits) ? 1 : 0;
  }

  const ql = q.toLowerCase();
  if (enName.startsWith(ql) || locName.startsWith(ql)) return 2;
  if (enName.includes(ql) || locName.includes(ql)) return 1;
  return 0;
}

type PhoneCountrySelectProps = {
  /** Currently selected row id (`option.id`). */
  value: string;
  /** The resolved selected option (for the trigger label). */
  selected: CountryPhoneOption;
  options: CountryPhoneOption[];
  onChange: (id: string) => void;
  /** Active UI language — drives the localized country names + dial-code digits. */
  language: PhoneLang;
  /** Classes for the trigger button — mirrors the prior SelectTrigger styling per call site. */
  triggerClassName?: string;
};

export function PhoneCountrySelect({
  value,
  selected,
  options,
  onChange,
  language,
  triggerClassName,
}: PhoneCountrySelectProps) {
  const [open, setOpen] = React.useState(false);
  const isRtl = language === "ar";
  const ui = UI_TEXT[language] ?? UI_TEXT.en;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ui.aria}
          className={triggerClassName}
        >
          {/* Dial code is always an LTR token (the "+" stays left of the digits), even in Arabic. */}
          <span
            dir="ltr"
            className="block min-w-0 max-w-full truncate text-xs font-medium tabular-nums tracking-normal"
          >
            {localizedDialCode(selected.dialCode, language)}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        dir={isRtl ? "rtl" : "ltr"}
        className="z-[60] w-[16rem] overflow-hidden rounded-xl border-white/10 bg-zinc-900 p-0 shadow-xl"
      >
        <Command filter={scoreCountry} className="bg-transparent text-white">
          <CommandInput
            autoFocus
            placeholder={ui.search}
            className="text-white placeholder:text-zinc-500"
          />
          <CommandList className="max-h-64">
            <CommandEmpty className="py-5 text-center text-sm text-zinc-400">{ui.empty}</CommandEmpty>
            <CommandGroup className="p-1">
              {options.map((o) => (
                <CommandItem
                  key={o.id}
                  value={o.id}
                  keywords={[o.name, localizedCountryName(o, language), o.dialCode]}
                  onSelect={() => {
                    onChange(o.id);
                    setOpen(false);
                  }}
                  className="cursor-pointer text-white data-[selected='true']:bg-primary data-[selected=true]:text-primary-foreground"
                >
                  {/* Row: dial first then name (mirrored automatically by the RTL container in Arabic,
                      so the Arabic-Indic code sits on the left and the country name reads from the right). */}
                  <span className="flex w-full min-w-0 items-center gap-1.5 text-start text-sm font-medium tracking-normal">
                    <span dir="ltr" className="shrink-0 tabular-nums">
                      {localizedDialCode(o.dialCode, language)}
                    </span>
                    <span className="min-w-0 truncate">
                      {localizedCountryName(o, language).toLocaleLowerCase(language)}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
