import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ArrowRight, Phone } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "@/services/api";
import { useToast } from "@/hooks/use-toast";

export default function PhoneInput() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const day = searchParams.get("day");
  const { toast } = useToast();

  const validatePhone = (phone: string) => {
    // Lebanese phone validation (8 digits)
    return /^\d{8}$/.test(phone);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validatePhone(phoneNumber)) {
      toast({
        title: "Invalid phone number",
        description: "Please enter a valid 8-digit phone number",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      await apiRequest("/sendotp", {
        method: "POST",
        data: { phoneNumber },
      });

      toast({
        title: "OTP Sent",
        description: "Check your WhatsApp for the verification code",
      });

      navigate(`/auth/verify-otp?phone=${phoneNumber}${day ? `&day=${day}` : ""}`);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send OTP. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navigation />

      <div className="pt-32 pb-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card className="glass-card p-8">
            {day && (
              <div className="mb-6 p-4 rounded-lg bg-primary/10 border border-primary/20 text-center">
                <p className="text-sm text-primary font-medium">
                  Welcome to Cheat-day #{day} booking
                </p>
              </div>
            )}

            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
                <Phone className="h-8 w-8 text-primary" />
              </div>
              <h1 className="text-2xl font-heading font-bold mb-2">Enter Your Phone</h1>
              <p className="text-muted-foreground">
                We'll send you a verification code via WhatsApp
              </p>
            </div>

            {/* Progress Steps */}
            <div className="flex items-center justify-center gap-2 mb-8">
              <div className="flex items-center">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  1
                </div>
                <span className="ml-2 text-sm font-medium">Verify</span>
              </div>
              <div className="w-12 h-px bg-border" />
              <div className="flex items-center">
                <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-sm">
                  2
                </div>
                <span className="ml-2 text-sm text-muted-foreground">Info</span>
              </div>
              <div className="w-12 h-px bg-border" />
              <div className="flex items-center">
                <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-sm">
                  3
                </div>
                <span className="ml-2 text-sm text-muted-foreground">Pay</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="phone" className="block text-sm font-medium mb-2">
                  Phone Number (8 digits)
                </label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="12345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  maxLength={8}
                  className="text-lg"
                  required
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full bg-primary hover:bg-primary/90"
                disabled={loading || !phoneNumber}
              >
                {loading ? "Sending..." : "Continue"}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Service provided in partnership with Zidlee
              </p>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
