import { CheckCircle2, ImagePlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type EventMediaSlotKey = "cardDesktop" | "cardMobile" | "bannerDesktop" | "bannerMobile";

export const EVENT_MEDIA_SLOT_SPECS: Record<
  EventMediaSlotKey,
  { title: string; size: string; ratio: string; hint: string }
> = {
  cardDesktop: {
    title: "Desktop",
    size: "1200 × 900 px",
    ratio: "4:3",
    hint: "Upcoming events & browse cards on desktop",
  },
  cardMobile: {
    title: "Mobile",
    size: "900 × 675 px",
    ratio: "4:3",
    hint: "Upcoming events & browse cards on phones",
  },
  bannerDesktop: {
    title: "Desktop",
    size: "1920 × 640 px",
    ratio: "3:1",
    hint: "Top banner when buyers open your event page (desktop)",
  },
  bannerMobile: {
    title: "Mobile",
    size: "1080 × 600 px",
    ratio: "9:5",
    hint: "Top banner when buyers open your event page (mobile)",
  },
};

type Props = {
  slot: EventMediaSlotKey;
  url?: string;
  uploading?: boolean;
  disabled?: boolean;
  onPick: () => void;
};

export function EventMediaUploadZone({ slot, url, uploading, disabled, onPick }: Props) {
  const spec = EVENT_MEDIA_SLOT_SPECS[slot];
  const label = `${spec.title} flyer (${spec.size})`;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-medium">{spec.title}</p>
        <Badge variant="outline" className="font-normal text-[10px] tabular-nums">
          {spec.size} · {spec.ratio}
        </Badge>
        {url && !uploading ? (
          <Badge variant="outline" className="gap-1 border-success/40 bg-success/10 text-success font-normal">
            <CheckCircle2 className="h-3 w-3" aria-hidden />
            Uploaded
          </Badge>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{spec.hint}</p>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={url ? `Replace ${label}` : `Upload ${label}`}
        className={cn(
          "border-2 rounded-xl p-6 text-center transition-colors",
          disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
          url ? "border-success/40 bg-success/5 hover:border-success/60" : "border-dashed border-border hover:border-primary/50",
        )}
        onClick={() => !disabled && onPick()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onPick();
          }
        }}
      >
        {uploading ? (
          <p className="text-sm text-muted-foreground">Uploading…</p>
        ) : url ? (
          <div className="space-y-2">
            <img src={url} alt={`${spec.title} preview`} className="max-h-36 mx-auto rounded-lg object-cover shadow-sm" />
            <p className="text-xs text-muted-foreground">Click to replace</p>
          </div>
        ) : (
          <>
            <ImagePlus className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Click to upload (png, jpg, webp — max 8 MB)</p>
          </>
        )}
      </div>
    </div>
  );
}
