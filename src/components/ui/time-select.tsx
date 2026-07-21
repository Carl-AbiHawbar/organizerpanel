import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildQuarterHourTimeOptions } from "@/lib/timeSlots";

const TIME_OPTIONS = buildQuarterHourTimeOptions();

type TimeSelectProps = {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
};

/** Dropdown time picker — quarter-hour slots only (easier than native time spinners). */
export function TimeSelect({
  value,
  onChange,
  className,
  disabled,
  placeholder = "Pick a time",
}: TimeSelectProps) {
  const hasValue = value != null && String(value) !== "";

  const emit = (next: string) => {
    onChange({
      target: { value: next },
      currentTarget: { value: next },
    } as React.ChangeEvent<HTMLInputElement>);
  };

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    emit("");
  };

  return (
    <div className="relative">
      <Select value={hasValue ? value : undefined} onValueChange={emit} disabled={disabled}>
        <SelectTrigger className={cn("h-11", hasValue && !disabled && "pr-9", className)}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {TIME_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hasValue && !disabled ? (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring z-10"
          aria-label="Clear time"
          tabIndex={-1}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
