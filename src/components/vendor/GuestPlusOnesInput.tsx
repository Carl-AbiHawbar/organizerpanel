import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizePlusOnes } from "@/lib/guestList";
import { cn } from "@/lib/utils";

const PRESETS = [0, 1, 2, 3, 5] as const;

export function GuestPlusOnesInput({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  className?: string;
}) {
  const safe = normalizePlusOnes(value);
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs">Plus-ones</Label>
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map((n) => (
          <Button
            key={n}
            type="button"
            variant={safe === n ? "default" : "outline"}
            size="sm"
            className={cn("h-8 px-2.5 text-xs tabular-nums", safe === n && "bg-primary hover:bg-primary/90")}
            onClick={() => onChange(n)}
          >
            {n === 0 ? "None" : `+${n}`}
          </Button>
        ))}
        <Input
          type="number"
          min={0}
          max={99}
          className="h-8 w-[4.5rem] text-xs tabular-nums"
          value={safe}
          onChange={(e) => onChange(normalizePlusOnes(e.target.value))}
          aria-label="Custom plus-one count"
        />
      </div>
      <p className="text-[11px] text-muted-foreground">
        Door staff check in the guest once, then each plus-one separately.
      </p>
    </div>
  );
}
