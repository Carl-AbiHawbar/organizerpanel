// Shared types for the organizer-panel translation modules (one file per page/module).
export type PanelLang = "en" | "ar" | "fr";
export type PanelDict = Record<string, string>;
export type PanelModule = Record<PanelLang, PanelDict>;
