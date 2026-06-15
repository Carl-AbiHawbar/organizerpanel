import { useState, type KeyboardEvent } from "react";
import { X, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

export const MAX_TAGS = 5;

/** Read-only tag chips (renders nothing when there are no tags). */
export function TagChips({ tags, className }: { tags?: string[]; className?: string }) {
  if (!tags?.length) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {tags.slice(0, MAX_TAGS).map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-full border border-[#E8E8C4]/15 bg-[#F6F6D6]/[0.07] px-2 py-0.5 text-[10px] font-medium text-[#D8D8B4] leading-4"
        >
          <Tag className="h-2.5 w-2.5 opacity-60" />
          {t}
        </span>
      ))}
    </span>
  );
}

/**
 * Tag editor: type and press Enter (or comma) to add, tap × to remove.
 * Hard cap of 5 tags, case-insensitive dedupe — mirrors the backend rules.
 */
export function TagInput({
  value,
  onChange,
  placeholder,
  disabled,
  className,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  // Aliased to `tr` — the map callbacks below already use `t` for each tag value.
  const { t: tr } = useLanguage();
  const [draft, setDraft] = useState("");
  const full = value.length >= MAX_TAGS;

  const commit = () => {
    const t = draft.trim().replace(/\s+/g, " ").slice(0, 24);
    setDraft("");
    if (!t || full) return;
    if (value.some((v) => v.toLowerCase() === t.toLowerCase())) return;
    onChange([...value, t]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-[#0E0E09] px-2.5 py-1.5",
        disabled && "opacity-60 pointer-events-none",
        className
      )}
    >
      {value.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-full border border-[#E8E8C4]/20 bg-[#F6F6D6]/10 px-2 py-0.5 text-xs text-[#E8E8C4]"
        >
          {t}
          <button
            type="button"
            className="rounded-full p-0.5 -mr-1 text-[#9C9C78] hover:text-[#F6F6D6]"
            // preventDefault on mousedown so removing a chip doesn't blur the
            // input and accidentally commit a half-typed draft as a tag
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange(value.filter((v) => v !== t))}
            aria-label={tr("kit.removeTag", { tag: t })}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commit}
        placeholder={full ? tr("kit.maxTags", { n: MAX_TAGS }) : placeholder ?? tr("kit.addTag")}
        disabled={disabled || full}
        className="flex-1 min-w-[7rem] bg-transparent text-sm text-[#F6F6D6] placeholder:text-[#6E6E54] outline-none py-1"
      />
    </div>
  );
}
