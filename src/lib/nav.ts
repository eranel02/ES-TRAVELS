import type { LucideIcon } from "lucide-react";
import {
  Bot,
  BriefcaseBusiness,
  CalendarDays,
  CreditCard,
  FileStack,
  FileText,
  FolderLock,
  Gauge,
  LayoutTemplate,
  ListTodo,
  Map as MapIcon,
  MessagesSquare,
  PieChart,
  Plane,
  Settings,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import type { Permission } from "@/lib/auth/permissions";

export type NavKey =
  | "dashboard"
  | "leads"
  | "customers"
  | "quotations"
  | "bookings"
  | "itineraries"
  | "payments"
  | "suppliers"
  | "calendar"
  | "tasks"
  | "documents"
  | "messages"
  | "reports"
  | "templates"
  | "ai"
  | "team"
  | "settings";

export type NavItem = {
  key: NavKey;
  /** Path segment under /a/[agency]; "" for the dashboard. */
  segment: string;
  icon: LucideIcon;
  /** Any of these permissions shows the item. Empty = every member. */
  anyOf: Permission[];
  /** Phase in which the module is implemented. */
  phase: number;
};

export type NavGroup = { key: "overview" | "sales" | "operations" | "finance" | "workspace" | "admin"; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", segment: "", icon: Gauge, anyOf: [], phase: 1 },
      { key: "calendar", segment: "calendar", icon: CalendarDays, anyOf: [], phase: 6 },
      { key: "tasks", segment: "tasks", icon: ListTodo, anyOf: [], phase: 6 },
    ],
  },
  {
    key: "sales",
    items: [
      { key: "leads", segment: "leads", icon: UserPlus, anyOf: ["leads.manage", "leads.view_all"], phase: 2 },
      { key: "customers", segment: "customers", icon: Users, anyOf: ["customers.manage", "customers.view_all"], phase: 2 },
      { key: "quotations", segment: "quotations", icon: FileText, anyOf: ["quotations.manage"], phase: 3 },
      { key: "messages", segment: "messages", icon: MessagesSquare, anyOf: ["customers.manage"], phase: 5 },
    ],
  },
  {
    key: "operations",
    items: [
      { key: "bookings", segment: "bookings", icon: Plane, anyOf: ["bookings.manage", "finance.view"], phase: 4 },
      { key: "itineraries", segment: "itineraries", icon: MapIcon, anyOf: ["itineraries.manage"], phase: 5 },
      { key: "suppliers", segment: "suppliers", icon: Truck, anyOf: ["suppliers.manage"], phase: 4 },
      { key: "documents", segment: "documents", icon: FolderLock, anyOf: ["documents.manage"], phase: 5 },
    ],
  },
  {
    key: "finance",
    items: [
      { key: "payments", segment: "payments", icon: CreditCard, anyOf: ["finance.view", "finance.manage"], phase: 4 },
      { key: "reports", segment: "reports", icon: PieChart, anyOf: ["reports.view"], phase: 6 },
    ],
  },
  {
    key: "workspace",
    items: [
      { key: "templates", segment: "templates", icon: LayoutTemplate, anyOf: ["templates.manage"], phase: 3 },
      { key: "ai", segment: "ai", icon: Bot, anyOf: ["ai.use"], phase: 6 },
    ],
  },
  {
    key: "admin",
    items: [
      { key: "team", segment: "team", icon: BriefcaseBusiness, anyOf: ["team.view", "team.manage"], phase: 1 },
      { key: "settings", segment: "settings", icon: Settings, anyOf: [], phase: 1 },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
export const PLANNED_SEGMENTS = new Map(
  ALL_NAV_ITEMS.filter((i) => i.phase > 1).map((i) => [i.segment, i] as const),
);

export function visibleGroups(has: (p: Permission) => boolean): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.anyOf.length === 0 || i.anyOf.some(has)),
  })).filter((g) => g.items.length > 0);
}

export const QUICK_CREATE = [
  { key: "lead", icon: UserPlus, phase: 2 },
  { key: "customer", icon: Users, phase: 2 },
  { key: "quotation", icon: FileText, phase: 3 },
  { key: "booking", icon: Plane, phase: 4 },
  { key: "itinerary", icon: MapIcon, phase: 5 },
  { key: "payment", icon: CreditCard, phase: 4 },
  { key: "task", icon: FileStack, phase: 6 },
] as const;
