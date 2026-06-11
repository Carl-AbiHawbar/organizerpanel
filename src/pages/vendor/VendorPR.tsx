import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Copy, Trash2, Link2, MoreHorizontal, Power, Minus, Mail, MessageCircle, Download,
  Ticket, ChevronRight, ChevronLeft, PackageOpen, BadgeDollarSign, Armchair, UserPlus,
  Users, Loader2, Wallet, TrendingUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { TagInput, TagChips } from "@/components/vendor/TagInput";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import {
  PageHeader, StatCard, StatStrip, FilterChips, SearchInput, SortMenu, EmptyState, ErrorState,
  RefreshControl, DetailSheet, DetailRow, Bar, CollapsibleSection, CopyButton, StatusBadge,
} from "@/components/vendor/VendorKit";
import { useOrganizerData, useSoftData } from "@/hooks/useOrganizerData";
import { fmtMoney, fmtNumber, fmtDate, fmtTimeAgo } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import {
  fetchPrAccounts,
  createPrAccount,
  patchPrAccount,
  deletePrAccount,
  fetchPrLinks,
  createPrLink,
  patchPrLink,
  deletePrLink,
  fetchPrAllocations,
  createPrAllocations,
  patchPrAllocation,
  deletePrAllocation,
  fetchOrganizerEvents,
  fetchOrganizerEvent,
  type PrAccount,
  type PrLink,
  type PrAllocation,
  type EventTicketTypeStat,
} from "@/services/organizerApi";

type EventLite = { id: string; title: string; status: string; ticketingMode: string };
type EventTypes = { loading: boolean; types: EventTicketTypeStat[] };
type DraftLine = { qty: number; seats: string };

const sameTags = (a: string[], b: string[]) =>
  a.length === b.length && a.every((t, i) => t === b[i]);

function SkeletonRows({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="h-16 rounded-xl bg-[#F6F6D6]/5 animate-pulse" aria-hidden />
      ))}
    </div>
  );
}

export default function VendorPR() {
  const { toast } = useToast();
  const { can } = useOrganizer();
  const canEdit = can("pr", "edit");

  const errDesc = (e: unknown) => (e instanceof Error ? e.message : undefined);

  /* ── Data (kit lifecycle: skeleton on first load, dim on refetch) ──── */
  const accountsState = useOrganizerData(() => fetchPrAccounts(), []);
  const linksState = useOrganizerData(() => fetchPrLinks(), []);
  const allocationsState = useOrganizerData(() => fetchPrAllocations(), []);
  // Events power the wizard + create-link dialog — secondary, soft-fail.
  const eventsState = useSoftData(() => fetchOrganizerEvents(), []);

  const accounts = useMemo(() => accountsState.data ?? [], [accountsState.data]);
  const links = useMemo(() => linksState.data ?? [], [linksState.data]);
  const allocations = useMemo(() => allocationsState.data ?? [], [allocationsState.data]);
  const events: EventLite[] = useMemo(
    () =>
      (eventsState.data ?? []).map((e) => ({
        id: e.id,
        title: e.title,
        status: e.status,
        ticketingMode: e.ticketingMode,
      })),
    [eventsState.data]
  );

  const reloadAll = useCallback(
    () => Promise.all([accountsState.refresh(), linksState.refresh(), allocationsState.refresh()]),
    // refresh fns are stable (useCallback([])).
    [accountsState.refresh, linksState.refresh, allocationsState.refresh] // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ── Tabs + per-tab search/filter state ────────────────────────────── */
  const [tab, setTab] = useState("allocations");

  // Allocations tab
  const [allocSearch, setAllocSearch] = useState("");
  const [allocEvent, setAllocEvent] = useState("all");
  const [allocAccount, setAllocAccount] = useState("all");
  const [allocStatus, setAllocStatus] = useState("all");
  const [allocSort, setAllocSort] = useState("newest");

  // People tab
  const [peopleSearch, setPeopleSearch] = useState("");
  const [peopleStatus, setPeopleStatus] = useState("all");

  // Links tab
  const [linkSearch, setLinkSearch] = useState("");
  const [linkStatus, setLinkStatus] = useState("all");

  /* ── Dialog / sheet state ──────────────────────────────────────────── */

  // Create account dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newTags, setNewTags] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  // Create link dialog
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkEventId, setLinkEventId] = useState("none");
  const [linkAccountId, setLinkAccountId] = useState("none");
  const [linkCommission, setLinkCommission] = useState("");
  const [linkQuota, setLinkQuota] = useState("");
  const [linkExpiry, setLinkExpiry] = useState("");
  const [linkTags, setLinkTags] = useState<string[]>([]);
  const [creatingLink, setCreatingLink] = useState(false);

  // Row actions
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrAccount | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteLinkTarget, setDeleteLinkTarget] = useState<PrLink | null>(null);
  const [deletingLink, setDeletingLink] = useState(false);
  const [linkTogglingId, setLinkTogglingId] = useState<string | null>(null);

  // Allocation row actions
  const [soldTarget, setSoldTarget] = useState<PrAllocation | null>(null);
  const [soldValueInput, setSoldValueInput] = useState("");
  const [soldBusy, setSoldBusy] = useState(false);
  const [deleteAllocTarget, setDeleteAllocTarget] = useState<PrAllocation | null>(null);
  const [deletingAlloc, setDeletingAlloc] = useState(false);
  const [closeAllocTarget, setCloseAllocTarget] = useState<PrAllocation | null>(null);
  const [closingAlloc, setClosingAlloc] = useState(false);
  const [allocBusyId, setAllocBusyId] = useState<string | null>(null);

  // PR person drilldown sheet
  const [accountSheetId, setAccountSheetId] = useState<string | null>(null);
  const [sheetTags, setSheetTags] = useState<string[]>([]);
  const [savingTags, setSavingTags] = useState(false);

  // Link drilldown / edit sheet
  const [linkSheetId, setLinkSheetId] = useState<string | null>(null);
  const [linkSheetTags, setLinkSheetTags] = useState<string[]>([]);
  const [savingLinkTags, setSavingLinkTags] = useState(false);

  /* ── Allocation wizard ─────────────────────────────────────────────── */
  const [wizOpen, setWizOpen] = useState(false);
  const [wizStep, setWizStep] = useState(0);
  const [wizAccountId, setWizAccountId] = useState("new");
  const [wizNewName, setWizNewName] = useState("");
  const [wizEventIds, setWizEventIds] = useState<string[]>([]);
  const [wizDraft, setWizDraft] = useState<Record<string, Record<string, DraftLine>>>({});
  const [wizCommission, setWizCommission] = useState("10");
  const [wizExpiry, setWizExpiry] = useState("");
  const [wizCreateLinks, setWizCreateLinks] = useState(true);
  const [wizBusy, setWizBusy] = useState(false);
  const [eventTypes, setEventTypes] = useState<Record<string, EventTypes>>({});

  // Lazy-load per-event ticket types (with live availability) the first time an event is picked.
  const ensureEventTypes = useCallback(
    (eventId: string) => {
      if (eventTypes[eventId]) return;
      setEventTypes((m) => ({ ...m, [eventId]: { loading: true, types: [] } }));
      fetchOrganizerEvent(eventId)
        .then((ev) => {
          setEventTypes((m) => ({ ...m, [eventId]: { loading: false, types: ev.ticketTypes || [] } }));
        })
        .catch((e: unknown) => {
          setEventTypes((m) => ({ ...m, [eventId]: { loading: false, types: [] } }));
          toast({ title: "Could not load ticket types", description: errDesc(e), variant: "destructive" });
        });
    },
    [eventTypes, toast]
  );

  /* ── KPI totals ────────────────────────────────────────────────────── */
  const totals = useMemo(() => {
    const allocated = allocations.reduce((s, a) => s + a.qty, 0);
    const sold = allocations.reduce((s, a) => s + a.sold, 0);
    const owed = allocations.reduce((s, a) => s + a.commissionOwed, 0);
    const soldValue = allocations.reduce((s, a) => s + a.soldValue, 0);
    return { allocated, sold, owed, soldValue };
  }, [allocations]);

  /* ── Allocations: filter / sort / group ────────────────────────────── */
  const allocEventOptions = useMemo(() => {
    const m = new Map<string, string>();
    allocations.forEach((a) => m.set(a.eventId, a.eventTitle));
    return [...m.entries()].map(([id, title]) => ({ id, title }));
  }, [allocations]);

  const allocAccountOptions = useMemo(() => {
    const m = new Map<string, string>();
    allocations.forEach((a) => m.set(a.accountId, a.accountName));
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [allocations]);

  // Base = event/account/search applied; status chips show counts on this set.
  const allocBase = useMemo(() => {
    const q = allocSearch.trim().toLowerCase();
    return allocations.filter(
      (a) =>
        (allocEvent === "all" || a.eventId === allocEvent) &&
        (allocAccount === "all" || a.accountId === allocAccount) &&
        (!q ||
          [a.accountName, a.eventTitle, a.ticketTypeName, a.linkCode || ""].some((s) =>
            s.toLowerCase().includes(q)
          ))
    );
  }, [allocations, allocSearch, allocEvent, allocAccount]);

  const allocStatusCounts = useMemo(
    () => ({
      all: allocBase.length,
      active: allocBase.filter((a) => a.status === "active").length,
      closed: allocBase.filter((a) => a.status === "closed").length,
    }),
    [allocBase]
  );

  const allocFiltered = useMemo(() => {
    const rows = allocBase.filter((a) => allocStatus === "all" || a.status === allocStatus);
    const sorted = [...rows];
    if (allocSort === "owed") {
      sorted.sort((a, b) => b.commissionOwed - a.commissionOwed);
    } else if (allocSort === "soldpct") {
      sorted.sort((a, b) => (b.qty ? b.sold / b.qty : 0) - (a.qty ? a.sold / a.qty : 0));
    } else {
      sorted.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
    }
    return sorted;
  }, [allocBase, allocStatus, allocSort]);

  // Group by event, preserving the sort order between and within groups.
  const allocGroups = useMemo(() => {
    const map = new Map<string, { eventId: string; eventTitle: string; rows: PrAllocation[] }>();
    for (const a of allocFiltered) {
      const g = map.get(a.eventId) ?? { eventId: a.eventId, eventTitle: a.eventTitle, rows: [] };
      g.rows.push(a);
      map.set(a.eventId, g);
    }
    return [...map.values()];
  }, [allocFiltered]);

  const allocFiltersActive =
    allocSearch.trim() !== "" || allocEvent !== "all" || allocAccount !== "all" || allocStatus !== "all";

  const clearAllocFilters = () => {
    setAllocSearch("");
    setAllocEvent("all");
    setAllocAccount("all");
    setAllocStatus("all");
  };

  /* ── People: filter ────────────────────────────────────────────────── */
  const peopleBase = useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    return accounts.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [accounts, peopleSearch]);

  const peopleStatusCounts = useMemo(
    () => ({
      all: peopleBase.length,
      active: peopleBase.filter((p) => p.status === "active").length,
      inactive: peopleBase.filter((p) => p.status !== "active").length,
    }),
    [peopleBase]
  );

  const peopleFiltered = useMemo(
    () =>
      peopleBase.filter((p) =>
        peopleStatus === "all" ? true : peopleStatus === "active" ? p.status === "active" : p.status !== "active"
      ),
    [peopleBase, peopleStatus]
  );

  const peopleFiltersActive = peopleSearch.trim() !== "" || peopleStatus !== "all";

  /* ── Links: filter ─────────────────────────────────────────────────── */
  const linksBase = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return links.filter(
      (l) =>
        !q ||
        l.code.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        (l.accountName || "").toLowerCase().includes(q) ||
        (l.eventTitle || "").toLowerCase().includes(q) ||
        l.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [links, linkSearch]);

  const linkStatusCounts = useMemo(
    () => ({
      all: linksBase.length,
      active: linksBase.filter((l) => l.active).length,
      inactive: linksBase.filter((l) => !l.active).length,
    }),
    [linksBase]
  );

  const linksFiltered = useMemo(
    () =>
      linksBase.filter((l) =>
        linkStatus === "all" ? true : linkStatus === "active" ? l.active : !l.active
      ),
    [linksBase, linkStatus]
  );

  const linkFiltersActive = linkSearch.trim() !== "" || linkStatus !== "all";

  /* ── Drilldown derivations ─────────────────────────────────────────── */
  const sheetAccount = useMemo(
    () => accounts.find((a) => a.id === accountSheetId) ?? null,
    [accounts, accountSheetId]
  );
  const sheetAccountAllocs = useMemo(
    () => allocations.filter((a) => a.accountId === accountSheetId),
    [allocations, accountSheetId]
  );
  // PrLink carries accountName (no accountId) — match by name, the best the API offers.
  const sheetAccountLinks = useMemo(
    () => (sheetAccount ? links.filter((l) => l.accountName === sheetAccount.name) : []),
    [links, sheetAccount]
  );
  const sheetTagsDirty = sheetAccount ? !sameTags(sheetTags, sheetAccount.tags) : false;

  const sheetLink = useMemo(() => links.find((l) => l.id === linkSheetId) ?? null, [links, linkSheetId]);
  const linkSheetTagsDirty = sheetLink ? !sameTags(linkSheetTags, sheetLink.tags) : false;

  const openAccountSheet = (p: PrAccount) => {
    setAccountSheetId(p.id);
    setSheetTags(p.tags);
  };

  const openLinkSheet = (l: PrLink) => {
    setLinkSheetId(l.id);
    setLinkSheetTags(l.tags);
  };

  /* ── Handlers (accounts) ───────────────────────────────────────────── */

  const handleCreateAccount = async () => {
    if (!newName.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      await createPrAccount({ name: newName.trim(), email: newEmail.trim() || undefined, tags: newTags });
      toast({ title: "PR account created", description: newName.trim() });
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewTags([]);
      await accountsState.refresh();
    } catch (e) {
      toast({ title: "Could not create PR account", description: errDesc(e), variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (p: PrAccount) => {
    const next = p.status === "active" ? "inactive" : "active";
    setTogglingId(p.id);
    try {
      await patchPrAccount(p.id, { status: next });
      toast({ title: next === "active" ? "Account activated" : "Account deactivated", description: p.name });
      await accountsState.refresh();
    } catch (e) {
      toast({ title: "Could not update status", description: errDesc(e), variant: "destructive" });
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveAccountTags = async () => {
    if (!sheetAccount) return;
    setSavingTags(true);
    try {
      await patchPrAccount(sheetAccount.id, { tags: sheetTags });
      toast({ title: "Tags updated", description: sheetAccount.name });
      await accountsState.refresh();
    } catch (e) {
      toast({ title: "Could not update tags", description: errDesc(e), variant: "destructive" });
    } finally {
      setSavingTags(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePrAccount(deleteTarget.id);
      toast({ title: "PR account deleted", description: deleteTarget.name });
      setDeleteTarget(null);
      setAccountSheetId(null);
      await reloadAll();
    } catch (e) {
      toast({ title: "Could not delete PR account", description: errDesc(e), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  /* ── Handlers (links) ──────────────────────────────────────────────── */

  const handleCreateLink = async () => {
    if (!linkName.trim()) {
      toast({ title: "Link name is required", variant: "destructive" });
      return;
    }
    const commission = Number(linkCommission);
    const quota = Number(linkQuota);
    setCreatingLink(true);
    try {
      const res = await createPrLink({
        name: linkName.trim(),
        eventId: linkEventId !== "none" ? linkEventId : undefined,
        prAccountId: linkAccountId !== "none" ? linkAccountId : undefined,
        commission: linkCommission !== "" && Number.isFinite(commission) ? commission : undefined,
        quota: linkQuota !== "" && Number.isFinite(quota) ? quota : undefined,
        expiry: linkExpiry || undefined,
        tags: linkTags,
      });
      toast({ title: "PR link created", description: `Code: ${res.code}` });
      setLinkOpen(false);
      setLinkName("");
      setLinkEventId("none");
      setLinkAccountId("none");
      setLinkCommission("");
      setLinkQuota("");
      setLinkExpiry("");
      setLinkTags([]);
      await Promise.all([linksState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not create PR link", description: errDesc(e), variant: "destructive" });
    } finally {
      setCreatingLink(false);
    }
  };

  const copyText = (text: string, what = "Link") => {
    navigator.clipboard
      .writeText(text)
      .then(() => toast({ title: `${what} copied` }))
      .catch(() => toast({ title: `Could not copy ${what.toLowerCase()}`, variant: "destructive" }));
  };

  const whatsappShare = (l: PrLink) => {
    const target = l.url || `Use code ${l.code} at checkout`;
    const text = `${l.eventTitle ? `${l.eventTitle} — ` : ""}${target}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleToggleLink = async (l: PrLink) => {
    setLinkTogglingId(l.id);
    try {
      await patchPrLink(l.id, { active: !l.active });
      toast({ title: l.active ? "PR link deactivated" : "PR link activated", description: l.code });
      await linksState.refresh();
    } catch (e) {
      toast({ title: "Could not update PR link", description: errDesc(e), variant: "destructive" });
    } finally {
      setLinkTogglingId(null);
    }
  };

  const handleSaveLinkTags = async () => {
    if (!sheetLink) return;
    setSavingLinkTags(true);
    try {
      await patchPrLink(sheetLink.id, { tags: linkSheetTags });
      toast({ title: "Tags updated", description: sheetLink.code });
      await linksState.refresh();
    } catch (e) {
      toast({ title: "Could not update tags", description: errDesc(e), variant: "destructive" });
    } finally {
      setSavingLinkTags(false);
    }
  };

  const confirmDeleteLink = async () => {
    if (!deleteLinkTarget) return;
    setDeletingLink(true);
    try {
      await deletePrLink(deleteLinkTarget.id);
      toast({ title: "PR link deleted", description: deleteLinkTarget.code });
      setDeleteLinkTarget(null);
      setLinkSheetId(null);
      await Promise.all([linksState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not delete PR link", description: errDesc(e), variant: "destructive" });
    } finally {
      setDeletingLink(false);
    }
  };

  /* ── Handlers (allocations) ────────────────────────────────────────── */

  const openSoldDialog = (a: PrAllocation) => {
    setSoldTarget(a);
    setSoldValueInput(String(a.sold));
  };

  const handleRecordSold = async () => {
    if (!soldTarget) return;
    if (soldValueInput.trim() === "") {
      toast({ title: "Enter how many tickets were sold", variant: "destructive" });
      return;
    }
    const v = Math.floor(Number(soldValueInput));
    if (!Number.isFinite(v) || v < 0 || v > soldTarget.qty) {
      toast({ title: `Sold must be between 0 and ${soldTarget.qty}`, variant: "destructive" });
      return;
    }
    setSoldBusy(true);
    try {
      await patchPrAllocation(soldTarget.id, { sold: v });
      toast({ title: "Sales recorded", description: `${soldTarget.accountName} · ${v}/${soldTarget.qty} sold` });
      setSoldTarget(null);
      await Promise.all([allocationsState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not record sales", description: errDesc(e), variant: "destructive" });
    } finally {
      setSoldBusy(false);
    }
  };

  const confirmCloseAlloc = async () => {
    if (!closeAllocTarget) return;
    setClosingAlloc(true);
    try {
      await patchPrAllocation(closeAllocTarget.id, { status: "closed" });
      toast({
        title: "Allocation closed — unsold tickets back on sale",
        description: `${closeAllocTarget.eventTitle} · ${closeAllocTarget.ticketTypeName}`,
      });
      setCloseAllocTarget(null);
      await Promise.all([allocationsState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not update allocation", description: errDesc(e), variant: "destructive" });
    } finally {
      setClosingAlloc(false);
    }
  };

  const handleReopenAlloc = async (a: PrAllocation) => {
    setAllocBusyId(a.id);
    try {
      await patchPrAllocation(a.id, { status: "active" });
      toast({ title: "Allocation reopened", description: `${a.eventTitle} · ${a.ticketTypeName}` });
      await Promise.all([allocationsState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not update allocation", description: errDesc(e), variant: "destructive" });
    } finally {
      setAllocBusyId(null);
    }
  };

  const confirmDeleteAlloc = async () => {
    if (!deleteAllocTarget) return;
    setDeletingAlloc(true);
    try {
      await deletePrAllocation(deleteAllocTarget.id);
      toast({ title: "Allocation removed — tickets back on public sale" });
      setDeleteAllocTarget(null);
      await Promise.all([allocationsState.refresh(), accountsState.refresh()]);
    } catch (e) {
      toast({ title: "Could not remove allocation", description: errDesc(e), variant: "destructive" });
    } finally {
      setDeletingAlloc(false);
    }
  };

  const exportAllocations = () => {
    const rows: unknown[][] = [
      ["PR", "Event", "Ticket type", "Unit price", "Allocated", "Sold", "Remaining", "Commission %", "Owed", "Sold value", "Status", "Created", "Link code", "Seats"],
      ...allocFiltered.map((a) => [
        a.accountName, a.eventTitle, a.ticketTypeName, a.unitPrice, a.qty, a.sold, a.remaining,
        a.commission, a.commissionOwed, a.soldValue, a.status, fmtDate(a.createdAt), a.linkCode || "", a.seats.join(" "),
      ]),
    ];
    downloadCsv(`pr-allocations-${new Date().toISOString().slice(0, 10)}`, rows);
    toast({ title: `Exported ${allocFiltered.length} allocation${allocFiltered.length === 1 ? "" : "s"}` });
  };

  /* ── Wizard logic ──────────────────────────────────────────────────── */

  const resetWizard = () => {
    setWizStep(0);
    setWizAccountId(accounts[0]?.id ?? "new");
    setWizNewName("");
    setWizEventIds([]);
    setWizDraft({});
    setWizCommission("10");
    setWizExpiry("");
    setWizCreateLinks(true);
    // Drop cached per-event availability so each wizard run sees fresh numbers.
    setEventTypes({});
  };

  const openWizard = () => {
    resetWizard();
    setWizOpen(true);
  };

  const toggleWizEvent = (id: string) => {
    setWizEventIds((prev) => {
      if (prev.includes(id)) return prev.filter((e) => e !== id);
      ensureEventTypes(id);
      return [...prev, id];
    });
  };

  const setDraftLine = (eventId: string, typeId: string, patch: Partial<DraftLine>) => {
    setWizDraft((d) => {
      const ev = d[eventId] || {};
      const line = ev[typeId] || { qty: 0, seats: "" };
      return { ...d, [eventId]: { ...ev, [typeId]: { ...line, ...patch } } };
    });
  };

  const draftItems = useMemo(() => {
    const items: { eventId: string; ticketTypeId: string; qty: number; seats: string[]; typeName: string; price: number; eventTitle: string }[] = [];
    for (const eventId of wizEventIds) {
      const lines = wizDraft[eventId] || {};
      const types = eventTypes[eventId]?.types || [];
      for (const [typeId, line] of Object.entries(lines)) {
        // Dedupe case-insensitively, mirroring the backend's sanitizeSeats,
        // so the review numbers match what actually gets allocated.
        const seen = new Set<string>();
        const seats = line.seats
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter((s) => {
            if (!s || seen.has(s.toLowerCase())) return false;
            seen.add(s.toLowerCase());
            return true;
          });
        const qty = seats.length || line.qty;
        if (qty > 0) {
          const t = types.find((x) => String(x.id) === typeId);
          items.push({
            eventId,
            ticketTypeId: typeId,
            qty,
            seats,
            typeName: t?.name || typeId,
            price: t?.price || 0,
            eventTitle: events.find((e) => e.id === eventId)?.title || eventId,
          });
        }
      }
    }
    return items;
  }, [wizEventIds, wizDraft, eventTypes, events]);

  const wizCanNext =
    wizStep === 0
      ? wizAccountId !== "new" || wizNewName.trim().length > 0
      : wizStep === 1
        ? draftItems.length > 0
        : true;

  const handleWizardSubmit = async () => {
    setWizBusy(true);
    try {
      const res = await createPrAllocations({
        prAccountId: wizAccountId !== "new" ? wizAccountId : undefined,
        newAccountName: wizAccountId === "new" ? wizNewName.trim() : undefined,
        commission: Number(wizCommission) || 0,
        expiry: wizExpiry || undefined,
        createLinks: wizCreateLinks,
        items: draftItems.map((i) => ({
          eventId: i.eventId,
          ticketTypeId: i.ticketTypeId,
          qty: i.qty,
          seats: i.seats.length ? i.seats : undefined,
        })),
      });
      const linkNote = res.links.length ? ` · ${res.links.length} tracking link(s) created` : "";
      toast({
        title: `${draftItems.reduce((s, i) => s + i.qty, 0)} tickets allocated`,
        description: `Held back from public sale${linkNote}.`,
      });
      setWizOpen(false);
      setEventTypes({});
      await reloadAll();
    } catch (e) {
      toast({ title: "Allocation failed", description: errDesc(e), variant: "destructive" });
    } finally {
      setWizBusy(false);
    }
  };

  /* ── Shared row bits ───────────────────────────────────────────────── */

  const allocMenu = (a: PrAllocation, mobile = false) =>
    canEdit && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={mobile ? "h-11 w-11" : "h-8 w-8"}
            disabled={allocBusyId === a.id}
            aria-label={`Actions for allocation ${a.id}`}
          >
            {allocBusyId === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={() => openSoldDialog(a)}>
            <BadgeDollarSign className="h-4 w-4 mr-2" /> Record sales…
          </DropdownMenuItem>
          {a.linkCode && (
            <DropdownMenuItem onClick={() => copyText(a.linkCode!, "Code")}>
              <Copy className="h-4 w-4 mr-2" /> Copy code {a.linkCode}
            </DropdownMenuItem>
          )}
          {a.status === "active" ? (
            <DropdownMenuItem onClick={() => setCloseAllocTarget(a)}>
              <Power className="h-4 w-4 mr-2" /> Close — release unsold
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => void handleReopenAlloc(a)}>
              <Power className="h-4 w-4 mr-2" /> Reopen — hold again
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => setDeleteAllocTarget(a)}
          >
            <Trash2 className="h-4 w-4 mr-2" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  /* ════════════════════════════ Render ═══════════════════════════════ */

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <PageHeader
        title="PR"
        subtitle="Give promoters real tickets to sell — allocations, links, commissions"
        actions={
          canEdit && (
            <>
              <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10 flex-1 sm:flex-none" onClick={openWizard}>
                <PackageOpen className="h-4 w-4 mr-2" /> New allocation
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="h-11 w-11 sm:h-10 sm:w-10" aria-label="More PR actions">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={() => setCreateOpen(true)}>
                    <UserPlus className="h-4 w-4 mr-2" /> Create PR account
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLinkOpen(true)}>
                    <Link2 className="h-4 w-4 mr-2" /> Create tracking link
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )
        }
      />

      {/* KPI strip — real numbers from allocations */}
      <StatStrip>
        <StatCard
          label="Tickets allocated"
          value={fmtNumber(totals.allocated)}
          hint="Held back from public sale"
          icon={Ticket}
          loading={allocationsState.loading}
        />
        <StatCard
          label="Sold by PRs"
          value={fmtNumber(totals.sold)}
          hint={totals.allocated > 0 ? `${Math.round((totals.sold / totals.allocated) * 100)}% of allocated` : undefined}
          icon={TrendingUp}
          loading={allocationsState.loading}
        />
        <StatCard
          label="PR sales value"
          value={fmtMoney(totals.soldValue)}
          icon={BadgeDollarSign}
          loading={allocationsState.loading}
        />
        <StatCard
          label="Commission owed"
          value={fmtMoney(totals.owed)}
          hint="Across all open allocations"
          icon={Wallet}
          loading={allocationsState.loading}
        />
      </StatStrip>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex h-11 sm:h-10 bg-[#F6F6D6]/5 border border-[#F6F6D6]/8">
          <TabsTrigger value="allocations" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">
            Allocations
            {!allocationsState.loading && (
              <span className="ml-1.5 text-[10px] tabular-nums opacity-70">{allocations.length}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="people" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">
            PR people
            {!accountsState.loading && (
              <span className="ml-1.5 text-[10px] tabular-nums opacity-70">{accounts.length}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="links" className="data-[state=active]:bg-[#F6F6D6]/10 data-[state=active]:text-[#F6F6D6] text-zinc-500">
            Links
            {!linksState.loading && (
              <span className="ml-1.5 text-[10px] tabular-nums opacity-70">{links.length}</span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Allocations tab ─────────────────────────────────────────── */}
        <TabsContent value="allocations" className="space-y-4">
          {allocationsState.error ? (
            <ErrorState message={allocationsState.error} onRetry={() => void allocationsState.refresh()} />
          ) : allocationsState.loading ? (
            <SkeletonRows n={4} />
          ) : (
            <>
              <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <SearchInput
                    value={allocSearch}
                    onChange={setAllocSearch}
                    placeholder="Search PR, event, ticket or code…"
                    className="flex-1"
                  />
                  <div className="flex gap-2">
                    <SortMenu
                      value={allocSort}
                      onChange={setAllocSort}
                      options={[
                        { value: "newest", label: "Newest first" },
                        { value: "owed", label: "Most owed" },
                        { value: "soldpct", label: "Sold %" },
                      ]}
                      className="flex-1 sm:flex-none"
                    />
                    <Button
                      variant="outline"
                      className="h-11 sm:h-10 flex-1 sm:flex-none"
                      onClick={exportAllocations}
                      disabled={allocFiltered.length === 0}
                    >
                      <Download className="h-4 w-4 mr-1.5" /> Export ({allocFiltered.length})
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={allocEvent} onValueChange={setAllocEvent}>
                    <SelectTrigger className="w-full h-11 sm:h-10" aria-label="Filter by event">
                      <SelectValue placeholder="All events" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All events</SelectItem>
                      {allocEventOptions.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={allocAccount} onValueChange={setAllocAccount}>
                    <SelectTrigger className="w-full h-11 sm:h-10" aria-label="Filter by PR person">
                      <SelectValue placeholder="All PR people" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All PR people</SelectItem>
                      {allocAccountOptions.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <FilterChips
                  aria-label="Allocation status"
                  value={allocStatus}
                  onChange={setAllocStatus}
                  options={[
                    { value: "all", label: "All", count: allocStatusCounts.all },
                    { value: "active", label: "Active", count: allocStatusCounts.active },
                    { value: "closed", label: "Closed", count: allocStatusCounts.closed },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs text-[#9C9C78]">
                  {allocFiltersActive
                    ? `Showing ${allocFiltered.length} of ${allocations.length} allocations`
                    : `${allocations.length} allocation${allocations.length === 1 ? "" : "s"} · held back from the public site until sold or released`}
                </p>
                <RefreshControl
                  refreshing={allocationsState.refreshing}
                  onRefresh={() => void allocationsState.refresh()}
                  lastUpdated={allocationsState.lastUpdated}
                />
              </div>

              {allocations.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Ticket}
                    title="No allocations yet"
                    hint="Hand real tickets to a promoter — they're held back from public sale until sold or released."
                    action={
                      canEdit ? (
                        <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" onClick={openWizard}>
                          <PackageOpen className="h-4 w-4 mr-2" /> New allocation
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : allocFiltered.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Ticket}
                    title="No allocations match"
                    hint="Try different filters or clear them."
                    action={
                      <Button variant="outline" className="h-11 sm:h-10" onClick={clearAllocFilters}>
                        Clear filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className={cn("space-y-3 transition-opacity", allocationsState.refreshing && "opacity-60")}>
                  {allocGroups.map((g) => {
                    const sub = g.rows.reduce(
                      (acc, a) => ({ qty: acc.qty + a.qty, sold: acc.sold + a.sold, owed: acc.owed + a.commissionOwed }),
                      { qty: 0, sold: 0, owed: 0 }
                    );
                    return (
                      <CollapsibleSection
                        key={g.eventId}
                        defaultOpen
                        storageKey={`pr-alloc-${g.eventId}`}
                        title={
                          <span className="flex min-w-0 flex-col items-start text-left">
                            <span className="truncate max-w-[55vw] sm:max-w-md text-[#E8E8C4]">{g.eventTitle}</span>
                            <span className="text-[11px] font-normal text-[#6E6E54] tabular-nums">
                              {sub.qty} allocated · {sub.sold} sold · {fmtMoney(sub.owed)} owed
                            </span>
                          </span>
                        }
                        badge={
                          <Badge variant="secondary" className="bg-[#F6F6D6]/10 text-[#9C9C78] text-[10px] tabular-nums">
                            {g.rows.length}
                          </Badge>
                        }
                      >
                        {/* Desktop table */}
                        <div className="hidden md:block -mx-4">
                          <Table>
                            <TableHeader>
                              <TableRow className="border-border">
                                <TableHead>PR</TableHead>
                                <TableHead>Ticket</TableHead>
                                <TableHead className="text-right">Allocated</TableHead>
                                <TableHead className="text-right">Sold</TableHead>
                                <TableHead className="text-right">Left</TableHead>
                                <TableHead className="text-right">Comm.</TableHead>
                                <TableHead className="text-right">Owed</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="w-10"></TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {g.rows.map((a) => (
                                <TableRow key={a.id} className="border-border">
                                  <TableCell className="font-medium">
                                    {a.accountName}
                                    {a.linkCode && (
                                      <span className="block text-[11px] font-normal font-mono text-muted-foreground">{a.linkCode}</span>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-sm">
                                    <span className="inline-flex items-center gap-1.5">
                                      {a.ticketingMode === "seat-map" && <Armchair className="h-3.5 w-3.5 text-muted-foreground" />}
                                      {a.ticketTypeName}
                                      <span className="text-xs text-muted-foreground">@{fmtMoney(a.unitPrice)}</span>
                                    </span>
                                    {a.seats.length > 0 && (
                                      <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[220px] truncate" title={a.seats.join(", ")}>
                                        Seats: {a.seats.join(", ")}
                                      </p>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums">{a.qty}</TableCell>
                                  <TableCell className="text-right tabular-nums">{a.sold}</TableCell>
                                  <TableCell className="text-right tabular-nums">{a.remaining}</TableCell>
                                  <TableCell className="text-right tabular-nums">{a.commission}%</TableCell>
                                  <TableCell className="text-right font-medium tabular-nums">{fmtMoney(a.commissionOwed)}</TableCell>
                                  <TableCell><StatusBadge status={a.status} /></TableCell>
                                  <TableCell className="text-right">{allocMenu(a)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>

                        {/* Mobile cards */}
                        <div className="md:hidden divide-y divide-border/60 -mx-1">
                          {g.rows.map((a) => (
                            <div key={a.id} className="py-3 px-1 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-medium text-sm">{a.accountName}</p>
                                  <p className="text-sm">
                                    {a.ticketTypeName}{" "}
                                    <span className="text-xs text-muted-foreground">
                                      @{fmtMoney(a.unitPrice)} · {a.commission}% comm.
                                    </span>
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <StatusBadge status={a.status} />
                                  {allocMenu(a, true)}
                                </div>
                              </div>
                              {a.seats.length > 0 && (
                                <p className="text-[11px] text-muted-foreground">Seats: {a.seats.join(", ")}</p>
                              )}
                              <div className="flex items-center gap-2">
                                <Bar value={a.sold} max={a.qty} className="flex-1" />
                                <span className="text-xs tabular-nums text-muted-foreground">{a.sold}/{a.qty} sold</span>
                              </div>
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                  Owed: <span className="text-foreground font-medium">{fmtMoney(a.commissionOwed)}</span>
                                </span>
                                {canEdit && a.status === "active" && (
                                  <Button size="sm" variant="outline" className="h-11" onClick={() => openSoldDialog(a)}>
                                    <BadgeDollarSign className="h-3.5 w-3.5 mr-1" /> Record sales
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </CollapsibleSection>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ── PR people tab ───────────────────────────────────────────── */}
        <TabsContent value="people" className="space-y-4">
          {accountsState.error ? (
            <ErrorState message={accountsState.error} onRetry={() => void accountsState.refresh()} />
          ) : accountsState.loading ? (
            <SkeletonRows n={4} />
          ) : (
            <>
              <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
                <SearchInput
                  value={peopleSearch}
                  onChange={setPeopleSearch}
                  placeholder="Search PR people, emails or tags…"
                />
                <FilterChips
                  aria-label="PR account status"
                  value={peopleStatus}
                  onChange={setPeopleStatus}
                  options={[
                    { value: "all", label: "All", count: peopleStatusCounts.all },
                    { value: "active", label: "Active", count: peopleStatusCounts.active },
                    { value: "inactive", label: "Inactive", count: peopleStatusCounts.inactive },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs text-[#9C9C78]">
                  {peopleFiltersActive
                    ? `Showing ${peopleFiltered.length} of ${accounts.length} PR people`
                    : `${accounts.length} PR ${accounts.length === 1 ? "person" : "people"} · tap a row for allocations, links & owed`}
                </p>
                <RefreshControl
                  refreshing={accountsState.refreshing}
                  onRefresh={() => void accountsState.refresh()}
                  lastUpdated={accountsState.lastUpdated}
                />
              </div>

              {accounts.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Users}
                    title="No PR accounts yet"
                    hint="Add a promoter who can sell tickets with tracked links."
                    action={
                      canEdit ? (
                        <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" onClick={() => setCreateOpen(true)}>
                          <UserPlus className="h-4 w-4 mr-2" /> Create PR account
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : peopleFiltered.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Users}
                    title="No PR people match"
                    hint="Try a different search or clear the filters."
                    action={
                      <Button
                        variant="outline"
                        className="h-11 sm:h-10"
                        onClick={() => {
                          setPeopleSearch("");
                          setPeopleStatus("all");
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className={cn("transition-opacity", accountsState.refreshing && "opacity-60")}>
                  {/* Desktop table */}
                  <div className="hidden md:block glass-card rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border">
                          <TableHead>PR Name</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead className="text-right">Allocated</TableHead>
                          <TableHead className="text-right">Sold</TableHead>
                          <TableHead className="text-right">Commission</TableHead>
                          <TableHead>Top Event</TableHead>
                          <TableHead>Status</TableHead>
                          {canEdit && <TableHead className="w-10 text-right"></TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {peopleFiltered.map((p) => (
                          <TableRow
                            key={p.id}
                            className="border-border cursor-pointer"
                            onClick={() => openAccountSheet(p)}
                          >
                            <TableCell>
                              <p className="font-medium">{p.name}</p>
                              <TagChips tags={p.tags} className="mt-1" />
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{p.email || "—"}</TableCell>
                            <TableCell className="text-right tabular-nums">{p.ticketsAllocated}</TableCell>
                            <TableCell className="text-right tabular-nums">{p.ticketsSold}</TableCell>
                            <TableCell className="text-right font-medium tabular-nums">{fmtMoney(p.commissionOwed)}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{p.topEvent || "—"}</TableCell>
                            <TableCell><StatusBadge status={p.status} /></TableCell>
                            {canEdit && (
                              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      disabled={togglingId === p.id}
                                      aria-label={`Actions for ${p.name}`}
                                    >
                                      {togglingId === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-44">
                                    <DropdownMenuItem onClick={() => void handleToggleStatus(p)}>
                                      <Power className="h-4 w-4 mr-2" /> {p.status === "active" ? "Deactivate" : "Activate"}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onClick={() => setDeleteTarget(p)}
                                    >
                                      <Trash2 className="h-4 w-4 mr-2" /> Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile cards — tappable, actions live in the detail sheet */}
                  <div className="md:hidden space-y-2">
                    {peopleFiltered.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => openAccountSheet(p)}
                        className="w-full flex items-center gap-3 text-left rounded-xl bg-black/20 border border-[#E8E8C4]/8 p-3.5 transition-colors hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5"
                      >
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-sm truncate">{p.name}</p>
                            <StatusBadge status={p.status} className="shrink-0" />
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{p.email || "—"}</p>
                          <TagChips tags={p.tags} />
                          <p className="text-xs text-muted-foreground">
                            {p.ticketsSold}/{p.ticketsAllocated} sold · owed{" "}
                            <span className="text-foreground font-medium">{fmtMoney(p.commissionOwed)}</span>
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E6E54] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Links tab ───────────────────────────────────────────────── */}
        <TabsContent value="links" className="space-y-4">
          {linksState.error ? (
            <ErrorState message={linksState.error} onRetry={() => void linksState.refresh()} />
          ) : linksState.loading ? (
            <SkeletonRows n={4} />
          ) : (
            <>
              <div className="glass-card rounded-xl p-3 sm:p-4 space-y-3">
                <SearchInput
                  value={linkSearch}
                  onChange={setLinkSearch}
                  placeholder="Search codes, names, events or tags…"
                />
                <FilterChips
                  aria-label="Link status"
                  value={linkStatus}
                  onChange={setLinkStatus}
                  options={[
                    { value: "all", label: "All", count: linkStatusCounts.all },
                    { value: "active", label: "Active", count: linkStatusCounts.active },
                    { value: "inactive", label: "Inactive", count: linkStatusCounts.inactive },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs text-[#9C9C78]">
                  {linkFiltersActive
                    ? `Showing ${linksFiltered.length} of ${links.length} links`
                    : `${links.length} tracking link${links.length === 1 ? "" : "s"} · shareable promo codes for the public checkout`}
                </p>
                <RefreshControl
                  refreshing={linksState.refreshing}
                  onRefresh={() => void linksState.refresh()}
                  lastUpdated={linksState.lastUpdated}
                />
              </div>

              {links.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Link2}
                    title="No PR links yet"
                    hint="Generate a trackable promo code a promoter can share around."
                    action={
                      canEdit ? (
                        <Button className="bg-primary hover:bg-primary/90 h-11 sm:h-10" onClick={() => setLinkOpen(true)}>
                          <Link2 className="h-4 w-4 mr-2" /> Create tracking link
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : linksFiltered.length === 0 ? (
                <div className="glass-card rounded-xl">
                  <EmptyState
                    icon={Link2}
                    title="No links match"
                    hint="Try a different search or clear the filters."
                    action={
                      <Button
                        variant="outline"
                        className="h-11 sm:h-10"
                        onClick={() => {
                          setLinkSearch("");
                          setLinkStatus("all");
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className={cn("transition-opacity", linksState.refreshing && "opacity-60")}>
                  {/* Desktop table */}
                  <div className="hidden md:block glass-card rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border">
                          <TableHead>Code</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead className="min-w-[120px]">Sales</TableHead>
                          <TableHead className="text-right">Comm.</TableHead>
                          <TableHead>Expiry</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-10 text-right"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {linksFiltered.map((l) => (
                          <TableRow
                            key={l.id}
                            className="border-border cursor-pointer"
                            onClick={() => openLinkSheet(l)}
                          >
                            <TableCell><Badge variant="outline" className="font-mono text-xs">{l.code}</Badge></TableCell>
                            <TableCell>
                              <p className="font-medium text-sm">{l.name}</p>
                              <TagChips tags={l.tags} className="mt-1" />
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{l.accountName || "—"}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{l.eventTitle || "All events"}</TableCell>
                            <TableCell>
                              {l.quota > 0 ? (
                                <div className="flex items-center gap-2">
                                  <Bar value={l.sold} max={l.quota} className="w-16" />
                                  <span className="text-xs tabular-nums text-muted-foreground">{l.sold}/{l.quota}</span>
                                </div>
                              ) : (
                                <span className="text-xs tabular-nums text-muted-foreground">{l.sold} sold · no quota</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{l.commission}%</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{fmtDate(l.expiry)}</TableCell>
                            <TableCell><StatusBadge status={l.active ? "active" : "inactive"} /></TableCell>
                            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    disabled={linkTogglingId === l.id}
                                    aria-label={`Actions for ${l.code}`}
                                  >
                                    {linkTogglingId === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                  {l.url && (
                                    <DropdownMenuItem onClick={() => copyText(l.url!)}>
                                      <Copy className="h-4 w-4 mr-2" /> Copy URL
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem onClick={() => copyText(l.code, "Code")}>
                                    <Copy className="h-4 w-4 mr-2" /> Copy code
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => whatsappShare(l)}>
                                    <MessageCircle className="h-4 w-4 mr-2" /> Share on WhatsApp
                                  </DropdownMenuItem>
                                  {canEdit && (
                                    <>
                                      <DropdownMenuItem onClick={() => void handleToggleLink(l)}>
                                        <Power className="h-4 w-4 mr-2" /> {l.active ? "Deactivate" : "Activate"}
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onClick={() => setDeleteLinkTarget(l)}
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" /> Delete
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile cards — tappable, actions live in the detail sheet */}
                  <div className="md:hidden space-y-2">
                    {linksFiltered.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => openLinkSheet(l)}
                        className="w-full flex items-center gap-3 text-left rounded-xl bg-black/20 border border-[#E8E8C4]/8 p-3.5 transition-colors hover:border-[#DCDCB0]/30 active:bg-[#F6F6D6]/5"
                      >
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-sm truncate">{l.name}</p>
                            <StatusBadge status={l.active ? "active" : "inactive"} className="shrink-0" />
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            <span className="font-mono">{l.code}</span> · {l.eventTitle || "All events"} · {l.commission}%
                          </p>
                          {l.quota > 0 ? (
                            <div className="flex items-center gap-2">
                              <Bar value={l.sold} max={l.quota} className="flex-1" />
                              <span className="text-xs tabular-nums text-muted-foreground">{l.sold}/{l.quota}</span>
                            </div>
                          ) : (
                            <p className="text-xs tabular-nums text-muted-foreground">{l.sold} sold · no quota</p>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <TagChips tags={l.tags} />
                            <span className="text-[11px] text-muted-foreground shrink-0">Expires {fmtDate(l.expiry)}</span>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E6E54] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* ── PR person drilldown sheet ────────────────────────────────── */}
      <DetailSheet
        open={!!sheetAccount}
        onOpenChange={(o) => {
          if (!o) setAccountSheetId(null);
        }}
        title={sheetAccount?.name ?? ""}
        description={sheetAccount ? `PR account · ${sheetAccount.activeLinks} active link${sheetAccount.activeLinks === 1 ? "" : "s"}` : undefined}
        footer={
          canEdit && sheetAccount ? (
            <>
              <Button
                variant="outline"
                className="h-11 sm:h-10 w-full"
                disabled={togglingId === sheetAccount.id}
                onClick={() => void handleToggleStatus(sheetAccount)}
              >
                <Power className="h-4 w-4 mr-2" />
                {togglingId === sheetAccount.id
                  ? "Updating…"
                  : sheetAccount.status === "active"
                    ? "Deactivate account"
                    : "Activate account"}
              </Button>
              <Button
                className="h-11 sm:h-10 w-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
                onClick={() => setDeleteTarget(sheetAccount)}
              >
                <Trash2 className="h-4 w-4 mr-2" /> Delete account
              </Button>
            </>
          ) : undefined
        }
      >
        {sheetAccount && (
          <div className="space-y-4">
            <div>
              <DetailRow label="Status">
                <StatusBadge status={sheetAccount.status} />
              </DetailRow>
              <DetailRow label="Contact">
                {sheetAccount.email ? (
                  <span className="inline-flex items-center gap-1">
                    <a
                      href={`mailto:${sheetAccount.email}`}
                      className="underline underline-offset-2 break-all inline-flex items-center gap-1"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      {sheetAccount.email}
                    </a>
                    <CopyButton text={sheetAccount.email} label="Copy email" />
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label="Allocated">{fmtNumber(sheetAccount.ticketsAllocated)} tickets</DetailRow>
              <DetailRow label="Sold">{fmtNumber(sheetAccount.ticketsSold)} tickets</DetailRow>
              <DetailRow label="Commission owed">
                <span className="font-semibold">{fmtMoney(sheetAccount.commissionOwed)}</span>
              </DetailRow>
              <DetailRow label="Top event">{sheetAccount.topEvent || "—"}</DetailRow>
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#6E6E54]">Tags</p>
              {canEdit ? (
                <>
                  <TagInput value={sheetTags} onChange={setSheetTags} placeholder="e.g. instagram, beirut…" />
                  {sheetTagsDirty && (
                    <Button
                      size="sm"
                      className="h-11 sm:h-9 bg-primary hover:bg-primary/90"
                      disabled={savingTags}
                      onClick={() => void handleSaveAccountTags()}
                    >
                      {savingTags ? "Saving…" : "Save tags"}
                    </Button>
                  )}
                </>
              ) : sheetAccount.tags.length ? (
                <TagChips tags={sheetAccount.tags} />
              ) : (
                <p className="text-xs text-[#6E6E54]">No tags</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#6E6E54]">
                Allocations ({sheetAccountAllocs.length})
              </p>
              {sheetAccountAllocs.length === 0 ? (
                <p className="text-xs text-[#6E6E54]">No allocations for this PR yet.</p>
              ) : (
                sheetAccountAllocs.map((a) => (
                  <div key={a.id} className="rounded-lg border border-[#E8E8C4]/8 bg-black/20 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate text-[#E8E8C4]">
                        {a.eventTitle} · {a.ticketTypeName}
                      </span>
                      <StatusBadge status={a.status} className="shrink-0" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Bar value={a.sold} max={a.qty} className="flex-1" />
                      <span className="text-xs tabular-nums text-[#9C9C78]">{a.sold}/{a.qty}</span>
                    </div>
                    <p className="text-xs text-[#9C9C78]">
                      Owed {fmtMoney(a.commissionOwed)} · {a.commission}% comm. · {fmtTimeAgo(a.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#6E6E54]">
                Tracking links ({sheetAccountLinks.length})
              </p>
              {sheetAccountLinks.length === 0 ? (
                <p className="text-xs text-[#6E6E54]">No tracking links for this PR yet.</p>
              ) : (
                sheetAccountLinks.map((l) => (
                  <div key={l.id} className="rounded-lg border border-[#E8E8C4]/8 bg-black/20 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-[#E8E8C4] truncate">{l.name}</p>
                      <p className="text-xs text-[#9C9C78] font-mono">{l.code}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <StatusBadge status={l.active ? "active" : "inactive"} />
                      <CopyButton text={l.url || l.code} label={`Copy link ${l.code}`} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </DetailSheet>

      {/* ── Link drilldown / edit sheet ──────────────────────────────── */}
      <DetailSheet
        open={!!sheetLink}
        onOpenChange={(o) => {
          if (!o) setLinkSheetId(null);
        }}
        title={sheetLink?.name ?? ""}
        description={sheetLink ? `Tracking link · ${sheetLink.code}` : undefined}
        footer={
          sheetLink ? (
            <>
              <Button
                variant="outline"
                className="h-11 sm:h-10 w-full"
                onClick={() => whatsappShare(sheetLink)}
              >
                <MessageCircle className="h-4 w-4 mr-2" /> Share on WhatsApp
              </Button>
              {canEdit && (
                <Button
                  className="h-11 sm:h-10 w-full bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
                  onClick={() => setDeleteLinkTarget(sheetLink)}
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete link
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {sheetLink && (
          <div className="space-y-4">
            <div>
              <DetailRow label="Code">
                <span className="inline-flex items-center gap-1">
                  <span className="font-mono">{sheetLink.code}</span>
                  <CopyButton text={sheetLink.code} label="Copy code" />
                </span>
              </DetailRow>
              {sheetLink.url && (
                <DetailRow label="URL">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <span className="truncate max-w-[180px] sm:max-w-[220px]">{sheetLink.url}</span>
                    <CopyButton text={sheetLink.url} label="Copy URL" />
                  </span>
                </DetailRow>
              )}
              <DetailRow label="Account">{sheetLink.accountName || "—"}</DetailRow>
              <DetailRow label="Event">{sheetLink.eventTitle || "All events"}</DetailRow>
              <DetailRow label="Commission">{sheetLink.commission}%</DetailRow>
              <DetailRow label="Sales">
                {sheetLink.quota > 0 ? `${sheetLink.sold} / ${sheetLink.quota} of quota` : `${sheetLink.sold} sold · no quota`}
              </DetailRow>
              <DetailRow label="Expiry">{fmtDate(sheetLink.expiry)}</DetailRow>
              <DetailRow label="Active">
                <span className="inline-flex items-center gap-2">
                  {linkTogglingId === sheetLink.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9C9C78]" />}
                  <Switch
                    checked={sheetLink.active}
                    disabled={!canEdit || linkTogglingId === sheetLink.id}
                    onCheckedChange={() => void handleToggleLink(sheetLink)}
                    aria-label="Link active"
                  />
                </span>
              </DetailRow>
            </div>

            {sheetLink.quota > 0 && (
              <div className="space-y-1.5">
                <Bar value={sheetLink.sold} max={sheetLink.quota} />
                <p className="text-xs text-[#9C9C78] tabular-nums">
                  {sheetLink.sold}/{sheetLink.quota} sold through this link
                </p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#6E6E54]">Tags</p>
              {canEdit ? (
                <>
                  <TagInput value={linkSheetTags} onChange={setLinkSheetTags} placeholder="e.g. stories, summer…" />
                  {linkSheetTagsDirty && (
                    <Button
                      size="sm"
                      className="h-11 sm:h-9 bg-primary hover:bg-primary/90"
                      disabled={savingLinkTags}
                      onClick={() => void handleSaveLinkTags()}
                    >
                      {savingLinkTags ? "Saving…" : "Save tags"}
                    </Button>
                  )}
                </>
              ) : sheetLink.tags.length ? (
                <TagChips tags={sheetLink.tags} />
              ) : (
                <p className="text-xs text-[#6E6E54]">No tags</p>
              )}
            </div>
          </div>
        )}
      </DetailSheet>

      {/* ── Allocation wizard (responsive: dialog ≥sm, bottom sheet on phones) ── */}
      <ResponsiveModal
        open={wizOpen}
        onOpenChange={setWizOpen}
        dismissible={!wizBusy}
        className="sm:max-w-xl"
        title="New PR allocation"
        description={
          wizStep === 0
            ? "Step 1 of 3 — who is selling?"
            : wizStep === 1
              ? "Step 2 of 3 — which tickets do they get?"
              : "Step 3 of 3 — terms & review"
        }
        footer={
          <>
            {wizStep > 0 ? (
              <Button variant="outline" className="h-11 sm:h-10" disabled={wizBusy} onClick={() => setWizStep(wizStep - 1)}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Back
              </Button>
            ) : (
              <Button variant="outline" className="h-11 sm:h-10" disabled={wizBusy} onClick={() => setWizOpen(false)}>
                Cancel
              </Button>
            )}
            {wizStep < 2 ? (
              <Button
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
                disabled={!wizCanNext}
                onClick={() => setWizStep(wizStep + 1)}
              >
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button
                className="h-11 sm:h-10 bg-primary hover:bg-primary/90"
                disabled={wizBusy || !draftItems.length}
                onClick={() => void handleWizardSubmit()}
              >
                {wizBusy ? "Allocating…" : "Allocate tickets"}
              </Button>
            )}
          </>
        }
      >
        {/* Step dots */}
        <div className="flex items-center gap-1.5 pb-3">
          {[0, 1, 2].map((s) => (
            <span
              key={s}
              className={`h-1.5 rounded-full transition-all ${s === wizStep ? "w-8 bg-[#F6F6D6]" : s < wizStep ? "w-4 bg-[#9C9C78]" : "w-4 bg-[#2E2E22]"}`}
            />
          ))}
        </div>

        {wizStep === 0 && (
          <div className="space-y-4 py-1">
            <div className="space-y-2">
              <Label>PR account</Label>
              <Select value={wizAccountId} onValueChange={setWizAccountId}>
                <SelectTrigger className="h-11 sm:h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">＋ New PR person…</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {wizAccountId === "new" && (
              <div className="space-y-2">
                <Label htmlFor="wiz-new-name">New PR name *</Label>
                <Input
                  id="wiz-new-name"
                  placeholder="e.g. Sara K."
                  value={wizNewName}
                  onChange={(e) => setWizNewName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">The account is created automatically with this allocation.</p>
              </div>
            )}
          </div>
        )}

        {wizStep === 1 && (
          <div className="space-y-3 py-1">
            <Label>Events</Label>
            <div className="max-h-[45dvh] overflow-y-auto space-y-2 pr-1">
              {events.filter((e) => !["archived", "rejected"].includes(e.status)).map((e) => {
                const selected = wizEventIds.includes(e.id);
                const et = eventTypes[e.id];
                return (
                  <div key={e.id} className={`rounded-xl border ${selected ? "border-[#DCDCB0]/40 bg-[#F6F6D6]/[0.04]" : "border-border bg-black/20"}`}>
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 p-3 min-h-[2.75rem] text-left"
                      onClick={() => toggleWizEvent(e.id)}
                    >
                      <Checkbox checked={selected} className="pointer-events-none" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{e.title}</span>
                        <span className="text-xs text-muted-foreground capitalize">
                          {e.status}{e.ticketingMode === "seat-map" ? " · seat map" : ""}
                        </span>
                      </span>
                    </button>
                    {selected && (
                      <div className="px-3 pb-3 space-y-2">
                        {et?.loading && <p className="text-xs text-muted-foreground">Loading ticket types…</p>}
                        {!et?.loading && !et?.types.length && (
                          <p className="text-xs text-muted-foreground">No ticket types on this event.</p>
                        )}
                        {(et?.types || []).map((t) => {
                          const available = Math.max(0, t.capacity - t.sold - t.holds);
                          const line = wizDraft[e.id]?.[String(t.id)] || { qty: 0, seats: "" };
                          const isSeatMap = e.ticketingMode === "seat-map";
                          return (
                            <div key={t.id} className="rounded-lg bg-black/30 border border-border/60 p-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-medium truncate">{t.name}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {fmtMoney(t.price)} · {available} available
                                    {t.holds > 0 ? ` (${t.holds} already reserved)` : ""}
                                  </p>
                                </div>
                                {!isSeatMap && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button" variant="outline" size="icon" className="h-11 w-11 sm:h-9 sm:w-9"
                                      disabled={line.qty <= 0}
                                      onClick={() => setDraftLine(e.id, String(t.id), { qty: Math.max(0, line.qty - 1) })}
                                      aria-label="Less"
                                    >
                                      <Minus className="h-3.5 w-3.5" />
                                    </Button>
                                    <Input
                                      inputMode="numeric"
                                      className="h-11 sm:h-9 w-14 text-center px-1"
                                      value={line.qty || ""}
                                      placeholder="0"
                                      aria-label={`Quantity for ${t.name}`}
                                      onChange={(ev2) => {
                                        const v = Math.max(0, Math.min(available, Math.floor(Number(ev2.target.value) || 0)));
                                        setDraftLine(e.id, String(t.id), { qty: v });
                                      }}
                                    />
                                    <Button
                                      type="button" variant="outline" size="icon" className="h-11 w-11 sm:h-9 sm:w-9"
                                      disabled={line.qty >= available}
                                      onClick={() => setDraftLine(e.id, String(t.id), { qty: Math.min(available, line.qty + 1) })}
                                      aria-label="More"
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                              {isSeatMap && (
                                <div className="mt-2">
                                  <Input
                                    placeholder="Seats, e.g. A1, A2, B5"
                                    value={line.seats}
                                    onChange={(ev2) => setDraftLine(e.id, String(t.id), { seats: ev2.target.value })}
                                  />
                                  <p className="text-[11px] text-muted-foreground mt-1">
                                    {line.seats.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).length || 0} seat(s) — comma separated
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {!events.length && <p className="text-sm text-muted-foreground">No events yet — create one first.</p>}
            </div>
          </div>
        )}

        {wizStep === 2 && (
          <div className="space-y-4 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="wiz-comm">Commission %</Label>
                <Input id="wiz-comm" type="number" min={0} max={100} inputMode="numeric" value={wizCommission} onChange={(e) => setWizCommission(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wiz-expiry">Link expiry (optional)</Label>
                <Input id="wiz-expiry" type="date" value={wizExpiry} onChange={(e) => setWizExpiry(e.target.value)} />
              </div>
            </div>
            <button
              type="button"
              className="w-full flex items-center gap-3 rounded-xl border border-border bg-black/20 p-3 min-h-[2.75rem] text-left"
              onClick={() => setWizCreateLinks(!wizCreateLinks)}
            >
              <Checkbox checked={wizCreateLinks} className="pointer-events-none" />
              <span className="text-sm">
                Create a tracking link per event
                <span className="block text-xs text-muted-foreground">Shareable promo code the PR can send around</span>
              </span>
            </button>
            <div className="rounded-xl border border-[#DCDCB0]/25 bg-[#F6F6D6]/[0.05] p-3 space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Review</p>
              {draftItems.map((i) => (
                <div key={`${i.eventId}-${i.ticketTypeId}`} className="flex items-center justify-between text-sm gap-2">
                  <span className="min-w-0 truncate">{i.eventTitle} — {i.typeName}</span>
                  <span className="tabular-nums shrink-0">
                    {i.seats.length ? `${i.seats.length} seats` : `× ${i.qty}`} · {fmtMoney(i.qty * i.price)}
                  </span>
                </div>
              ))}
              <div className="border-t border-border/60 pt-1.5 flex items-center justify-between text-sm font-semibold">
                <span>{draftItems.reduce((s, i) => s + i.qty, 0)} tickets held from public sale</span>
                <span className="tabular-nums">{fmtMoney(draftItems.reduce((s, i) => s + i.qty * i.price, 0))}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                PR commission on full sale: {fmtMoney(draftItems.reduce((s, i) => s + i.qty * i.price, 0) * (Number(wizCommission) || 0) / 100)}
              </p>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* Record sales dialog */}
      <ResponsiveModal
        open={!!soldTarget}
        onOpenChange={(open) => {
          if (!open) setSoldTarget(null);
        }}
        dismissible={!soldBusy}
        className="sm:max-w-sm"
        title="Record PR sales"
        description={soldTarget ? `${soldTarget.accountName} · ${soldTarget.eventTitle} · ${soldTarget.ticketTypeName}` : ""}
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={soldBusy} onClick={() => setSoldTarget(null)}>
              Cancel
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={soldBusy} onClick={() => void handleRecordSold()}>
              {soldBusy ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        {soldTarget && (
          <div className="space-y-3">
            <Label htmlFor="sold-count">Tickets sold so far (out of {soldTarget.qty})</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button" variant="outline" size="icon" className="h-11 w-11"
                aria-label="Decrease sold count"
                onClick={() => setSoldValueInput(String(Math.max(0, (Math.floor(Number(soldValueInput)) || 0) - 1)))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                id="sold-count"
                inputMode="numeric"
                className="h-11 text-center text-lg font-semibold"
                value={soldValueInput}
                onChange={(e) => setSoldValueInput(e.target.value)}
              />
              <Button
                type="button" variant="outline" size="icon" className="h-11 w-11"
                aria-label="Increase sold count"
                onClick={() => setSoldValueInput(String(Math.min(soldTarget.qty, (Math.floor(Number(soldValueInput)) || 0) + 1)))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Commission at {soldTarget.commission}%: {fmtMoney((Math.floor(Number(soldValueInput)) || 0) * soldTarget.unitPrice * soldTarget.commission / 100)}
            </p>
          </div>
        )}
      </ResponsiveModal>

      {/* Create PR account dialog */}
      <ResponsiveModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        dismissible={!creating}
        className="sm:max-w-md"
        title="Create PR Account"
        description="Add a promoter who can sell tickets with tracked links."
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={creating} onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={creating} onClick={() => void handleCreateAccount()}>
              {creating ? "Creating…" : "Create account"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pr-name">Name *</Label>
            <Input id="pr-name" placeholder="e.g. DJ Ahmed" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pr-email">Email (optional)</Label>
            <Input id="pr-email" type="email" placeholder="promoter@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Tags (up to 5)</Label>
            <TagInput value={newTags} onChange={setNewTags} placeholder="e.g. instagram, beirut…" />
          </div>
        </div>
      </ResponsiveModal>

      {/* Create PR link dialog */}
      <ResponsiveModal
        open={linkOpen}
        onOpenChange={setLinkOpen}
        dismissible={!creatingLink}
        className="sm:max-w-md"
        title="Create PR link"
        description="Generate a trackable promo code for an event."
        footer={
          <>
            <Button variant="outline" className="h-11 sm:h-10" disabled={creatingLink} onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button className="h-11 sm:h-10 bg-primary hover:bg-primary/90" disabled={creatingLink} onClick={() => void handleCreateLink()}>
              {creatingLink ? "Creating…" : "Create link"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="link-name">Name *</Label>
            <Input id="link-name" placeholder="e.g. Instagram story push" value={linkName} onChange={(e) => setLinkName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Event</Label>
            <Select value={linkEventId} onValueChange={setLinkEventId}>
              <SelectTrigger className="h-11 sm:h-10"><SelectValue placeholder="Select event" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No specific event</SelectItem>
                {events.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>PR account (optional)</Label>
            <Select value={linkAccountId} onValueChange={setLinkAccountId}>
              <SelectTrigger className="h-11 sm:h-10"><SelectValue placeholder="Select PR account" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No account</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="link-commission">Commission %</Label>
              <Input id="link-commission" type="number" min="0" placeholder="e.g. 10" value={linkCommission} onChange={(e) => setLinkCommission(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="link-quota">Quota</Label>
              <Input id="link-quota" type="number" min="0" placeholder="0 = unlimited" value={linkQuota} onChange={(e) => setLinkQuota(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="link-expiry">Expiry (optional)</Label>
            <Input id="link-expiry" type="date" value={linkExpiry} onChange={(e) => setLinkExpiry(e.target.value)} />
            <p className="text-xs text-muted-foreground">The code stops working after this date.</p>
          </div>
          <div className="space-y-2">
            <Label>Tags (up to 5)</Label>
            <TagInput value={linkTags} onChange={setLinkTags} placeholder="e.g. stories, summer…" />
          </div>
        </div>
      </ResponsiveModal>

      {/* Delete account confirmation */}
      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title="Delete this PR account?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will be removed permanently. Their allocations are removed too, and any unsold held tickets go back on public sale. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete account"
        busyLabel="Deleting…"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
      />

      {/* Delete link confirmation */}
      <ResponsiveConfirm
        open={!!deleteLinkTarget}
        onOpenChange={(open) => {
          if (!open && !deletingLink) setDeleteLinkTarget(null);
        }}
        title="Delete this PR link?"
        description={
          deleteLinkTarget
            ? `"${deleteLinkTarget.name}" (code ${deleteLinkTarget.code}) stops working immediately. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete link"
        busyLabel="Deleting…"
        destructive
        busy={deletingLink}
        onConfirm={confirmDeleteLink}
      />

      {/* Close allocation confirmation */}
      <ResponsiveConfirm
        open={!!closeAllocTarget}
        onOpenChange={(open) => {
          if (!open && !closingAlloc) setCloseAllocTarget(null);
        }}
        title="Close this allocation?"
        description={
          closeAllocTarget
            ? `${closeAllocTarget.remaining} unsold ticket${closeAllocTarget.remaining === 1 ? "" : "s"} of ${closeAllocTarget.ticketTypeName} (${closeAllocTarget.eventTitle}) return to public sale immediately. Recorded sales stay counted for ${closeAllocTarget.accountName}.`
            : ""
        }
        confirmLabel="Close allocation"
        busyLabel="Closing…"
        busy={closingAlloc}
        onConfirm={confirmCloseAlloc}
      />

      {/* Delete allocation confirmation */}
      <ResponsiveConfirm
        open={!!deleteAllocTarget}
        onOpenChange={(open) => {
          if (!open && !deletingAlloc) setDeleteAllocTarget(null);
        }}
        title="Remove this allocation?"
        description={
          deleteAllocTarget
            ? `${deleteAllocTarget.qty} × ${deleteAllocTarget.ticketTypeName} for ${deleteAllocTarget.accountName} goes back on public sale immediately.`
            : ""
        }
        confirmLabel="Remove allocation"
        busyLabel="Removing…"
        destructive
        busy={deletingAlloc}
        onConfirm={confirmDeleteAlloc}
      />
    </div>
  );
}
