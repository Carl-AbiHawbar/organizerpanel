import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { useVenues, type VenueInput } from "@/contexts/VenuesContext";
import { ResponsiveModal, ResponsiveConfirm } from "@/components/vendor/ResponsiveModal";
import type { OrganizerVenue } from "@/services/organizerApi";
import { useLanguage } from "@/contexts/LanguageContext";

type FormState = { name: string; address: string; city: string };
const EMPTY: FormState = { name: "", address: "", city: "" };

const toInput = (f: FormState): VenueInput => ({
  name: f.name.trim(),
  address: f.address.trim() || undefined,
  city: f.city.trim() || undefined,
});

const subtitleOf = (v: OrganizerVenue) => [v.address, v.city].filter(Boolean).join(" · ");

/**
 * Reusable saved-venues library: list + add + inline edit + delete. Reads/writes the
 * shared VenuesContext, so any change here updates the wizard's venue picker (and every
 * other surface) live. Editing is gated behind events:edit; viewers see a read-only list.
 */
export function VenueManager() {
  const { venues, loading, error, refresh, createVenue, updateVenue, deleteVenue } = useVenues();
  const { can } = useOrganizer();
  const canEdit = can("events", "edit");
  const { toast } = useToast();
  const { t } = useLanguage();

  // "idle" = browsing, "add" = new-venue form open, otherwise the id of the venue being edited.
  const [mode, setMode] = useState<"idle" | "add" | (string & {})>("idle");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OrganizerVenue | null>(null);
  const [deleting, setDeleting] = useState(false);

  const startAdd = () => {
    setForm(EMPTY);
    setMode("add");
  };
  const startEdit = (v: OrganizerVenue) => {
    setForm({
      name: v.name,
      address: v.address ?? "",
      city: v.city ?? "",
    });
    setMode(v.id);
  };
  const cancel = () => {
    setMode("idle");
    setForm(EMPTY);
  };

  const save = async () => {
    const input = toInput(form);
    if (!input.name) {
      toast({ title: t("kit.venueNameRequired"), variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      if (mode === "add") {
        await createVenue(input);
        toast({ title: t("kit.venueAdded"), description: input.name });
      } else {
        await updateVenue(mode, input);
        toast({ title: t("kit.venueUpdated"), description: input.name });
      }
      cancel();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : t("kit.venueSaveFailed"), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteVenue(deleteTarget.id);
      toast({ title: t("kit.venueRemoved"), description: deleteTarget.name });
      if (mode === deleteTarget.id) cancel();
      setDeleteTarget(null);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : t("kit.venueRemoveFailed"), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const renderForm = () => (
    <div className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-3 space-y-3">
      <div>
        <Label className="text-xs">{t("kit.venueNameLabel")}</Label>
        <Input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder={t("kit.venueNamePh")}
        />
      </div>
      <div>
        <Label className="text-xs">{t("kit.addressLabel")}</Label>
        <Input
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          placeholder={t("kit.addressPh")}
        />
      </div>
      <div>
        <Label className="text-xs">{t("kit.cityLabel")}</Label>
        <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder={t("kit.cityPh")} />
      </div>
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" size="sm" className="h-9" onClick={cancel} disabled={busy}>
          {t("kit.cancel")}
        </Button>
        <Button
          size="sm"
          className="h-9 bg-primary hover:bg-primary/90"
          onClick={() => void save()}
          disabled={busy}
        >
          {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
          {mode === "add" ? t("kit.addVenue") : t("kit.saveChanges")}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {canEdit && mode !== "add" && (
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-[#E8E8C4]/25 text-[#F6F6D6] bg-[#1A1A12] hover:bg-[#23231A]"
          onClick={startAdd}
        >
          <Plus className="h-4 w-4 mr-1.5" /> {t("kit.addVenue")}
        </Button>
      )}
      {mode === "add" && renderForm()}

      {loading ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-[#F6F6D6]/5 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-4 text-sm text-muted-foreground flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="h-8" onClick={() => void refresh()}>
            {t("kit.retry")}
          </Button>
        </div>
      ) : venues.length === 0 ? (
        <div className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-6 text-center">
          <MapPin className="h-6 w-6 mx-auto text-[#6E6E54] mb-2" />
          <p className="text-sm text-muted-foreground">
            {t("kit.noVenues")}
            {canEdit ? ` ${t("kit.noVenuesAdd")}` : ""}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {venues.map((v) =>
            mode === v.id ? (
              <div key={v.id}>{renderForm()}</div>
            ) : (
              <div
                key={v.id}
                className="rounded-lg bg-black/20 border border-[#F6F6D6]/10 p-3 flex items-center gap-3"
              >
                <span className="p-2 rounded-lg bg-[#F6F6D6]/5 border border-[#F6F6D6]/10 shrink-0">
                  <MapPin className="h-4 w-4 text-[#E8E8C4]/90" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#F6F6D6] truncate" title={v.name}>
                    {v.name}
                  </p>
                  {subtitleOf(v) && (
                    <p className="text-xs text-muted-foreground truncate" title={subtitleOf(v)}>
                      {subtitleOf(v)}
                    </p>
                  )}
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-[#F6F6D6]"
                      onClick={() => startEdit(v)}
                      aria-label={t("kit.editVenueAria", { name: v.name })}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteTarget(v)}
                      aria-label={t("kit.deleteVenueAria", { name: v.name })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      <ResponsiveConfirm
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o && !deleting) setDeleteTarget(null);
        }}
        title={t("kit.removeVenueTitle", { name: deleteTarget?.name ?? "" })}
        description={t("kit.removeVenueDesc")}
        confirmLabel={t("kit.removeVenue")}
        busyLabel={t("kit.removing")}
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/** The same manager inside a responsive dialog — used by the Events page button and the wizard's "Edit venues" link. */
export function VenueManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={t("kit.venuesTitle")}
      description={t("kit.venuesDesc")}
      className="sm:max-w-lg"
    >
      <div className="max-h-[60vh] overflow-y-auto pr-0.5">
        <VenueManager />
      </div>
    </ResponsiveModal>
  );
}
