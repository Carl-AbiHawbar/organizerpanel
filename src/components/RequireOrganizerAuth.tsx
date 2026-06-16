import { useEffect, useState, type ReactNode } from "react";
import {
  getOrganizerToken,
  ORGANIZER_SESSION_STARTED_EVENT,
  ORGANIZER_SESSION_EXPIRED_EVENT,
} from "@/services/api";
import {
  buildOrganizerAuthUrl,
  consumeSessionFromUrl,
  redirectToOrganizerAuth,
} from "@/lib/organizerAuth";

/**
 * Gate for the whole organizer panel. When there is no session it sends the
 * browser to the EXTERNAL sign-in page (a separate origin); after signing in,
 * that page redirects back with the session token in the URL, which we adopt.
 *
 * A redirect guard (in `lib/organizerAuth`) keeps a misconfigured handoff from
 * trapping the user in an endless loop — if we can't establish a session we fall
 * back to a manual "Go to sign in" link instead of bouncing forever.
 */
export function RequireOrganizerAuth({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(() => Boolean(getOrganizerToken()));
  // Optimistic: the no-session path almost always ends in a redirect. The effect
  // flips this to false only if the loop guard blocks the redirect.
  const [redirecting, setRedirecting] = useState(true);

  useEffect(() => {
    const sync = () => setAuthed(Boolean(getOrganizerToken()));
    window.addEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
    window.addEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
      window.removeEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (authed) return;
    // Maybe the sign-in page just handed us a token in the URL.
    if (consumeSessionFromUrl()) {
      setAuthed(true);
      return;
    }
    // Otherwise bounce to the external sign-in page (unless the loop guard blocks).
    setRedirecting(redirectToOrganizerAuth(window.location.href));
  }, [authed]);

  if (authed) return <>{children}</>;

  return (
    <div className="relative min-h-screen vendor-organizer-console flex items-center justify-center px-6 text-center">
      <div className="vendor-console-glow" aria-hidden />
      <div className="relative z-10">
        <p className="text-sm text-[#F6F6D6]/70">
          {redirecting ? "Redirecting to sign in…" : "Your session has ended."}
        </p>
        {!redirecting && (
          <a
            href={buildOrganizerAuthUrl(window.location.href)}
            className="mt-3 inline-block text-sm text-[#F6F6D6] underline underline-offset-4"
          >
            Go to sign in
          </a>
        )}
      </div>
    </div>
  );
}
