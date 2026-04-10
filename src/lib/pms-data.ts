import type { ModuleKey } from "@/lib/pms";

export type ModuleInfo = {
  key: ModuleKey;
  name: string;
  shortDescription: string;
  outcomes: string[];
  href: string;
};

export const moduleList: ModuleInfo[] = [
  {
    key: "dashboard",
    name: "Dashboard",
    shortDescription: "Live operations view for owners and front desk.",
    outcomes: ["Today KPIs", "Alerts", "Quick actions"],
    href: "/",
  },
  {
    key: "reservations",
    name: "Reservations",
    shortDescription: "Create, modify, and track reservation lifecycle.",
    outcomes: ["New booking", "No-show handling", "Source tracking"],
    href: "/reservations",
  },
  {
    key: "front-desk",
    name: "Front Desk",
    shortDescription: "Check-in, stay operations, and check-out in one flow.",
    outcomes: ["Check-in wizard", "Room move", "Stay extension"],
    href: "/front-desk",
  },
  {
    key: "rooms",
    name: "Room Management",
    shortDescription: "Room inventory and status board.",
    outcomes: ["Room board", "OOO/OOS states", "Capacity rules"],
    href: "/rooms",
  },
  {
    key: "housekeeping",
    name: "Housekeeping",
    shortDescription: "Cleaning workflow with priority states.",
    outcomes: ["Task board", "SLA tracking", "Status sync"],
    href: "/housekeeping",
  },
  {
    key: "billing",
    name: "Billing & Payments",
    shortDescription: "Folio, collections, and payment tracking.",
    outcomes: ["Folio ledger", "Split payments", "Refund controls"],
    href: "/billing",
  },
  {
    key: "guests",
    name: "Guest CRM",
    shortDescription: "Guest profile and compliance data.",
    outcomes: ["Guest profile", "Flags", "KYC fields"],
    href: "/guests",
  },
  {
    key: "reports",
    name: "Reports",
    shortDescription: "Daily operations and owner-level metrics.",
    outcomes: ["Occupancy", "Revenue", "Dues aging"],
    href: "/reports",
  },
  {
    key: "staff",
    name: "Staff & Roles",
    shortDescription: "Role permissions and staff controls.",
    outcomes: ["Role matrix", "Shift ownership", "Action logs"],
    href: "/staff",
  },
  {
    key: "settings",
    name: "Settings",
    shortDescription: "Property, policy, tax, and billing setup.",
    outcomes: ["Tax rules", "Charge rules", "Property profile"],
    href: "/settings",
  },
];
