import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, CheckCheck, BellOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  PageHeader,
  EmptyState,
  ErrorState,
  RefreshControl,
} from "@/components/vendor/VendorKit";
import {
  fetchOrganizerNotifications,
  markOrganizerNotificationsRead,
  NOTIF_CHANGED_EVENT,
  type OrganizerNotification,
} from "@/services/organizerApi";
import { useLanguage } from "@/contexts/LanguageContext";
import { fmtTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "all" | "unread";

/** One feed row — mirrors the buyer Notifications row pattern (Elio). */
function NotificationRow({
  n,
  onMarkRead,
  onOpen,
}: {
  n: OrganizerNotification;
  onMarkRead: (id: string) => void;
  onOpen: (n: OrganizerNotification) => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={cn(
        // Ink-tinted surface (flips cleanly: subtle light card on black, subtle
        // dark card on cream) — a black/opacity fill would vanish on the light theme.
        "group relative flex gap-4 rounded-xl border border-tzc-e8e8c4/10 bg-tzc-f6f6d6/[0.02] p-4 transition-colors hover:border-tzc-e8e8c4/20",
        !n.read && "bg-tzc-f6f6d6/[0.05] border-tzc-e8e8c4/15",
      )}
    >
      {!n.read && (
        <span
          className="absolute left-2 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-tzc-f6f6d6 shadow-[0_0_8px_rgba(246,246,214,0.8)]"
          aria-hidden
        />
      )}
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tzc-f6f6d6/10 text-tzc-f6f6d6">
        <Bell className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-heading text-[15px] leading-snug text-tzc-f6f6d6", !n.read && "font-bold")}>
          {n.title}
        </p>
        {n.body ? (
          <p className="mt-1 text-[13px] leading-relaxed text-tzc-9c9c78 font-light">{n.body}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-mono uppercase tracking-wide text-tzc-6e6e54">
            {fmtTimeAgo(n.createdAt)}
          </span>
          {n.link ? (
            <button
              type="button"
              onClick={() => onOpen(n)}
              className="text-[12px] font-medium text-tzc-f6f6d6 hover:text-tzc-e9e9c4"
            >
              {t("notif.view")}
            </button>
          ) : null}
          {!n.read && (
            <button
              type="button"
              onClick={() => onMarkRead(n.id)}
              className="text-[12px] font-medium text-tzc-c9c9a4 hover:text-tzc-f6f6d6"
            >
              {t("notif.markAsRead")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VendorNotifications() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<OrganizerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const feed = await fetchOrganizerNotifications();
      setNotifications(feed.notifications);
      setLastUpdated(new Date());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("notif.loading"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const markRead = (id: string) => {
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    // Nudge the header bell badge to refresh its unread count without waiting for its poll.
    window.dispatchEvent(new Event(NOTIF_CHANGED_EVENT));
    markOrganizerNotificationsRead([id]).catch(() => {
      /* optimistic — non-fatal if the persist fails */
    });
  };

  const markAllRead = () => {
    if (unreadCount === 0) return;
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    window.dispatchEvent(new Event(NOTIF_CHANGED_EVENT));
    markOrganizerNotificationsRead().catch(() => {
      /* optimistic */
    });
    toast({ title: t("notif.toastAllRead") });
  };

  const openNotification = (n: OrganizerNotification) => {
    if (!n.read) markRead(n.id);
    if (n.link) {
      // Internal panel links navigate in-app; absolute URLs open as-is.
      if (n.link.startsWith("/")) navigate(n.link);
      else window.open(n.link, "_blank", "noopener,noreferrer");
    }
  };

  const renderList = (filter: Filter) => {
    if (loading) {
      return <p className="px-1 py-8 text-center text-sm text-tzc-6e6e54">{t("notif.loading")}</p>;
    }
    if (error) return <ErrorState message={error} onRetry={() => void load()} />;
    const filtered = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;
    if (filtered.length === 0) {
      return (
        <EmptyState
          icon={BellOff}
          title={filter === "unread" ? t("notif.emptyUnread") : t("notif.empty")}
        />
      );
    }
    return (
      <div className="space-y-3">
        {filtered.map((n) => (
          <NotificationRow key={n.id} n={n} onMarkRead={markRead} onOpen={openNotification} />
        ))}
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title={t("notif.title")}
        subtitle={unreadCount > 0 ? t("notif.unreadCount", { n: unreadCount }) : t("notif.allCaughtUp")}
        actions={
          <>
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              lastUpdated={lastUpdated}
            />
            <Button
              type="button"
              variant="outline"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="h-11 sm:h-10 disabled:opacity-50"
            >
              <CheckCheck className="mr-2 h-4 w-4" />
              {t("notif.markAllRead")}
            </Button>
          </>
        }
      />

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex h-11 sm:h-10 bg-tzc-f6f6d6/5 border border-tzc-f6f6d6/8">
          <TabsTrigger value="all" className="data-[state=active]:bg-tzc-f6f6d6/10 data-[state=active]:text-tzc-f6f6d6 text-zinc-500">
            {t("notif.tabAll")}
          </TabsTrigger>
          <TabsTrigger value="unread" className="data-[state=active]:bg-tzc-f6f6d6/10 data-[state=active]:text-tzc-f6f6d6 text-zinc-500">
            {t("notif.tabUnread")}
            {unreadCount > 0 && (
              <span className="ml-2 inline-flex items-center justify-center rounded-full bg-tzc-f6f6d6/20 px-1.5 text-[10px] font-bold text-tzc-f6f6d6">
                {unreadCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          {renderList("all")}
        </TabsContent>
        <TabsContent value="unread" className="mt-4">
          {renderList("unread")}
        </TabsContent>
      </Tabs>
    </div>
  );
}
