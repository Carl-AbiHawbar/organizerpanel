import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, LogIn, UserPlus, CheckCircle } from "lucide-react";
import { getOrganizerToken } from "@/services/api";
import { cn } from "@/lib/utils";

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
const STEP_REVIEW = 2;
const STEP_CONFIRM = 3;

export function TicketPurchaseWizard({
  open,
  onOpenChange,
  eventTitle,
  eventId,
  ticketTypes,
  preselectedTicketId = null,
}: TicketPurchaseWizardProps) {
  const navigate = useNavigate();
  const isLoggedIn = !!getOrganizerToken();
  const totalSteps = isLoggedIn ? 3 : 4;

  const [step, setStep] = useState(isLoggedIn ? STEP_SELECT : STEP_LOGIN);
  const [selectedTickets, setSelectedTickets] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    setStep(isLoggedIn ? STEP_SELECT : STEP_LOGIN);
    setSelectedTickets(
      preselectedTicketId && ticketTypes.some((t) => t.id === preselectedTicketId)
        ? { [preselectedTicketId]: 1 }
        : {}
    );
  }, [open, isLoggedIn, preselectedTicketId, ticketTypes]);

  const currentStepIndex = isLoggedIn ? step - 1 : step;
  const stepLabels = isLoggedIn
    ? ["Select tickets", "Review order", "Confirmation"]
    : ["Sign in", "Select tickets", "Review order", "Confirmation"];

  const handleQuantityChange = (ticketId: string, delta: number) => {
    setSelectedTickets((prev) => {
      const current = prev[ticketId] || 0;
      const ticket = ticketTypes.find((t) => t.id === ticketId);
      const max = ticket ? Math.min(ticket.available, ticket.capacity || ticket.available) : 0;
      const next = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [ticketId]: next };
    });
  };

  const totalAmount = Object.entries(selectedTickets).reduce((sum, [id, qty]) => {
    const t = ticketTypes.find((x) => x.id === id);
    return sum + (t ? t.price * qty : 0);
  }, 0);
  const totalQty = Object.values(selectedTickets).reduce((a, b) => a + b, 0);

  const canProceedFromSelect = totalQty > 0;
  const canGoNext =
    step === STEP_LOGIN ? true : step === STEP_SELECT ? canProceedFromSelect : true;

  const handleNext = () => {
    if (step < (isLoggedIn ? STEP_CONFIRM : STEP_CONFIRM)) setStep(step + 1);
    else onOpenChange(false);
  };

  const handleBack = () => {
    if (step > (isLoggedIn ? STEP_SELECT : STEP_LOGIN)) setStep(step - 1);
  };

  const handleLogin = () => {
    onOpenChange(false);
    navigate(`/vendor/auth?returnTo=/events/${eventId}`);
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
                Total: ${totalAmount} ({totalQty} ticket{totalQty !== 1 ? "s" : ""})
              </p>
            )}
          </div>
        )}

        {/* Step 2: Review order */}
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
              <div className="flex justify-between border-t border-zinc-200 pt-3 font-heading text-base font-bold text-zinc-900">
                <span>Total</span>
                <span className="font-mono tabular-nums">${totalAmount}</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation */}
        {step === STEP_CONFIRM && (
          <div className="space-y-5 py-4 text-center">
            <CheckCircle className="mx-auto h-14 w-14 text-primary" strokeWidth={1.5} />
            <div>
              <p className="font-heading text-2xl font-bold text-zinc-900">Order confirmed</p>
              <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-zinc-600">
                You have requested {totalQty} ticket{totalQty !== 1 ? "s" : ""} for ${totalAmount}. The
                organizer will contact you with next steps.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-5">
          <Button
            variant="outline"
            className="rounded-full border-zinc-300 font-medium"
            onClick={step === STEP_LOGIN ? () => onOpenChange(false) : handleBack}
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            {step === STEP_LOGIN ? "Cancel" : "Back"}
          </Button>
          {step === STEP_LOGIN ? (
            <span className="text-center text-xs font-medium uppercase tracking-wide text-zinc-500 sm:text-left">
              Sign in above to continue
            </span>
          ) : step < STEP_CONFIRM ? (
            <Button
              className="rounded-full border-0 bg-primary px-6 font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.35)] hover:bg-primary/90"
              onClick={handleNext}
              disabled={step === STEP_SELECT && !canProceedFromSelect}
            >
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button
              className="rounded-full border-0 bg-primary px-8 font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.35)] hover:bg-primary/90"
              onClick={handleNext}
            >
              Done
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
