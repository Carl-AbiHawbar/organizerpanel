import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { establishOrganizerSession, getOrganizerToken } from "@/services/api";
import {
  ORGANIZER_DEMO_EMAIL,
  ORGANIZER_DEMO_PASSWORD,
  ORGANIZER_DEMO_SESSION_TOKEN,
  ORGANIZER_HOME_PATH,
  verifyOrganizerCredentials,
} from "@/config/organizerDemo";
import { ORG_DISPLAY, ORG_EMBLEM } from "@/lib/organizerBrand";

type NavState = { from?: string } | null;

const FIELD_CLASS =
  "h-11 rounded-lg border-[#F6F6D6]/15 bg-[#0E0E08] text-[#F6F6D6] placeholder:text-[#F6F6D6]/35 " +
  "focus-visible:ring-[#AA2C1F]/50 focus-visible:border-[#AA2C1F]/50";

/**
 * Sign-in page for the gated organizer panel (route: /organizer/auth).
 * Frontend demo gate — validates the single configured credential, then opens a
 * session and lands in the control room. Swap to the real /auth/login for prod.
 */
export default function OrganizerAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as NavState)?.from || ORGANIZER_HOME_PATH;

  const [email, setEmail] = useState(ORGANIZER_DEMO_EMAIL);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in → straight to the panel (or back to where they were headed).
  if (getOrganizerToken()) return <Navigate to={from} replace />;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!verifyOrganizerCredentials(email, password)) {
      setError("Invalid email or password.");
      return;
    }
    setBusy(true);
    establishOrganizerSession({
      token: ORGANIZER_DEMO_SESSION_TOKEN,
      email: ORGANIZER_DEMO_EMAIL,
      expiresAt: "2099-12-31T23:59:59.000Z",
      userId: "demo-user",
      orgId: "demo-org",
      displayName: "Demo Organizer",
      isRoot: true,
    });
    navigate(from, { replace: true });
  };

  return (
    <div className="relative min-h-screen vendor-organizer-console flex items-center justify-center px-4 py-10">
      <div className="vendor-console-glow" aria-hidden />

      <div className="relative z-10 w-full max-w-[420px]">
        <div className="flex flex-col items-center text-center mb-8">
          <img src={ORG_EMBLEM} alt="" className="h-14 w-auto mb-5 opacity-95" />
          <h1
            className="text-[#F6F6D6] text-2xl font-semibold tracking-tight"
            style={{ fontFamily: ORG_DISPLAY }}
          >
            Organizer sign in
          </h1>
          <p className="mt-2 text-sm text-[#F6F6D6]/55">
            Sign in to enter your control room.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#F6F6D6]/10 bg-[#0A0A06]/80 backdrop-blur-sm p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
        >
          <label className="block mb-4">
            <span className="block text-xs font-medium uppercase tracking-wide text-[#F6F6D6]/55 mb-1.5">
              Email
            </span>
            <Input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={FIELD_CLASS}
              required
            />
          </label>

          <label className="block mb-2">
            <span className="block text-xs font-medium uppercase tracking-wide text-[#F6F6D6]/55 mb-1.5">
              Password
            </span>
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={FIELD_CLASS}
              autoFocus
              required
            />
          </label>

          {error && (
            <p className="mt-2 text-sm text-[#E5876F]" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" disabled={busy} className="w-full mt-5 h-11">
            <LogIn className="h-4 w-4" />
            {busy ? "Signing in…" : "Sign in"}
          </Button>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-[#F6F6D6]/35">
            Demo access — <span className="text-[#F6F6D6]/55">{ORGANIZER_DEMO_EMAIL}</span>
            {" / "}
            <span className="text-[#F6F6D6]/55">{ORGANIZER_DEMO_PASSWORD}</span>
          </p>
        </form>
      </div>
    </div>
  );
}
