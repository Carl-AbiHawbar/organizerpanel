import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, LogIn, UserPlus, CreditCard, Lock } from "lucide-react";
import { getBuyerToken, isBuyerSessionExpired } from "@/services/api";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { getCountries, getCountryCallingCode } from "libphonenumber-js";

export interface WizardTicketType {
  id: string;
  name: string;
  price: number;
  available: number;
  capacity: number;
}

interface TicketPurchaseWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventTitle: string;
  eventId: string;
  ticketTypes: WizardTicketType[];
  /** When provided, wizard starts with this ticket type pre-selected (quantity 1) */
  preselectedTicketId?: string | null;
}

const STEP_LOGIN = 0;
const STEP_SELECT = 1;
const STEP_DETAILS = 2;
const STEP_PAYMENT = 3;
const STEP_REVIEW = 4;

const SERVICE_FEE_RATE = 0.05;

type CountryPhoneOption = {
  iso: string;
  name: string;
  dialCode: string;
};

const countryNameIntl =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

const COUNTRY_PHONE_OPTIONS: CountryPhoneOption[] = getCountries()
  .map((iso) => {
    const name = countryNameIntl?.of(iso) || iso;
    return { iso, name, dialCode: `+${getCountryCallingCode(iso)}` };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

function phoneCountryMenuLine(country: CountryPhoneOption) {
  return `${country.dialCode} ${country.name.toLocaleLowerCase("en")}`;
}

function generateOrderId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  return `ORD-${ts}-${rand}`;
}

export function TicketPurchaseWizard({
  open,
  onOpenChange,
  eventTitle,
  eventId,
  ticketTypes,
  preselectedTicketId = null,
}: TicketPurchaseWizardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isLoggedIn = !!getBuyerToken() && !isBuyerSessionExpired();
  const totalSteps = isLoggedIn ? 4 : 5;

  const [step, setStep] = useState(isLoggedIn ? STEP_SELECT : STEP_LOGIN);
  const [selectedTickets, setSelectedTickets] = useState<Record<string, number>>({});

  const [details, setDetails] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    phoneCountry: "LB",
  });

  const [payment, setPayment] = useState({
    cardName: "",
    cardNumber: "",
    expiry: "",
    cvc: "",
  });

  const [promoOpen, setPromoOpen] = useState<string | undefined>(undefined);
  const [promoCode, setPromoCode] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedPhoneCountry =
    COUNTRY_PHONE_OPTIONS.find((c) => c.iso === details.phoneCountry) || COUNTRY_PHONE_OPTIONS[0];

  // Prefill details for logged-in buyers from session storage.
  useEffect(() => {
    if (!open) return;
    setStep(isLoggedIn ? STEP_SELECT : STEP_LOGIN);
    setSelectedTickets(
      preselectedTicketId && ticketTypes.some((t) => t.id === preselectedTicketId)
        ? { [preselectedTicketId]: 1 }
        : {}
    );
    setPayment({ cardName: "", cardNumber: "", expiry: "", cvc: "" });
    setPromoCode("");
    setPromoOpen(undefined);
    setAgreeTerms(false);

    if (isLoggedIn && typeof window !== "undefined") {
      const first = localStorage.getItem("buyerFirstName") || "";
      const last = localStorage.getItem("buyerLastName") || "";
      const email = localStorage.getItem("buyerEmail") || "";
      const phone = localStorage.getItem("buyerPhone") || "";
      const country = localStorage.getItem("buyerCountry") || "LB";
      setDetails({
        firstName: first,
        lastName: last,
        email,
        phoneNumber: phone,
        phoneCountry: country,
      });
    } else {
      setDetails({ firstName: "", lastName: "", email: "", phoneNumber: "", phoneCountry: "LB" });
    }
  }, [open, isLoggedIn, preselectedTicketId, ticketTypes]);

  const currentStepIndex = isLoggedIn ? step - 1 : step;
  const stepLabels = isLoggedIn
    ? ["Select tickets", "Your details", "Payment", "Review"]
    : ["Sign in", "Select tickets", "Your details", "Payment", "Review"];

  const handleQuantityChange = (ticketId: string, delta: number) => {
    setSelectedTickets((prev) => {
      const current = prev[ticketId] || 0;
      const ticket = ticketTypes.find((t) => t.id === ticketId);
      const max = ticket ? Math.min(ticket.available, ticket.capacity || ticket.available) : 0;
      const next = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [ticketId]: next };
    });
  };

  const subtotal = Object.entries(selectedTickets).reduce((sum, [id, qty]) => {
    const t = ticketTypes.find((x) => x.id === id);
    return sum + (t ? t.price * qty : 0);
  }, 0);
  const totalQty = Object.values(selectedTickets).reduce((a, b) => a + b, 0);
  const serviceFee = useMemo(() => Math.round(subtotal * SERVICE_FEE_RATE * 100) / 100, [subtotal]);
  const totalAmount = subtotal + serviceFee;

  const canProceedFromSelect = totalQty > 0;
  const canProceedFromDetails =
    details.firstName.trim().length > 0 &&
    details.lastName.trim().length > 0 &&
    /\S+@\S+\.\S+/.test(details.email) &&
    details.phoneNumber.trim().length > 0;
  const canProceedFromPayment =
    payment.cardName.trim().length > 0 &&
    payment.cardNumber.replace(/\s/g, "").length >= 12 &&
    payment.expiry.trim().length >= 4 &&
    payment.cvc.trim().length >= 3;

  const handleNext = () => {
    if (step < STEP_REVIEW) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > (isLoggedIn ? STEP_SELECT : STEP_LOGIN)) setStep(step - 1);
  };

  const handleLogin = () => {
    onOpenChange(false);
    navigate(`/user/auth?returnTo=/events/${eventId}`);
  };

  const handleCompletePurchase = async () => {
    if (!agreeTerms) {
      toast({
        title: "Please agree to continue",
        description: "Accept the terms and refund policy to complete your purchase.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      const orderId = generateOrderId();
      try {
        const tickets = Object.entries(selectedTickets)
          .filter(([, q]) => q > 0)
          .map(([id, qty]) => {
            const t = ticketTypes.find((x) => x.id === id);
            return {
              ticketTypeId: id,
              ticketTypeName: t?.name || "",
              price: t?.price || 0,
              qty,
            };
          });
        const payload = {
          orderId,
          eventId,
          eventTitle,
          createdAt: new Date().toISOString(),
          buyer: {
            firstName: details.firstName.trim(),
            lastName: details.lastName.trim(),
            email: details.email.trim(),
            phone: `${selectedPhoneCountry.dialCode}${details.phoneNumber.replace(/[^\d]/g, "")}`,
            country: details.phoneCountry,
          },
          tickets,
          totals: { subtotal, serviceFee, total: totalAmount },
          promoCode: promoCode.trim() || null,
        };
        localStorage.setItem(`tazaker_order_${orderId}`, JSON.stringify(payload));
      } catch {
        /* storage best-effort */
      }
      onOpenChange(false);
      navigate(`/orders/${orderId}/confirmation`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 border-zinc-200/90 bg-white p-6 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.28)] sm:max-w-md sm:rounded-2xl sm:p-7">
        <DialogHeader className="space-y-1 pb-2 text-left">
          <DialogTitle className="font-heading text-xl font-bold leading-tight text-zinc-900 sm:text-2xl">
            {eventTitle}
          </DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="mb-6 mt-4 flex items-center justify-between gap-1 border-b border-zinc-100 pb-6">
          {stepLabels.map((label, i) => (
            <div
              key={i}
              className={cn(
                "flex flex-1 flex-col items-center gap-2",
                i < currentStepIndex && "opacity-55",
                i === currentStepIndex && "opacity-100",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-heading font-bold",
                  i < currentStepIndex && "border-primary bg-primary text-primary-foreground",
                  i === currentStepIndex && "border-primary bg-primary/10 text-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.12)]",
                  i > currentStepIndex && "border-zinc-200 bg-zinc-50 text-zinc-400",
                )}
              >
                {i < currentStepIndex ? "✓" : i + 1}
              </span>
              <span className="hidden text-center text-[10px] font-semibold uppercase leading-tight tracking-wide text-zinc-500 sm:inline sm:min-h-[2.25rem] sm:text-[11px]">
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Step 0: Sign in (only when not logged in) */}
        {!isLoggedIn && step === STEP_LOGIN && (
          <div className="space-y-5 py-2">
            <p className="text-[15px] leading-relaxed text-zinc-600">
              Sign in or create an account to continue with your purchase.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={handleLogin} className="flex-1 rounded-full font-semibold" variant="outline">
                <LogIn className="mr-2 h-4 w-4" />
                Log in
              </Button>
              <Button
                onClick={handleLogin}
                className="flex-1 rounded-full border-0 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <UserPlus className="mr-2 h-4 w-4" />
                Sign up
              </Button>
            </div>
          </div>
        )}

        {/* Step: Select tickets */}
        {step === STEP_SELECT && (
          <div className="space-y-4 py-1">
            <p className="text-[15px] leading-snug text-zinc-600">Choose ticket type and quantity.</p>
            <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
              {ticketTypes.map((ticket) => (
                <div
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-3.5 transition-colors hover:border-primary/20 hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="font-heading text-base font-bold text-zinc-900">{ticket.name}</p>
                    <p className="mt-1 text-sm text-zinc-600">
                      <span className="font-mono font-semibold tabular-nums text-zinc-800">${ticket.price}</span>
                      <span className="text-zinc-400"> each · </span>
                      {ticket.available} available
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 w-9 border-zinc-300 p-0 font-heading text-lg"
                      onClick={() => handleQuantityChange(ticket.id, -1)}
                      disabled={!(selectedTickets[ticket.id] || 0)}
                    >
                      −
                    </Button>
                    <span className="w-9 text-center font-mono text-base font-semibold tabular-nums text-zinc-900">
                      {selectedTickets[ticket.id] || 0}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 w-9 border-zinc-300 p-0 font-heading text-lg"
                      onClick={() => handleQuantityChange(ticket.id, 1)}
                      disabled={
                        (selectedTickets[ticket.id] || 0) >= ticket.available || ticket.available <= 0
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {totalQty > 0 && (
              <p className="border-t border-zinc-100 pt-4 font-mono text-sm font-semibold tabular-nums text-zinc-900">
                Subtotal: ${subtotal} ({totalQty} ticket{totalQty !== 1 ? "s" : ""})
              </p>
            )}
          </div>
        )}

        {/* Step: Your details */}
        {step === STEP_DETAILS && (
          <div className="space-y-4 py-1">
            <p className="text-[15px] leading-snug text-zinc-600">
              Tickets will be issued in this name. We'll send confirmation to your email.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="wiz-firstName" className="text-zinc-600 text-[13px]">
                  First name
                </Label>
                <Input
                  id="wiz-firstName"
                  autoComplete="given-name"
                  value={details.firstName}
                  onChange={(e) => setDetails({ ...details, firstName: e.target.value })}
                  className="mt-1"
                  placeholder="First name"
                />
              </div>
              <div>
                <Label htmlFor="wiz-lastName" className="text-zinc-600 text-[13px]">
                  Last name
                </Label>
                <Input
                  id="wiz-lastName"
                  autoComplete="family-name"
                  value={details.lastName}
                  onChange={(e) => setDetails({ ...details, lastName: e.target.value })}
                  className="mt-1"
                  placeholder="Last name"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="wiz-email" className="text-zinc-600 text-[13px]">
                  Email
                </Label>
                <Input
                  id="wiz-email"
                  type="email"
                  autoComplete="email"
                  value={details.email}
                  onChange={(e) => setDetails({ ...details, email: e.target.value })}
                  className="mt-1"
                  placeholder="your@email.com"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-zinc-600 text-[13px]">Phone</Label>
                <div className="mt-1 flex h-10 w-full min-w-0 items-center rounded-md border border-zinc-200 bg-white overflow-hidden focus-within:border-primary/50 transition-colors">
                  <div className="h-full w-[28%] min-w-0 shrink-0 border-r border-zinc-200">
                    <Select
                      value={details.phoneCountry}
                      onValueChange={(v) => setDetails({ ...details, phoneCountry: v })}
                    >
                      <SelectTrigger className="h-10 w-full min-w-0 border-0 rounded-none bg-transparent px-1 pr-4 text-xs font-medium leading-none text-zinc-900 focus:ring-0 [&>span]:min-w-0 [&>span]:max-w-full [&>span]:truncate">
                        <SelectValue>
                          <span className="block min-w-0 max-w-full truncate text-xs font-medium tabular-nums tracking-normal">
                            {selectedPhoneCountry.dialCode}
                          </span>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-64">
                        {COUNTRY_PHONE_OPTIONS.map((c) => (
                          <SelectItem
                            key={c.iso}
                            value={c.iso}
                            title={`${c.name} ${c.dialCode}`}
                          >
                            <span className="block w-full min-w-0 truncate text-start text-sm font-medium tabular-nums tracking-normal">
                              {phoneCountryMenuLine(c)}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    type="tel"
                    value={details.phoneNumber}
                    onChange={(e) => setDetails({ ...details, phoneNumber: e.target.value })}
                    placeholder="70 123 456"
                    className="h-10 min-w-0 flex-1 basis-0 rounded-none border-0 bg-transparent text-zinc-900 text-sm px-3 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step: Payment */}
        {step === STEP_PAYMENT && (
          <div className="space-y-4 py-1">
            <p className="text-[15px] leading-snug text-zinc-600">
              Add a card to complete your purchase. Your details are encrypted in transit.
            </p>
            <Card className="border-zinc-200/90 bg-zinc-50/50">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-2 text-zinc-600">
                  <CreditCard className="h-4 w-4" strokeWidth={1.75} />
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Card payment</span>
                </div>
                <div>
                  <Label htmlFor="wiz-cardName" className="text-zinc-600 text-[13px]">
                    Name on card
                  </Label>
                  <Input
                    id="wiz-cardName"
                    autoComplete="cc-name"
                    value={payment.cardName}
                    onChange={(e) => setPayment({ ...payment, cardName: e.target.value })}
                    className="mt-1"
                    placeholder="Full name as printed on card"
                  />
                </div>
                <div>
                  <Label htmlFor="wiz-cardNumber" className="text-zinc-600 text-[13px]">
                    Card number
                  </Label>
                  <Input
                    id="wiz-cardNumber"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    value={payment.cardNumber}
                    onChange={(e) => setPayment({ ...payment, cardNumber: e.target.value })}
                    className="mt-1 font-mono tabular-nums"
                    placeholder="1234 5678 9012 3456"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="wiz-cardExpiry" className="text-zinc-600 text-[13px]">
                      Expiry (MM/YY)
                    </Label>
                    <Input
                      id="wiz-cardExpiry"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      value={payment.expiry}
                      onChange={(e) => setPayment({ ...payment, expiry: e.target.value })}
                      className="mt-1 font-mono tabular-nums"
                      placeholder="MM/YY"
                    />
                  </div>
                  <div>
                    <Label htmlFor="wiz-cardCvc" className="text-zinc-600 text-[13px]">
                      CVC
                    </Label>
                    <Input
                      id="wiz-cardCvc"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={payment.cvc}
                      onChange={(e) => setPayment({ ...payment, cvc: e.target.value })}
                      className="mt-1 font-mono tabular-nums"
                      placeholder="123"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
            <p className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-wide text-zinc-500">
              <Lock className="h-3 w-3" strokeWidth={2} />
              Secure checkout · No card is charged yet
            </p>
          </div>
        )}

        {/* Step: Review */}
        {step === STEP_REVIEW && (
          <div className="space-y-4 py-1">
            <p className="text-[15px] text-zinc-600">Review your order.</p>
            <div className="space-y-3 rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-4">
              <p className="font-heading text-lg font-bold leading-snug text-zinc-900">{eventTitle}</p>
              {Object.entries(selectedTickets)
                .filter(([, q]) => q > 0)
                .map(([id, qty]) => {
                  const t = ticketTypes.find((x) => x.id === id);
                  return (
                    t && (
                      <div key={id} className="flex justify-between gap-3 text-sm text-zinc-700">
                        <span className="font-medium">
                          {t.name} × {qty}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-zinc-900">${t.price * qty}</span>
                      </div>
                    )
                  );
                })}
              <div className="space-y-1.5 border-t border-zinc-200 pt-3 text-sm">
                <div className="flex justify-between gap-3 text-zinc-700">
                  <span>Subtotal</span>
                  <span className="font-mono font-medium tabular-nums text-zinc-900">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between gap-3 text-zinc-700">
                  <span>Service fee</span>
                  <span className="font-mono font-medium tabular-nums text-zinc-900">${serviceFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between gap-3 border-t border-zinc-200 pt-2 font-heading text-base font-bold text-zinc-900">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">${totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <Accordion
              type="single"
              collapsible
              value={promoOpen}
              onValueChange={(v) => setPromoOpen(v || undefined)}
              className="rounded-xl border border-zinc-200/90 bg-white"
            >
              <AccordionItem value="promo" className="border-b-0">
                <AccordionTrigger className="px-4 py-3 text-sm font-medium text-zinc-700 hover:no-underline">
                  Have a promo code?
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 pt-0">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Enter code"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full border-zinc-300 font-medium sm:w-auto"
                      onClick={() =>
                        toast({
                          title: promoCode.trim() ? "Promo code applied" : "Enter a code",
                          description: promoCode.trim()
                            ? `'${promoCode.trim()}' will be checked at checkout.`
                            : "Type a code first.",
                        })
                      }
                    >
                      Apply
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <label
              htmlFor="wiz-agree"
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200/90 bg-white p-3 text-[13px] leading-snug text-zinc-700"
            >
              <Checkbox
                id="wiz-agree"
                checked={agreeTerms}
                onCheckedChange={(c) => setAgreeTerms(c === true)}
                className="mt-[2px]"
              />
              <span>
                I agree to the{" "}
                <a href="/terms" target="_blank" rel="noreferrer" className="font-medium text-zinc-900 underline">
                  Terms of Service
                </a>{" "}
                and{" "}
                <a href="/refunds" target="_blank" rel="noreferrer" className="font-medium text-zinc-900 underline">
                  Refund Policy
                </a>
                .
              </span>
            </label>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-5">
          <Button
            variant="outline"
            className="rounded-full border-zinc-300 font-medium"
            onClick={step === STEP_LOGIN ? () => onOpenChange(false) : handleBack}
          >
            <ChevronLeft className="mr-1 h-5 w-5" />
            {step === STEP_LOGIN ? "Cancel" : "Back"}
          </Button>
          {step === STEP_LOGIN ? (
            <span className="text-center text-xs font-medium uppercase tracking-wide text-zinc-500 sm:text-left">
              Sign in above to continue
            </span>
          ) : step === STEP_REVIEW ? (
            <Button
              className="rounded-full border-0 bg-primary px-8 font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.35)] hover:bg-primary/90"
              onClick={handleCompletePurchase}
              disabled={!agreeTerms || submitting}
            >
              {submitting ? "Processing…" : "Complete purchase"}
            </Button>
          ) : (
            <Button
              className="rounded-full border-0 bg-primary px-6 font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.35)] hover:bg-primary/90"
              onClick={handleNext}
              disabled={
                (step === STEP_SELECT && !canProceedFromSelect) ||
                (step === STEP_DETAILS && !canProceedFromDetails) ||
                (step === STEP_PAYMENT && !canProceedFromPayment)
              }
            >
              Next
              <ChevronRight className="ml-1 h-5 w-5" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
