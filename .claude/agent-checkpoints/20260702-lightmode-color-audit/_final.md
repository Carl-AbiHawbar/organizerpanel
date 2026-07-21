# FINAL — light-mode color/widget fixes (org-panel) — 2026-07-02

Goal: no off-palette (esp. blue) in light mode; monochrome cream/ink/rust only. + black emblem on light.

## Applied (all typecheck-clean; 6 remaining tsc errors are PRE-EXISTING in untouched files)
1. **VendorAnalytics.tsx HIGHLIGHT_TONE** — Trophy (`accent`), Heart/"returning fans" (`up`), `down`.
   - accent `bg-tzc-3a0d0a/60 text-tzc-e5d4cc`→`bg-tzc-aa2c1f/15 text-tzc-f6f6d6` (was dark-maroon blob)
   - up `bg-emerald-500/15 text-emerald-300`→`bg-tzc-f6f6d6/10 text-tzc-f6f6d6` (emerald-300 = raw cold mint, "blue")
   - down `bg-red-500/15 text-red-300`→`bg-destructive/10 text-destructive`
   - Now cream/ink icons via `text-tzc-f6f6d6` (flips 246,246,214→23,16,8).
2. **useChartInk.ts** — chart green `#6E9E6E`/`#3E7A3E`→warm olive `#8C8A5A`/`#5C5A2E` (field + series[3], both themes).
3. **guestList.ts guestTypeBadgeClass** — sky/violet/fuchsia/rose/cyan/emerald badges → neutral cream badge; sponsor/host → `bg-destructive/10 text-destructive`.
4. **index.css** — auth "Verify!" `#facc15`→`#E8E8C4` cream + separator; OTP placeholder cool-white→cream.
5. **FooterReplica.css** — `--footer-green-bright #63DF64`→cream `#F6EFCB` (CTA + score dot); green-dark→ink.
6. **SeatMapCanvas.tsx** — blue snap-guides `#52B6E8`→rust `#AA2C1F` (x2).
7. **toast.tsx** — destructive `ring-offset-red-600`→`ring-offset-destructive`.
8. **Emblem** — generated `public/im-org/IAMO-LOGO-Emblem-ink.png` (RGB→#171008, alpha kept). `organizerBrand.ts` +`ORG_EMBLEM_LIGHT`. `VendorLayout` `useTheme()`→`emblemSrc` in BOTH `VendorLayoutInner` (sidebar+mobile) and `AccountMenuOverlay` (3 img sites).

## Left intentionally (flagged to user): ThemeToggle iOS-green pill, Google logo, seat-map tier palette.

## Verify: tsc clean in edited files; tzc classes exist; emblem PNG valid; --tz-f6f6d6 flips cream→ink. Live screenshot skipped (box OOMs under vite+Claude per memory). graphify auto-rebuilds via cron.
