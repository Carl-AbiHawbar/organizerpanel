import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, ChevronRight, CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

const NAV_FOOTER_BG = "#232323";

type VerifyState = "loading" | "verified" | "error";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { dir } = useLanguage();
  const token = searchParams.get("token");
  const [state, setState] = useState<VerifyState>("loading");
  const [resending, setResending] = useState(false);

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        if (!cancelled) setState("error");
        return;
      }
      try {
        await new Promise((resolve) => setTimeout(resolve, 700));
        if (!cancelled) setState("verified");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async () => {
    setResending(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      toast({ title: "Verification email sent", description: "Check your inbox for the new link." });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not send verification email";
      toast({ title: message, variant: "destructive" });
    } finally {
      setResending(false);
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
            else navigate("/");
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
                    else navigate("/");
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>

              <div className="mx-auto w-full max-w-[480px]">
                <div className="text-center mb-8 max-md:mt-6">
                  <h1 className="text-2xl font-heading text-white mb-2">Verify your email</h1>
                  <p className="text-zinc-500 font-light text-[15px]">
                    {state === "loading" && "Confirming your email address…"}
                    {state === "verified" && "Your email is now verified"}
                    {state === "error" && "We couldn't verify this link"}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 sm:p-8">
                  {state === "loading" && (
                    <div className="space-y-5 text-center">
                      <div className="w-16 h-16 mx-auto relative">
                        <div className="absolute inset-0 rounded-full border-2 border-primary/30" />
                        <div className="absolute inset-0 rounded-full border-t-2 border-primary animate-spin" />
                      </div>
                      <p className="text-zinc-400 text-[14px] font-light">
                        Hold tight while we verify your token.
                      </p>
                    </div>
                  )}

                  {state === "verified" && (
                    <div className="space-y-5 text-center">
                      <CheckCircle className="mx-auto h-14 w-14 text-primary" strokeWidth={1.5} />
                      <div>
                        <p className="font-heading text-xl text-white">Email verified</p>
                        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-zinc-400 font-light">
                          You're all set. You can now access your tickets, follow organizers, and check out faster.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="vendor-auth-form-btn-glow--start w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11"
                        onClick={() => navigate("/profile")}
                      >
                        Go to my account
                      </Button>
                    </div>
                  )}

                  {state === "error" && (
                    <div className="space-y-5 text-center">
                      <XCircle className="mx-auto h-14 w-14 text-destructive" strokeWidth={1.5} />
                      <div>
                        <p className="font-heading text-xl text-white">Link is invalid or expired</p>
                        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-zinc-400 font-light">
                          The verification link may have expired or already been used. Request a new one and we'll send a fresh link to your inbox.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="vendor-auth-form-btn-glow--end w-full border-0 text-white shadow-none hover:!bg-transparent hover:!text-white h-11"
                        onClick={handleResend}
                        disabled={resending}
                      >
                        {resending ? "Sending…" : "Resend verification"}
                      </Button>
                    </div>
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
