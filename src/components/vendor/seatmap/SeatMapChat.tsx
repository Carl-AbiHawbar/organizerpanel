/**
 * SeatMapChat — "describe your layout" panel for the Seat Map Studio.
 *
 * The organizer types a plain-language brief ("a 300-seat theatre with VIP, premium and
 * balcony tiers and a centre aisle") and we build a real map from it. The request goes to
 * the secure server proxy (`requestSeatMapSpec`); when no AI key is configured or we're in
 * client-only demo mode, it falls back to the offline keyword generator so the feature
 * always does *something*. Applying a result is a single undoable change in the editor.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Loader2, Send, Sparkles, Wand2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtNumber } from "@/lib/format";
import { mapTotals, type SeatMap } from "@/lib/seatMap";
import { buildMapFromSpec, describeSeatMap, generateLocalMap, parseSpec } from "@/lib/seatMapAI";
import { requestSeatMapSpec } from "@/services/organizerApi";

interface Entry {
  role: "user" | "assistant";
  text: string;
}

const CREATE_EXAMPLES = [
  "A 320-seat theatre with VIP, premium and balcony tiers and a centre aisle",
  "A club night: DJ booth, dance floor, a 400-cap GA zone and a 60-cap VIP area",
  "A gala dinner with 20 round tables of 10 around a stage and dance floor",
  "A 180-seat conference room facing a stage, single price",
];
const EDIT_EXAMPLES = [
  "Add a balcony tier of 4 rows at the back",
  "Make every tier 2 rows deeper",
  "Add a bar on the left and two entrances",
  "Turn the standing zone into round tables of 8",
];

export function SeatMapChat({
  map,
  onApply,
  onClose,
}: {
  map: SeatMap;
  onApply: (generated: SeatMap) => void;
  onClose: () => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Entry[]>([]);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const hasContent = map.elements.length > 0;

  useEffect(() => {
    const id = window.setTimeout(() => taRef.current?.focus(), 120);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [log, busy]);

  const run = async (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || busy) return;
    setLog((l) => [...l, { role: "user", text: prompt }]);
    setInput("");
    setBusy(true);
    try {
      const res = await requestSeatMapSpec({ prompt, current: hasContent ? describeSeatMap(map) : undefined });
      let generated: SeatMap;
      let note: string;
      if (res.demo || !res.configured || !res.reply) {
        generated = generateLocalMap(prompt);
        note = res.demo
          ? "Generated an offline layout (demo mode — connect the live backend + an AI key for tailored designs)."
          : !res.configured
          ? "The server has no AI key yet, so I generated an offline starting layout you can refine."
          : "Generated an offline layout.";
      } else {
        try {
          generated = buildMapFromSpec(parseSpec(res.reply), map.name);
          note = hasContent ? "Updated the layout." : "Built your layout.";
        } catch {
          generated = generateLocalMap(prompt);
          note = "I couldn't read the AI response cleanly, so I used an offline layout instead.";
        }
      }
      // On an edit, keep the organizer's existing map name — only fresh maps adopt a new name.
      if (hasContent) generated = { ...generated, name: map.name };
      onApply(generated);
      const t = mapTotals(generated);
      setLog((l) => [
        ...l,
        { role: "assistant", text: `${note} ${fmtNumber(t.total)} capacity across ${t.elements} items — tweak anything on the canvas, or undo (⌘Z).` },
      ]);
    } catch {
      setLog((l) => [...l, { role: "assistant", text: "Something went wrong generating that. Try rephrasing, or build it by hand." }]);
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void run(input);
    }
  };

  const examples = hasContent ? EDIT_EXAMPLES : CREATE_EXAMPLES;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-[#E8E8C4]/10 px-4 py-3">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shrink-0">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight text-[#F6F6D6]">Describe your layout</p>
          <p className="truncate text-xs text-[#9C9C78]">{hasContent ? "Ask for changes in plain words" : "Tell me the room and I'll draw it"}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close describe panel"
          className="grid h-8 w-8 place-items-center rounded-lg text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Transcript / intro */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {log.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-2xl rounded-tl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] p-3.5">
              <p className="text-sm text-[#E8E8C4]">
                {hasContent
                  ? "Describe a change and I'll redraw the map using your current layout as the starting point. This replaces what's on the canvas (your custom tiers are kept) — ⌘Z undoes it."
                  : "Describe the event and room — tiers, prices, stage, seats, tables or standing zones — and I'll lay it out for you."}
              </p>
            </div>
            <div>
              <p className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9C9C78]">Try</p>
              <div className="flex flex-col gap-2">
                {examples.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void run(s)}
                    disabled={busy}
                    className="rounded-xl border border-[#E8E8C4]/10 bg-black/30 px-3 py-2.5 text-left text-sm text-[#C9C9A4] transition-colors hover:border-[#AA2C1F]/30 hover:bg-[#F6F6D6]/[0.04] hover:text-[#F6F6D6] disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          log.map((m, i) => (
            <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "rounded-br-sm bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D]"
                    : "rounded-bl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] text-[#E8E8C4]"
                )}
              >
                {m.text}
              </div>
            </div>
          ))
        )}
        {busy && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] px-3.5 py-2.5 text-sm text-[#9C9C78]">
              <Loader2 className="h-4 w-4 animate-spin" /> Drawing…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-[#E8E8C4]/10 p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={1200}
            placeholder={hasContent ? "Describe a change…" : "Describe the layout you want…"}
            className="flex-1 resize-none rounded-xl border border-[#E8E8C4]/12 bg-black/25 px-3.5 py-2.5 text-sm text-[#F6F6D6] placeholder:text-[#6E6E54] focus:border-[#DCDCB0]/50 focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={() => void run(input)}
            disabled={!input.trim() || busy}
            aria-label="Generate"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_-2px_6px_rgba(0,0,0,0.2),0_0_0_1px_rgba(170,44,31,0.4)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1.5 px-1 text-center text-[10px] text-[#6E6E54]">Generating replaces the current layout — undo with ⌘Z.</p>
      </div>
    </div>
  );
}
