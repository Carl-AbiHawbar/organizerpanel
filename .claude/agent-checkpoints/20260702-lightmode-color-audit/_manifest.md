# Run: Light-mode color/widget audit + fixes (org-panel)

**User prompt (verbatim):** "@org-panel/ i should go over the system when put in light mode, somethings some widgets are not very clear or well placed one the theme color like the trophy or the return fans the heart is blue and not clear also the logo i should use the black emblem when its white theme , please its good that youy didnt change anything but make sure the widgets and stuff all are colors matching no blue or stuff like that"

**Goal:** In light mode, no off-palette colors (esp. blue). Monochrome theme = cream/ink/rust only. Named culprits: trophy icon, "returning fans" widget, heart icon (blue). Also: swap app emblem to a BLACK version when `html.light`.

**Context:** Theme flips via `--tz-*` vars (`html.light`). tailwind.config remaps amber/zinc/red/emerald→cream vars (SAFE). blue/sky/indigo/cyan/violet/purple/pink/teal/green/lime/yellow/orange are NOT remapped → render raw → these are the bugs. Emblem = `/im-org/IAMO-LOGO-Emblem-white.png` (white, in `src/lib/organizerBrand.ts` as ORG_EMBLEM), rendered in VendorLayout x3 + OrganizerLogin + Footer.

## Agents
- **color-audit** — global off-palette color inventory across src. status: DONE → color-audit.md
- **named-widgets** — deep-dive trophy / returning-fans / heart + confirm exact fixes. status: DONE → named-widgets.md
- Synthesis + all fixes applied → `_final.md`. status: DONE

## Synthesis
- `_final.md` — merged fix list → then apply edits.
