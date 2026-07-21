import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "./input";

type DateInputType = "date" | "datetime-local" | "time";

export const ClearableDateInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<"input">, "type"> & { type?: DateInputType }
>(({ className, type = "date", value, onChange, disabled, ...props }, ref) => {
  const hasValue = value != null && String(value) !== "";

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    onChange?.({
      target: { value: "" },
      currentTarget: { value: "" },
    } as React.ChangeEvent<HTMLInputElement>);
  };

  const quarterHourStep = type === "time" || type === "datetime-local" ? 900 : undefined;

  return (
    <div className="relative">
      <Input
        ref={ref}
        type={type}
        value={value}
        onChange={onChange}
        disabled={disabled}
        step={quarterHourStep}
        className={cn("h-11", hasValue && !disabled && "pr-9", className)}
        {...props}
      />
      {hasValue && !disabled ? (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Clear"
          tabIndex={-1}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
});
ClearableDateInput.displayName = "ClearableDateInput";
