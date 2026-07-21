# Named-widget light-mode audit (Trophy / Returning-fans / Heart)

All three live in `src/pages/vendor/VendorAnalytics.tsx`, in the **HIGHLIGHT_TONE** map (lines ~381-386). Chip icon color = wrapping `<span>` class; icon inherits currentColor.

## Trophy — "Top event" chip (:876, tone "accent")
- `HIGHLIGHT_TONE.accent` = `bg-tzc-3a0d0a/60 text-tzc-e5d4cc` — self-mapped hexes, DON'T flip → dark-maroon blob on cream in light mode.
- Fix → `bg-primary/10 text-primary` (rust, flips).

## Heart / "Returning fans" (:920-927, tone "up" when pct>=50)
- `HIGHLIGHT_TONE.up` = `bg-emerald-500/15 text-emerald-300`. emerald-300 = raw #6ee7b7 cold mint/teal (reads "blue"), NOT remapped (config only overrides emerald 400/500) → same cold color in light.
- Fix → `bg-primary/10 text-primary`.

## down tone (:385, latent) = `bg-red-500/15 text-red-300` — red-500 raw #ef4444
- Fix → `bg-destructive/10 text-destructive`.

## NOT bugs (already flip): ChartSection Trophy :1586, Heart :1869 (text-tzc-e8e8c4), Repeat StatCard :1810, returning-buyers pie ink.red.

## Other: guestTypeBadgeClass (src/lib/guestList.ts:106-119) rainbow sky/violet/fuchsia/rose/cyan; toast.tsx:72 ring-red-600. VendorLayout + dashboard clean of blue/green.
