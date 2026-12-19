"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2, CheckSquare, ChevronsLeft, ChevronsRight, FileText, Hexagon, LogOut, Mail, Menu, Phone, Plus, Receipt, X,
} from "lucide-react";
import { useAuth } from "@/components/auth";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/misc";
import { useSettings, useTable } from "@/lib/db";
import { setCurrency, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";
import { useSampleDataBootstrap } from "./bootstrap";

export function AppShell({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [loading, session, router]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Shell only renders in the browser (after the session check), so localStorage is available here.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar-collapsed") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }
  const settings = useSettings();
  const seeding = useSampleDataBootstrap(settings.data);
  const tasks = useTable("tasks");
  const invoices = useTable("invoices");

  if (settings.data) setCurrency(settings.data.currency);

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem("sidebar-collapsed", c ? "0" : "1");
      return !c;
    });
  };

  const today = todayISO();
  const overdueTasks = (tasks.data ?? []).filter((t) => t.status !== "done" && t.due_date && t.due_date < today).length;
  const overdueInvoices = (invoices.data ?? []).filter((i) => i.effective_status === "overdue").length;
  const counts: Record<string, number> = { "/tasks": overdueTasks, "/invoices": overdueInvoices };

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const sidebar = (mobile: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 items-center gap-2.5 border-b border-line px-4", collapsed && !mobile && "justify-center px-0")}>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand/15 ring-1 ring-brand/30">
          <Hexagon className="h-4 w-4 text-[#a2a9ff]" />
        </div>
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <div className="text-[13px] font-semibold leading-tight">AgencyOS</div>
            <div className="truncate text-[11px] text-faint">{settings.data?.business_name ?? " "}</div>
          </div>
        )}
        {mobile && (
          <button type="button" className="ml-auto text-muted" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {NAV.map((item) => {
          const active = isActive(item.href);
          const count = counts[item.href];
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed && !mobile ? item.label : undefined}
              className={cn(
                "group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                active ? "bg-white/[0.07] text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg",
                collapsed && !mobile && "justify-center px-0",
              )}
            >
              <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-[#a2a9ff]" : "text-faint group-hover:text-muted")} />
              {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
              {!!count && (
                <span
                  className={cn(
                    "rounded-full bg-expense/15 px-1.5 text-[10px] font-semibold text-[#ff7b7f] tabular",
                    collapsed && !mobile ? "absolute right-1 top-0.5 px-1" : "ml-auto",
                  )}
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <UserFooter collapsed={collapsed && !mobile} />
      {!mobile && (
        <button
          type="button"
          onClick={toggle}
          className="flex h-10 items-center justify-center gap-2 border-t border-line text-xs text-faint hover:text-fg"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "no-print sticky top-0 hidden h-screen shrink-0 border-r border-line bg-surface/60 transition-[width] duration-200 lg:block",
          collapsed ? "w-[60px]" : "w-[232px]",
        )}
      >
        {sidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] border-r border-line bg-surface animate-slide-up">{sidebar(true)}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-md lg:px-8">
          <button type="button" className="text-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="text-[13px] text-muted">{NAV.find((n) => isActive(n.href))?.label}</div>
          <div className="ml-auto flex items-center gap-2">
            {seeding && (
              <span className="flex items-center gap-2 text-xs text-muted">
                <Spinner className="h-3 w-3" /> Loading sample data…
              </span>
            )}
            <QuickAdd />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 animate-fade-in lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function UserFooter({ collapsed }: { collapsed: boolean }) {
  const { session, signOut } = useAuth();
  const email = session?.user.email ?? "";
  return (
    <div className={cn("flex items-center gap-2 border-t border-line p-3", collapsed && "justify-center p-2")}>
      {!collapsed && <div className="min-w-0 flex-1 truncate text-xs text-muted" title={email}>{email}</div>}
      <button type="button" onClick={signOut} className="rounded-md p-1.5 text-faint hover:bg-white/5 hover:text-fg" title="Sign out" aria-label="Sign out">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

const QUICK = [
  { href: "/leads?new=1", label: "Lead", icon: Building2 },
  { href: "/calls?new=1", label: "Call log", icon: Phone },
  { href: "/emails?new=1", label: "Email", icon: Mail },
  { href: "/tasks?new=1", label: "Task", icon: CheckSquare },
  { href: "/invoices/new", label: "Invoice", icon: FileText },
  { href: "/finances?new=expense", label: "Expense", icon: Receipt },
];

function QuickAdd() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button variant="primary" size="sm" onClick={() => setOpen((o) => !o)}>
        <Plus className="h-3.5 w-3.5" /> New
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-line-strong bg-surface-2 p-1 shadow-xl shadow-black/40 animate-scale-in">
          {QUICK.map((q) => (
            <Link key={q.href} href={q.href} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-fg hover:bg-white/5">
              <q.icon className="h-3.5 w-3.5 text-muted" /> {q.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
