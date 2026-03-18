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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="sr-only">Buy tickets — {eventTitle}</DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center justify-between gap-2 mb-6">
          {stepLabels.map((label, i) => (
            <div
              key={i}
              className={cn(
                "flex-1 flex flex-col items-center gap-1",
                i < currentStepIndex && "opacity-60",
                i === currentStepIndex && "font-medium"
              )}
            >
              <span
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-sm border",
                  i < currentStepIndex && "bg-primary text-primary-foreground border-primary",
                  i === currentStepIndex && "border-primary text-primary",
                  i > currentStepIndex && "border-muted-foreground/30 text-muted-foreground"
                )}
              >
                {i < currentStepIndex ? "✓" : i + 1}
              </span>
              <span className="text-xs hidden sm:inline">{label}</span>
            </div>
          ))}
        </div>

        {/* Step 0: Sign in (only when not logged in) */}
        {!isLoggedIn && step === STEP_LOGIN && (
          <div className="space-y-4 py-4">
            <p className="text-muted-foreground text-sm">
              Sign in or create an account to continue with your purchase.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={handleLogin} className="flex-1" variant="outline">
                <LogIn className="mr-2 h-4 w-4" />
                Log in
              </Button>
              <Button onClick={handleLogin} className="flex-1">
                <UserPlus className="mr-2 h-4 w-4" />
                Sign up
              </Button>
            </div>
          </div>
        )}

        {/* Step: Select tickets */}
        {step === STEP_SELECT && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Choose ticket type and quantity.</p>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {ticketTypes.map((ticket) => (
                <div
                  key={ticket.id}
                  className="p-3 rounded-lg border bg-muted/30 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-medium">{ticket.name}</p>
                    <p className="text-sm text-muted-foreground">
                      ${ticket.price} each · {ticket.available} available
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleQuantityChange(ticket.id, -1)}
                      disabled={!(selectedTickets[ticket.id] || 0)}
                    >
                      −
                    </Button>
                    <span className="w-8 text-center text-sm">{selectedTickets[ticket.id] || 0}</span>
                    <Button
                      size="sm"
                      variant="outline"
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
              <p className="text-sm font-medium">
                Total: ${totalAmount} ({totalQty} ticket{totalQty !== 1 ? "s" : ""})
              </p>
            )}
          </div>
        )}

        {/* Step 2: Review order */}
        {step === STEP_REVIEW && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Review your order.</p>
            <div className="rounded-lg border p-4 space-y-2">
              <p className="font-medium">{eventTitle}</p>
              {Object.entries(selectedTickets)
                .filter(([, q]) => q > 0)
                .map(([id, qty]) => {
                  const t = ticketTypes.find((x) => x.id === id);
                  return (
                    t && (
                      <div key={id} className="flex justify-between text-sm">
                        <span>
                          {t.name} × {qty}
                        </span>
                        <span>${t.price * qty}</span>
                      </div>
                    )
                  );
                })}
              <div className="border-t pt-2 flex justify-between font-medium">
                <span>Total</span>
                <span>${totalAmount}</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation */}
        {step === STEP_CONFIRM && (
          <div className="space-y-4 py-6 text-center">
            <CheckCircle className="h-12 w-12 text-primary mx-auto" />
            <div>
              <p className="font-semibold">Order confirmed</p>
              <p className="text-sm text-muted-foreground mt-1">
                You have requested {totalQty} ticket{totalQty !== 1 ? "s" : ""} for ${totalAmount}. The
                organizer will contact you with next steps.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-between gap-3 pt-4 border-t">
          <Button
            variant="outline"
            onClick={step === STEP_LOGIN ? () => onOpenChange(false) : handleBack}
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            {step === STEP_LOGIN ? "Cancel" : "Back"}
          </Button>
          {step === STEP_LOGIN ? (
            <span className="text-sm text-muted-foreground self-center">Sign in above to continue</span>
          ) : step < STEP_CONFIRM ? (
            <Button onClick={handleNext} disabled={step === STEP_SELECT && !canProceedFromSelect}>
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={handleNext}>Done</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
