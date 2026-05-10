import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {
  clearBuyerSession,
  getBuyerToken,
  getBuyerSessionExpiresAt,
  isBuyerSessionExpired,
  BUYER_SESSION_EXPIRED_EVENT,
} from "@/services/api";

const POLL_MS = 15_000;

const BUYER_PROTECTED_PREFIXES = ["/profile", "/my-tickets", "/notifications"];

function isOnBuyerProtectedRoute(path: string) {
  return BUYER_PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

export function BuyerSessionSync() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const expireNow = useCallback(() => {
    if (!getBuyerToken()) return;
    clearBuyerSession();
    toast({
      title: "Session ended",
      description: "Your session has expired. Refresh the page or sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(BUYER_SESSION_EXPIRED_EVENT));
    if (isOnBuyerProtectedRoute(location.pathname)) {
      navigate("/user/auth", { replace: true });
    }
  }, [navigate, location.pathname, toast]);

  useLayoutEffect(() => {
    if (!getBuyerToken() || !isBuyerSessionExpired()) return;
    clearBuyerSession();
    toast({
      title: "Session ended",
      description: "Your session had expired. Sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(BUYER_SESSION_EXPIRED_EVENT));
    const path = window.location.pathname;
    if (isOnBuyerProtectedRoute(path)) {
      navigate("/user/auth", { replace: true });
    }
  }, [navigate, toast]);

  useEffect(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const token = getBuyerToken();
    const exp = getBuyerSessionExpiresAt();
    if (!token || !exp) return;
    if (isBuyerSessionExpired()) {
      expireNow();
      return;
    }
    const ms = new Date(exp).getTime() - Date.now();
    if (ms <= 0) {
      expireNow();
      return;
    }
    timeoutRef.current = window.setTimeout(() => expireNow(), ms);
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [location.pathname, expireNow]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (getBuyerToken() && isBuyerSessionExpired()) expireNow();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [expireNow]);

  return null;
}
