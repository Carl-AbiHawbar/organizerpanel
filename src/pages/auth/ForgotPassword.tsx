import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, ChevronRight, Mail, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

const NAV_FOOTER_BG = "#232323";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { dir } = useLanguage();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute("content") ?? null;
    meta?.setAttribute("content", NAV_FOOTER_BG);
    return () => {
      if (previous !== null) meta?.setAttribute("content", previous);
      else meta?.setAttribute("content", NAV_FOOTER_BG);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({ title: "Missing fields", description: "Please enter your email address", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      setSubmitted(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not send reset email";
      toast({ title: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="vendor-auth-page min-h-screen bg-[#0a0a0a]">
      <div
        className="fixed left-0 right-0 top-0 z-[9998] w-full"
        style={{ height: "env(safe-area-inset-top, 0)", backgroundColor: NAV_FOOTER_BG }}
        aria-hidden
      />
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="relative z-0 pb-20 pt-24 md:pt-20">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/user/auth");
          }}
          className={cn(
            "absolute top-[calc(4.25rem+0.5rem)] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4"
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <div className="container mx-auto px-4 pt-6 md:pt-1">
          <div className="mx-auto max-w-6xl space-y-6 md:space-y-7">
            <div className="flex flex-col gap-2 md:gap-3">
              <div className={cn("hidden w-full md:flex", dir === "rtl" ? "justify-end" : "justify-start")}>
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) navigate(-1);
                    else navigate("/user/auth");
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>

              <div className="mx-auto w-full max-w-[480px]">
                <div className="text-center mb-8 max-md:mt-6">
                  <h1 className="text-2xl font-heading text-white mb-2">Reset your password</h1>
                  <p className="text-zinc-500 font-light text-[15px]">
                    {submitted
                      ? "Check your inbox for the reset link"
                      : "Enter the email tied to your account and we'll send you a reset link"}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 sm:p-8">
                  {submitted ? (
                    <div className="space-y-5 text-center">
                      <CheckCircle className="mx-auto h-14 w-14 text-primary" strokeWidth={1.5} />
                      <div>
                        <p className="font-heading text-xl text-white">Check your email</p>
                        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-zinc-400 font-light">
                          We sent a password reset link to{" "}
                          <span className="text-white">{email}</span>. The link expires in 30 minutes.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="vendor-auth-form-btn-glow--start w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11"
                        onClick={() => navigate("/user/auth")}
                      >
                        Back to login
                      </Button>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          setEmail("");
                        }}
                        className="text-xs text-zinc-500 hover:text-zinc-300 font-light"
                      >
                        Didn't get the email? Try again
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className={cn("text-left", dir === "ar" && "text-right")}>
                        <Label className="text-zinc-400 font-light text-[13px]">Email address</Label>
                        <div className="relative mt-1">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                          <Input
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="your@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 focus:border-primary/50 pl-10"
                            required
                          />
                        </div>
                      </div>

                      <Button
                        type="submit"
                        variant="ghost"
                        className="vendor-auth-form-btn-glow--start w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11 mt-2"
                        disabled={loading}
                      >
                        {loading ? "Sending…" : "Send reset link"}
                      </Button>

                      <p className="text-xs text-zinc-600 text-center mt-4 font-light">
                        Remembered your password?{" "}
                        <Link to="/user/auth" className="text-zinc-300 hover:text-white">
                          Sign in
                        </Link>
                      </p>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer organizerLinkLight />
    </div>
  );
}
