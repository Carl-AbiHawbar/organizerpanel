import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {
  clearOrganizerSession,
  getOrganizerToken,
  getSessionExpiresAt,
  isSessionExpired,
  ORGANIZER_SESSION_EXPIRED_EVENT,
} from "@/services/api";
import { isOrganizerDemoSessionActive, isOrganizerDemoSessionToken } from "@/config/organizerDemo";

const POLL_MS = 15_000;

export function OrganizerSessionSync() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoActive = isOrganizerDemoSessionActive();

  const expireNow = useCallback(() => {
    if (demoActive || isOrganizerDemoSessionActive()) return;
    const token = getOrganizerToken();
    if (!token || isOrganizerDemoSessionToken(token)) return;
    clearOrganizerSession();
    toast({
      title: "Session ended",
      description: "Your session has expired. Refresh the page or sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(ORGANIZER_SESSION_EXPIRED_EVENT));
    if (location.pathname.startsWith("/vendor") && location.pathname !== "/vendor/auth") {
      navigate("/vendor/auth", { replace: true });
    }
  }, [demoActive, navigate, location.pathname, toast]);

  useLayoutEffect(() => {
    if (demoActive || isOrganizerDemoSessionActive()) return;
    const token = getOrganizerToken();
    if (!token || isOrganizerDemoSessionToken(token) || !isSessionExpired()) return;
    clearOrganizerSession();
    toast({
      title: "Session ended",
      description: "Your session had expired. Sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(ORGANIZER_SESSION_EXPIRED_EVENT));
    const path = window.location.pathname;
    if (path.startsWith("/vendor") && path !== "/vendor/auth") {
      navigate("/vendor/auth", { replace: true });
    }
  }, [demoActive, navigate, toast]);

  useEffect(() => {
    if (demoActive || isOrganizerDemoSessionActive()) return;
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const token = getOrganizerToken();
    const exp = getSessionExpiresAt();
    if (!token || !exp) return;
    if (isSessionExpired()) {
      expireNow();
      return;
    }
    const ms = new Date(exp).getTime() - Date.now();
    if (ms <= 0) {
      expireNow();
      return;
    }
    timeoutRef.current = window.setTimeout(() => expireNow(), Math.min(ms, 2_147_483_647));
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [demoActive, location.pathname, expireNow]);

  useEffect(() => {
    if (demoActive || isOrganizerDemoSessionActive()) return;
    const id = window.setInterval(() => {
      if (getOrganizerToken() && isSessionExpired()) expireNow();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [demoActive, expireNow]);

  return null;
}
