import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Calendar,
  Armchair,
  Ticket,
  Undo2,
  Users,
  ScanLine,
  Megaphone,
  Tag,
  BarChart3,
  Wallet,
  UserCog,
  Settings,
  ScrollText,
} from "lucide-react";

// Single source of truth for the organizer-panel navigation. Shared by
// VendorLayout (sidebar / mobile nav) AND VendorAccessDenied (the "pages you
// can access" list) so the two never drift. `label`/`short` hold i18n keys —
// translate with t() at render. `module` is the permission gate checked via
// useOrganizer().can(module, "view").
export interface VendorNavLink {
  label: string;
  short?: string;
  href: string;
  icon: LucideIcon;
  module: string;
}

export const sidebarLinks: VendorNavLink[] = [
  { label: "layout.navDashboard", short: "layout.navDashboardShort", href: "/vendor/dashboard", icon: LayoutDashboard, module: "dashboard" },
  { label: "layout.navEvents", href: "/vendor/events", icon: Calendar, module: "events" },
  { label: "layout.navOrders", href: "/vendor/orders", icon: Ticket, module: "orders" },
  { label: "layout.navAttendees", href: "/vendor/attendees", icon: Users, module: "attendees" },
  { label: "layout.navCheckin", short: "layout.navCheckinShort", href: "/vendor/checkin", icon: ScanLine, module: "checkin" },
  { label: "layout.navPr", href: "/vendor/pr", icon: Megaphone, module: "pr" },
  { label: "layout.navCoupons", href: "/vendor/coupons", icon: Tag, module: "events" },
  { label: "layout.navRefunds", href: "/vendor/refunds", icon: Undo2, module: "orders" },
  { label: "layout.navAnalytics", href: "/vendor/analytics", icon: BarChart3, module: "analytics" },
  { label: "layout.navFinance", href: "/vendor/finance", icon: Wallet, module: "finance" },
  { label: "layout.navUsers", short: "layout.navUsersShort", href: "/vendor/users", icon: UserCog, module: "users" },
  { label: "layout.navSettings", href: "/vendor/settings", icon: Settings, module: "settings" },
  { label: "layout.navAudit", short: "layout.navAuditShort", href: "/vendor/audit-log", icon: ScrollText, module: "audit" },
  // Seat Map Studio shares the "events" permission. Kept at the bottom as a design tool.
  { label: "layout.navSeatMaps", short: "layout.navSeatMapsShort", href: "/vendor/seat-maps", icon: Armchair, module: "events" },
];

// The four thumb-reachable tabs on phones; everything else lives in the "More" sheet.
export const MOBILE_TAB_MODULES = ["dashboard", "events", "checkin", "orders"];

// Desktop only: these three are pulled OUT of the scrolling nav and pinned to the
// bottom of the sidebar as a decoupled "utilities + studio" footer. Matched by href
// (Seat Map Studio shares the "events" module, so module-matching isn't enough).
export const SIDEBAR_FOOTER_HREFS = ["/vendor/seat-maps", "/vendor/settings", "/vendor/audit-log"];
