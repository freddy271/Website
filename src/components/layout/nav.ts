import {
  BarChart3, Building2, CheckSquare, FileText, FolderKanban, KanbanSquare, LayoutDashboard, Mail, Phone, Radar, Settings,
  Users, Wallet, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: Building2 },
  { href: "/lead-finder", label: "Lead Finder", icon: Radar },
  { href: "/pipeline", label: "Sales Pipeline", icon: KanbanSquare },
  { href: "/calls", label: "Call Logs", icon: Phone },
  { href: "/emails", label: "Emails", icon: Mail },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/finances", label: "Finances", icon: Wallet },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];
