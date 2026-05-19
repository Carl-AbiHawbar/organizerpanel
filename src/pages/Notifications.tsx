import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Bell,
  BellOff,
  Calendar,
  Ticket,
  Megaphone,
  Music2,
  Tag,
  Shield,
  CheckCheck,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { getBuyerToken, isBuyerSessionExpired } from "@/services/api";

const NAV_FOOTER_BG = "#232323";

type NotificationCategory = "event" | "order" | "organizer" | "artist" | "promo" | "account";

interface BuyerNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  /** ISO timestamp */
  createdAt: string;
  read: boolean;
  /** Optional CTA route shown as "View" link */
  href?: string;
}

const CATEGORY_META: Record<
  NotificationCategory,
  { icon: LucideIcon; tone: string; label: string }
> = {
  event: { icon: Calendar, tone: "text-primary bg-primary/10", label: "Event" },
  order: { icon: Ticket, tone: "text-emerald-300 bg-emerald-500/10", label: "Order" },
  organizer: { icon: Megaphone, tone: "text-amber-300 bg-amber-500/10", label: "Organizer" },
  artist: { icon: Music2, tone: "text-fuchsia-300 bg-fuchsia-500/10", label: "Artist" },
  promo: { icon: Tag, tone: "text-sky-300 bg-sky-500/10", label: "Offer" },
  account: { icon: Shield, tone: "text-zinc-300 bg-white/10", label: "Account" },
};

const MOCK_NOTIFICATIONS: BuyerNotification[] = [
  {
    id: "n-1",
    category: "event",
    title: "Anyma — ÆDEN Beirut is in 3 days",
    body: "Doors open 9:00 PM at the Forum. Tap to view your tickets.",
    createdAt: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
    read: false,
    href: "/my-tickets",
  },
  {
    id: "n-2",
    category: "order",
    title: "Order confirmed — Summer Music Festival 2025",
    body: "We've sent your tickets to your email. They're also waiting in My Tickets.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    read: false,
    href: "/my-tickets",
  },
  {
    id: "n-3",
    category: "organizer",
    title: "Rotana Live just announced a new show",
    body: "Amr Diab — Beirut, August 1. Early access pricing for followers ends Sunday.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    read: true,
    href: "/events",
  },
  {
    id: "n-4",
    category: "artist",
    title: "Peggy Gou added a new tour date",
    body: "She's hitting Beirut this fall. Tap to see the lineup.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    read: true,
    href: "/artists",
  },
  {
    id: "n-5",
    category: "promo",
    title: "10% off festival tickets this weekend",
    body: "Use code SUMMER10 at checkout on any festival listing.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
    read: true,
    href: "/festivals",
  },
  {
    id: "n-6",
    category: "account",
    title: "New sign-in to your account",
    body: "We noticed a sign-in from a new device. If this wasn't you, change your password.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
    read: true,
    href: "/profile",
  },
];

type Filter = "all" | "unread" | "events" | "account";

function matchesFilter(filter: Filter, n: BuyerNotification): boolean {
  if (filter === "all") return true;
  if (filter === "unread") return !n.read;
  if (filter === "events") return n.category === "event" || n.category === "order";
  return n.category === "account" || n.category === "promo";
}

function formatRelative(iso: string): string {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

function NotificationRow({
  notification,
  onMarkRead,
  onDismiss,
}: {
  notification: BuyerNotification;
  onMarkRead: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  const { icon: Icon, tone, label } = CATEGORY_META[notification.category];
  const relative = useMemo(() => formatRelative(notification.createdAt), [notification.createdAt]);

  return (
    <div
      className={cn(
        "group relative flex gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 transition-colors",
        !notification.read && "bg-white/[0.05] border-white/15",
      )}
    >
      {!notification.read && (
        <span
          className="absolute left-2 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]"
          aria-hidden
        />
      )}

      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone)}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p
            className={cn(
              "font-heading text-[15px] leading-snug text-white",
              !notification.read && "font-bold",
            )}
          >
            {notification.title}
          </p>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            {label}
          </span>
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-400 font-light">
          {notification.body}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-mono uppercase tracking-wide text-zinc-500">
            {relative}
          </span>
          {notification.href && (
            <Link
              to={notification.href}
              onClick={() => onMarkRead(notification.id)}
              className="text-[12px] font-medium text-primary hover:text-primary/80"
            >
              View
            </Link>
          )}
          {!notification.read && (
            <button
              type="button"
              onClick={() => onMarkRead(notification.id)}
              className="text-[12px] font-medium text-zinc-300 hover:text-white"
            >
              Mark as read
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(notification.id)}
            className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 hover:text-zinc-200"
            aria-label="Dismiss notification"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center">
      <BellOff className="mx-auto mb-3 h-8 w-8 text-zinc-500" strokeWidth={1.5} />
      <p className="text-sm text-zinc-400 font-light">{message}</p>
      <Link
        to="/events"
        className="mt-4 inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
      >
        Browse events
      </Link>
    </div>
  );
}

export default function Notifications() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<BuyerNotification[]>(MOCK_NOTIFICATIONS);

  useEffect(() => {
    const token = getBuyerToken();
    if (!token || isBuyerSessionExpired()) {
      navigate("/user/auth", { replace: true });
    }
  }, [navigate]);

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

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = (id: string) =>
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));

  const dismiss = (id: string) => setNotifications((list) => list.filter((n) => n.id !== id));

  const markAllRead = () => {
    if (unreadCount === 0) return;
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    toast({ title: "All notifications marked as read" });
  };

  const renderList = (filter: Filter) => {
    const filtered = notifications.filter((n) => matchesFilter(filter, n));
    if (filtered.length === 0) {
      const message =
        filter === "unread"
          ? "You're all caught up. No unread notifications."
          : "Nothing here yet. We'll let you know when something happens.";
      return <EmptyState message={message} />;
    }
    return (
      <div className="space-y-3">
        {filtered.map((n) => (
          <NotificationRow
            key={n.id}
            notification={n}
            onMarkRead={markRead}
            onDismiss={dismiss}
          />
        ))}
      </div>
    );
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
        <div className="container mx-auto px-4 pt-6 md:pt-1">
          <div className="mx-auto w-full max-w-4xl space-y-6 md:space-y-7">
            <div className="glass-card rounded-xl p-6 flex items-start gap-4">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Bell className="h-6 w-6" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground ring-2 ring-[#0a0a0a]">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-heading text-white truncate">Notifications</h1>
                <p className="text-zinc-500 font-light text-[14px] mt-0.5">
                  {unreadCount > 0
                    ? `You have ${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}.`
                    : "You're all caught up."}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={markAllRead}
                disabled={unreadCount === 0}
                className="bg-white/5 border-white/10 text-white hover:bg-white/10 disabled:opacity-50"
              >
                <CheckCheck className="mr-2 h-4 w-4" />
                Mark all read
              </Button>
            </div>

            <Tabs defaultValue="all" className="w-full">
              <TabsList className="bg-white/5 border border-white/10 w-full justify-start overflow-x-auto h-auto p-1 flex-wrap gap-1">
                <TabsTrigger
                  value="all"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  All
                </TabsTrigger>
                <TabsTrigger
                  value="unread"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Unread
                  {unreadCount > 0 && (
                    <span className="ml-2 inline-flex items-center justify-center rounded-full bg-primary/20 px-1.5 text-[10px] font-bold text-primary">
                      {unreadCount}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="events"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Events
                </TabsTrigger>
                <TabsTrigger
                  value="account"
                  className="text-zinc-300 data-[state=active]:bg-white/10 data-[state=active]:text-white"
                >
                  Account
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all" className="mt-6">
                {renderList("all")}
              </TabsContent>
              <TabsContent value="unread" className="mt-6">
                {renderList("unread")}
              </TabsContent>
              <TabsContent value="events" className="mt-6">
                {renderList("events")}
              </TabsContent>
              <TabsContent value="account" className="mt-6">
                {renderList("account")}
              </TabsContent>
            </Tabs>

            <div className="glass-card rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-sm text-white">Notification preferences</p>
                <p className="text-xs text-zinc-500 font-light mt-0.5">
                  Choose what you want to hear about and how often.
                </p>
              </div>
              <Link
                to="/profile"
                className="shrink-0 inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
              >
                Manage
              </Link>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
