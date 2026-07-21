import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type WizardResourceOption = { value: string; label: string };

/**
 * AWS-style wizard picker: a Select whose dropdown header has a compact refresh
 * control so organizers can pull in venues / seat maps created while the wizard
 * stays open (e.g. Studio in another tab, or venue manager just saved).
 */
export function WizardResourceSelect({
  value,
  onValueChange,
  options,
  onRefresh,
  refreshing = false,
  placeholder,
  triggerClassName,
  emptyLabel = "Nothing saved yet",
  refreshLabel = "Refresh list",
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: WizardResourceOption[];
  onRefresh: () => void | Promise<void>;
  refreshing?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  emptyLabel?: string;
  refreshLabel?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className={triggerClassName}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-1.5 mb-1">
          <span className="text-[11px] text-muted-foreground uppercase tracking-wide">Saved</span>
          <button
            type="button"
            aria-label={refreshLabel}
            title={refreshLabel}
            disabled={refreshing}
            className={cn(
              "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground",
              "hover:bg-accent hover:text-accent-foreground disabled:opacity-50",
            )}
            onPointerDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              void onRefresh();
            }}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
        </div>
        {options.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">{emptyLabel}</p>
        ) : (
          options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  );
}
