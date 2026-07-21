import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClearableDateInput } from "@/components/ui/clearable-date-input";
import { TimeSelect } from "@/components/ui/time-select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Bar, CollapsibleSection } from "@/components/vendor/VendorKit";
import { useLanguage } from "@/contexts/LanguageContext";
import { fmtDateTime, fmtMoney, fmtNumber, fmtTimeAgo } from "@/lib/format";
import { snapTimeToQuarterHour } from "@/lib/timeSlots";
import { cn } from "@/lib/utils";
import {
  createEventPreviewLink,
  createOrganizerEvent,
  fetchOrganizerEvent,
  organizerPublishFlow,
  updateOrganizerEvent,
  uploadMedia,
  type EventTicketTypeStat,
} from "@/services/organizerApi";
import { useVenues } from "@/contexts/VenuesContext";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { VenueManagerDialog } from "@/components/vendor/VenueManager";
import { VenueMapPicker } from "@/components/vendor/VenueMapPicker";
import { WizardResourceSelect } from "@/components/vendor/WizardResourceSelect";
import { ScrollArrows } from "@/components/vendor/ScrollArrows";
import { useScrollAffordance } from "@/hooks/useScrollAffordance";
import {
  EventMediaUploadZone,
  EVENT_MEDIA_SLOT_SPECS,
  type EventMediaSlotKey,
} from "@/components/vendor/EventMediaUploadZone";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  parseGuestList,
  parseGuestlistMax,
  capGuestAdditions,
  capGuestAdditionsBySlots,
  guestlistRemaining,
  guestlistHeadcount,
  guestSlotCount,
  dedupeAgainst,
  guestTypeLabel,
  guestTypeBadgeClass,
  GUEST_TYPE_SUGGESTIONS,
  summarizeGuestTypes,
  normalizePlusOnes,
  type GuestEntry,
} from "@/lib/guestList";
import { GuestPlusOnesInput } from "@/components/vendor/GuestPlusOnesInput";
import { readGuestFile } from "@/lib/xlsxReader";
import { loadSeatMaps, getSeatMap, mapTotals, type SeatMap } from "@/lib/seatMap";
import {
  createWizardTicket,
  defaultStarterTickets,
  normalizeTicketLiveFlags,
  ticketLiveOnSite,
  type WizardTicketType,
} from "@/lib/wizardTickets";
import {
  clampPassDays,
  ensurePassDayTickets,
  listPassDayGroups,
  listPassTicketGroups,
  normalizePassTickets,
  passGroupDayKey,
  passGroupLabel,
  stripPassGroups,
  suggestPassDaysFromDates,
  ticketsForPassGroup,
  trimPassDays,
  addPassBundleType,
  renamePassBundleType,
  removePassBundleType,
  defaultPassBundleTypes,
  renamePassDayLabel,
  defaultPassDayLabels,
  DEFAULT_PASS_STICKY,
  DEFAULT_DAY_MODE_LABEL,
  PASS_MAX_BUNDLE_TYPES,
  PASS_DAY_LABEL_MAX_LEN,
  legacyFullPassOnly,
  resolvePassSticky,
  PASS_MIN_DAYS,
  PASS_MAX_DAYS,
  type PassDaySeatMap,
  type PassGroup,
  type PassBundleType,
  type PassStickyFlags,
  type PassDayLabels,
} from "@/lib/wizardPassMode";
import {
  AlertTriangle,
  ArrowLeft,
  Armchair,
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Link2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

type StepKey =
  | "basics"
  | "dateVenue"
  | "capacity"
  | "ticketing"
  | "tickets"
  | "seatMap"
  | "guestlist"
  | "pr"
  | "media"
  | "review";

type TFn = (key: string, vars?: Record<string, string | number>) => string;

const stepLabels = (t: TFn): Record<StepKey, string> => ({
  basics: t("createEvent.step.basics"),
  dateVenue: t("createEvent.step.dateVenue"),
  capacity: t("createEvent.step.capacity"),
  ticketing: t("createEvent.step.ticketing"),
  tickets: t("createEvent.step.tickets"),
  seatMap: t("createEvent.step.seatMap"),
  guestlist: t("createEvent.step.guestlist"),
  pr: t("createEvent.step.pr"),
  media: t("createEvent.step.media"),
  review: t("createEvent.step.review"),
});

/** Page title shown at the top of each wizard step (AWS-style step header). */
const stepHeadings = (t: TFn): Record<StepKey, string> => ({
  basics: t("createEvent.stepHeading.basics"),
  dateVenue: t("createEvent.stepHeading.dateVenue"),
  capacity: t("createEvent.stepHeading.capacity"),
  ticketing: t("createEvent.stepHeading.ticketing"),
  tickets: t("createEvent.stepHeading.tickets"),
  seatMap: t("createEvent.stepHeading.seatMap"),
  guestlist: t("createEvent.stepHeading.guestlist"),
  pr: t("createEvent.stepHeading.pr"),
  media: t("createEvent.stepHeading.media"),
  review: t("createEvent.stepHeading.review"),
});

/** One-line guidance under each step title. */
const stepDescriptions = (t: TFn): Record<StepKey, string> => ({
  basics: t("createEvent.stepDesc.basics"),
  dateVenue: t("createEvent.stepDesc.dateVenue"),
  capacity: t("createEvent.stepDesc.capacity"),
  ticketing: t("createEvent.stepDesc.ticketing"),
  tickets: t("createEvent.stepDesc.tickets"),
  seatMap: t("createEvent.stepDesc.seatMap"),
  guestlist: t("createEvent.stepDesc.guestlist"),
  pr: t("createEvent.stepDesc.pr"),
  media: t("createEvent.stepDesc.media"),
  review: t("createEvent.stepDesc.review"),
});

interface StepVisual {
  key: StepKey;
  label: string;
  index: number;
  isCurrent: boolean;
  showCheck: boolean;
  showError: boolean;
  showPending: boolean;
  showErrorDot: boolean;
}

/** AWS-style vertical step list — numbered, completed, and current states. */
function WizardStepList({
  steps,
  getVisual,
  onSelect,
  variant,
}: {
  steps: { key: StepKey; label: string }[];
  getVisual: (i: number) => StepVisual;
  onSelect: (i: number) => void;
  variant: "sidebar" | "pills";
}) {
  const { t } = useLanguage();
  const stepDescriptionsMap = stepDescriptions(t);
  // Edge affordance for the phone pill row (only overflows / is visible on <md).
  const pillsScrollRef = useRef<HTMLDivElement>(null);
  const pillsScroll = useScrollAffordance(pillsScrollRef, [steps.length]);

  if (variant === "pills") {
    return (
      <div className="relative md:hidden">
        <div
          ref={pillsScrollRef}
          className="flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitMaskImage: "linear-gradient(90deg, #000 94%, transparent)" }}
        >
          {steps.map((step, i) => {
            const v = getVisual(i);
            return (
              <button
                key={step.key}
                type="button"
                data-active={v.isCurrent || undefined}
                onClick={() => onSelect(i)}
                className={cn(
                  "flex-shrink-0 flex items-center gap-1.5 px-4 min-h-[2.75rem] rounded-full text-xs font-medium transition-colors",
                  v.isCurrent ? "bg-primary text-primary-foreground" :
                  v.showError ? "bg-tzc-3a0d0a/60 text-tzc-e5d4cc" :
                  v.showCheck ? "bg-success/10 text-success" : "bg-muted text-muted-foreground",
                )}
              >
                {v.showCheck && <Check className="h-3 w-3" />}
                <span>{step.label}</span>
                {v.showErrorDot ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-tzc-aa2c1f" aria-hidden />
                ) : v.showPending ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden title={t("createEvent.reviewForEditionTitle")} />
                ) : null}
              </button>
            );
          })}
        </div>
        <ScrollArrows atStart={pillsScroll.atStart} atEnd={pillsScroll.atEnd} onScroll={pillsScroll.scrollByDir} className="-mt-1" />
      </div>
    );
  }

  return (
    <nav className="hidden md:flex flex-col gap-0.5 w-52 shrink-0 sticky top-4 self-start" aria-label={t("createEvent.wizardStepsAria")}>
      {steps.map((step, i) => {
        const v = getVisual(i);
        const isLast = i === steps.length - 1;
        return (
          <div key={step.key} className="relative">
            {!isLast && (
              <span
                className={cn(
                  "absolute left-[1.125rem] top-9 bottom-0 w-px -translate-x-1/2",
                  v.showCheck ? "bg-success/40" : "bg-tzc-f6f6d6/10",
                )}
                aria-hidden
              />
            )}
            <button
              type="button"
              data-active={v.isCurrent || undefined}
              onClick={() => onSelect(i)}
              className={cn(
                "relative z-[1] flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors border-l-2",
                v.isCurrent
                  ? "border-primary bg-primary/10"
                  : "border-transparent hover:bg-muted/40",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  v.showCheck ? "bg-success/20 text-success" :
                  v.isCurrent ? "bg-primary text-primary-foreground" :
                  v.showError ? "bg-tzc-aa2c1f/20 text-tzc-e5b8a0" :
                  "bg-muted text-muted-foreground",
                )}
              >
                {v.showCheck ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className={cn("block text-sm leading-tight", v.isCurrent ? "font-semibold text-foreground" : "font-medium text-muted-foreground")}>
                  {step.label}
                </span>
                {v.isCurrent && (
                  <span className="block text-xs text-muted-foreground mt-1 leading-snug">{stepDescriptionsMap[step.key]}</span>
                )}
                {v.showErrorDot && !v.isCurrent && (
                  <span className="block text-[10px] text-tzc-aa2c1f mt-0.5">{t("createEvent.needsAttention")}</span>
                )}
                {v.showPending && !v.isCurrent && (
                  <span className="block text-[10px] text-amber-400/90 mt-0.5">{t("createEvent.reviewForEdition")}</span>
                )}
              </span>
            </button>
          </div>
        );
      })}
    </nav>
  );
}

interface StepIssue {
  step: StepKey;
  field: string;
  message: string;
}

/**
 * Pay-in-installments config (additive wizard key). Lives per ticket type
 * (`tickets[i].installments`) and event-level for seated/table plans
 * (`wizard.seatInstallments`). The server's sanitizeInstallmentConfig clamps these
 * and treats `enabled:false` as "not offered", so toggling off keeps the numbers.
 */
interface InstallmentCfg {
  enabled: boolean;
  depositPct: number;
  count: number;
  cadenceDays: number;
  graceDays: number;
}

const INSTALLMENT_CFG_DEFAULT: InstallmentCfg = { enabled: true, depositPct: 25, count: 3, cadenceDays: 30, graceDays: 5 };

type TicketType = WizardTicketType;

type PrLinkDraft = {
  name: string;
  commission: number;
  ticketTypes: { id: string; name: string; qty: number }[];
  materializedLinkId?: string;
  materializedCode?: string;
};

const emptyPrLink = (): PrLinkDraft => ({ name: "", commission: 10, ticketTypes: [] });

/**
 * Event categories the organizer can pick (writes wizard.basics.category). Mirrors the
 * storefront's category filters; the server maps these to the public taxonomy
 * (categoryForPublic) and no longer silently defaults every event to "concerts".
 */
const eventCategories = (t: TFn): { value: string; label: string }[] => [
  { value: "concerts", label: t("createEvent.category.concerts") },
  { value: "festivals", label: t("createEvent.category.festivals") },
  { value: "nightlife", label: t("createEvent.category.nightlife") },
  { value: "workshops", label: t("createEvent.category.workshops") },
  { value: "sports", label: t("createEvent.category.sports") },
  { value: "theater", label: t("createEvent.category.theater") },
  { value: "comedy", label: t("createEvent.category.comedy") },
];

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
// Q394: require a real description before publish — mirrors server wizardPublishBlockers.
const MIN_DESCRIPTION_LENGTH = 200;

function validateMediaFile(f: File, t: TFn): string | null {
  if (!ALLOWED_MEDIA_TYPES.includes(f.type)) return t("createEvent.mediaUnsupportedType", { name: f.name });
  if (f.size > MAX_MEDIA_BYTES) return t("createEvent.mediaTooLarge", { name: f.name });
  return null;
}

const errCls = (msg: string | null | undefined) =>
  msg ? "border-tzc-aa2c1f focus-visible:ring-tzc-aa2c1f/30" : "";

function FieldErr({ msg }: { msg: string | null | undefined }) {
  if (!msg) return null;
  return <p className="text-xs text-tzc-aa2c1f mt-1">{msg}</p>;
}

const seatMapModeLabel = (t: TFn): Record<string, string> => ({
  interactive: t("createEvent.seatMapMode.interactive"),
  image: t("createEvent.seatMapMode.image"),
  buttons: t("createEvent.seatMapMode.buttons"),
});

/** Shows the linked map's buyer display mode + (image mode) a venue-image thumbnail, so the
 *  organizer sees what buyers will get before submitting — without touching the builder itself. */
function SeatMapModeSummary({ map }: { map: SeatMap }) {
  const { t } = useLanguage();
  const mode = map.displayMode ?? "interactive";
  return (
    <div className="flex items-center gap-2">
      {mode === "image" && map.venueImage?.url && (
        <img src={map.venueImage.url} alt="" className="h-8 w-8 shrink-0 rounded-md border border-tzc-f6f6d6/10 object-cover" />
      )}
      <span className="rounded-md border border-tzc-f6f6d6/10 bg-black/30 px-1.5 py-0.5 text-[10px] font-medium text-tzc-c9c9a4">
        {seatMapModeLabel(t)[mode]}
      </span>
    </div>
  );
}

type EditionState = "pending" | "updated" | null;

type PreviousEditionMediaEntry = {
  eventId: string;
  title: string;
  date?: string;
  coverImage?: string;
  gallery: string[];
};

/**
 * New-edition cue next to a carried-over field: an amber "?" Review chip until the
 * organizer changes it, then a green "Updated" confirmation. Renders nothing outside
 * new-edition mode (state === null), so it's safe to drop beside any label.
 */
function EditionFlag({ state }: { state: EditionState }) {
  const { t } = useLanguage();
  if (state === null) return null;
  if (state === "updated") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
        <Check className="h-3 w-3" /> {t("createEvent.updated")}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300"
      title={t("createEvent.carriedOverTooltip")}
    >
      <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-amber-400 text-[9px] font-bold leading-none text-black">?</span>
      {t("createEvent.review")}
    </span>
  );
}

/** Review-step summary card with an Edit jump link back to its step. */
function ReviewCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10">
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
        <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary hover:text-primary" onClick={onEdit}>
          {t("createEvent.edit")}
        </Button>
      </div>
      {children}
    </div>
  );
}

/**
 * Pay-in-installments toggle + knobs. Drops into the per-ticket editor and the
 * event-level seated/tables block; writes an additive `installments` config that the
 * server clamps. Off keeps the numbers (enabled:false) so re-enabling is one tap.
 */
function InstallmentConfigEditor({
  value,
  onChange,
  price,
  currency,
}: {
  value?: InstallmentCfg;
  onChange: (v: InstallmentCfg) => void;
  /** Ticket price — shows a money preview when set. */
  price?: number;
  currency?: string;
}) {
  const { t } = useLanguage();
  const enabled = Boolean(value?.enabled);
  const get = (k: keyof InstallmentCfg) => (value?.[k] ?? INSTALLMENT_CFG_DEFAULT[k]) as number;
  const set = (patch: Partial<InstallmentCfg>) =>
    onChange({ ...INSTALLMENT_CFG_DEFAULT, ...value, enabled, ...patch });
  const num = (
    label: string,
    hint: string,
    key: "depositPct" | "count" | "cadenceDays" | "graceDays",
    min: number,
    max: number,
  ) => (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        value={get(key)}
        onChange={(e) => set({ [key]: Math.min(max, Math.max(min, parseInt(e.target.value) || min)) })}
        className="h-10"
      />
      <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{hint}</p>
    </div>
  );
  // Questionnaire Q62/Q63: deposit % and installment count are FIXED platform policy, not
  // organizer-configurable — always INSTALLMENT_CFG_DEFAULT's values, never whatever a legacy
  // config may have stored (Q79: the real plan drops to 2 cuts automatically when the event is
  // within 5 days, computed server-side at purchase time — not shown/editable here).
  const depositPct = INSTALLMENT_CFG_DEFAULT.depositPct;
  const count = INSTALLMENT_CFG_DEFAULT.count;
  const cadenceDays = get("cadenceDays");
  const chunkPct = count > 0 ? Math.round(((100 - depositPct) / count) * 10) / 10 : 0;
  const ticketTotal = typeof price === "number" && price > 0 ? price : 0;
  const depositAmt = ticketTotal > 0 ? (ticketTotal * depositPct) / 100 : 0;
  const chunkAmt = count > 0 && ticketTotal > 0 ? (ticketTotal - depositAmt) / count : 0;
  return (
    <div className="rounded-lg border border-tzc-aa2c1f/25 bg-tzc-3a0d0a/15 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-tzc-f6f6d6 flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-tzc-e5b8a0" /> {t("installments.title")}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{t("installments.createDesc")}</p>
        </div>
        <Switch checked={enabled} onCheckedChange={(v) => set({ enabled: v })} aria-label={t("installments.title")} />
      </div>
      {enabled ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            {/* Q63/Q79: fixed platform policy, not organizer-editable — shown read-only for transparency. */}
            <div>
              <Label className="text-xs">{t("installments.depositPct")}</Label>
              <div className="h-10 flex items-center px-3 rounded-md border border-input bg-muted/40 text-sm text-tzc-9c9c78">
                {depositPct}% ({t("installments.platformDefault")})
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{t("installments.depositPctHint")}</p>
            </div>
            <div>
              <Label className="text-xs">{t("installments.count")}</Label>
              <div className="h-10 flex items-center px-3 rounded-md border border-input bg-muted/40 text-sm text-tzc-9c9c78">
                {count} ({t("installments.platformDefault")})
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{t("installments.countFixedHint")}</p>
            </div>
            {num(t("installments.cadence"), t("installments.cadenceHint"), "cadenceDays", 1, 90)}
            {num(t("installments.grace"), t("installments.graceHint"), "graceDays", 0, 30)}
          </div>
          <div className="rounded-lg border border-tzc-aa2c1f/30 bg-tzc-3a0d0a/30 px-3 py-2.5 mt-3">
            <p className="text-[10px] uppercase tracking-wider text-tzc-9c9c78">{t("installments.configPreviewTitle")}</p>
            <p className="text-sm text-tzc-e5d4cc mt-1">
              {ticketTotal > 0
                ? t("installments.planPreview", {
                    deposit: fmtMoney(depositAmt, currency ?? "USD"),
                    count,
                    chunk: fmtMoney(chunkAmt, currency ?? "USD"),
                    days: cadenceDays,
                  })
                : t("installments.planPreviewPct", { depositPct, count, chunkPct, days: cadenceDays })}
            </p>
            <p className="text-xs text-tzc-9c9c78 mt-1">{t("installments.availabilityNote")}</p>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function VendorCreateEvent() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  // Arrived here via "Create linked edition": reframe the wizard as a fresh edition and flag
  // the carried-over fields (name, dates) that change each run.
  const newEdition = searchParams.get("newEdition") === "1";
  const { toast } = useToast();
  const { t } = useLanguage();
  const STEP_LABELS = stepLabels(t);
  const STEP_HEADINGS = stepHeadings(t);
  const STEP_DESCRIPTIONS = stepDescriptions(t);
  const EVENT_CATEGORIES = eventCategories(t);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState<{ done: number; total: number } | null>(null);
  const { venues, createVenue, refresh: refreshVenues } = useVenues();
  const { me: organizerMe } = useOrganizer();
  const [venuesDialogOpen, setVenuesDialogOpen] = useState(false);
  const [venuesRefreshing, setVenuesRefreshing] = useState(false);
  const [mapsRefreshTick, setMapsRefreshTick] = useState(0);
  const [mapsRefreshing, setMapsRefreshing] = useState(false);
  const [forceCustomVenue, setForceCustomVenue] = useState(false);
  const mediaFileRef = useRef<HTMLInputElement>(null);
  const mediaUploadSlotRef = useRef<EventMediaSlotKey | null>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const guestCsvRef = useRef<HTMLInputElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);
  /** Set when the organizer jumps from Review via Edit — surfaces Return to review actions. */
  const [returnToReview, setReturnToReview] = useState(false);

  // Step 1 - Basics
  const [basics, setBasics] = useState({ title: "", category: "", description: "", coverImage: "" });
  // Step 2 - Date & Venue
  // T14: `country` (ISO-2) is the per-event country the public site filters by — no longer hardcoded on publish.
  const [dateVenue, setDateVenue] = useState({ startDate: "", startTime: "", endDate: "", endTime: "", venue: "", address: "", country: "", lat: "", lng: "", timezone: "" });
  // IN16: default a brand-new event's country to the organizer's admin-assigned operating country
  // (organizers.country), unless the organizer already picked one. Never runs for edit-mode / new-edition
  // (those hydrate from the existing event) — only once, so it doesn't fight a later manual change.
  const countryDefaultedRef = useRef(false);
  useEffect(() => {
    if (editId || newEdition) return;
    if (countryDefaultedRef.current) return;
    const orgCountry = organizerMe?.org.country;
    if (!orgCountry) return;
    countryDefaultedRef.current = true;
    setDateVenue((prev) => (prev.country ? prev : { ...prev, country: orgCountry }));
  }, [editId, newEdition, organizerMe?.org.country]);
  // RECURRING EVENTS (Design C): the same event on several dates; the buyer picks one occurrence and gets
  // a ticket valid only for that date. Each occurrence has its own capacity + optional per-tier price.
  // Persisted additively as wizard_json.recurrence.occurrences[]; Elio materializes event_occurrences.
  type RecurrenceOccurrenceDraft = { id: string; date: string; capacity: string; prices: Record<string, string> };
  const [recurrenceEnabled, setRecurrenceEnabled] = useState(false);
  const [occurrences, setOccurrences] = useState<RecurrenceOccurrenceDraft[]>([]);
  const [recurGen, setRecurGen] = useState<{ freq: "weekly" | "monthly"; count: string }>({ freq: "weekly", count: "8" });
  const [expandedOccPrices, setExpandedOccPrices] = useState<string | null>(null);
  const newOccId = () => `occ_${Math.random().toString(36).slice(2, 10)}`;
  // Step 3 - Capacity. `overall` starts unset (0 renders as an empty input) — the old fabricated
  // 500 silently became the publish cap; the ">= 1" validation already gates submit.
  const [capacity, setCapacity] = useState({ overall: 0, limitPerType: 6, maxTicketsPerOrder: 6, salesWindowStart: "", salesWindowEnd: "" });
  // Step 4 - Ticketing mode
  const [ticketingMode, setTicketingMode] = useState<"normal" | "seat-map" | "both">("normal");
  const [passMode, setPassMode] = useState(false);
  const [passDays, setPassDays] = useState(PASS_MIN_DAYS);
  const [passDaySeatMaps, setPassDaySeatMaps] = useState<Record<string, PassDaySeatMap>>({});
  const [activePassSeatDay, setActivePassSeatDay] = useState(1);
  // Organizer-defined bundle pass types (Full Pass by default; can rename + add e.g. "Camping").
  const [passBundleTypes, setPassBundleTypes] = useState<PassBundleType[]>(defaultPassBundleTypes());
  // Buyer-facing label for the "buy one day" toggle — organizer-editable, defaults to DEFAULT_DAY_MODE_LABEL.
  const [passDayModeLabel, setPassDayModeLabel] = useState<string>(DEFAULT_DAY_MODE_LABEL);
  // Buyer-facing label per calendar day (e.g. "day-1" -> "Friday") — organizer-editable, sparse,
  // defaults to "Day N" (see passGroupLabel in wizardPassMode.ts).
  const [passDayLabels, setPassDayLabels] = useState<PassDayLabels>(defaultPassDayLabels());
  const [tablesEnabled, setTablesEnabled] = useState(false);
  const [guestlistEnabled, setGuestlistEnabled] = useState(true);
  // Event-level pay-in-installments for seated/table plans (server reads wizard.seatInstallments).
  const [seatInstallments, setSeatInstallments] = useState<InstallmentCfg | undefined>(undefined);
  // Step 6 - Seat map link: the saved map attached to a seat-map / both event. We snapshot the
  // layout onto the wizard so the event carries its own map (the Studio library is browser-local).
  const [seatMapId, setSeatMapId] = useState<string>("");
  const [seatMapName, setSeatMapName] = useState<string>("");
  const [seatMapSnapshot, setSeatMapSnapshot] = useState<SeatMap | null>(null);
  // Step 5 - Tickets
  const [tickets, setTickets] = useState<TicketType[]>(defaultStarterTickets());
  const [openTickets, setOpenTickets] = useState<string[]>(["1"]);
  // Step 7 - Guestlist
  const [guestlist, setGuestlist] = useState<GuestEntry[]>([]);
  const [guestlistMax, setGuestlistMax] = useState<string>("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestType, setGuestType] = useState("normal");
  const [guestPlusOnes, setGuestPlusOnes] = useState(0);
  const [bulkText, setBulkText] = useState("");
  const [importing, setImporting] = useState(false);
  // Step 8 - PR
  const [prLinks, setPrLinks] = useState<PrLinkDraft[]>([]);
  const [passSticky, setPassSticky] = useState<PassStickyFlags>(DEFAULT_PASS_STICKY);
  // Step 9 - Media
  const [media, setMedia] = useState<{
    gallery: string[];
    cardDesktop?: string;
    cardMobile?: string;
    bannerDesktop?: string;
    bannerMobile?: string;
  }>({ gallery: [] });
  const [mediaUploadSlot, setMediaUploadSlot] = useState<EventMediaSlotKey | null>(null);
  const [previousEditionMedia, setPreviousEditionMedia] = useState<PreviousEditionMediaEntry[]>([]);

  // Edit-mode server snapshot (status, rejection note, sold/holds per ticket type)
  const [serverEvent, setServerEvent] = useState<{ status: string; rejectionNote?: string; ticketTypes: EventTicketTypeStat[] } | null>(null);

  // Save lifecycle: "Saved Xm ago" / "Saving…" / "Unsaved changes"
  const [lastSavedJson, setLastSavedJson] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const hydratedIdRef = useRef<string | null>(null);
  const baselinePendingRef = useRef(false);
  // Carried-over values captured at hydration; a new-edition field is "pending" until it differs.
  const editionBaselineRef = useRef<{ title: string; startDate: string; startTime: string; endDate: string; endTime: string } | null>(null);

  // Validation visibility: steps the user has left (or all, after a submit attempt)
  const [visited, setVisited] = useState<Set<StepKey>>(() => new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);
  // Bumped when edit-mode hydration lands: drawer keys include the tick, so the step drawers
  // remount and their mount-time defaultOpen re-evaluates against the LOADED state instead of
  // the empty pre-fetch state (otherwise a configured drawer mounts collapsed on refresh).
  const [hydrationTick, setHydrationTick] = useState(0);

  /* ───────────── Dynamic steps + URL-synced navigation ───────────── */

  const steps = useMemo(() => {
    const list: { key: StepKey; label: string }[] = [
      { key: "basics", label: STEP_LABELS.basics },
      { key: "dateVenue", label: STEP_LABELS.dateVenue },
      { key: "capacity", label: STEP_LABELS.capacity },
      { key: "ticketing", label: STEP_LABELS.ticketing },
    ];
    // Only the steps for the chosen mode exist: normal → Tickets, seat-map → Seat Map, both → both.
    if (ticketingMode !== "seat-map") list.push({ key: "tickets", label: STEP_LABELS.tickets });
    if (ticketingMode !== "normal") list.push({ key: "seatMap", label: STEP_LABELS.seatMap });
    if (guestlistEnabled) list.push({ key: "guestlist", label: STEP_LABELS.guestlist });
    list.push({ key: "pr", label: STEP_LABELS.pr }, { key: "media", label: STEP_LABELS.media }, { key: "review", label: STEP_LABELS.review });
    return list;
  }, [ticketingMode, guestlistEnabled, t]);

  // The `step` param is a step KEY (e.g. "tickets"), so deep-links survive the dynamic
  // step order (seat-map-only events have no Tickets step) and mode toggles re-resolve to
  // the same step. A bare number is still accepted for backwards-compatible links.
  const stepParam = searchParams.get("step") || "";
  const byKey = steps.findIndex((s) => s.key === stepParam);
  const byIndex = /^\d+$/.test(stepParam) ? parseInt(stepParam, 10) : -1;
  const resolvedIndex = byKey >= 0 ? byKey : byIndex;
  const currentIndex = Math.min(Math.max(resolvedIndex >= 0 ? resolvedIndex : 0, 0), steps.length - 1);
  const current = steps[currentIndex];

  // pushState on navigation so browser Back steps back through the wizard.
  const goToIndex = (i: number) => {
    const target = Math.min(Math.max(i, 0), steps.length - 1);
    if (target === currentIndex) return;
    setVisited((prev) => new Set(prev).add(current.key));
    if (steps[target].key === "review") setReturnToReview(false);
    const next = new URLSearchParams(searchParams);
    next.set("step", steps[target].key);
    setSearchParams(next);
  };
  const goToKey = (key: StepKey) => {
    const i = steps.findIndex((s) => s.key === key);
    if (i >= 0) goToIndex(i);
  };
  const returnToReviewStep = () => {
    setReturnToReview(false);
    goToKey("review");
  };
  /** Jump from Review → step; keeps a path back to the summary. */
  const editFromReview = (key: StepKey) => {
    setReturnToReview(true);
    goToKey(key);
  };
  const nextStep = () => goToIndex(currentIndex + 1);
  const prevStep = () => goToIndex(currentIndex - 1);

  // Saved maps from the Studio (browser-local). Re-read on step change or explicit refresh.
  const savedMaps = useMemo(() => loadSeatMaps().filter((m) => !m.draft), [currentIndex, mapsRefreshTick]);
  const linkSeatMap = (mapId: string) => {
    if (!mapId) { setSeatMapId(""); setSeatMapName(""); setSeatMapSnapshot(null); return; }
    const m = getSeatMap(mapId);
    if (m) { setSeatMapId(m.id); setSeatMapName(m.name); setSeatMapSnapshot(m); }
  };

  const VENUE_CUSTOM = "__custom__";
  const selectedVenueId = useMemo(() => {
    if (forceCustomVenue) return VENUE_CUSTOM;
    const name = dateVenue.venue.trim();
    if (!name) return VENUE_CUSTOM;
    const match = venues.find((v) => v.name.toLowerCase() === name.toLowerCase());
    return match?.id ?? VENUE_CUSTOM;
  }, [forceCustomVenue, dateVenue.venue, venues]);
  const pickVenue = (id: string) => {
    if (id === VENUE_CUSTOM) {
      setForceCustomVenue(true);
      return;
    }
    setForceCustomVenue(false);
    const v = venues.find((x) => x.id === id);
    if (!v) return;
    setDateVenue((prev) => ({
      ...prev,
      venue: v.name,
      address: v.address ?? prev.address,
      lat: v.lat != null ? String(v.lat) : prev.lat,
      lng: v.lng != null ? String(v.lng) : prev.lng,
    }));
  };
  const refreshVenueList = async () => {
    setVenuesRefreshing(true);
    try {
      await refreshVenues();
    } finally {
      setVenuesRefreshing(false);
    }
  };
  const refreshSavedMaps = async () => {
    setMapsRefreshing(true);
    try {
      setMapsRefreshTick((t) => t + 1);
    } finally {
      setMapsRefreshing(false);
    }
  };

  // Each step starts at the top — no landing mid-form after a long previous step.
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [currentIndex]);

  // Keep the active pill in view on phones.
  useEffect(() => {
    const el = pillsRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [currentIndex, steps]);

  /* ───────────── Tickets helpers ───────────── */

  const addTicket = (passGroup?: PassGroup) => {
    const t = createWizardTicket(passGroup ? { passGroup } : undefined);
    setTickets([...tickets, t]);
    setOpenTickets((prev) => [...prev, t.id]);
  };

  const setPassStickyFlag = (key: keyof PassStickyFlags, value: boolean) => {
    if (!passMode) return;
    setPassSticky((prev) => ({ ...prev, [key]: value }));
    if (key === "seats" && value) setPassDaySeatMaps({});
    if (key === "tickets") {
      setTickets((prev) => {
        if (value) {
          const bundleIds = new Set(passBundleTypes.map((b) => b.id));
          const bundled = prev.filter((t) => t.passGroup && bundleIds.has(t.passGroup));
          return ensurePassDayTickets(bundled.length ? bundled : prev, passDays, true, passBundleTypes);
        }
        return ensurePassDayTickets(prev, passDays, false, passBundleTypes);
      });
    }
  };

  const onPassModeChange = (enabled: boolean) => {
    setPassMode(enabled);
    if (enabled) {
      const suggested = suggestPassDaysFromDates(dateVenue.startDate, dateVenue.endDate);
      const days = clampPassDays(suggested ?? passDays);
      setPassDays(days);
      setTickets((prev) => ensurePassDayTickets(normalizePassTickets(prev, days, passBundleTypes), days, passSticky.tickets, passBundleTypes));
    } else {
      setTickets((prev) => stripPassGroups(prev));
      setPassDaySeatMaps({});
      setPassSticky(DEFAULT_PASS_STICKY);
    }
  };

  const onPassDaysChange = (raw: number) => {
    const next = clampPassDays(raw);
    const trimmed = trimPassDays(next, tickets, passDaySeatMaps, passBundleTypes);
    setPassDays(next);
    setTickets(ensurePassDayTickets(trimmed.tickets, next, passSticky.tickets, passBundleTypes));
    setPassDaySeatMaps(trimmed.seatMaps);
    if (activePassSeatDay > next) setActivePassSeatDay(next);
  };

  const applyPassDaysFromDates = () => {
    const suggested = suggestPassDaysFromDates(dateVenue.startDate, dateVenue.endDate);
    if (suggested == null) {
      toast({
        title: t("createEvent.toast.setDatesFirstTitle"),
        description: t("createEvent.toast.setDatesFirstDesc", { days: PASS_MIN_DAYS }),
        variant: "destructive",
      });
      return;
    }
    onPassDaysChange(suggested);
  };

  const linkPassDaySeatMap = (day: number, mapId: string) => {
    const key = passGroupDayKey(day);
    if (!mapId) {
      setPassDaySeatMaps((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    const m = getSeatMap(mapId);
    if (!m) return;
    setPassDaySeatMaps((prev) => ({
      ...prev,
      [key]: { seatMapId: m.id, seatMapName: m.name, seatMap: m },
    }));
  };

  const duplicateTicket = (t: TicketType) => {
    const id = Date.now().toString();
    setTickets([...tickets, { ...t, id, name: `${t.name} (Copy)`, copiedFrom: t.name, liveOnSite: false, passGroup: t.passGroup }]);
    setOpenTickets((prev) => [...prev, id]);
  };

  const removeTicket = (id: string) => {
    if (!passMode && tickets.length <= 1) return;
    const target = tickets.find((t) => t.id === id);
    if (passMode && target?.passGroup) {
      const inGroup = tickets.filter((t) => t.passGroup === target.passGroup);
      if (inGroup.length <= 1) {
        toast({
          title: t("createEvent.toast.passGroupNeedsTicket", { group: passGroupLabel(target.passGroup, passBundleTypes, passDayLabels) }),
          variant: "destructive",
        });
        return;
      }
    }
    setTickets(tickets.filter((t) => t.id !== id));
  };

  const updateTicket = (id: string, field: keyof TicketType, value: string | number | boolean | undefined) => {
    setTickets(tickets.map((t) => (t.id === id ? { ...t, [field]: value } : t)));
  };

  const statFor = (t: TicketType): EventTicketTypeStat | undefined => {
    const stats = serverEvent?.ticketTypes;
    if (!stats?.length) return undefined;
    return (
      stats.find((s) => s.id === t.id) ??
      stats.find((s) => s.name && t.name && s.name.trim().toLowerCase() === t.name.trim().toLowerCase())
    );
  };

  /* ───────────── Edit-mode hydration ───────────── */

  useEffect(() => {
    if (!editId) return;
    if (hydratedIdRef.current === editId) return;
    let cancelled = false;
    (async () => {
      try {
        const ev = await fetchOrganizerEvent(editId);
        if (cancelled) return;
        hydratedIdRef.current = editId;
        const w = (ev.wizard || {}) as Record<string, unknown>;
        // Snapshot the fields a new edition should refresh, so EditionFlag can tell touched from carried-over.
        const wb = (w.basics && typeof w.basics === "object" ? w.basics : {}) as Partial<typeof basics>;
        const wdv = (w.dateVenue && typeof w.dateVenue === "object" ? w.dateVenue : {}) as Partial<typeof dateVenue>;
        editionBaselineRef.current = {
          title: wb.title ?? "",
          startDate: wdv.startDate ?? "",
          startTime: wdv.startTime ?? "",
          endDate: wdv.endDate ?? "",
          endTime: wdv.endTime ?? "",
        };
        if (w.basics && typeof w.basics === "object") setBasics((prev) => ({ ...prev, ...(w.basics as typeof basics) }));
        if (w.dateVenue && typeof w.dateVenue === "object") {
          const dv = w.dateVenue as typeof dateVenue;
          setDateVenue((prev) => ({
            ...prev,
            ...dv,
            startTime: snapTimeToQuarterHour(dv.startTime ?? ""),
            endTime: snapTimeToQuarterHour(dv.endTime ?? ""),
          }));
        }
        // RECURRING EVENTS: round-trip the occurrence list, per-occurrence capacity + price overrides.
        if (w.recurrence && typeof w.recurrence === "object") {
          const rc = w.recurrence as { enabled?: boolean; occurrences?: unknown[]; gen?: { freq?: string; count?: unknown } };
          const loaded: RecurrenceOccurrenceDraft[] = (Array.isArray(rc.occurrences) ? rc.occurrences : [])
            .filter((o): o is Record<string, unknown> => !!o && typeof o === "object" && typeof (o as { date?: unknown }).date === "string")
            .map((o) => ({
              id: typeof o.id === "string" ? o.id : newOccId(),
              date: String(o.date),
              capacity: o.capacity != null ? String(o.capacity) : "",
              prices:
                o.priceOverrides && typeof o.priceOverrides === "object"
                  ? Object.fromEntries(Object.entries(o.priceOverrides as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
                  : {},
            }));
          setOccurrences(loaded);
          setRecurrenceEnabled(Boolean(rc.enabled) && loaded.length > 0);
          if (rc.gen && typeof rc.gen === "object") {
            setRecurGen((prev) => ({ freq: rc.gen?.freq === "monthly" ? "monthly" : "weekly", count: rc.gen?.count != null ? String(rc.gen.count) : prev.count }));
          }
        } else {
          setRecurrenceEnabled(false);
          setOccurrences([]);
        }
        if (w.capacity && typeof w.capacity === "object") {
          const c = w.capacity as Record<string, unknown>;
          setCapacity((prev) => ({
            overall: typeof c.overall === "number" ? c.overall : prev.overall,
            limitPerType: typeof c.limitPerType === "number" ? c.limitPerType : prev.limitPerType,
            maxTicketsPerOrder: typeof c.maxTicketsPerOrder === "number" ? c.maxTicketsPerOrder : prev.maxTicketsPerOrder,
            salesWindowStart: typeof c.salesWindowStart === "string" ? c.salesWindowStart : prev.salesWindowStart,
            salesWindowEnd: typeof c.salesWindowEnd === "string" ? c.salesWindowEnd : prev.salesWindowEnd,
          }));
        }
        if (w.ticketingMode === "seat-map" || w.ticketingMode === "normal" || w.ticketingMode === "both") setTicketingMode(w.ticketingMode);
        if (typeof w.passMode === "boolean") setPassMode(w.passMode);
        if (typeof w.passDays === "number") setPassDays(clampPassDays(w.passDays));
        if (w.passDaySeatMaps && typeof w.passDaySeatMaps === "object") {
          setPassDaySeatMaps(w.passDaySeatMaps as Record<string, PassDaySeatMap>);
        }
        const loadedSticky =
          w.passSticky && typeof w.passSticky === "object"
            ? resolvePassSticky(w.passSticky as Partial<PassStickyFlags>)
            : typeof w.fullPassOnly === "boolean"
              ? resolvePassSticky(null, w.fullPassOnly)
              : DEFAULT_PASS_STICKY;
        if (w.passSticky && typeof w.passSticky === "object") {
          setPassSticky(loadedSticky);
        } else if (typeof w.fullPassOnly === "boolean") {
          setPassSticky(loadedSticky);
        }
        const rawBundleTypes = Array.isArray(w.passBundleTypes) ? (w.passBundleTypes as unknown[]) : [];
        const loadedBundleTypes: PassBundleType[] = rawBundleTypes
          .filter(
            (b): b is PassBundleType =>
              !!b && typeof b === "object" && typeof (b as PassBundleType).id === "string" && typeof (b as PassBundleType).label === "string"
          )
          .slice(0, PASS_MAX_BUNDLE_TYPES);
        setPassBundleTypes(loadedBundleTypes.length ? loadedBundleTypes : defaultPassBundleTypes());
        setPassDayModeLabel(typeof w.passDayModeLabel === "string" && w.passDayModeLabel.trim() ? w.passDayModeLabel : DEFAULT_DAY_MODE_LABEL);
        const rawDayLabels = w.passDayLabels && typeof w.passDayLabels === "object" ? (w.passDayLabels as Record<string, unknown>) : {};
        const loadedDayLabels: PassDayLabels = {};
        for (const [dayKey, dayVal] of Object.entries(rawDayLabels)) {
          if (dayKey.startsWith("day-") && typeof dayVal === "string" && dayVal.trim()) {
            loadedDayLabels[dayKey] = dayVal.trim().slice(0, PASS_DAY_LABEL_MAX_LEN);
          }
        }
        setPassDayLabels(loadedDayLabels);
        if (typeof w.tablesEnabled === "boolean") setTablesEnabled(w.tablesEnabled);
        if (typeof w.guestlistEnabled === "boolean") setGuestlistEnabled(w.guestlistEnabled);
        if (w.seatInstallments && typeof w.seatInstallments === "object") setSeatInstallments(w.seatInstallments as InstallmentCfg);
        if (typeof w.seatMapId === "string") setSeatMapId(w.seatMapId);
        if (typeof w.seatMapName === "string") setSeatMapName(w.seatMapName);
        if (w.seatMap && typeof w.seatMap === "object") setSeatMapSnapshot(w.seatMap as SeatMap);
        if (Array.isArray(w.tickets)) {
          let loaded = normalizeTicketLiveFlags(w.tickets as TicketType[]);
          if (w.passMode) {
            const days = clampPassDays(w.passDays);
            const effBundleTypes = loadedBundleTypes.length ? loadedBundleTypes : defaultPassBundleTypes();
            loaded = ensurePassDayTickets(normalizePassTickets(loaded, days, effBundleTypes), days, loadedSticky.tickets, effBundleTypes);
          }
          setTickets(loaded);
          setOpenTickets(loaded.length ? [loaded[0].id] : []);
        }
        if (Array.isArray(w.guestlist)) {
          // Older drafts stored only { name, email } — backfill type as "normal".
          setGuestlist(
            (w.guestlist as GuestEntry[]).map((g) => ({
              name: String(g.name || "").trim(),
              email: g.email?.trim() || undefined,
              type: g.type ? String(g.type) : "normal",
              plusOnes: normalizePlusOnes(g.plusOnes) || undefined,
            }))
          );
        }
        if (Array.isArray(w.prLinks)) {
          setPrLinks(
            (w.prLinks as PrLinkDraft[]).map((p) => ({
              name: String(p.name || ""),
              commission: Number(p.commission) || 0,
              ticketTypes: Array.isArray(p.ticketTypes)
                ? p.ticketTypes.map((tt) => ({
                    id: String(tt.id),
                    name: String(tt.name || ""),
                    qty: Math.max(0, Math.floor(Number(tt.qty) || 0)),
                  }))
                : [],
            }))
          );
        }
        if (w.guestlistMax != null) setGuestlistMax(String(w.guestlistMax));
        if (w.media && typeof w.media === "object") {
          const m = w.media as {
            gallery?: string[];
            cardDesktop?: string;
            cardMobile?: string;
            bannerDesktop?: string;
            bannerMobile?: string;
          };
          const legacyCover = wb.coverImage ?? "";
          setMedia({
            gallery: Array.isArray(m.gallery) ? m.gallery : [],
            cardDesktop: m.cardDesktop || legacyCover || undefined,
            cardMobile: m.cardMobile || undefined,
            bannerDesktop: m.bannerDesktop || legacyCover || undefined,
            bannerMobile: m.bannerMobile || undefined,
          });
        } else if (wb.coverImage) {
          setMedia({
            gallery: [],
            cardDesktop: wb.coverImage,
            bannerDesktop: wb.coverImage,
          });
        }
        if (Array.isArray(w.previousEditionMedia)) {
          setPreviousEditionMedia(
            (w.previousEditionMedia as PreviousEditionMediaEntry[]).filter(
              (e) => e && typeof e === "object" && Array.isArray(e.gallery) && e.gallery.length > 0
            )
          );
        } else {
          setPreviousEditionMedia([]);
        }
        setServerEvent({ status: ev.status, rejectionNote: ev.rejectionNote, ticketTypes: ev.ticketTypes ?? [] });
        if (ev.lastUpdated) setLastSavedAt(new Date(ev.lastUpdated));
        // Existing event: every step has data — surface validation everywhere.
        setVisited(new Set(Object.keys(STEP_LABELS) as StepKey[]));
        setHydrationTick((t) => t + 1);
        baselinePendingRef.current = true;
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : t("createEvent.toast.loadFailed"), variant: "destructive" });
      }
    })();
    return () => { cancelled = true; };
  }, [editId, toast, t]);

  /* ───────────── Recurring-event date helpers ───────────── */
  const toLocalInput = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const addOccurrence = (date = "") =>
    setOccurrences((prev) => [...prev, { id: newOccId(), date, capacity: "", prices: {} }]);
  const removeOccurrence = (id: string) => setOccurrences((prev) => prev.filter((o) => o.id !== id));
  const updateOccurrence = (id: string, patch: Partial<RecurrenceOccurrenceDraft>) =>
    setOccurrences((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const setOccurrencePrice = (id: string, tierId: string, val: string) =>
    setOccurrences((prev) => prev.map((o) => (o.id === id ? { ...o, prices: { ...o.prices, [tierId]: val } } : o)));
  // Quick-fill: repeat the FIRST date weekly/monthly N times (a helper that just fills the editable list).
  const quickFillDates = () => {
    const seedStr = occurrences[0]?.date || (dateVenue.startDate && dateVenue.startTime ? `${dateVenue.startDate}T${dateVenue.startTime}` : "");
    const seed = seedStr ? new Date(seedStr) : null;
    if (!seed || Number.isNaN(seed.getTime())) {
      toast({ title: t("createEvent.toast.setFirstDateTimeTitle"), variant: "destructive" });
      return;
    }
    const n = Math.max(1, Math.min(52, Math.floor(Number(recurGen.count) || 0)));
    const seedCap = occurrences[0]?.capacity || "";
    const seedPrices = { ...(occurrences[0]?.prices || {}) };
    const out: RecurrenceOccurrenceDraft[] = [];
    for (let i = 0; i < n; i++) {
      const d = new Date(seed);
      if (recurGen.freq === "weekly") d.setDate(d.getDate() + i * 7);
      else d.setMonth(d.getMonth() + i);
      out.push({ id: newOccId(), date: toLocalInput(d), capacity: seedCap, prices: { ...seedPrices } });
    }
    setOccurrences(out);
  };
  // Tier list for per-occurrence price overrides — ticket tiers (normal/both) or seat categories (seat-map).
  const occurrencePriceTiers = useMemo(
    () =>
      ticketingMode === "seat-map"
        ? (seatMapSnapshot?.categories || []).map((c) => ({ id: String(c.id), name: c.name, base: c.price }))
        : tickets.map((t) => ({ id: String(t.id), name: t.name, base: t.price })),
    [ticketingMode, seatMapSnapshot, tickets],
  );
  // Normalized recurrence blob (additive; undefined when off). priceOverrides in the SAME unit as ticket
  // prices (major, e.g. dollars); Elio's effectivePrice() reads it as-is. capacity null → inherit overall.
  const buildRecurrence = () => {
    if (!recurrenceEnabled) return undefined;
    const list = occurrences
      .filter((o) => o.date)
      .map((o) => {
        const priceOverrides: Record<string, number> = {};
        for (const [k, v] of Object.entries(o.prices)) {
          if (v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0) priceOverrides[k] = Math.round(Number(v) * 100) / 100;
        }
        return {
          id: o.id,
          date: o.date,
          ...(o.capacity !== "" && Number.isFinite(Number(o.capacity)) ? { capacity: Math.max(0, Math.floor(Number(o.capacity))) } : {}),
          ...(Object.keys(priceOverrides).length ? { priceOverrides } : {}),
        };
      });
    if (!list.length) return undefined;
    return { enabled: true, occurrences: list, gen: recurGen };
  };

  /* ───────────── Wizard blob (additive keys only — server + public site read this) ───────────── */

  const buildWizard = () => ({
    basics,
    dateVenue,
    recurrence: buildRecurrence(),
    capacity,
    ticketingMode,
    passMode,
    passDays: passMode ? clampPassDays(passDays) : undefined,
    passDaySeatMaps: passMode && !passSticky.seats && Object.keys(passDaySeatMaps).length > 0 ? passDaySeatMaps : undefined,
    passSticky: passMode ? passSticky : undefined,
    fullPassOnly: passMode ? legacyFullPassOnly(passSticky) : undefined,
    passBundleTypes: passMode ? passBundleTypes : undefined,
    passDayModeLabel: passMode ? passDayModeLabel : undefined,
    passDayLabels: passMode && Object.keys(passDayLabels).length > 0 ? passDayLabels : undefined,
    tablesEnabled,
    guestlistEnabled,
    tickets: ticketingMode === "seat-map" ? [] : tickets,
    seatInstallments,
    seatMapId: seatMapId || undefined,
    seatMapName: seatMapName || undefined,
    seatMap: seatMapSnapshot || undefined,
    guestlist,
    guestlistMax: guestlistMax ? Number(guestlistMax) : undefined,
    prLinks,
    media,
    ...(previousEditionMedia.length > 0 ? { previousEditionMedia } : {}),
  });
  const buildWizardRef = useRef(buildWizard);
  buildWizardRef.current = buildWizard;

  // buildWizard() embeds the full seat-map snapshot(s) — including a base64 background
  // image (100s of KB–MB) and up to PASS_MAX_DAYS per-day maps. Re-serializing that on
  // EVERY render (autosave-status flips, the 60s "saved ago" tick, step-pill clicks, hover,
  // focus) saturated the main thread + spiked memory → the intermittent freeze-then-crash.
  // Memoize so it only re-serializes when actual wizard CONTENT changes. Deps = every state
  // buildWizard reads (over-listing is harmless; under-listing would stale `dirty`).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const wizardJson = useMemo(() => JSON.stringify(buildWizard()), [
    basics, dateVenue, recurrenceEnabled, occurrences, recurGen, capacity, ticketingMode,
    passMode, passDays, passSticky, passDaySeatMaps, passBundleTypes, passDayModeLabel, passDayLabels,
    tablesEnabled, guestlistEnabled, tickets, seatInstallments, seatMapId, seatMapName,
    seatMapSnapshot, guestlist, guestlistMax, prLinks, media, previousEditionMedia,
  ]);
  const initialJsonRef = useRef<string | null>(null);
  if (initialJsonRef.current === null) initialJsonRef.current = wizardJson;
  const dirty = lastSavedJson !== null ? wizardJson !== lastSavedJson : wizardJson !== initialJsonRef.current;

  // After edit-mode hydration settles, the freshly loaded state IS the saved state.
  // Deliberately no dep array: hydration always commits a render (setServerEvent/setVisited
  // run unconditionally) but wizardJson may be UNCHANGED (empty stored wizard) — keying on
  // [wizardJson] would consume the flag on a later, user-edited render and mark unsaved
  // input as saved.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally dep-less: runs on every render but is gated by the one-shot baselinePendingRef flag (see comment above).
  useEffect(() => {
    if (baselinePendingRef.current) {
      baselinePendingRef.current = false;
      setLastSavedJson(wizardJson);
    }
  });

  /* ───────────── Validation ───────────── */

  const issues = useMemo<StepIssue[]>(() => {
    const out: StepIssue[] = [];
    if (!basics.title.trim()) out.push({ step: "basics", field: "title", message: t("createEvent.issue.titleRequired") });
    if (basics.description.trim().length < MIN_DESCRIPTION_LENGTH) {
      out.push({ step: "basics", field: "description", message: t("createEvent.issue.descriptionTooShort", { min: MIN_DESCRIPTION_LENGTH }) });
    }
    // Start date/time are ALWAYS required — the server publish gate (wizardPublishBlockers, all 3
    // mirrors) demands them even for recurring events. Waiving them here let a recurring draft show
    // "Ready to submit" and then dead-end on the server's "Start date is required". For a recurring
    // event, Start is the first show; the occurrence list adds the other dates.
    if (!dateVenue.startDate) out.push({ step: "dateVenue", field: "startDate", message: t("createEvent.issue.startDateRequired") });
    if (!dateVenue.startTime) out.push({ step: "dateVenue", field: "startTime", message: t("createEvent.issue.startTimeRequired") });
    if (!dateVenue.venue.trim()) out.push({ step: "dateVenue", field: "venue", message: t("createEvent.issue.venueRequired") });
    const start = dateVenue.startDate ? new Date(`${dateVenue.startDate}T${dateVenue.startTime || "00:00"}`) : null;
    const end = dateVenue.endDate ? new Date(`${dateVenue.endDate}T${dateVenue.endTime || dateVenue.startTime || "23:59"}`) : null;
    const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
    const validEnd = end && !Number.isNaN(end.getTime()) ? end : null;
    if (validStart && validEnd && validEnd.getTime() <= validStart.getTime()) {
      // Flag both end inputs — the end DATE and TIME together define the end moment.
      out.push({ step: "dateVenue", field: "endDate", message: t("createEvent.issue.endAfterStart") });
      out.push({ step: "dateVenue", field: "endTime", message: t("createEvent.issue.endAfterStart") });
    }
    // An event can't start in the past — the storefront won't sell it and it just wastes a review.
    // Mirrors the server's allowPastStart: an already-LIVE event (e.g. a recurring series mid-run,
    // whose first show has passed) may keep its past start when resubmitting changes.
    if (serverEvent?.status !== "live" && validStart && validStart.getTime() < Date.now()) {
      out.push({ step: "dateVenue", field: "startDate", message: t("createEvent.issue.dateNotPast") });
    }
    // RECURRING EVENTS: at least one date, every row dated, no duplicates, at least one still upcoming.
    if (recurrenceEnabled) {
      const dated = occurrences.filter((o) => o.date);
      if (dated.length === 0) {
        out.push({ step: "dateVenue", field: "recurrence", message: t("createEvent.issue.recurrenceNeedsDate") });
      }
      occurrences.forEach((o, i) => {
        if (!o.date) out.push({ step: "dateVenue", field: `occ-${o.id}`, message: t("createEvent.issue.occurrenceEmpty", { n: i + 1 }) });
      });
      const seenDates = new Set<string>();
      let dup = false;
      for (const o of dated) {
        if (seenDates.has(o.date)) { dup = true; break; }
        seenDates.add(o.date);
      }
      if (dup) out.push({ step: "dateVenue", field: "recurrence", message: t("createEvent.issue.datesIdentical") });
      if (dated.length > 0 && dated.every((o) => { const t = new Date(o.date).getTime(); return Number.isFinite(t) && t < Date.now(); })) {
        out.push({ step: "dateVenue", field: "recurrence", message: t("createEvent.issue.allDatesPast") });
      }
    }
    if (!(capacity.overall > 0)) out.push({ step: "capacity", field: "overall", message: t("createEvent.issue.overallCapacityMin") });
    if (!(capacity.limitPerType > 0)) out.push({ step: "capacity", field: "limitPerType", message: t("createEvent.issue.limitPerTypeMin") });
    if (capacity.salesWindowStart && capacity.salesWindowEnd) {
      const so = new Date(capacity.salesWindowStart);
      const sc = new Date(capacity.salesWindowEnd);
      if (!Number.isNaN(so.getTime()) && !Number.isNaN(sc.getTime()) && sc.getTime() <= so.getTime()) {
        out.push({ step: "capacity", field: "salesWindowEnd", message: t("createEvent.issue.salesCloseAfterOpen") });
      }
    }
    const eventEnd = validEnd ?? validStart;
    if (capacity.salesWindowEnd && eventEnd) {
      const sc = new Date(capacity.salesWindowEnd);
      if (!Number.isNaN(sc.getTime()) && sc.getTime() > eventEnd.getTime()) {
        out.push({ step: "capacity", field: "salesWindowEnd", message: t("createEvent.issue.salesWindowBeforeEnd") });
      }
    }
    // Seat-map / both events must have a floor plan attached — otherwise they'd go live with
    // no real seating (only a phantom default ticket), which is the broken-submit case.
    if (passMode && passDays < PASS_MIN_DAYS) {
      out.push({ step: "ticketing", field: "passDays", message: t("createEvent.issue.passMinDays", { days: PASS_MIN_DAYS }) });
    }
    if (passMode) {
      passBundleTypes.forEach((b, i) => {
        if (!b.label.trim()) {
          out.push({ step: "ticketing", field: `passBundleLabel-${i}`, message: t("createEvent.issue.passTypeNameRequired", { n: i + 1 }) });
        }
      });
    }
    const needsPerDaySeatMaps = passMode && !passSticky.seats && ticketingMode !== "normal";
    const needsSingleSeatMap = !passMode || passSticky.seats;
    // AUD53: a linked-but-empty (or all-unpriced) seat map sells zero tickets — without this the
    // capacity checks below are the ONLY seat-map validation, so an empty map ships a live,
    // unbuyable event. Zones/tables are a separate open question (AUD52); seatRows only for now.
    const hasBuyableSeats = (map: SeatMap | null | undefined) => {
      const els = map?.elements;
      return (
        Array.isArray(els) &&
        els.some(
          (el) =>
            el.type === "seatRows" &&
            !!el.categoryId &&
            (Number(el.rows) || 0) * (Number(el.cols) || 0) - (Array.isArray(el.skip) ? el.skip.length : 0) > 0
        )
      );
    };
    if (needsSingleSeatMap && ticketingMode !== "normal" && !seatMapId) {
      out.push({ step: "seatMap", field: "seatMapLink", message: t("createEvent.issue.linkSeatMap") });
    }
    if (needsPerDaySeatMaps) {
      listPassDayGroups(passDays).forEach((g, i) => {
        const linked = passDaySeatMaps[g]?.seatMapId;
        if (!linked) {
          out.push({ step: "seatMap", field: `passDayMap-${i + 1}`, message: t("createEvent.issue.groupLinkSeatMap", { group: passGroupLabel(g, passBundleTypes, passDayLabels) }) });
        } else {
          const snap = passDaySeatMaps[g]?.seatMap;
          if (snap && !hasBuyableSeats(snap)) {
            out.push({
              step: "seatMap",
              field: `passDayMapBuyable-${i + 1}`,
              message: t("createEvent.issue.groupSeatMapNoBuyableSeats", { group: passGroupLabel(g, passBundleTypes, passDayLabels) }),
            });
          }
          if (snap && capacity.overall > 0 && mapTotals(snap).total > capacity.overall) {
            out.push({
              step: "seatMap",
              field: `passDayMapCap-${i + 1}`,
              message: t("createEvent.issue.groupSeatMapExceeds", { group: passGroupLabel(g, passBundleTypes, passDayLabels) }),
            });
          }
        }
      });
    }
    if (needsSingleSeatMap && ticketingMode !== "normal" && seatMapSnapshot) {
      if (!hasBuyableSeats(seatMapSnapshot)) {
        out.push({ step: "seatMap", field: "seatMapBuyable", message: t("createEvent.issue.seatMapNoBuyableSeats") });
      }
      const mapTotal = mapTotals(seatMapSnapshot).total;
      if (capacity.overall > 0 && mapTotal > capacity.overall) {
        out.push({
          step: "seatMap",
          field: "seatMapCapacity",
          message: t("createEvent.issue.seatMapExceedsOverall", { mapTotal, overall: capacity.overall }),
        });
      }
    }
    // Seat-map-only events have no Tickets step — ticket issues would point at a step
    // that isn't in the wizard, so they don't apply (buildWizard sends tickets: [] then,
    // so the server mirror skips them too).
    if (ticketingMode !== "seat-map") {
      // Per-ticket sale windows: end-after-start (an inverted window makes the tier silently
      // unsellable). Lives on the Tickets step — was misfiled under "ticketing", which sent the
      // fix-it jump to a step without these fields.
      for (const tk of tickets) {
        if (tk?.salesStart && tk?.salesEnd) {
          const ts = new Date(tk.salesStart).getTime();
          const te = new Date(tk.salesEnd).getTime();
          if (Number.isFinite(ts) && Number.isFinite(te) && te <= ts) {
            out.push({ step: "tickets", field: `ticketSales-${tk.id}`, message: t("createEvent.issue.ticketSalesEndAfterStart", { name: tk.name || t("createEvent.ticketFallbackBare") }) });
          }
        }
      }
      tickets.forEach((t2, i) => {
        const label = t2.name.trim() || t("createEvent.ticketNFallback", { n: i + 1 });
        if (!t2.name.trim()) out.push({ step: "tickets", field: `t-${t2.id}-name`, message: t("createEvent.issue.ticketNameRequired", { n: i + 1 }) });
        if (!(Number(t2.price) >= 0)) out.push({ step: "tickets", field: `t-${t2.id}-price`, message: t("createEvent.issue.ticketPriceNegative", { label }) });
        if (!(t2.capacity > 0)) out.push({ step: "tickets", field: `t-${t2.id}-capacity`, message: t("createEvent.issue.ticketCapacityMin", { label }) });
        if (t2.visibility === "password" && !(t2.password || "").trim()) {
          out.push({ step: "tickets", field: `t-${t2.id}-password`, message: t("createEvent.issue.ticketPasswordRequired", { label }) });
        }
        if (t2.minPerOrder != null && t2.minPerOrder < 1) {
          out.push({ step: "tickets", field: `t-${t2.id}-minPerOrder`, message: t("createEvent.issue.ticketMinPerOrder", { label }) });
        }
        if (t2.maxPerOrder != null && t2.maxPerOrder < 1) {
          out.push({ step: "tickets", field: `t-${t2.id}-maxPerOrder`, message: t("createEvent.issue.ticketMaxPerOrder", { label }) });
        }
        if (t2.maxPerOrder != null && t2.maxPerOrder >= 1 && t2.minPerOrder != null && t2.minPerOrder >= 1 && t2.maxPerOrder < t2.minPerOrder) {
          out.push({ step: "tickets", field: `t-${t2.id}-maxPerOrder`, message: t("createEvent.issue.ticketMaxLessThanMin", { label }) });
        }
        // Q55: a sale/early-bird price only means something if it's a real discount off the base price.
        if (t2.saleActive && !(t2.salePrice != null && t2.salePrice > 0 && t2.salePrice < t2.price)) {
          out.push({ step: "tickets", field: `t-${t2.id}-salePrice`, message: t("createEvent.issue.ticketSalePriceInvalid", { label }) });
        }
      });
      // Total ticket allocation must fit within the overall capacity (UI already flags
      // "Over by N" — block submit instead of only warning).
      const ticketCapSum = tickets.reduce((s, t) => s + (t.capacity || 0), 0);
      if (capacity.overall > 0 && ticketCapSum > capacity.overall) {
        out.push({
          step: "tickets",
          field: "ticketCapTotal",
          message: t("createEvent.issue.ticketCapTotalExceeds", { sum: ticketCapSum, overall: capacity.overall }),
        });
      }
      if (passMode && !passSticky.tickets) {
        listPassTicketGroups(passDays, false, passBundleTypes).forEach((group) => {
          if (ticketsForPassGroup(tickets, group).length === 0) {
            out.push({
              step: "tickets",
              field: `passGroup-${group}`,
              message: t("createEvent.issue.groupAddTicketType", { group: passGroupLabel(group, passBundleTypes, passDayLabels) }),
            });
          }
        });
      }
      const sellableTickets = tickets.filter((t) => (t.capacity || 0) > 0 && ticketLiveOnSite(t));
      if (!sellableTickets.length) {
        if (tickets.some((t) => (t.capacity || 0) > 0)) {
          out.push({
            step: "tickets",
            field: "sellableInventory",
            message: t("createEvent.issue.needLiveTicketType"),
          });
        } else {
          out.push({
            step: "tickets",
            field: "sellableInventory",
            message: t("createEvent.issue.needSellableTicketType"),
          });
        }
      }
    }
    if (!media.cardDesktop?.trim()) {
      out.push({ step: "media", field: "cardDesktop", message: t("createEvent.issue.cardDesktopRequired") });
    }
    if (!media.cardMobile?.trim()) {
      out.push({ step: "media", field: "cardMobile", message: t("createEvent.issue.cardMobileRequired") });
    }
    if (!media.bannerDesktop?.trim()) {
      out.push({ step: "media", field: "bannerDesktop", message: t("createEvent.issue.bannerDesktopRequired") });
    }
    if (!media.bannerMobile?.trim()) {
      out.push({ step: "media", field: "bannerMobile", message: t("createEvent.issue.bannerMobileRequired") });
    }
    prLinks.forEach((p, i) => {
      if (p.commission < 0 || p.commission > 100) {
        out.push({ step: "pr", field: `pr-${i}-commission`, message: t("createEvent.issue.prCommissionRange", { n: i + 1 }) });
      }
      const hasTickets = p.ticketTypes.some((t) => t.qty > 0);
      if (hasTickets && !p.name.trim()) {
        out.push({ step: "pr", field: `pr-${i}-name`, message: t("createEvent.issue.prNameRequired", { n: i + 1 }) });
      }
    });
    if (ticketingMode !== "seat-map") {
      const prQtyByTicket = new Map<string, number>();
      for (const p of prLinks) {
        for (const tt of p.ticketTypes) {
          if (tt.qty > 0) prQtyByTicket.set(tt.id, (prQtyByTicket.get(tt.id) || 0) + tt.qty);
        }
      }
      for (const t2 of tickets) {
        const prTotal = prQtyByTicket.get(String(t2.id)) || 0;
        if (prTotal > (t2.capacity || 0)) {
          out.push({
            step: "pr",
            field: `pr-cap-${t2.id}`,
            message: t("createEvent.issue.prAllocationExceeds", { name: t2.name, total: prTotal, cap: t2.capacity }),
          });
        }
      }
    }
    // Guestlist rules apply whenever saved entries exist — the server's enforceGuestlistLimits
    // rejects saves over the caps even while the module is toggled OFF (the entries stay in the
    // wizard blob). When the Guestlist step is hidden, file the issue on the Ticketing step
    // (where the toggle lives) so the jump button always lands somewhere real.
    if (guestlistEnabled || guestlist.length > 0) {
      const glStep: StepKey = guestlistEnabled ? "guestlist" : "ticketing";
      const offHint = guestlistEnabled ? "" : t("createEvent.issue.guestlistOffHint");
      const guestMax = parseGuestlistMax(guestlistMax);
      if (guestMax != null && guestlist.length > guestMax) {
        out.push({
          step: glStep,
          field: "guestlistCount",
          message: t("createEvent.issue.guestlistOverMax", { count: guestlist.length, max: guestMax }) + offHint,
        });
      }
      // Guestlist occupies the same physical venue capacity as ticketed attendees — it can't
      // push total attendance over the overall event capacity (seat-map capacity is enforced
      // separately via the floor plan, so only ticket-mode capacity is netted out here).
      if (capacity.overall > 0) {
        const guestHeadcount = guestlist.reduce((s, g) => s + 1 + normalizePlusOnes(g.plusOnes), 0);
        const consumedByTickets = ticketingMode === "seat-map" ? 0 : tickets.reduce((s, t) => s + (t.capacity || 0), 0);
        if (consumedByTickets + guestHeadcount > capacity.overall) {
          out.push({
            step: glStep,
            field: "guestlistCapacity",
            message: t("createEvent.issue.guestlistCapacityExceeded", { headcount: guestHeadcount, consumed: consumedByTickets, overall: capacity.overall }) + offHint,
          });
        }
      }
    }
    return out;
  }, [basics.title, basics.description, dateVenue, capacity, tickets, prLinks, ticketingMode, seatMapId, seatMapSnapshot, guestlist, guestlistMax, guestlistEnabled, media, passMode, passDays, passDaySeatMaps, passSticky, passBundleTypes, passDayLabels, recurrenceEnabled, occurrences, serverEvent, t]);

  const stepSeen = (key: StepKey) => submitAttempted || visited.has(key);
  const fieldError = (stepKey: StepKey, field: string): string | null => {
    if (!stepSeen(stepKey)) return null;
    return issues.find((i) => i.step === stepKey && i.field === field)?.message ?? null;
  };

  // Some validations flag more than one field with the same message (e.g. end date + time).
  // Dedupe by message for the human-facing checklist + counts so it reads cleanly.
  const blockers = useMemo(() => {
    const seen = new Set<string>();
    return issues.filter((i) => (seen.has(i.message) ? false : (seen.add(i.message), true)));
  }, [issues]);

  /* ───────────── New-edition review cues ───────────── */

  // A carried-over field is "pending" until its value differs from what the edition inherited.
  // Empty baselines (nothing to carry over) get no flag, so we never nag about blanks.
  type EditionField = "title" | "startDate" | "startTime" | "endDate" | "endTime";
  const editionState = (field: EditionField): EditionState => {
    if (!newEdition) return null;
    const base = editionBaselineRef.current?.[field];
    if (!base) return null;
    const cur = field === "title" ? basics.title : dateVenue[field];
    return cur === base ? "pending" : "updated";
  };
  const editionStepPending = (key: StepKey): boolean => {
    if (!newEdition) return false;
    if (key === "basics") return editionState("title") === "pending";
    if (key === "dateVenue") return (["startDate", "startTime", "endDate", "endTime"] as const).some((f) => editionState(f) === "pending");
    return false;
  };
  const editionFields: EditionField[] = ["title", "startDate", "startTime", "endDate", "endTime"];
  const editionStates = editionFields.map(editionState).filter((s): s is "pending" | "updated" => s !== null);
  const editionTotal = editionStates.length;
  const editionDone = editionStates.filter((s) => s === "updated").length;
  // Original event name for the banner — the inherited title minus the copy/edition suffix.
  const originalTitle = (editionBaselineRef.current?.title ?? "").replace(/\s*\((?:Edition|Linked edition|Copy)\)\s*$/i, "").trim();

  const ticketCapTotal = tickets.reduce((s, t) => s + (t.capacity || 0), 0);
  const capDelta = ticketCapTotal - capacity.overall;

  const ticketSections = useMemo(() => {
    if (!passMode) return [{ group: null as PassGroup | null, label: "", tickets }];
    return listPassTicketGroups(passDays, passSticky.tickets, passBundleTypes).map((group) => ({
      group,
      label: passSticky.tickets ? `${passGroupLabel(group, passBundleTypes, passDayLabels)} (sticky)` : passGroupLabel(group, passBundleTypes, passDayLabels),
      tickets: ticketsForPassGroup(tickets, group),
    }));
  }, [passMode, passDays, passSticky.tickets, tickets, passBundleTypes, passDayLabels]);

  const suggestedPassDays = useMemo(
    () => suggestPassDaysFromDates(dateVenue.startDate, dateVenue.endDate),
    [dateVenue.startDate, dateVenue.endDate]
  );

  const tryNextStep = () => {
    setVisited((prev) => new Set(prev).add(current.key));
    const stepIssues = issues.filter((i) => i.step === current.key);
    if (stepIssues.length > 0) {
      toast({
        title: t(
          stepIssues.length === 1 ? "createEvent.toast.fixIssueOnStepSingular" : "createEvent.toast.fixIssuesOnStepPlural",
          { n: stepIssues.length },
        ),
        description: stepIssues[0]?.message,
        variant: "destructive",
      });
      return;
    }
    nextStep();
  };

  /* ───────────── Persistence: manual save, submit, autosave ───────────── */

  const markSaved = useCallback((json: string) => {
    setLastSavedJson(json);
    setLastSavedAt(new Date());
    setAutosaveError(null);
  }, []);

  const persistEvent = async (): Promise<string> => {
    if (!basics.title.trim()) {
      toast({ title: t("createEvent.toast.titleRequired"), variant: "destructive" });
      setVisited((prev) => new Set(prev).add("basics"));
      goToKey("basics");
      throw new Error("missing title");
    }
    // New venue typed in free text → save it to the shared library for next time (best-effort).
    const venueName = dateVenue.venue.trim();
    if (venueName && !venues.some((v) => v.name.toLowerCase() === venueName.toLowerCase())) {
      void createVenue({
        name: venueName,
        address: dateVenue.address || undefined,
        lat: dateVenue.lat.trim() !== "" && !Number.isNaN(Number(dateVenue.lat)) ? Number(dateVenue.lat) : undefined,
        lng: dateVenue.lng.trim() !== "" && !Number.isNaN(Number(dateVenue.lng)) ? Number(dateVenue.lng) : undefined,
      }).catch(() => {});
    }
    const wizard = buildWizard();
    const json = JSON.stringify(wizard);
    const saveLive = serverEvent?.status === "live";
    if (editId) {
      await updateOrganizerEvent(editId, { wizard, title: basics.title, ...(saveLive ? { draftSave: true } : {}) });
      markSaved(json);
      return editId;
    }
    const { id } = await createOrganizerEvent({ title: basics.title, wizard });
    markSaved(json);
    return id;
  };

  const saveDraft = async () => {
    // A background autosave may be in flight — wait for it instead of dropping the click.
    if (savingRef.current) await autosavePromiseRef.current?.catch(() => {});
    if (savingRef.current) return; // another manual save is still running
    savingRef.current = true;
    setLoading(true);
    try {
      const id = await persistEvent();
      if (!editId) {
        // Switch to edit mode in place — autosave takes over from here.
        hydratedIdRef.current = id;
        const next = new URLSearchParams(searchParams);
        next.set("edit", id);
        navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
      }
      toast({ title: t("createEvent.toast.draftSavedTitle"), description: t("createEvent.toast.draftSavedDesc") });
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : t("createEvent.toast.saveFailedTitle"), variant: "destructive" });
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  // "Preview on storefront": persist the current draft (so the storefront has the latest wizard),
  // mint a temporary `?pt=` preview URL, then open it in a new tab (+ copy to share). Lets the
  // organizer see the real storefront rendering BEFORE submitting for approval. Nothing is published.
  const [previewBusy, setPreviewBusy] = useState(false);
  const previewOnStorefront = async () => {
    if (previewBusy) return;
    // Open the tab SYNCHRONOUSLY on the click so the browser keeps the user-gesture and doesn't block
    // it as a popup — persist + mint happen afterwards, then we point the already-open tab at the URL.
    const previewTab = window.open("", "_blank");
    // A background autosave may be in flight — wait for it instead of dropping the click.
    if (savingRef.current) await autosavePromiseRef.current?.catch(() => {});
    setPreviewBusy(true);
    try {
      const id = await persistEvent();
      if (!editId) {
        // Switch to edit mode in place so subsequent edits + previews target the same event.
        hydratedIdRef.current = id;
        const next = new URLSearchParams(searchParams);
        next.set("edit", id);
        navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
      }
      const { url } = await createEventPreviewLink(id);
      await navigator.clipboard.writeText(url).catch(() => {});
      if (previewTab) previewTab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer"); // fallback if the sync open was blocked
      toast({ title: t("createEvent.toast.previewReadyTitle"), description: t("createEvent.toast.previewReadyDesc") });
    } catch (e) {
      previewTab?.close();
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : t("createEvent.toast.previewFailedTitle"), variant: "destructive" });
    } finally {
      setPreviewBusy(false);
    }
  };

  const submitForApproval = async () => {
    setSubmitAttempted(true);
    if (blockers.length > 0) {
      if (current.key === "review") setReturnToReview(true);
      toast({
        title: t(
          blockers.length === 1 ? "createEvent.toast.fixIssueBeforeSubmitSingular" : "createEvent.toast.fixIssuesBeforeSubmitPlural",
          { n: blockers.length },
        ),
        description: t("createEvent.toast.checklistJumpDesc"),
        variant: "destructive",
      });
      return;
    }
    // A background autosave may be in flight — wait for it instead of dropping the click.
    if (savingRef.current) await autosavePromiseRef.current?.catch(() => {});
    if (savingRef.current) return; // another manual save is still running
    savingRef.current = true;
    setLoading(true);
    try {
      const id = await persistEvent();
      await organizerPublishFlow(id, "submit");
      toast({ title: t("createEvent.toast.submittedTitle"), description: serverEvent?.status === "live" ? t("createEvent.toast.submittedLiveDesc") : t("createEvent.toast.submittedNewDesc") });
      navigate("/vendor/events");
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : t("createEvent.toast.submitFailedTitle"), variant: "destructive" });
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  // Autosave: debounce 2.5s after any change once an event id exists.
  const editIdRef = useRef(editId);
  editIdRef.current = editId;
  const autosavePromiseRef = useRef<Promise<void> | null>(null);
  const runAutosave = useCallback(() => {
    const id = editIdRef.current;
    if (!id || savingRef.current) return;
    savingRef.current = true;
    setAutoSaving(true);
    autosavePromiseRef.current = (async () => {
      try {
        const wizard = buildWizardRef.current();
        const saveLive = serverEvent?.status === "live";
        // Use the freshly-read `id` (ref), not the closed-over `editId` — this callback is only
        // recreated when serverEvent?.status changes, so `editId` here can be stale (e.g. still
        // null right after auto-create sets the URL param but before status is hydrated),
        // sending PUT /organizer/events/null → 404 → spurious "autosave failed".
        await updateOrganizerEvent(id, { wizard, title: wizard.basics.title, ...(saveLive ? { draftSave: true } : {}) });
        setLastSavedJson(JSON.stringify(wizard));
        setLastSavedAt(new Date());
        setAutosaveError(null);
      } catch (e) {
        setAutosaveError(e instanceof Error ? e.message : t("createEvent.toast.autosaveFailedTitle"));
      } finally {
        savingRef.current = false;
        setAutoSaving(false);
        autosavePromiseRef.current = null;
      }
    })();
  }, [serverEvent?.status, t]);

  useEffect(() => {
    if (!editId || !dirty || loading) return;
    if (!basics.title.trim()) return; // can't save without a title — status stays "Unsaved changes"
    const timer = window.setTimeout(() => runAutosave(), 2500);
    return () => window.clearTimeout(timer);
  }, [editId, dirty, wizardJson, loading, basics.title, runAutosave]);

  // Create the draft EARLIER: as soon as a title exists, auto-create it in the background
  // instead of waiting for a manual "Save draft" (or a media upload). Once created, editId is
  // set and the normal autosave above takes over — no more silently-lost work in step 1.
  // (The server still requires a title, so that's the one prerequisite we can't drop.)
  const autoCreateTriedRef = useRef(false);
  useEffect(() => {
    if (editId || loading || !basics.title.trim()) return;
    if (savingRef.current || autoCreateTriedRef.current) return;
    // Debounce like the autosave: reschedule on each change, only fire after 2.5s idle. The
    // "tried" latch is set at FIRE time (not here) so continuous typing keeps rescheduling.
    const timer = window.setTimeout(() => {
      void (async () => {
        if (editIdRef.current || savingRef.current || autoCreateTriedRef.current) return;
        autoCreateTriedRef.current = true;
        savingRef.current = true;
        setAutoSaving(true);
        try {
          const wizard = buildWizardRef.current();
          const { id } = await createOrganizerEvent({ title: wizard.basics.title, wizard });
          hydratedIdRef.current = id; // skip the hydration refetch — state is already current
          setLastSavedJson(JSON.stringify(wizard));
          setLastSavedAt(new Date());
          setAutosaveError(null);
          const next = new URLSearchParams(searchParams);
          next.set("edit", id);
          navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
        } catch (e) {
          autoCreateTriedRef.current = false; // let it retry on the next change
          setAutosaveError(e instanceof Error ? e.message : t("createEvent.toast.autosaveFailedTitle"));
        } finally {
          savingRef.current = false;
          setAutoSaving(false);
        }
      })();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [editId, loading, basics.title, searchParams, navigate, t]);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // Re-render the "Saved Xm ago" label once a minute (label refresh, not a countdown).
  const [, setNowTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setNowTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  /* ───────────── Media uploads ───────────── */

  // Media uploads attach to a persisted event. Before the first save there is no event to
  // attach to (and no autosave yet), so uploaded files would be orphaned and their URLs lost
  // on navigate-away. Create the draft first so the media sticks and autosave takes over.
  const ensureSavedForMedia = async (): Promise<string | null> => {
    if (editId) return editId;
    if (savingRef.current) return null; // a save is already creating the draft
    savingRef.current = true;
    try {
      const id = await persistEvent();
      hydratedIdRef.current = id;
      const next = new URLSearchParams(searchParams);
      next.set("edit", id);
      navigate(`/vendor/events/create?${next.toString()}`, { replace: true });
      return id;
    } catch {
      // persistEvent already surfaced the reason (e.g. missing title) and jumped there.
      return null;
    } finally {
      savingRef.current = false;
    }
  };

  const handleMediaSlotUpload = async (slot: EventMediaSlotKey, file: File) => {
    const invalid = validateMediaFile(file, t);
    if (invalid) {
      toast({ title: invalid, variant: "destructive" });
      return;
    }
    setMediaUploadSlot(slot);
    setUploading(true);
    try {
      const eventId = await ensureSavedForMedia();
      if (!eventId) return;
      const res = await uploadMedia(file);
      const prev = buildWizardRef.current();
      const base = prev.media && typeof prev.media === "object" ? prev.media : { gallery: media.gallery ?? [] };
      const nextMedia = { ...base, [slot]: res.url };
      setMedia(nextMedia);
      if (slot === "bannerDesktop") {
        setBasics((prev) => ({ ...prev, coverImage: res.url }));
      }
      const wizard = { ...buildWizardRef.current(), media: nextMedia };
      const saveLive = serverEvent?.status === "live";
      await updateOrganizerEvent(eventId, {
        wizard,
        title: wizard.basics.title,
        ...(saveLive ? { draftSave: true } : {}),
      });
      setLastSavedJson(JSON.stringify(wizard));
      setLastSavedAt(new Date());
      toast({
        title: t("createEvent.toast.flyerUploaded", { title: EVENT_MEDIA_SLOT_SPECS[slot].title }),
        description: EVENT_MEDIA_SLOT_SPECS[slot].hint,
      });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : t("createEvent.toast.uploadFailedTitle"), variant: "destructive" });
    } finally {
      setUploading(false);
      setMediaUploadSlot(null);
    }
  };

  const pickMediaSlot = (slot: EventMediaSlotKey) => {
    mediaUploadSlotRef.current = slot;
    setMediaUploadSlot(slot);
    mediaFileRef.current?.click();
  };

  const handleGalleryUpload = async (files: FileList) => {
    const all = Array.from(files);
    const rejected: string[] = [];
    const valid = all.filter((f) => {
      const err = validateMediaFile(f, t);
      if (err) rejected.push(err);
      return !err;
    });
    if (rejected.length) {
      toast({ title: t("createEvent.toast.filesSkipped", { n: rejected.length }), description: rejected.join(" · "), variant: "destructive" });
    }
    if (!valid.length) return;
    setUploading(true);
    if (!(await ensureSavedForMedia())) {
      setUploading(false);
      return;
    }
    setGalleryProgress({ done: 0, total: valid.length });
    const urls: string[] = [];
    let failed = 0;
    for (const f of valid) {
      try {
        const res = await uploadMedia(f);
        urls.push(res.url);
      } catch {
        failed++;
      }
      setGalleryProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    if (urls.length) setMedia((prev) => ({ ...prev, gallery: [...prev.gallery, ...urls] }));
    if (failed) {
      toast({ title: t("createEvent.toast.uploadPartialFail", { uploaded: urls.length, failed }), variant: "destructive" });
    } else {
      toast({ title: t("createEvent.toast.imagesUploaded", { n: urls.length }) });
    }
    setUploading(false);
    setGalleryProgress(null);
  };

  /* ───────────── Guestlist ───────────── */

  const guestMax = parseGuestlistMax(guestlistMax);
  const guestSlotsLeft = guestlistRemaining(guestlist.length, guestMax);
  // Guestlist headcount (incl. plus-ones) shares the same physical venue capacity as
  // ticketed attendees — mirrors the submit-time "guestlistCapacity" check above so the
  // organizer is told about it the moment an add would tip it over, not just at submit.
  const ticketCapacityConsumed = ticketingMode === "seat-map" ? 0 : tickets.reduce((s, t) => s + (t.capacity || 0), 0);
  const overallCapacitySlotsLeft = capacity.overall > 0
    ? Math.max(0, capacity.overall - ticketCapacityConsumed - guestlistHeadcount(guestlist))
    : Infinity;

  const addGuest = () => {
    if (!guestName.trim()) {
      toast({ title: t("createEvent.toast.guestNameRequired"), variant: "destructive" });
      return;
    }
    if (guestSlotsLeft <= 0) {
      toast({ title: t("createEvent.toast.guestlistFullTitle"), description: guestMax ? t("createEvent.toast.guestlistMaxDesc", { max: guestMax }) : undefined, variant: "destructive" });
      return;
    }
    const entry: GuestEntry = {
      name: guestName.trim(),
      email: guestEmail.trim() || undefined,
      type: guestType || "normal",
      plusOnes: normalizePlusOnes(guestPlusOnes) || undefined,
    };
    const entrySlots = guestSlotCount(entry);
    if (entrySlots > overallCapacitySlotsLeft) {
      toast({
        title: t("createEvent.toast.noRoomForGuestTitle"),
        description: t(
          overallCapacitySlotsLeft === 1 ? "createEvent.toast.noRoomForGuestDescSingular" : "createEvent.toast.noRoomForGuestDescPlural",
          { consumed: ticketCapacityConsumed, headcount: guestlistHeadcount(guestlist), left: overallCapacitySlotsLeft, overall: capacity.overall },
        ),
        variant: "destructive",
      });
      return;
    }
    const { added, duplicates } = dedupeAgainst(guestlist, [entry]);
    if (!added.length) {
      toast({ title: t("createEvent.toast.alreadyOnGuestlistTitle"), description: entry.name, variant: "destructive" });
      return;
    }
    setGuestlist([...guestlist, ...added]);
    setGuestName("");
    setGuestEmail("");
    setGuestPlusOnes(0);
    if (duplicates) toast({ title: t("createEvent.toast.guestAddedTitle"), description: t("createEvent.toast.duplicateSkipped", { n: duplicates }) });
  };

  /** Smart parse: turn any pasted/typed blob into name+type rows, default "normal". */
  const smartAddText = (text: string, source: string) => {
    const parsed = parseGuestList(text);
    if (!parsed.length) {
      toast({ title: t("createEvent.toast.noNamesFoundTitle"), variant: "destructive" });
      return;
    }
    const { added, duplicates } = dedupeAgainst(guestlist, parsed);
    if (!added.length) {
      toast({ title: t("createEvent.toast.everyoneAlreadyAddedTitle"), variant: "destructive" });
      return;
    }
    const { allowed: withinMax, overflow } = capGuestAdditions(guestlist.length, added, guestMax);
    if (!withinMax.length) {
      toast({
        title: t("createEvent.toast.guestlistFullTitle"),
        description: guestMax ? t("createEvent.toast.guestlistMaxRemoveDesc", { max: guestMax }) : undefined,
        variant: "destructive",
      });
      return;
    }
    const { allowed, overflow: capacityOverflow } = capGuestAdditionsBySlots(
      ticketCapacityConsumed + guestlistHeadcount(guestlist),
      withinMax,
      capacity.overall > 0 ? capacity.overall : undefined
    );
    if (!allowed.length) {
      toast({
        title: t("createEvent.toast.noRoomForGuestsTitle"),
        description: t("createEvent.toast.noRoomForGuestsDesc", { consumed: ticketCapacityConsumed, headcount: guestlistHeadcount(guestlist), overall: capacity.overall }),
        variant: "destructive",
      });
      return;
    }
    setGuestlist((prev) => [...prev, ...allowed]);
    const summary = summarizeGuestTypes(allowed)
      .map((s) => `${s.count} ${guestTypeLabel(s.type)}`)
      .join(" · ");
    const overflowNote = overflow ? t("createEvent.toast.overLimitInline", { n: overflow, max: guestMax }) : "";
    const capacityNote = capacityOverflow
      ? t("createEvent.toast.skippedOverCapacityInline", { n: capacityOverflow, cap: capacity.overall })
      : "";
    toast({
      title: t(
        allowed.length === 1 ? "createEvent.toast.guestAddedFromSourceSingular" : "createEvent.toast.guestsAddedFromSourcePlural",
        { n: allowed.length, source },
      ),
      description: `${summary}${duplicates ? t("createEvent.toast.duplicatesSkippedInline", { n: duplicates }) : ""}${overflowNote}${capacityNote}`,
      variant: capacityOverflow ? "destructive" : undefined,
    });
  };

  /** Read an uploaded Excel/CSV/text file, then run it through the smart parser. */
  const smartImportFile = async (file: File) => {
    setImporting(true);
    try {
      const text = await readGuestFile(file);
      smartAddText(text, file.name);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : t("createEvent.toast.fileReadFailedTitle"), variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const updateGuestType = (idx: number, type: string) =>
    setGuestlist((prev) => prev.map((g, i) => (i === idx ? { ...g, type } : g)));

  const updateGuestPlusOnes = (idx: number, plusOnes: number) =>
    setGuestlist((prev) => prev.map((g, i) => (i === idx ? { ...g, plusOnes: normalizePlusOnes(plusOnes) || undefined } : g)));

  const guestTypeSummary = summarizeGuestTypes(guestlist);

  const getStepVisual = (i: number): StepVisual => {
    const step = steps[i];
    const hasIssues = issues.some((x) => x.step === step.key);
    const seen = stepSeen(step.key);
    const isCurrent = i === currentIndex;
    const showError = hasIssues && seen && !isCurrent;
    const showCheck = !hasIssues && seen && !isCurrent && !editionStepPending(step.key);
    const showPending = editionStepPending(step.key) && !isCurrent;
    const showErrorDot = (hasIssues && seen && isCurrent) || showError;
    return {
      key: step.key,
      label: step.label,
      index: i,
      isCurrent,
      showCheck,
      showError,
      showPending,
      showErrorDot,
    };
  };

  const showReturnToReview = returnToReview && current.key !== "review";

  /* ───────────── Save status (header) ───────────── */

  const saveStatus =
    loading || autoSaving ? (
      <span className="flex items-center gap-1.5 text-xs text-tzc-9c9c78 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-tzc-c9c9a4 animate-pulse" aria-hidden />
        {t("createEvent.savingEllipsis")}
      </span>
    ) : autosaveError ? (
      <span className="text-xs text-tzc-aa2c1f whitespace-nowrap">{t("createEvent.autosaveFailedUseSaveDraft")}</span>
    ) : dirty ? (
      <span className="flex items-center gap-1.5 text-xs text-tzc-c9c9a4 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-tzc-aa2c1f" aria-hidden />
        {t("createEvent.unsavedChanges")}
      </span>
    ) : lastSavedAt ? (
      <span className="text-xs text-tzc-6e6e54 whitespace-nowrap">{t("createEvent.savedAgo", { ago: fmtTimeAgo(lastSavedAt) })}</span>
    ) : null;

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-5xl flex flex-col min-h-full md:block md:min-h-0">
      {/* Header — full-bleed band + hairline on phones, plain row on >=sm. */}
      <div className="flex items-center gap-3 sm:gap-4 -mx-4 px-4 pb-4 border-b border-tzc-e8e8c4/10 sm:mx-0 sm:px-0 sm:pb-0 sm:border-0">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon" className="shrink-0 -ml-1" aria-label={t("createEvent.backToEventsAria")}><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-heading font-bold leading-[1.14] break-words">{newEdition ? t("createEvent.titleNewEdition") : editId ? t("createEvent.titleEdit") : t("createEvent.titleCreate")}</h1>
          <p className="text-muted-foreground text-sm break-words">
            {t("createEvent.stepOfHeading", { n: currentIndex + 1, m: steps.length, heading: STEP_HEADINGS[current.key] })}
          </p>
        </div>
        <div className="ml-auto shrink-0">{saveStatus}</div>
      </div>

      {/* New-edition banner: reframes the carried-over draft as a fresh run and tracks review progress */}
      {newEdition && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-400/15 text-amber-400">
              <Link2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-tzc-f6f6d6">
                {t("createEvent.newEditionLabel")}{originalTitle ? <> {t("createEvent.newEditionOfWord")} <span className="text-amber-200">{originalTitle}</span></> : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("createEvent.editionBannerBody1")}{" "}
                <span className="inline-grid h-4 w-4 -mb-0.5 place-items-center rounded-full bg-amber-400 text-[10px] font-bold leading-none text-black">?</span>{" "}
                {t("createEvent.editionBannerBody2")}
              </p>
              {editionTotal > 0 &&
                (editionDone >= editionTotal ? (
                  <p className="flex items-center gap-1.5 pt-0.5 text-sm text-success">
                    <Check className="h-4 w-4" /> {t("createEvent.editionAllUpdated")}
                  </p>
                ) : (
                  <div className="flex items-center gap-3 pt-1">
                    <Bar value={editionDone} max={editionTotal} className="max-w-[160px] flex-1" />
                    <span className="whitespace-nowrap text-xs tabular-nums text-amber-200/80">{t("createEvent.editionProgress", { done: editionDone, total: editionTotal })}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Rejection banner (edit mode) */}
      {serverEvent?.status === "rejected" && (
        <div className="rounded-xl border border-tzc-aa2c1f/40 bg-tzc-3a0d0a/40 p-4">
          <p className="text-sm font-semibold text-tzc-e5d4cc flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {t("createEvent.rejectedTitle")}
          </p>
          {serverEvent.rejectionNote ? (
            <p className="text-sm text-tzc-e5d4cc/80 mt-1">{serverEvent.rejectionNote}</p>
          ) : null}
          <p className="text-xs text-tzc-e5d4cc/60 mt-2">{t("createEvent.rejectedHint")}</p>
        </div>
      )}

      {serverEvent?.status === "live" && (
        <div className="rounded-xl border border-tzc-f6f6d6/15 bg-tzc-f6f6d6/5 p-4">
          <p className="text-sm font-semibold text-tzc-e8e8c4">{t("createEvent.liveEventTitle")}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {t("createEvent.liveEventDesc")}
          </p>
        </div>
      )}

      {/* Progress — AWS-style completion bar */}
      <div
        className="h-1 rounded-full bg-tzc-f6f6d6/10 overflow-hidden"
        role="progressbar"
        aria-valuenow={currentIndex + 1}
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-label={t("createEvent.stepOfPlain", { n: currentIndex + 1, m: steps.length })}
      >
        <div
          className="h-full bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${((currentIndex + 1) / steps.length) * 100}%` }}
        />
      </div>

      <div className="flex flex-col md:flex-row md:gap-8 md:items-start flex-1 min-h-0 md:flex-none">
        <div ref={pillsRef} className="md:contents">
          <WizardStepList steps={steps} getVisual={getStepVisual} onSelect={goToIndex} variant="sidebar" />
          <WizardStepList steps={steps} getVisual={getStepVisual} onSelect={goToIndex} variant="pills" />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-5">
      {/* Step Content */}
      <div className="glass-card rounded-xl p-6 space-y-5">
        <header className="border-b border-tzc-f6f6d6/10 pb-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("createEvent.stepOfPlain", { n: currentIndex + 1, m: steps.length })}
          </p>
          <h2 className="text-xl font-semibold mt-1">{STEP_HEADINGS[current.key]}</h2>
          <p className="text-sm text-muted-foreground mt-1">{STEP_DESCRIPTIONS[current.key]}</p>
          {showReturnToReview && (
            <p className="text-xs text-primary/90 mt-2 flex items-center gap-1.5">
              <ArrowLeft className="h-3 w-3 shrink-0" aria-hidden />
              {t("createEvent.editingFromReviewHint")}
            </p>
          )}
        </header>
        {/* Basics */}
        {current.key === "basics" && (
          <>
            <div>
              <div className="flex items-center gap-2">
                <Label>{t("createEvent.eventTitleLabel")}</Label>
                <EditionFlag state={editionState("title")} />
              </div>
              <Input
                placeholder={t("createEvent.eventTitlePlaceholder")}
                value={basics.title}
                onChange={e => setBasics({ ...basics, title: e.target.value })}
                className={errCls(fieldError("basics", "title"))}
              />
              <FieldErr msg={fieldError("basics", "title")} />
            </div>
            <div>
              {/* Organizer picks the category so the storefront doesn't default everything to Concerts. */}
              <Label>{t("createEvent.categoryLabel")}</Label>
              <Select value={basics.category || undefined} onValueChange={(v) => setBasics({ ...basics, category: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder={t("createEvent.selectCategoryPlaceholder")} /></SelectTrigger>
                <SelectContent>
                  {EVENT_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">{t("createEvent.categoryHint")}</p>
            </div>
            <div>
              <Label>{t("createEvent.descriptionLabel")}</Label>
              <Textarea
                placeholder={t("createEvent.descriptionPlaceholder")}
                rows={4}
                value={basics.description}
                onChange={e => setBasics({ ...basics, description: e.target.value })}
                className={errCls(fieldError("basics", "description"))}
              />
              <p className={`text-xs mt-1 ${basics.description.trim().length < MIN_DESCRIPTION_LENGTH ? "text-muted-foreground" : "text-success"}`}>
                {basics.description.trim().length < MIN_DESCRIPTION_LENGTH
                  ? t("createEvent.descriptionCounterShort", { count: basics.description.trim().length, min: MIN_DESCRIPTION_LENGTH })
                  : t("createEvent.descriptionCounterOk", { count: basics.description.trim().length })}
              </p>
              <FieldErr msg={fieldError("basics", "description")} />
            </div>
          </>
        )}

        {/* Date & Venue */}
        {current.key === "dateVenue" && (
          <>
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">{t("createEvent.startLabel")}</h3>
                  <EditionFlag state={editionState("startDate")} />
                  <EditionFlag state={editionState("startTime")} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">{t("createEvent.dateLabel")}</Label>
                    <ClearableDateInput type="date" value={dateVenue.startDate} onChange={e => setDateVenue({ ...dateVenue, startDate: e.target.value })} className={errCls(fieldError("dateVenue", "startDate"))} />
                    <FieldErr msg={fieldError("dateVenue", "startDate")} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">{t("createEvent.timeLabel")}</Label>
                    <TimeSelect value={dateVenue.startTime} onChange={e => setDateVenue({ ...dateVenue, startTime: e.target.value })} className={errCls(fieldError("dateVenue", "startTime"))} placeholder={t("createEvent.selectStartTimePlaceholder")} />
                    <FieldErr msg={fieldError("dateVenue", "startTime")} />
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">{t("createEvent.endLabel")} <span className="font-normal text-muted-foreground">{t("createEvent.optionalSuffix")}</span></h3>
                  <EditionFlag state={editionState("endDate")} />
                  <EditionFlag state={editionState("endTime")} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">{t("createEvent.dateLabel")}</Label>
                    <ClearableDateInput type="date" value={dateVenue.endDate} onChange={e => setDateVenue({ ...dateVenue, endDate: e.target.value })} className={errCls(fieldError("dateVenue", "endDate"))} />
                    <FieldErr msg={fieldError("dateVenue", "endDate")} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">{t("createEvent.timeLabel")}</Label>
                    <TimeSelect value={dateVenue.endTime} onChange={e => setDateVenue({ ...dateVenue, endTime: e.target.value })} className={errCls(fieldError("dateVenue", "endTime"))} placeholder={t("createEvent.selectEndTimePlaceholder")} />
                    <FieldErr msg={fieldError("dateVenue", "endTime")} />
                  </div>
                </div>
              </div>
              {/* RECURRING EVENTS: same event on several dates; buyers pick one. Each date has its own
                  capacity + optional per-tier price. Mirrors the Pass Mode toggle+config pattern. */}
              <div className="rounded-lg border border-border p-4 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">{t("createEvent.optionalSuffix")}</p>
                    <p className="font-medium text-sm">{t("createEvent.repeatsTitle")}</p>
                    <p className="text-xs text-muted-foreground">{t("createEvent.repeatsDesc")}</p>
                  </div>
                  <Switch
                    checked={recurrenceEnabled}
                    onCheckedChange={(v) => {
                      setRecurrenceEnabled(v);
                      if (v && occurrences.length === 0) {
                        addOccurrence(dateVenue.startDate && dateVenue.startTime ? `${dateVenue.startDate}T${dateVenue.startTime}` : "");
                      }
                    }}
                  />
                </label>

                {recurrenceEnabled && (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-muted-foreground">
                      {t("createEvent.repeatsKeepStartHint")}
                    </p>
                    {/* IN23: same calendar day, different showtimes (e.g. a comedy show at 8pm AND 10pm)
                        works the same way — add two dates with the same day and a different time, each
                        with its own capacity + price below. */}
                    <p className="text-xs text-muted-foreground">
                      {t("createEvent.repeatsSameDayHint", "Tip: for multiple showtimes on the SAME day (e.g. 8:00 PM and 10:00 PM), add two dates below with the same day but a different time — each gets its own capacity and price.")}
                    </p>
                    <div className="flex flex-wrap items-end gap-2 rounded-md border border-border bg-muted/20 p-3">
                      <div>
                        <Label className="text-xs text-muted-foreground mb-1 block">{t("createEvent.quickFillLabel")}</Label>
                        <select
                          value={recurGen.freq}
                          onChange={(e) => setRecurGen({ ...recurGen, freq: e.target.value === "monthly" ? "monthly" : "weekly" })}
                          className="flex h-9 rounded-md border border-input bg-background px-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="weekly">{t("createEvent.everyWeek")}</option>
                          <option value="monthly">{t("createEvent.everyMonth")}</option>
                        </select>
                      </div>
                      <div className="w-20">
                        <Label className="text-xs text-muted-foreground mb-1 block">{t("createEvent.timesLabel")}</Label>
                        <Input type="number" min={1} max={52} value={recurGen.count} onChange={(e) => setRecurGen({ ...recurGen, count: e.target.value })} className="h-9" />
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={quickFillDates} className="h-9">{t("createEvent.generateDatesButton")}</Button>
                      <p className="text-xs text-muted-foreground basis-full">{t("createEvent.generateDatesHint")}</p>
                    </div>

                    <div className="space-y-2">
                      {occurrences.map((o, i) => {
                        const overrideCount = Object.values(o.prices).filter((v) => v !== "").length;
                        return (
                          <div key={o.id} className="rounded-md border border-border p-3 space-y-2">
                            <div className="flex flex-wrap items-end gap-2">
                              <div className="flex-1 min-w-[180px]">
                                <Label className="text-xs text-muted-foreground mb-1 block">{t("createEvent.dateNLabel", { n: i + 1 })}</Label>
                                <Input type="datetime-local" value={o.date} onChange={(e) => updateOccurrence(o.id, { date: e.target.value })} className={cn("h-9", errCls(fieldError("dateVenue", `occ-${o.id}`)))} />
                              </div>
                              <div className="w-28">
                                <Label className="text-xs text-muted-foreground mb-1 block">{t("createEvent.capacityLabel")}</Label>
                                <Input type="number" min={0} placeholder={capacity.overall ? String(capacity.overall) : "—"} value={o.capacity} onChange={(e) => updateOccurrence(o.id, { capacity: e.target.value })} className="h-9" />
                              </div>
                              <Button type="button" variant="ghost" size="icon" onClick={() => removeOccurrence(o.id)} className="h-9 w-9 text-muted-foreground hover:text-destructive" aria-label={t("createEvent.removeDateAria", { n: i + 1 })}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            {occurrencePriceTiers.length > 0 && (
                              <div>
                                <button type="button" onClick={() => setExpandedOccPrices(expandedOccPrices === o.id ? null : o.id)} className="text-xs text-primary hover:underline">
                                  {expandedOccPrices === o.id ? t("createEvent.hideCustomPrices") : overrideCount > 0 ? t("createEvent.customPricesCount", { n: overrideCount }) : t("createEvent.customPricesForDate")}
                                </button>
                                {expandedOccPrices === o.id && (
                                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {occurrencePriceTiers.map((pt) => (
                                      <div key={pt.id} className="flex items-center gap-2">
                                        <span className="text-xs text-muted-foreground flex-1 truncate">{pt.name || t("createEvent.tierFallback")}</span>
                                        <Input type="number" min={0} step="0.01" placeholder={String(pt.base ?? 0)} value={o.prices[pt.id] ?? ""} onChange={(e) => setOccurrencePrice(o.id, pt.id, e.target.value)} className="h-8 w-24" />
                                      </div>
                                    ))}
                                    <p className="text-xs text-muted-foreground sm:col-span-2">{t("createEvent.leaveBlankKeepPriceHint")}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <Button type="button" variant="outline" size="sm" onClick={() => addOccurrence()} className="h-9"><Plus className="h-4 w-4 mr-1" /> {t("createEvent.addDateButton")}</Button>
                    <FieldErr msg={fieldError("dateVenue", "recurrence")} />
                  </div>
                )}
              </div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">{t("createEvent.venueHeading")}</h3>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label>{t("kit.venueNameLabel")}</Label>
                  <button
                    type="button"
                    onClick={() => setVenuesDialogOpen(true)}
                    className="text-xs text-primary hover:underline"
                  >
                    {t("createEvent.editVenuesButton")}
                  </button>
                </div>
                <WizardResourceSelect
                  value={selectedVenueId}
                  onValueChange={pickVenue}
                  options={[
                    { value: VENUE_CUSTOM, label: t("createEvent.typeNewVenueOption") },
                    ...venues.map((v) => ({ value: v.id, label: v.name })),
                  ]}
                  onRefresh={refreshVenueList}
                  refreshing={venuesRefreshing}
                  placeholder={t("createEvent.chooseSavedVenuePlaceholder")}
                  triggerClassName={cn("h-11 mb-2", errCls(fieldError("dateVenue", "venue")))}
                  emptyLabel={t("createEvent.noSavedVenuesEmpty")}
                  refreshLabel={t("createEvent.refreshVenueListLabel")}
                />
                {selectedVenueId === VENUE_CUSTOM ? (
                  <Input
                    placeholder={t("createEvent.enterVenueNamePlaceholder")}
                    value={dateVenue.venue}
                    className={errCls(fieldError("dateVenue", "venue"))}
                    onChange={(e) => {
                      setForceCustomVenue(true);
                      setDateVenue({ ...dateVenue, venue: e.target.value });
                    }}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">{dateVenue.venue}</p>
                )}
                <FieldErr msg={fieldError("dateVenue", "venue")} />
                <p className="text-xs text-muted-foreground mt-1">{t("createEvent.venueAutoSaveHint")}</p>
              </div>
              {/* Address / country / map pin auto-fill from the saved-venue library, so per-event
                  edits are the exception — tucked into a drawer to keep the step small. */}
              <p className="text-xs text-muted-foreground mt-3 mb-1">{t("createEvent.optionalSuffix")}</p>
              <CollapsibleSection
                key={`location-details-h${hydrationTick}`}
                title={t("createEvent.locationDetailsTitle")}
                defaultOpen={Boolean(dateVenue.address || dateVenue.country || dateVenue.lat || dateVenue.lng || dateVenue.timezone)}
                badge={dateVenue.address || dateVenue.lat ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.setBadge")}</Badge> : null}
              >
                <div className="space-y-3">
                  <div><Label>{t("kit.addressLabel")}</Label><Input placeholder={t("kit.addressPh")} value={dateVenue.address} onChange={e => setDateVenue({ ...dateVenue, address: e.target.value })} /></div>
                  {/* T14: per-event country (ISO-2). The public site filters listings by this; publish no longer hardcodes it. */}
                  <div>
                    <Label>{t("createEvent.countryLabel")}</Label>
                    <select
                      value={dateVenue.country}
                      onChange={e => setDateVenue({ ...dateVenue, country: e.target.value })}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <option value="">{t("createEvent.selectCountryOption")}</option>
                      <option value="LB">{t("createEvent.country.lb")}</option>
                      <option value="AE">{t("createEvent.country.ae")}</option>
                      <option value="SA">{t("createEvent.country.sa")}</option>
                      <option value="QA">{t("createEvent.country.qa")}</option>
                      <option value="KW">{t("createEvent.country.kw")}</option>
                      <option value="BH">{t("createEvent.country.bh")}</option>
                      <option value="OM">{t("createEvent.country.om")}</option>
                      <option value="JO">{t("createEvent.country.jo")}</option>
                      <option value="EG">{t("createEvent.country.eg")}</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">{t("createEvent.countryHint")}</p>
                  </div>
                  {/* G3: optional per-event IANA timezone. Public date captions render in this zone when
                      set; blank keeps the platform-default (current naive-local) rendering. */}
                  <div>
                    <Label>{t("createEvent.timezoneLabel")}</Label>
                    <select
                      value={dateVenue.timezone}
                      onChange={e => setDateVenue({ ...dateVenue, timezone: e.target.value })}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <option value="">{t("createEvent.platformDefaultOption")}</option>
                      <option value="Asia/Beirut">{t("createEvent.tz.beirut")}</option>
                      <option value="Asia/Dubai">{t("createEvent.tz.dubai")}</option>
                      <option value="Asia/Riyadh">{t("createEvent.tz.riyadh")}</option>
                      <option value="Asia/Qatar">{t("createEvent.tz.doha")}</option>
                      <option value="Asia/Kuwait">{t("createEvent.tz.kuwait")}</option>
                      <option value="Asia/Bahrain">{t("createEvent.tz.bahrain")}</option>
                      <option value="Asia/Muscat">{t("createEvent.tz.muscat")}</option>
                      <option value="Asia/Amman">{t("createEvent.tz.amman")}</option>
                      <option value="Africa/Cairo">{t("createEvent.tz.cairo")}</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">{t("createEvent.timezoneHint")}</p>
                  </div>
                  <div>
                    <Label className="mb-2 block">{t("createEvent.pinLocationLabel")}</Label>
                    <VenueMapPicker
                      lat={dateVenue.lat}
                      lng={dateVenue.lng}
                      venue={dateVenue.venue}
                      address={dateVenue.address}
                      country={dateVenue.country}
                      onChange={({ lat, lng }) => setDateVenue((prev) => ({ ...prev, lat, lng }))}
                      onPlaceSelect={(place) =>
                        setDateVenue((prev) => ({
                          ...prev,
                          lat: place.lat,
                          lng: place.lng,
                          address: place.address || prev.address,
                          venue: prev.venue.trim() ? prev.venue : place.name || prev.venue,
                        }))
                      }
                    />
                  </div>
                </div>
              </CollapsibleSection>
            </div>
            <VenueManagerDialog open={venuesDialogOpen} onOpenChange={setVenuesDialogOpen} />
          </>
        )}

        {/* Capacity & Rules */}
        {current.key === "capacity" && (
          <>
            <div>
              <Label>{t("createEvent.overallCapacityLabel")}</Label>
              <Input type="number" min={1} placeholder={t("createEvent.egCapacity500Placeholder")} value={capacity.overall || ""} onChange={e => setCapacity({ ...capacity, overall: parseInt(e.target.value) || 0 })} className={errCls(fieldError("capacity", "overall"))} />
              <FieldErr msg={fieldError("capacity", "overall")} />
              <p className="text-xs text-muted-foreground mt-1">{t("createEvent.overallCapacityHint")}</p>
            </div>
            {/* Accept-the-default knobs live in a drawer; it springs open if one of them errors. */}
            <p className="text-xs text-muted-foreground mt-3 mb-1">{t("createEvent.optionalSuffix")}</p>
            <CollapsibleSection
              key={`capacity-more-h${hydrationTick}`}
              title={t("createEvent.capacityMoreOptionsTitle")}
              defaultOpen={Boolean(capacity.salesWindowStart || capacity.salesWindowEnd)}
              forceOpen={Boolean(fieldError("capacity", "limitPerType") || fieldError("capacity", "salesWindowEnd"))}
              badge={capacity.salesWindowStart || capacity.salesWindowEnd ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.salesWindowSetBadge")}</Badge> : null}
            >
              <div className="space-y-4">
                <div>
                  <Label>{t("createEvent.limitPerTypeLabel")}</Label>
                  <Input type="number" min={1} value={capacity.limitPerType} onChange={e => setCapacity({ ...capacity, limitPerType: Math.max(1, parseInt(e.target.value) || 1) })} className={errCls(fieldError("capacity", "limitPerType"))} />
                  <FieldErr msg={fieldError("capacity", "limitPerType")} />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("createEvent.limitPerTypeHint")}
                  </p>
                </div>
                <div>
                  <Label>{t("createEvent.maxTicketsPerOrderLabel")}</Label>
                  <Input type="number" min={0} value={capacity.maxTicketsPerOrder} onChange={e => setCapacity({ ...capacity, maxTicketsPerOrder: Math.max(0, parseInt(e.target.value) || 0) })} />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("createEvent.maxTicketsPerOrderHint")}
                  </p>
                </div>
                <div className="pt-4 border-t border-border">
                  <h3 className="text-sm font-semibold mb-3">{t("createEvent.salesWindowHeading")}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div><Label>{t("createEvent.salesOpenLabel")}</Label><ClearableDateInput type="datetime-local" value={capacity.salesWindowStart} onChange={e => setCapacity({ ...capacity, salesWindowStart: e.target.value })} /></div>
                    <div>
                      <Label>{t("createEvent.salesCloseLabel")}</Label>
                      <ClearableDateInput type="datetime-local" value={capacity.salesWindowEnd} onChange={e => setCapacity({ ...capacity, salesWindowEnd: e.target.value })} className={errCls(fieldError("capacity", "salesWindowEnd"))} />
                      <FieldErr msg={fieldError("capacity", "salesWindowEnd")} />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{t("createEvent.salesWindowBlankHint")}</p>
                </div>
              </div>
            </CollapsibleSection>
          </>
        )}

        {/* Ticketing Setup */}
        {current.key === "ticketing" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setTicketingMode("normal")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "normal" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">{t("createEvent.normalTicketsTitle")}</h3>
                <p className="text-sm text-muted-foreground">{t("createEvent.normalTicketsDesc")}</p>
              </button>
              <button
                type="button"
                onClick={() => setTicketingMode("seat-map")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "seat-map" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">{t("createEvent.seatMapTicketsTitle")}</h3>
                <p className="text-sm text-muted-foreground">{t("createEvent.seatMapTicketsDesc")}</p>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setTicketingMode("both")}
              className={`w-full p-3 rounded-xl border-2 text-left transition-colors ${ticketingMode === "both" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
            >
              <h3 className="font-semibold text-sm">{t("createEvent.bothTitle")}</h3>
              <p className="text-xs text-muted-foreground">{t("createEvent.bothDesc")}</p>
            </button>
            <p className="text-xs text-muted-foreground">
              {t("createEvent.stepsHint")}
            </p>
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-semibold">{t("createEvent.optionalModulesHeading")}</h3>
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10">
                <div><p className="font-medium text-sm">{STEP_LABELS.guestlist}</p><p className="text-xs text-muted-foreground">{t("createEvent.guestlistModuleDesc")}</p></div>
                <Switch checked={guestlistEnabled} onCheckedChange={setGuestlistEnabled} />
              </div>
              {/* Power features live in a drawer so the step stays small; it springs open when a
                  module is on or one of its fields errors (passDays / pass type names). */}
              <CollapsibleSection
                key={`ticketing-modules-h${hydrationTick}`}
                title={t("createEvent.ticketingMoreOptionsTitle")}
                defaultOpen={passMode || tablesEnabled}
                forceOpen={Boolean(
                  stepSeen("ticketing") &&
                  issues.some((i) => i.step === "ticketing" && !i.field.startsWith("guestlist"))
                )}
                badge={
                  passMode || tablesEnabled ? (
                    <Badge variant="outline" className="text-xs font-normal">
                      {[passMode ? t("createEvent.dayPassBadge", { days: passDays }) : null, tablesEnabled ? t("createEvent.tablesBadge") : null].filter(Boolean).join(" · ")}
                    </Badge>
                  ) : null
                }
              >
                <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10">
                <div><p className="font-medium text-sm">{t("createEvent.passModeTitle")}</p><p className="text-xs text-muted-foreground">{t("createEvent.passModeDesc")}</p></div>
                <Switch checked={passMode} onCheckedChange={onPassModeChange} />
              </div>
              {passMode && (
                <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-2">
                  <Label className="text-xs">{t("createEvent.numberOfDaysLabel")}</Label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      disabled={passDays <= PASS_MIN_DAYS}
                      aria-label={t("createEvent.fewerPassDaysAria")}
                      onClick={() => onPassDaysChange(passDays - 1)}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Input
                      type="number"
                      min={PASS_MIN_DAYS}
                      max={PASS_MAX_DAYS}
                      className={cn("w-24 h-10", errCls(fieldError("ticketing", "passDays")))}
                      value={passDays}
                      onChange={(e) => onPassDaysChange(parseInt(e.target.value, 10) || PASS_MIN_DAYS)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      disabled={passDays >= PASS_MAX_DAYS}
                      aria-label={t("createEvent.morePassDaysAria")}
                      onClick={() => onPassDaysChange(passDays + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                    {suggestedPassDays != null && suggestedPassDays !== passDays ? (
                      <Button type="button" variant="outline" size="sm" className="h-10" onClick={applyPassDaysFromDates}>
                        {t("createEvent.useDaysFromDates", { n: suggestedPassDays })}
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {passSticky.tickets
                      ? t("createEvent.stickyTicketsHint")
                      : ticketingMode !== "normal" ? t("createEvent.perDayTicketTypesWithSeatMap") : t("createEvent.perDayTicketTypesPlain")}
                  </p>
                  <FieldErr msg={fieldError("ticketing", "passDays")} />
                </div>
              )}
              {passMode && (
                <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-3">
                  <div>
                    <Label className="text-xs">{t("createEvent.dayLabelsLabel")}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t("createEvent.dayLabelsHint")}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {Array.from({ length: passDays }, (_, i) => passGroupDayKey(i + 1)).map((g, i) => (
                      <div key={g} className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-16 shrink-0">
                          {t("createEvent.dayLabelPrefix", { n: i + 1 })}
                        </span>
                        <Input
                          value={passDayLabels[g] ?? ""}
                          onChange={(e) => setPassDayLabels((prev) => renamePassDayLabel(prev, g, e.target.value))}
                          placeholder={`Day ${i + 1}`}
                          maxLength={PASS_DAY_LABEL_MAX_LEN}
                          className="h-10 max-w-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {passMode && (
                <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-2">
                  <Label className="text-xs">{t("createEvent.singleDayToggleLabel")}</Label>
                  <Input
                    value={passDayModeLabel}
                    onChange={(e) => setPassDayModeLabel(e.target.value)}
                    placeholder={DEFAULT_DAY_MODE_LABEL}
                    className="h-10 max-w-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("createEvent.singleDayToggleHint")}
                  </p>
                </div>
              )}
              {passMode && (
                <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-3">
                  <div>
                    <Label className="text-xs">{t("createEvent.passTypesLabel")}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t("createEvent.passTypesHint")}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {passBundleTypes.map((b, i) => (
                      <div key={b.id}>
                        <div className="flex items-center gap-2">
                          <Input
                            value={b.label}
                            onChange={(e) => setPassBundleTypes((prev) => renamePassBundleType(prev, b.id, e.target.value))}
                            placeholder={t("createEvent.passTypeNamePlaceholder")}
                            className={cn("h-10", errCls(fieldError("ticketing", `passBundleLabel-${i}`)))}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 shrink-0 text-destructive"
                            aria-label={t("createEvent.removePassTypeAria", { label: b.label || t("createEvent.passTypeFallback") })}
                            disabled={passBundleTypes.length <= 1}
                            onClick={() => {
                              const remaining = removePassBundleType(passBundleTypes, b.id);
                              if (remaining.length === passBundleTypes.length) return;
                              setPassBundleTypes(remaining);
                              setTickets((prev) => prev.map((t) => (t.passGroup === b.id ? { ...t, passGroup: remaining[0].id } : t)));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <FieldErr msg={fieldError("ticketing", `passBundleLabel-${i}`)} />
                      </div>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    disabled={passBundleTypes.length >= PASS_MAX_BUNDLE_TYPES}
                    onClick={() => setPassBundleTypes((prev) => addPassBundleType(prev, t("createEvent.newPassDefaultName")))}
                  >
                    <Plus className="h-4 w-4" /> {t("createEvent.addPassTypeButton")}
                  </Button>
                </div>
              )}
              <div className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10">
                <div><p className="font-medium text-sm">{t("createEvent.tablesTitle")}</p><p className="text-xs text-muted-foreground">{t("createEvent.tablesDesc")}</p></div>
                <Switch checked={tablesEnabled} onCheckedChange={setTablesEnabled} />
              </div>
              {passMode && (
                <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{t("createEvent.stickyAcrossDaysTitle")}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t("createEvent.stickyAcrossDaysDesc")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      disabled={legacyFullPassOnly(passSticky)}
                      onClick={() => {
                        setPassSticky({ tickets: true, seats: true, tables: true });
                        setPassDaySeatMaps({});
                        setTickets((prev) => {
                          const bundleIds = new Set(passBundleTypes.map((b) => b.id));
                          const bundled = prev.filter((t) => t.passGroup && bundleIds.has(t.passGroup));
                          return ensurePassDayTickets(bundled.length ? bundled : prev, passDays, true, passBundleTypes);
                        });
                      }}
                    >
                      {t("createEvent.allStickyButton")}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-1">
                    <div><p className="text-sm font-medium">{t("createEvent.stickyTicketsTitle")}</p><p className="text-xs text-muted-foreground">{t("createEvent.stickyTicketsDesc")}</p></div>
                    <Switch checked={passSticky.tickets} onCheckedChange={(v) => setPassStickyFlag("tickets", v)} />
                  </div>
                  {ticketingMode !== "normal" && (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <div><p className="text-sm font-medium">{t("createEvent.stickySeatsTitle")}</p><p className="text-xs text-muted-foreground">{t("createEvent.stickySeatsDesc")}</p></div>
                      <Switch checked={passSticky.seats} onCheckedChange={(v) => setPassStickyFlag("seats", v)} />
                    </div>
                  )}
                  {tablesEnabled && (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <div><p className="text-sm font-medium">{t("createEvent.stickyTablesTitle")}</p><p className="text-xs text-muted-foreground">{t("createEvent.stickyTablesDesc")}</p></div>
                      <Switch checked={passSticky.tables} onCheckedChange={(v) => setPassStickyFlag("tables", v)} />
                    </div>
                  )}
                </div>
              )}
                </div>
              </CollapsibleSection>
            </div>
          </>
        )}

        {/* Tickets */}
        {current.key === "tickets" && (
          <>

            {/* Capacity reconciliation strip */}
            <div className="rounded-lg border border-tzc-e8e8c4/10 bg-black/20 p-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-[180px] flex-1">
                <p className="text-xs text-muted-foreground">{t("createEvent.ticketCapVsOverall")}</p>
                <p className="text-sm font-medium tabular-nums">{t("createEvent.allocatedOfTotal", { sold: fmtNumber(ticketCapTotal), total: fmtNumber(capacity.overall) })}</p>
                <Bar value={ticketCapTotal} max={Math.max(capacity.overall, 1)} className="mt-2" />
              </div>
              {capacity.overall <= 0 ? (
                <span className="shrink-0 rounded-full border border-tzc-f6f6d6/10 bg-tzc-f6f6d6/5 px-2.5 py-1 text-xs text-tzc-9c9c78">
                  {t("createEvent.setOverallCapacityFirst")}
                </span>
              ) : capDelta > 0 ? (
                <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-400 tabular-nums">
                  {t("createEvent.overByN", { n: fmtNumber(capDelta) })}
                </span>
              ) : capDelta < 0 ? (
                <span className="shrink-0 rounded-full border border-tzc-f6f6d6/10 bg-tzc-f6f6d6/5 px-2.5 py-1 text-xs text-tzc-9c9c78 tabular-nums">
                  {t("createEvent.underByN", { n: fmtNumber(-capDelta) })}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-xs text-success">{t("createEvent.matchesOverall")}</span>
              )}
            </div>
            <FieldErr msg={fieldError("tickets", "ticketCapTotal")} />

            <div className="space-y-6">
              {ticketSections.map((section) => (
                <div key={section.group ?? "all"} className="space-y-4">
                  {passMode && (
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{section.label}</h3>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t("createEvent.capAbbrevN", { n: fmtNumber(section.tickets.reduce((s, t) => s + (t.capacity || 0), 0)) })}
                      </span>
                    </div>
                  )}
                  {section.tickets.length === 0 && passMode && (
                    <p className="text-sm text-muted-foreground">{t("createEvent.noTicketTypesForSection", { section: section.label.toLowerCase() })}</p>
                  )}
                  <Button type="button" variant="outline" className="w-full h-10" onClick={() => addTicket(section.group ?? undefined)}>
                    <Plus className="h-4 w-4" />
                    {passMode ? t("createEvent.addTicketSection", { section: section.label }) : t("createEvent.addTicketType")}
                  </Button>
                  {section.tickets.map((ticket, idx) => {
                const accordion = tickets.length > 2;
                const stat = statFor(ticket);
                const ticketErrs =
                  stepSeen("tickets") &&
                  issues.some((i) => i.field.startsWith(`t-${ticket.id}-`) || i.field === `ticketSales-${ticket.id}`);
                // A card with a visible error stays expanded — its More-options drawer force-opens
                // one level down, and both are unreachable while the accordion is collapsed.
                const open = !accordion || openTickets.includes(ticket.id) || ticketErrs;
                const header = (
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={cn("flex items-center gap-2 min-w-0 flex-1", accordion && "cursor-pointer")}
                      onClick={accordion ? () => setOpenTickets((prev) => prev.includes(ticket.id) ? prev.filter((x) => x !== ticket.id) : [...prev, ticket.id]) : undefined}
                      onKeyDown={
                        accordion
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setOpenTickets((prev) =>
                                  prev.includes(ticket.id) ? prev.filter((x) => x !== ticket.id) : [...prev, ticket.id]
                                );
                              }
                            }
                          : undefined
                      }
                      role={accordion ? "button" : undefined}
                      tabIndex={accordion ? 0 : undefined}
                      aria-expanded={accordion ? open : undefined}
                    >
                      {accordion && <ChevronDown className={cn("h-4 w-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />}
                      <span className="text-sm font-medium break-words">
                        {ticket.name || (passMode ? t("createEvent.sectionTicketNFallback", { section: section.label, n: idx + 1 }) : t("createEvent.ticketNFallback", { n: idx + 1 }))}
                      </span>
                      {ticketErrs && <span className="h-1.5 w-1.5 rounded-full bg-tzc-aa2c1f shrink-0" aria-hidden />}
                      {!open && (
                        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                          {ticket.saleActive && ticket.salePrice != null && ticket.salePrice > 0 && ticket.salePrice < ticket.price ? (
                            <><span className="line-through opacity-60 mr-1">{fmtMoney(ticket.price)}</span>{fmtMoney(ticket.salePrice)}</>
                          ) : fmtMoney(ticket.price)}
                          {" · "}{t("createEvent.capAbbrevN", { n: fmtNumber(ticket.capacity) })}
                        </span>
                      )}
                      {ticket.copiedFrom && <Badge variant="outline" className="text-xs shrink-0">{t("createEvent.copiedFromBadge", { name: ticket.copiedFrom })}</Badge>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">{t("kit.status.live")}</span>
                      <Switch
                        checked={ticketLiveOnSite(ticket)}
                        onCheckedChange={(v) => updateTicket(ticket.id, "liveOnSite", v)}
                        aria-label={t("createEvent.showOnLiveSiteAria", { name: ticket.name || t("createEvent.ticketFallbackBare") })}
                      />
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={t("createEvent.duplicateTicketAria")} onClick={() => duplicateTicket(ticket)}><Copy className="h-3.5 w-3.5" /></Button>
                      {(passMode || tickets.length > 1) && <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={t("createEvent.removeTicketAria")} onClick={() => removeTicket(ticket.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                );
                return (
                  <div key={ticket.id} className="p-4 rounded-lg bg-black/30 border border-tzc-f6f6d6/20 shadow-sm space-y-3">
                    {header}
                    {open && (
                      <>
                        {stat && (stat.sold > 0 || stat.holds > 0) && (
                          <p className="text-xs text-muted-foreground tabular-nums">{t("createEvent.soldOnHold", { sold: fmtNumber(stat.sold), holds: fmtNumber(stat.holds) })}</p>
                        )}
                        {stat && ticket.capacity < stat.sold && (
                          <p className="text-xs text-amber-400 flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {t("createEvent.capacityBelowSold", { n: fmtNumber(stat.sold) })}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs">{t("createEvent.nameLabel")}</Label>
                            <Input placeholder={t("createEvent.egGeneralAdmission")} value={ticket.name} onChange={e => updateTicket(ticket.id, "name", e.target.value)} className={errCls(fieldError("tickets", `t-${ticket.id}-name`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-name`)} />
                          </div>
                          <div>
                            <Label className="text-xs">{t("createEvent.priceLabel")}</Label>
                            <Input type="number" min={0} step={0.01} placeholder={t("createEvent.egPrice25")} value={ticket.price || ""} onChange={e => updateTicket(ticket.id, "price", parseFloat(e.target.value) || 0)} className={errCls(fieldError("tickets", `t-${ticket.id}-price`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-price`)} />
                          </div>
                          <div>
                            <Label className="text-xs">{t("createEvent.capacityLabel")}</Label>
                            <Input type="number" min={1} placeholder={t("createEvent.egCapacity200")} value={ticket.capacity || ""} onChange={e => updateTicket(ticket.id, "capacity", parseInt(e.target.value) || 0)} className={errCls(fieldError("tickets", `t-${ticket.id}-capacity`))} />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-capacity`)} />
                          </div>
                        </div>
                        {/* Power knobs per ticket — name/price/capacity is the 90% loop, the rest
                            drops into a drawer that springs open when one of its fields errors. */}
                        {(() => {
                          const advSet = [
                            ticket.visibility !== "public",
                            Boolean(ticket.salesStart || ticket.salesEnd),
                            ticket.minPerOrder != null,
                            Boolean(ticket.description),
                            Boolean(ticket.installments?.enabled),
                            Boolean(ticket.saleActive),
                          ].filter(Boolean).length;
                          const advErr = Boolean(
                            fieldError("tickets", `t-${ticket.id}-password`) ||
                            fieldError("tickets", `t-${ticket.id}-minPerOrder`) ||
                            fieldError("tickets", `ticketSales-${ticket.id}`) ||
                            fieldError("tickets", `t-${ticket.id}-salePrice`)
                          );
                          return (
                        <>
                        <p className="text-xs text-muted-foreground mb-1">{t("createEvent.optionalSuffix")}</p>
                        <CollapsibleSection
                          key={`ticket-more-${ticket.id}-h${hydrationTick}`}
                          title={t("createEvent.ticketMoreOptionsTitle")}
                          defaultOpen={advSet > 0}
                          forceOpen={advErr}
                          badge={advSet > 0 ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.nSetBadge", { n: advSet })}</Badge> : null}
                        >
                          <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs">{t("createEvent.visibilityLabel")}</Label>
                            <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={ticket.visibility} onChange={e => updateTicket(ticket.id, "visibility", e.target.value)}>
                              <option value="public">{t("createEvent.visibilityPublic")}</option>
                              <option value="hidden">{t("createEvent.visibilityHidden")}</option>
                              <option value="password">{t("createEvent.visibilityPasswordProtected")}</option>
                            </select>
                          </div>
                          <div><Label className="text-xs">{t("createEvent.salesStartLabel")}</Label><ClearableDateInput type="datetime-local" value={ticket.salesStart} onChange={e => updateTicket(ticket.id, "salesStart", e.target.value)} /></div>
                          <div>
                            <Label className="text-xs">{t("createEvent.salesEndLabel")}</Label>
                            <ClearableDateInput type="datetime-local" value={ticket.salesEnd} onChange={e => updateTicket(ticket.id, "salesEnd", e.target.value)} className={errCls(fieldError("tickets", `ticketSales-${ticket.id}`))} />
                            <FieldErr msg={fieldError("tickets", `ticketSales-${ticket.id}`)} />
                          </div>
                        </div>
                        {/* Q55: minimal sale/early-bird price control — one toggle + one price field,
                            no wizard. While on, checkout blocks stacking a promo code on this tier. */}
                        <div className="rounded-lg border border-tzc-f6f6d6/15 bg-black/20 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <Label className="text-xs">{t("createEvent.salePriceToggleLabel")}</Label>
                              <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{t("createEvent.salePriceHint")}</p>
                            </div>
                            <Switch
                              checked={Boolean(ticket.saleActive)}
                              onCheckedChange={(v) => updateTicket(ticket.id, "saleActive", v)}
                              aria-label={t("createEvent.salePriceToggleLabel")}
                            />
                          </div>
                          {ticket.saleActive && (
                            <div className="mt-2">
                              <Label className="text-xs">{t("createEvent.salePriceFieldLabel")}</Label>
                              <Input
                                type="number"
                                min={0}
                                step={0.01}
                                placeholder={t("createEvent.egPrice25")}
                                value={ticket.salePrice ?? ""}
                                onChange={e => updateTicket(ticket.id, "salePrice", e.target.value === "" ? undefined : parseFloat(e.target.value) || 0)}
                                className={errCls(fieldError("tickets", `t-${ticket.id}-salePrice`))}
                              />
                              <FieldErr msg={fieldError("tickets", `t-${ticket.id}-salePrice`)} />
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <Label className="text-xs">{t("createEvent.minPerOrderLabel")}</Label>
                            <Input
                              type="number"
                              min={1}
                              placeholder={t("createEvent.noMinimumPlaceholder")}
                              value={ticket.minPerOrder ?? ""}
                              onChange={e => updateTicket(ticket.id, "minPerOrder", e.target.value === "" ? undefined : parseInt(e.target.value) || 0)}
                              className={errCls(fieldError("tickets", `t-${ticket.id}-minPerOrder`))}
                            />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-minPerOrder`)} />
                          </div>
                          <div>
                            <Label className="text-xs">{t("createEvent.maxPerOrderLabel")}</Label>
                            <Input
                              type="number"
                              min={1}
                              placeholder={t("createEvent.eventDefaultPlaceholder", { n: capacity.limitPerType })}
                              value={ticket.maxPerOrder ?? ""}
                              onChange={e => updateTicket(ticket.id, "maxPerOrder", e.target.value === "" ? undefined : parseInt(e.target.value) || 0)}
                              className={errCls(fieldError("tickets", `t-${ticket.id}-maxPerOrder`))}
                            />
                            <FieldErr msg={fieldError("tickets", `t-${ticket.id}-maxPerOrder`)} />
                          </div>
                          {ticket.visibility === "password" && (
                            <div>
                              <Label className="text-xs">{t("createEvent.ticketPasswordLabel")}</Label>
                              <Input
                                placeholder={t("createEvent.buyersNeedThisPlaceholder")}
                                value={ticket.password ?? ""}
                                onChange={e => updateTicket(ticket.id, "password", e.target.value)}
                                className={errCls(fieldError("tickets", `t-${ticket.id}-password`))}
                              />
                              <FieldErr msg={fieldError("tickets", `t-${ticket.id}-password`)} />
                            </div>
                          )}
                        </div>
                        <div><Label className="text-xs">{t("createEvent.descriptionLabel")}</Label><Input placeholder={t("createEvent.whatsIncludedPlaceholder")} value={ticket.description} onChange={e => updateTicket(ticket.id, "description", e.target.value)} /></div>
                        <InstallmentConfigEditor
                          value={ticket.installments}
                          onChange={(cfg) => setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, installments: cfg } : t)))}
                          price={ticket.price}
                        />
                          </div>
                        </CollapsibleSection>
                        </>
                          );
                        })()}
                      </>
                    )}
                  </div>
                );
              })}
                </div>
              ))}
            </div>
          </>
        )}

        {/* Seat Map (only present in seat-map or both mode) */}
        {current.key === "seatMap" && (
          <>
            <div className="rounded-xl bg-black/20 border border-tzc-f6f6d6/10 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-tzc-f6f6d6/8 border border-tzc-f6f6d6/10 text-tzc-e8e8c4">
                  <Armchair className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium text-sm">{t("createEvent.designFloorPlanTitle")}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("createEvent.designFloorPlanDesc")}
                    {ticketingMode === "both" ? t("createEvent.runsAlongsideNormalTickets") : ""}
                    {passMode && !passSticky.seats ? t("createEvent.multiDayLinkSeparateMap") : passMode && passSticky.seats ? t("createEvent.stickySeatsSharedMap") : ""}
                  </p>
                </div>
              </div>
              <Link to="/vendor/seat-maps" target="_blank" rel="noopener noreferrer">
                <Button type="button" variant="outline" className="h-11">
                  <Armchair className="h-4 w-4 mr-2" /> {t("createEvent.openSeatMapStudioButton")}
                </Button>
              </Link>
              {/* Link saved map(s) — per-day when pass mode (unless Full Pass Only). */}
              {passMode && !passSticky.seats ? (
                <div className="space-y-3">
                  <Label>{t("createEvent.seatMapPerDayLabel")}</Label>
                  <div className="flex gap-1.5 flex-wrap">
                    {listPassDayGroups(passDays).map((g, i) => {
                      const day = i + 1;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setActivePassSeatDay(day)}
                          className={cn(
                            "px-3 min-h-[2.25rem] rounded-full text-xs font-medium border transition-colors",
                            activePassSeatDay === day
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-tzc-f6f6d6/10 text-muted-foreground hover:border-muted-foreground"
                          )}
                        >
                          {passGroupLabel(g, passBundleTypes, passDayLabels)}
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const key = passGroupDayKey(activePassSeatDay);
                    const linked = passDaySeatMaps[key];
                    return (
                      <div className="space-y-1.5">
                        <WizardResourceSelect
                          value={linked?.seatMapId || "none"}
                          onValueChange={(v) => linkPassDaySeatMap(activePassSeatDay, v === "none" ? "" : v)}
                          options={[
                            { value: "none", label: t("createEvent.notLinkedOption") },
                            ...savedMaps.map((m) => ({
                              value: m.id,
                              label: `${m.name}${m.venueName ? ` · ${m.venueName}` : ""}`,
                            })),
                          ]}
                          onRefresh={refreshSavedMaps}
                          refreshing={mapsRefreshing}
                          placeholder={t("createEvent.chooseMapForDay", { n: activePassSeatDay })}
                          triggerClassName={cn("h-11", errCls(fieldError("seatMap", `passDayMap-${activePassSeatDay}`)))}
                          emptyLabel={t("createEvent.noSavedMapsEmpty")}
                          refreshLabel={t("createEvent.refreshSeatMapListLabel")}
                        />
                        <FieldErr msg={fieldError("seatMap", `passDayMap-${activePassSeatDay}`)} />
                        {linked?.seatMap ? (
                          <div className="space-y-1">
                            <SeatMapModeSummary map={linked.seatMap} />
                            <p className={cn("text-xs", mapTotals(linked.seatMap).total > capacity.overall ? "text-destructive" : "text-success")}>
                              {t("createEvent.dayMapSeats", { n: activePassSeatDay, name: linked.seatMapName, seats: fmtNumber(mapTotals(linked.seatMap).total) })}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    );
                  })()}
                </div>
              ) : (
              <div className="space-y-1.5">
                <Label>{passMode && passSticky.seats ? t("createEvent.sharedSeatMapLabel") : t("createEvent.linkedSeatMapLabel")}</Label>
                <WizardResourceSelect
                  value={seatMapId || "none"}
                  onValueChange={(v) => linkSeatMap(v === "none" ? "" : v)}
                  options={[
                    { value: "none", label: t("createEvent.notLinkedOption") },
                    ...savedMaps.map((m) => ({
                      value: m.id,
                      label: `${m.name}${m.venueName ? ` · ${m.venueName}` : ""}`,
                    })),
                  ]}
                  onRefresh={refreshSavedMaps}
                  refreshing={mapsRefreshing}
                  placeholder={t("createEvent.chooseSavedMapPlaceholder")}
                  triggerClassName={cn("h-11", errCls(fieldError("seatMap", "seatMapLink")))}
                  emptyLabel={t("createEvent.noSavedMapsEmpty")}
                  refreshLabel={t("createEvent.refreshSeatMapListLabel")}
                />
                <FieldErr msg={fieldError("seatMap", "seatMapLink")} />
                {seatMapId && seatMapSnapshot ? (
                  <div className="space-y-1">
                    <SeatMapModeSummary map={seatMapSnapshot} />
                    <p className={cn("text-xs", mapTotals(seatMapSnapshot).total > capacity.overall ? "text-destructive" : "text-success")}>
                      {t("createEvent.linkedMapSeats", { name: seatMapName, seats: fmtNumber(mapTotals(seatMapSnapshot).total) })}
                      {capacity.overall > 0 ? t("createEvent.overallCapacityInline", { n: fmtNumber(capacity.overall) }) : ""}.
                      {mapTotals(seatMapSnapshot).total > capacity.overall
                        ? t("createEvent.mapExceedsCapacity")
                        : t("createEvent.reselectAfterEditing")}
                    </p>
                  </div>
                ) : null}
              </div>
              )}
            </div>
            {/* Event-level installments for seats & tables — buyers secure a seat/table with a deposit. */}
            <p className="text-xs text-muted-foreground mt-3 mb-1">{t("createEvent.optionalSuffix")}</p>
            <CollapsibleSection
              key={`seat-installments-h${hydrationTick}`}
              title={t("createEvent.payInInstallmentsTitle")}
              defaultOpen={Boolean(seatInstallments?.enabled)}
              badge={seatInstallments?.enabled ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.onBadge")}</Badge> : null}
            >
              <InstallmentConfigEditor value={seatInstallments} onChange={setSeatInstallments} />
            </CollapsibleSection>
          </>
        )}

        {/* Guestlist (only present when enabled) */}
        {current.key === "guestlist" && (
          <>
            <div className="space-y-4">
              {/* Smart import — reads Excel/CSV/pasted text and sorts everyone into types automatically. */}
              <div className="rounded-xl border border-primary/30 bg-primary/[0.06] p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{t("createEvent.smartImportTitle")}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("createEvent.smartImportDesc1")}{" "}
                      <span className="font-mono text-xs">ely-normal pamela-vip</span>{t("createEvent.smartImportDesc2")} <span className="font-medium">{t("createEvent.normalWord")}</span>.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" className="h-11 sm:h-9" disabled={importing || guestSlotsLeft <= 0} onClick={() => guestCsvRef.current?.click()}>
                    <Sparkles className="h-4 w-4 mr-1" /> {importing ? t("createEvent.readingEllipsis") : t("createEvent.importFileButton")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 sm:h-9"
                    onClick={() => {
                      const blob = new Blob(
                        ["name,email,type,plus-ones\nJane Doe,jane@example.com,vip,2\nSami K,,,5\nLea - staff\nNoor (press)\nTony R +1\nely-normal pamela-vip"],
                        { type: "text/csv" }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "guestlist-sample.csv";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="h-4 w-4 mr-1" /> {t("createEvent.sampleFileButton")}
                  </Button>
                  <input
                    ref={guestCsvRef}
                    type="file"
                    accept=".xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void smartImportFile(f);
                      e.target.value = "";
                    }}
                  />
                </div>
                <CollapsibleSection title={t("createEvent.pasteNamesTitle")} storageKey="wizard-guest-bulk">
                  <div className="space-y-2">
                    <Label className="text-xs">{t("createEvent.pasteNamesHint")}</Label>
                    <Textarea
                      rows={4}
                      placeholder={"Jane Doe, jane@example.com, vip\nSami K\nLea - staff\nNoor (press)\nely-normal pamela-vip"}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                    />
                    <Button size="sm" className="h-11 sm:h-9" disabled={!bulkText.trim() || guestSlotsLeft <= 0} onClick={() => { smartAddText(bulkText, "paste"); setBulkText(""); }}>
                      <Sparkles className="h-3 w-3 mr-1" /> {t("createEvent.reorganizeAddButton")}
                    </Button>
                  </div>
                </CollapsibleSection>
              </div>

              {/* Manual single add, with a type. */}
              <div className="p-4 rounded-lg bg-black/20 border border-tzc-f6f6d6/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
                  <div><Label className="text-xs">{t("createEvent.nameRequiredLabel")}</Label><Input placeholder={t("createEvent.guestNamePlaceholder")} value={guestName} onChange={(e) => setGuestName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addGuest(); } }} /></div>
                  <div><Label className="text-xs">{t("createEvent.emailOptionalLabel")}</Label><Input placeholder="guest@example.com" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} /></div>
                  <div>
                    <Label className="text-xs">{t("createEvent.typeLabel")}</Label>
                    <Input list="guest-type-options" placeholder="normal" value={guestType} onChange={(e) => setGuestType(e.target.value)} />
                    <datalist id="guest-type-options">
                      {GUEST_TYPE_SUGGESTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </datalist>
                  </div>
                  <GuestPlusOnesInput value={guestPlusOnes} onChange={setGuestPlusOnes} />
                </div>
                <Button size="sm" className="h-11 sm:h-9" disabled={guestSlotsLeft <= 0} onClick={addGuest}><Plus className="h-3 w-3 mr-1" /> {t("createEvent.addToListButton")}</Button>
              </div>

              {/* Preview table — name + type for everyone, types editable inline. */}
              {guestlist.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs text-muted-foreground">{t("createEvent.previewCount", { n: guestlist.length })}</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {guestTypeSummary.map((s) => (
                        <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                          {s.count} {guestTypeLabel(s.type)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-tzc-f6f6d6/10 overflow-hidden">
                    <div className="max-h-72 overflow-auto">
                      <Table>
                        <TableHeader className="sticky top-0 bg-tzc-0b0b07 z-10">
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead>{t("createEvent.nameLabel")}</TableHead>
                            <TableHead className="w-[140px]">{t("createEvent.typeLabel")}</TableHead>
                            <TableHead className="w-[120px] text-right">{t("createEvent.plusOnesHeader")}</TableHead>
                            <TableHead className="hidden sm:table-cell">{t("createEvent.emailHeader")}</TableHead>
                            <TableHead className="w-[44px] text-right" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {guestlist.map((g, i) => {
                            const opts = GUEST_TYPE_SUGGESTIONS.includes(g.type || "normal")
                              ? GUEST_TYPE_SUGGESTIONS
                              : [g.type || "normal", ...GUEST_TYPE_SUGGESTIONS];
                            return (
                              <TableRow key={`${g.name}-${i}`} className="border-border">
                                <TableCell className="font-medium">
                                  {g.name}
                                  {g.email ? <span className="sm:hidden block text-xs text-muted-foreground">{g.email}</span> : null}
                                </TableCell>
                                <TableCell>
                                  <select
                                    className={cn(
                                      "h-9 w-full rounded-md border bg-background px-2 text-xs capitalize",
                                      guestTypeBadgeClass(g.type)
                                    )}
                                    value={g.type || "normal"}
                                    onChange={(e) => updateGuestType(i, e.target.value)}
                                    aria-label={t("createEvent.typeForAria", { name: g.name })}
                                  >
                                    {opts.map((opt) => (
                                      <option key={opt} value={opt} className="bg-background text-foreground">
                                        {guestTypeLabel(opt)}
                                      </option>
                                    ))}
                                  </select>
                                </TableCell>
                                <TableCell className="text-right">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={99}
                                    className="h-9 text-xs tabular-nums text-right ml-auto max-w-[4.5rem]"
                                    value={normalizePlusOnes(g.plusOnes)}
                                    onChange={(e) => updateGuestPlusOnes(i, normalizePlusOnes(e.target.value))}
                                    aria-label={t("createEvent.plusOnesForAria", { name: g.name })}
                                  />
                                </TableCell>
                                <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{g.email || "—"}</TableCell>
                                <TableCell className="text-right">
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={t("createEvent.removeNameAria", { name: g.name })} onClick={() => setGuestlist(guestlist.filter((_, j) => j !== i))}>
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground mb-1">{t("createEvent.optionalSuffix")}</p>
              <CollapsibleSection
                key={`guestlist-limit-h${hydrationTick}`}
                title={t("createEvent.guestlistLimitTitle")}
                defaultOpen={Boolean(guestlistMax)}
                forceOpen={Boolean(fieldError("guestlist", "guestlistCount") || fieldError("guestlist", "guestlistCapacity"))}
                badge={guestlistMax ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.maxNBadge", { n: guestlistMax })}</Badge> : null}
              >
                <div>
                  <Label className="text-xs">{t("createEvent.maxGuestlistCountLabel")}</Label>
                  <Input type="number" placeholder={t("createEvent.noLimitPlaceholder")} className="max-w-xs mt-1" value={guestlistMax} onChange={(e) => setGuestlistMax(e.target.value)} />
                  <FieldErr msg={fieldError("guestlist", "guestlistCount")} />
                  <FieldErr msg={fieldError("guestlist", "guestlistCapacity")} />
                </div>
              </CollapsibleSection>
              <p className="text-xs text-muted-foreground">{t("createEvent.guestsAddedSummary", { n: guestlist.length })}{guestlistMax ? t("createEvent.maxSuffix", { max: guestlistMax }) : ""}{t("createEvent.savedWithEventSuffix")}</p>
            </div>
          </>
        )}

        {/* PR & Advanced */}
        {current.key === "pr" && (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{t("createEvent.prLinksHeading")}</h3>
                <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => setPrLinks([...prLinks, emptyPrLink()])}><Plus className="h-4 w-4 mr-1" /> {t("createEvent.addPrLinkButton")}</Button>
              </div>
              {prLinks.length === 0 && <p className="text-sm text-muted-foreground">{t("createEvent.noPrLinksYet")}</p>}
              {prLinks.map((pr, i) => (
                <div key={i} className="p-3 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-0">
                      <div><Label className="text-xs">{t("createEvent.prNameLabel")}</Label><Input value={pr.name} onChange={e => { const n = [...prLinks]; n[i].name = e.target.value; setPrLinks(n); }} className={errCls(fieldError("pr", `pr-${i}-name`))} /><FieldErr msg={fieldError("pr", `pr-${i}-name`)} /></div>
                      <div>
                        <Label className="text-xs">{t("createEvent.commissionLabel")}</Label>
                        <Input type="number" min={0} max={100} value={pr.commission} onChange={e => { const n = [...prLinks]; n[i].commission = parseFloat(e.target.value) || 0; setPrLinks(n); }} className={errCls(fieldError("pr", `pr-${i}-commission`))} />
                        <FieldErr msg={fieldError("pr", `pr-${i}-commission`)} />
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive shrink-0 mt-5" aria-label={t("createEvent.removePrRowAria")} onClick={() => setPrLinks(prLinks.filter((_, j) => j !== i))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {ticketingMode !== "seat-map" && tickets.length > 0 && (
                    <>
                    <p className="text-xs text-muted-foreground mb-1">{t("createEvent.optionalSuffix")}</p>
                    <CollapsibleSection
                      key={`pr-alloc-${i}-h${hydrationTick}`}
                      title={t("createEvent.ticketTypesForPrTitle")}
                      defaultOpen={pr.ticketTypes.length > 0}
                      forceOpen={pr.ticketTypes.some((tt) => Boolean(fieldError("pr", `pr-cap-${tt.id}`)))}
                      badge={pr.ticketTypes.length > 0 ? <Badge variant="outline" className="text-xs font-normal">{t("createEvent.nAttachedBadge", { n: pr.ticketTypes.length })}</Badge> : null}
                    >
                    <div className="space-y-2">
                      {tickets.map((ticket) => {
                        const attached = pr.ticketTypes.find((tt) => tt.id === String(ticket.id));
                        const checked = Boolean(attached);
                        const available = Math.max(0, ticket.capacity || 0);
                        return (
                          <div key={ticket.id} className="flex items-start gap-2.5 rounded-lg bg-black/20 border border-tzc-f6f6d6/10 p-2.5">
                            <Checkbox
                              id={`pr-${i}-tt-${ticket.id}`}
                              checked={checked}
                              className="mt-0.5"
                              onCheckedChange={(v) => {
                                const n = [...prLinks];
                                const types = [...n[i].ticketTypes];
                                const id = String(ticket.id);
                                if (v === true) {
                                  if (!types.some((tt) => tt.id === id)) {
                                    types.push({ id, name: ticket.name || t("createEvent.ticketFallbackBare"), qty: Math.min(available || 1, 1) || 1 });
                                  }
                                } else {
                                  n[i].ticketTypes = types.filter((tt) => tt.id !== id);
                                  setPrLinks(n);
                                  return;
                                }
                                n[i].ticketTypes = types;
                                setPrLinks(n);
                              }}
                            />
                            <label htmlFor={`pr-${i}-tt-${ticket.id}`} className="flex-1 min-w-0 cursor-pointer">
                              <p className="text-sm font-medium">
                                {ticket.name || t("createEvent.untitledTicket")}
                                {passMode && ticket.passGroup ? (
                                  <span className="text-[11px] font-normal text-muted-foreground"> · {passGroupLabel(ticket.passGroup, passBundleTypes, passDayLabels)}</span>
                                ) : null}
                              </p>
                              <p className="text-[11px] text-muted-foreground">{fmtMoney(ticket.price)} · {t("createEvent.capAbbrevN", { n: fmtNumber(ticket.capacity) })}</p>
                            </label>
                            {checked && (
                              <Input
                                inputMode="numeric"
                                className="h-9 w-16 text-center px-1 shrink-0"
                                value={attached?.qty || ""}
                                aria-label={t("createEvent.quantityForAria", { name: ticket.name })}
                                onChange={(e) => {
                                  const n = [...prLinks];
                                  const qty = Math.max(0, Math.min(available, Math.floor(Number(e.target.value) || 0)));
                                  n[i].ticketTypes = n[i].ticketTypes.map((tt) =>
                                    tt.id === String(ticket.id) ? { ...tt, qty: qty || 1 } : tt
                                  );
                                  setPrLinks(n);
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                      {/* Over-allocation errors, scoped to the ticket types THIS row has attached
                          (the pr-cap sum spans all rows, but only rows selling that type share blame). */}
                      {pr.ticketTypes.map((tt) => (
                        <FieldErr key={`pr-cap-${i}-${tt.id}`} msg={fieldError("pr", `pr-cap-${tt.id}`)} />
                      ))}
                      {pr.ticketTypes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {pr.ticketTypes.map((tt) => (
                            <Badge key={tt.id} variant="outline" className="text-[10px] font-normal">
                              {tt.name} · {fmtNumber(tt.qty)}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    </CollapsibleSection>
                    </>
                  )}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                {t("createEvent.prFooterText1")}{" "}
                <Link to="/vendor/pr" className="underline text-primary">{t("createEvent.prModuleLinkText")}</Link>{t("createEvent.prFooterText2")}
              </p>
            </div>
          </>
        )}

        {/* Media */}
        {current.key === "media" && (
          <>
            <div className="rounded-xl border border-tzc-f6f6d6/10 bg-black/20 p-4 space-y-4">
              <div>
                <Label>{t("createEvent.upcomingEventsCardLabel")}</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("createEvent.upcomingEventsCardDesc")}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <EventMediaUploadZone
                    slot="cardDesktop"
                    url={media.cardDesktop}
                    uploading={uploading && mediaUploadSlot === "cardDesktop"}
                    onPick={() => pickMediaSlot("cardDesktop")}
                  />
                  <FieldErr msg={fieldError("media", "cardDesktop")} />
                </div>
                <div>
                  <EventMediaUploadZone
                    slot="cardMobile"
                    url={media.cardMobile}
                    uploading={uploading && mediaUploadSlot === "cardMobile"}
                    onPick={() => pickMediaSlot("cardMobile")}
                  />
                  <FieldErr msg={fieldError("media", "cardMobile")} />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-tzc-f6f6d6/10 bg-black/20 p-4 space-y-4">
              <div>
                <Label>{t("createEvent.eventPageBannerLabel")}</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("createEvent.eventPageBannerDesc")}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <EventMediaUploadZone
                    slot="bannerDesktop"
                    url={media.bannerDesktop}
                    uploading={uploading && mediaUploadSlot === "bannerDesktop"}
                    onPick={() => pickMediaSlot("bannerDesktop")}
                  />
                  <FieldErr msg={fieldError("media", "bannerDesktop")} />
                </div>
                <div>
                  <EventMediaUploadZone
                    slot="bannerMobile"
                    url={media.bannerMobile}
                    uploading={uploading && mediaUploadSlot === "bannerMobile"}
                    onPick={() => pickMediaSlot("bannerMobile")}
                  />
                  <FieldErr msg={fieldError("media", "bannerMobile")} />
                </div>
              </div>
            </div>

            <input
              ref={mediaFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const slot = mediaUploadSlotRef.current;
                const f = e.target.files?.[0];
                if (slot && f) void handleMediaSlotUpload(slot, f);
                e.target.value = "";
                mediaUploadSlotRef.current = null;
              }}
            />

            {/* Hidden input lives OUTSIDE the drawer so the ref stays mounted while it's closed. */}
            <input
              ref={galleryFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleGalleryUpload(e.target.files);
                e.target.value = "";
              }}
            />
            <p className="text-xs text-muted-foreground mt-3 mb-1">{t("createEvent.optionalSuffix")}</p>
            <CollapsibleSection
              key={`media-gallery-h${hydrationTick}`}
              title={t("createEvent.additionalPhotosTitle")}
              defaultOpen={media.gallery.length > 0}
              badge={media.gallery.length > 0 ? <Badge variant="outline" className="text-xs font-normal">{media.gallery.length}</Badge> : null}
            >
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("createEvent.additionalPhotosDesc")}
                </p>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={t("createEvent.uploadAdditionalPhotosAria")}
                  className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
                  onClick={() => galleryFileRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      galleryFileRef.current?.click();
                    }
                  }}
                >
                  <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {uploading
                      ? galleryProgress
                        ? t("createEvent.galleryUploadProgress", { done: galleryProgress.done, total: galleryProgress.total })
                        : t("createEvent.uploadingEllipsis")
                      : t("createEvent.clickToUploadHint")}
                  </p>
                </div>
                {media.gallery.length > 0 && (
                  <div className="flex gap-2 flex-wrap mt-3">
                    {media.gallery.map((url, i) => (
                      <div key={`${url}-${i}`} className="relative">
                        <img src={url} alt={t("createEvent.galleryAlt", { n: i + 1 })} className="h-24 w-24 object-cover rounded-lg" />
                        <button
                          type="button"
                          aria-label={t("createEvent.removeImageAria")}
                          className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-tzc-f6f6d6 text-xs leading-none"
                          onClick={() => setMedia({ ...media, gallery: media.gallery.filter((_, j) => j !== i) })}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CollapsibleSection>
            {newEdition && previousEditionMedia.length > 0 && (
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-4 space-y-3">
                <div>
                  <Label className="text-amber-200">{t("createEvent.previousEditionMediaLabel")}</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("createEvent.previousEditionMediaDesc")}
                  </p>
                </div>
                {previousEditionMedia.map((edition) => (
                  <div key={edition.eventId} className="space-y-2">
                    <p className="text-sm font-medium text-tzc-e5d4cc">
                      {edition.title}
                      {edition.date ? <span className="text-muted-foreground font-normal"> · {edition.date}</span> : null}
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      {edition.gallery.map((url, i) => (
                        <img
                          key={`${edition.eventId}-${i}`}
                          src={url}
                          alt={t("createEvent.editionPhotoAlt", { title: edition.title, n: i + 1 })}
                          className="h-20 w-20 object-cover rounded-lg ring-1 ring-tzc-f6f6d6/10"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Review */}
        {current.key === "review" && (
          <>
            <div className="space-y-3">
              <ReviewCard title={STEP_LABELS.basics} onEdit={() => editFromReview("basics")}>
                <p className="font-medium">{basics.title || "—"}</p>
                {basics.description && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {basics.description.length > 120 ? `${basics.description.slice(0, 120)}…` : basics.description}
                  </p>
                )}
              </ReviewCard>

              <ReviewCard title={STEP_LABELS.dateVenue} onEdit={() => editFromReview("dateVenue")}>
                <p className="font-medium">
                  {dateVenue.startDate ? fmtDateTime(`${dateVenue.startDate}T${dateVenue.startTime || "00:00"}`) : "—"}
                  {dateVenue.endDate ? ` → ${fmtDateTime(`${dateVenue.endDate}T${dateVenue.endTime || "23:59"}`)}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">{dateVenue.venue || "—"}{dateVenue.address ? ` · ${dateVenue.address}` : ""}</p>
              </ReviewCard>

              <ReviewCard title={t("createEvent.capacitySalesWindowTitle")} onEdit={() => editFromReview("capacity")}>
                <p className="font-medium tabular-nums">{t("createEvent.overallPerTierSummary", { overall: fmtNumber(capacity.overall), perType: capacity.limitPerType })}</p>
                <p className="text-sm text-muted-foreground">
                  {capacity.salesWindowStart || capacity.salesWindowEnd
                    ? t("createEvent.salesRange", { start: capacity.salesWindowStart ? fmtDateTime(capacity.salesWindowStart) : t("createEvent.openNow"), end: capacity.salesWindowEnd ? fmtDateTime(capacity.salesWindowEnd) : t("createEvent.eventEndWord") })
                    : t("createEvent.salesWindowAlwaysOpen")}
                </p>
              </ReviewCard>

              {ticketingMode !== "seat-map" && (
                <ReviewCard title={t("createEvent.ticketsReviewTitle", { n: tickets.length, mode: passMode ? t("createEvent.dayPassBadge", { days: passDays }) : ticketingMode === "both" ? t("createEvent.normalPlusSeatMap") : t("createEvent.normalWord") })} onEdit={() => editFromReview("tickets")}>
                  {passMode ? (
                    <div className="space-y-3">
                      {ticketSections.map((section) => (
                        <div key={section.group ?? "all"}>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{section.label}</p>
                          {section.tickets.length === 0 ? (
                            <p className="text-sm text-muted-foreground">{t("createEvent.noTypesText")}</p>
                          ) : (
                            <div className="divide-y divide-border/60">
                              {section.tickets.map((tk, i) => (
                                <div key={tk.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                                  <div className="min-w-0">
                                    <p className="font-medium break-words">{tk.name || t("createEvent.ticketNFallback", { n: i + 1 })}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {ticketLiveOnSite(tk) ? t("createEvent.liveOnSiteText") : t("kit.status.draft")}
                                      {tk.visibility === "password" ? t("createEvent.passwordInline") : tk.visibility === "hidden" ? t("createEvent.hiddenInline") : ""}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <p className="font-medium tabular-nums">{fmtMoney(tk.price)}</p>
                                    <p className="text-xs text-muted-foreground tabular-nums">{t("createEvent.capAbbrevN", { n: fmtNumber(tk.capacity) })}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                  <div className="divide-y divide-border/60">
                    {tickets.map((tk, i) => (
                      <div key={tk.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium break-words">{tk.name || t("createEvent.ticketNFallback", { n: i + 1 })}</p>
                          <p className="text-xs text-muted-foreground">
                            {ticketLiveOnSite(tk) ? t("createEvent.liveOnSiteText") : t("createEvent.draftHiddenText")}
                            {tk.visibility === "password" ? t("createEvent.passwordProtectedInline") : tk.visibility === "hidden" ? t("createEvent.hiddenInline") : ""}
                            {tk.minPerOrder ? t("createEvent.minPerOrderInline", { n: tk.minPerOrder }) : ""}
                            {tk.maxPerOrder ? t("createEvent.maxPerOrderInline", { n: tk.maxPerOrder }) : ""}
                            {tk.salesStart || tk.salesEnd ? t("createEvent.salesInline", { start: tk.salesStart ? fmtDateTime(tk.salesStart) : t("createEvent.nowWord"), end: tk.salesEnd ? fmtDateTime(tk.salesEnd) : t("createEvent.openWord") }) : ""}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-medium tabular-nums">{fmtMoney(tk.price)}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">{t("createEvent.capAbbrevN", { n: fmtNumber(tk.capacity) })}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-2 tabular-nums">
                    {t("createEvent.sumOverallCapacity", { sum: fmtNumber(ticketCapTotal), overall: fmtNumber(capacity.overall) })}
                    {capDelta > 0 ? t("createEvent.overByInline", { n: fmtNumber(capDelta) }) : capDelta < 0 ? t("createEvent.underByInline", { n: fmtNumber(-capDelta) }) : t("createEvent.matchesInline")}
                  </p>
                </ReviewCard>
              )}

              {ticketingMode !== "normal" && (
                <ReviewCard title={STEP_LABELS.seatMap} onEdit={() => editFromReview("seatMap")}>
                  {passMode && !passSticky.seats ? (
                    <div className="space-y-1">
                      {listPassDayGroups(passDays).map((g, i) => {
                        const linked = passDaySeatMaps[g];
                        return (
                          <p key={g} className="text-sm">
                            <span className="font-medium">{passGroupLabel(g, passBundleTypes, passDayLabels)}:</span>{" "}
                            {linked?.seatMapName || t("createEvent.notLinkedOption")}
                            {linked?.seatMap ? t("createEvent.seatsCountInline", { n: fmtNumber(mapTotals(linked.seatMap).total) }) : ""}
                          </p>
                        );
                      })}
                    </div>
                  ) : (
                  <>
                  <p className="font-medium">{seatMapName || (seatMapId ? t("createEvent.linkedMapText") : t("createEvent.notLinkedOption"))}</p>
                  <p className="text-sm text-muted-foreground">
                    {seatMapId && seatMapSnapshot
                      ? t("createEvent.elementsOnFloorPlan", { n: seatMapSnapshot.elements.length })
                      : t("createEvent.linkSavedMapHint")}
                    {ticketingMode === "both" ? t("createEvent.runsAlongsideNormalTickets") : ""}
                    {passMode && passSticky.seats ? t("createEvent.sharedAcrossPassDays") : ""}
                  </p>
                  </>
                  )}
                </ReviewCard>
              )}

              <ReviewCard title={t("createEvent.modulesTitle")} onEdit={() => editFromReview("ticketing")}>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {passMode && <Badge variant="outline">{t(passBundleTypes.length === 1 ? "createEvent.passModeBadgeSingular" : "createEvent.passModeBadgePlural", { days: passDays, count: passBundleTypes.length })}</Badge>}
                  {passMode && passSticky.tickets && <Badge variant="outline">{t("createEvent.stickyTicketsBadge")}</Badge>}
                  {passMode && passSticky.seats && <Badge variant="outline">{t("createEvent.stickySeatsBadge")}</Badge>}
                  {passMode && passSticky.tables && <Badge variant="outline">{t("createEvent.stickyTablesBadge")}</Badge>}
                  {tablesEnabled && <Badge variant="outline">{t("createEvent.tablesBadge")}</Badge>}
                  {guestlistEnabled && <Badge variant="outline">{STEP_LABELS.guestlist}</Badge>}
                  {!passMode && !tablesEnabled && !guestlistEnabled && <span className="text-sm text-muted-foreground">{t("createEvent.noneText")}</span>}
                </div>
              </ReviewCard>

              {guestlistEnabled && (
                <ReviewCard title={STEP_LABELS.guestlist} onEdit={() => editFromReview("guestlist")}>
                  <p className="font-medium tabular-nums">{t("createEvent.guestsCountSummary", { n: fmtNumber(guestlist.length) })}{guestlistMax ? t("createEvent.maxInline", { max: guestlistMax }) : ""}</p>
                  {guestTypeSummary.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mt-1.5">
                      {guestTypeSummary.map((s) => (
                        <Badge key={s.type} variant="outline" className={cn("text-xs", guestTypeBadgeClass(s.type))}>
                          {s.count} {guestTypeLabel(s.type)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </ReviewCard>
              )}

              {prLinks.length > 0 && (
                <ReviewCard title={t("createEvent.prRowsTitle", { n: prLinks.length })} onEdit={() => editFromReview("pr")}>
                  <div className="space-y-1">
                    {prLinks.map((p, i) => (
                      <p key={i} className="text-sm">
                        {p.name || t("createEvent.prRowFallback", { n: i + 1 })}{" "}
                        <span className="text-xs text-muted-foreground tabular-nums">{t("createEvent.commissionInline", { n: p.commission })}</span>
                        {p.ticketTypes.length > 0 && (
                          <span className="block text-xs text-muted-foreground mt-0.5">
                            {p.ticketTypes.map((tt) => `${tt.name} (${fmtNumber(tt.qty)})`).join(" · ")}
                          </span>
                        )}
                      </p>
                    ))}
                  </div>
                </ReviewCard>
              )}

              <ReviewCard title={STEP_LABELS.media} onEdit={() => editFromReview("media")}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["cardDesktop", "cardMobile", "bannerDesktop", "bannerMobile"] as EventMediaSlotKey[]).map((slot) => {
                    const url = media[slot];
                    const spec = EVENT_MEDIA_SLOT_SPECS[slot];
                    const placement = slot.startsWith("card") ? t("createEvent.placementCard") : t("createEvent.placementBanner");
                    return (
                      <div key={slot} className="flex gap-2 items-start">
                        {url ? (
                          <img src={url} alt={spec.title} className="h-14 w-14 object-cover rounded-lg shrink-0" />
                        ) : (
                          <span className="h-14 w-14 rounded-lg bg-black/30 shrink-0" aria-hidden />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{placement} · {spec.title}</p>
                          <p className="text-xs text-muted-foreground">{spec.size}</p>
                          <p className="text-xs text-muted-foreground">{url ? t("createEvent.uploadedText") : t("createEvent.missingText")}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {media.gallery.length > 0 && (
                  <div className="flex gap-2 flex-wrap mt-3 pt-3 border-t border-tzc-f6f6d6/10">
                    {media.gallery.slice(0, 6).map((url, i) => (
                      <img key={`${url}-${i}`} src={url} alt={t("createEvent.additionalAlt", { n: i + 1 })} className="h-12 w-12 object-cover rounded-lg" />
                    ))}
                    {media.gallery.length > 6 && <span className="text-xs text-muted-foreground self-center">{t("createEvent.moreCount", { n: media.gallery.length - 6 })}</span>}
                  </div>
                )}
              </ReviewCard>

              {newEdition && previousEditionMedia.length > 0 && (
                <ReviewCard title={t("createEvent.previousEditionMediaLabel")} onEdit={() => editFromReview("media")}>
                  <div className="space-y-3">
                    {previousEditionMedia.map((edition) => (
                      <div key={edition.eventId}>
                        <p className="text-sm font-medium">{edition.title}{edition.date ? ` · ${edition.date}` : ""}</p>
                        <div className="flex gap-2 flex-wrap mt-1.5">
                          {edition.gallery.slice(0, 8).map((url, i) => (
                            <img key={`${edition.eventId}-${i}`} src={url} alt="" className="h-12 w-12 object-cover rounded-md" />
                          ))}
                          {edition.gallery.length > 8 && (
                            <span className="text-xs text-muted-foreground self-center">{t("createEvent.moreCount", { n: edition.gallery.length - 8 })}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    {t("createEvent.previousEditionMediaFooter")}
                  </p>
                </ReviewCard>
              )}

              {/* Publish blockers */}
              {blockers.length > 0 ? (
                <div className="p-4 rounded-lg border border-tzc-aa2c1f/40 bg-tzc-3a0d0a/30 space-y-2">
                  <p className="text-sm font-medium text-tzc-e5d4cc flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {t("createEvent.publishBlockersTitle", { n: blockers.length })}
                  </p>
                  <ul className="space-y-1.5">
                    {blockers.map((iss) => (
                      <li key={`${iss.step}-${iss.field}`} className="flex items-center justify-between gap-2">
                        <span className="text-sm text-tzc-e5d4cc/85 min-w-0">{iss.message}</span>
                        <Button variant="ghost" size="sm" className="h-9 shrink-0 text-tzc-e5d4cc" onClick={() => editFromReview(iss.step)}>
                          {STEP_LABELS[iss.step]} →
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-success flex items-center gap-1.5"><Check className="h-4 w-4" /> {t("createEvent.readyToSubmit")}</p>
              )}
            </div>
          </>
        )}

        {showReturnToReview && (
          <div className="pt-4 mt-2 border-t border-tzc-f6f6d6/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-muted-foreground">{t("createEvent.returnToReviewHint")}</p>
            <Button type="button" variant="outline" className="h-10 shrink-0" onClick={returnToReviewStep}>
              <ArrowLeft className="h-4 w-4 mr-2" aria-hidden />
              {t("createEvent.returnToReviewButton")}
            </Button>
          </div>
        )}
      </div>

      {/* Submit checklist — failures jump to their step */}
      {submitAttempted && blockers.length > 0 && current.key !== "review" && (
        <div className="rounded-xl border border-tzc-aa2c1f/40 bg-tzc-3a0d0a/40 p-4 space-y-2">
          <p className="text-sm font-medium text-tzc-e5d4cc flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {t("createEvent.fixBeforeSubmittingTitle", { n: blockers.length })}
          </p>
          <ul className="space-y-1.5">
            {blockers.map((iss) => (
              <li key={`${iss.step}-${iss.field}`} className="flex items-center justify-between gap-2">
                <span className="text-sm text-tzc-e5d4cc/85 min-w-0">{iss.message}</span>
                <Button variant="ghost" size="sm" className="h-9 shrink-0 text-tzc-e5d4cc" onClick={() => editFromReview(iss.step)}>
                  {STEP_LABELS[iss.step]} →
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Navigation — sticky on phones (above the bottom tab bar) so Next is always at your thumb */}
      <div className="mt-auto md:mt-0 sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:static -mx-4 px-4 py-3 sm:mx-0 sm:px-0 md:py-0 bg-gradient-to-t from-black via-black/95 to-transparent md:bg-none flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Button variant="outline" className="h-11" onClick={prevStep} disabled={currentIndex === 0}>
            {t("createEvent.backButton")}
          </Button>
          {showReturnToReview && (
            <Button variant="secondary" className="h-11 hidden sm:inline-flex" onClick={returnToReviewStep}>
              <ArrowLeft className="h-4 w-4 mr-2" aria-hidden />
              {t("createEvent.returnToReviewButton")}
            </Button>
          )}
        </div>
        <div className="flex gap-2 sm:gap-3 ml-auto">
          {showReturnToReview && (
            <Button variant="secondary" className="h-11 sm:hidden" onClick={returnToReviewStep}>
              {t("createEvent.reviewShort")}
            </Button>
          )}
          {currentIndex === steps.length - 1 ? (
            <>
              <Button variant="outline" className="h-11" onClick={() => void saveDraft()} disabled={loading}>
                <span className="sm:hidden">{t("createEvent.saveShort")}</span>
                <span className="hidden sm:inline">{t("createEvent.saveDraftButton")}</span>
              </Button>
              <Button variant="outline" className="h-11" onClick={() => void previewOnStorefront()} disabled={loading || previewBusy} title={t("createEvent.previewTitleAttr")}>
                <Eye className="h-4 w-4 sm:mr-2" aria-hidden />
                <span className="hidden sm:inline">{previewBusy ? t("createEvent.preparingEllipsis") : t("createEvent.previewButton")}</span>
              </Button>
              <Button className="h-11 bg-primary hover:bg-primary/90" onClick={() => void submitForApproval()} disabled={loading}>
                {loading ? (
                  t("createEvent.submittingEllipsis")
                ) : serverEvent?.status === "live" ? (
                  <>
                    <span className="sm:hidden">{t("createEvent.submitChangesShort")}</span>
                    <span className="hidden sm:inline">{t("createEvent.submitChangesForApproval")}</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">{t("createEvent.submitShort")}</span>
                    <span className="hidden sm:inline">{t("createEvent.submitForApprovalButton")}</span>
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" className="h-11" onClick={() => void saveDraft()} disabled={loading}>
                {loading ? t("createEvent.savingEllipsis") : t("createEvent.saveDraftLower")}
              </Button>
              {showReturnToReview ? (
                <Button className="h-11 px-5 hidden sm:inline-flex" variant="default" onClick={returnToReviewStep}>
                  {t("createEvent.returnToReviewButton")}
                </Button>
              ) : (
                <Button className="h-11 px-7" onClick={tryNextStep}>{t("createEvent.nextButton")}</Button>
              )}
            </>
          )}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
