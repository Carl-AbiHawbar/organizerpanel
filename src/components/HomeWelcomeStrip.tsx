import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

export function HomeWelcomeStrip() {
  return (
    <section className="relative z-[1] px-3 sm:px-6 -mt-2 sm:-mt-4 pb-8 sm:pb-10" aria-label="Welcome">
      <div className="mx-auto max-w-[1400px]">
        <div className="rounded-2xl border border-white/[0.12] bg-gradient-to-br from-white/[0.09] to-white/[0.03] px-5 py-6 sm:px-10 sm:py-8 text-center shadow-[0_20px_60px_-30px_rgba(0,0,0,0.5)] backdrop-blur-md">
          <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
          </div>
          <p
            className="mx-auto max-w-2xl text-[15px] sm:text-base leading-relaxed text-white/88 font-light tracking-wide"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            Your next live moment is closer than you think — discover lineups, grab tickets, and share the night with
            friends.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="rounded-full px-7 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25">
              <Link to="/events">Browse events</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full px-7 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <Link to="/how-it-works">How it works</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
