import {
  Bell,
  CalendarRange,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  path?: string;
  implemented: boolean;
}

export const GLOBAL_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/", implemented: true },
  { id: "projects", label: "Projects", icon: FolderKanban, path: "/projects", implemented: true },
];

/** Unimplemented items stay in config for later modules; the sidebar only renders implemented items. */
export const PROJECT_NAV: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, implemented: true },
  { id: "schedule", label: "Schedule", icon: CalendarRange, implemented: true },
  { id: "members", label: "Members", icon: Users, implemented: true },
  { id: "resources", label: "Resources", icon: Package, implemented: false },
  { id: "procurement", label: "Procurement", icon: ShoppingCart, implemented: false },
  { id: "documents", label: "Documents", icon: FileText, implemented: false },
  { id: "reports", label: "Reports", icon: FileText, implemented: false },
];

export const SYSTEM_NAV: NavItem[] = [
  { id: "notifications", label: "Notifications", icon: Bell, implemented: false },
  { id: "settings", label: "Settings", icon: Settings, implemented: false },
];

export function projectPath(projectId: string, module: "overview" | "schedule" | "members"): string {
  return `/projects/${projectId}/${module}`;
}

export function scheduleWorkspacePath(projectId: string, scheduleId: string): string {
  return `/projects/${projectId}/schedule/${scheduleId}`;
}
