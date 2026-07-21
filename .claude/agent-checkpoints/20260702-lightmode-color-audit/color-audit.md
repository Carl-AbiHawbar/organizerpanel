# Global off-palette color audit — org-panel light mode

Safe (remapped, flip correctly): amber, zinc, red, emerald(400/500 only), black, white, tzc-*, hsl(var(--…)).
Bugs = blue/sky/indigo/cyan/violet/purple/fuchsia/pink/rose/teal/green/lime/yellow/orange + off-palette hex.

## FIX (clear bugs)
- src/lib/guestList.ts:106-119 — guestTypeBadgeClass rainbow: sky(106) violet(108) fuchsia(111) rose(116) cyan(119). Emerald-300(113) also raw. → monochrome tzc/rust.
- src/hooks/useChartInk.ts:32,36,46,50 — chart green #6E9E6E (dark) / #3E7A3E (light). Consumer VendorAnalytics:1559 ["completed", ink.green]. → cream/gold monochrome.
- src/index.css:853 color:#facc15; :883 rgba(250,204,21,.55) — vendor-auth "Verify!" hint yellow. → rust/muted cream.
- src/index.css:936 rgba(244,244,245,.4) — OTP placeholder cool near-white. → cream.
- src/components/FooterReplica.css:7,8,245,328 — footer green #63DF64 button + score dot. → cream/rust.
- src/components/vendor/seatmap/SeatMapCanvas.tsx:802,805 stroke="#52B6E8" — blue snap guides. → rust.
- src/components/ui/toast.tsx:72 — focus:ring-red-600 / ring-offset-red-600 (raw). → ring-destructive.

## INTENTIONAL EXCEPTIONS (leave — flag only)
- ThemeToggle.tsx:25,27 iOS green #34C759 — deliberate iPhone-style switch (comment says fixed). Green not blue; standalone control. LEAVE (offer to mono if wanted).
- OrganizerLogin.tsx:281-284 Google logo brand colors — 3rd-party brand mark, full-color is compliant. LEAVE.
- seatMap.ts / seatMapAI.ts (~50 hexes) — categorical seat PRICING-TIER legend on always-dark editor canvas; distinct hues are functional. LEAVE.
- OrganizerLogin emblem flame gradient / metal knob grays — decorative brand. LEAVE.

## LOGO
- ORG_EMBLEM = /im-org/IAMO-LOGO-Emblem-white.png (white glowing "t"). Rendered VendorLayout x3 (~592, ~810, ~1455). Invisible on cream light canvas → need BLACK/ink emblem when html.light.
