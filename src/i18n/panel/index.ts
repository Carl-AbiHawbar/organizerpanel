// Merged organizer-panel translations. Each page/module keeps its own file so
// the dictionaries stay reviewable; this barrel flattens them per language for
// LanguageContext's t() lookup. Keys are page-prefixed ("events.", "orders.", …)
// so modules can never collide with each other or the public-site dictionary.
import type { PanelDict, PanelLang } from "./types";
import account from "./account";
import analytics from "./analytics";
import assistant from "./assistant";
import attendees from "./attendees";
import audit from "./audit";
import checkin from "./checkin";
import createEvent from "./createEvent";
import dashboard from "./dashboard";
import eventDetail from "./eventDetail";
import events from "./events";
import finance from "./finance";
import installments from "./installments";
import kit from "./kit";
import layout from "./layout";
import orders from "./orders";
import pr from "./pr";
import refunds from "./refunds";
import settings from "./settings";
import users from "./users";

const modules = [
  account,
  analytics,
  assistant,
  attendees,
  audit,
  checkin,
  createEvent,
  dashboard,
  eventDetail,
  events,
  finance,
  installments,
  kit,
  layout,
  orders,
  pr,
  refunds,
  settings,
  users,
];

export const panelTranslations: Record<PanelLang, PanelDict> = { en: {}, fr: {}, ar: {} };
for (const m of modules) {
  Object.assign(panelTranslations.en, m.en);
  Object.assign(panelTranslations.fr, m.fr);
  Object.assign(panelTranslations.ar, m.ar);
}
