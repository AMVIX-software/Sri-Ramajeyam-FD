"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Layers,
  Users,
  CalendarCheck2,
  History,
  HandCoins,
  PiggyBank,
  FileText,
  BarChart3,
  Megaphone,
  Bell,
  Shield,
  ClipboardList,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  ChevronDown,
  Landmark,
} from "lucide-react";
import { BrandLogo, DemoBanner, LanguageSwitcher, ThemeSwitcher } from "@/components/common/CommonUi";
import { useAppPreferences } from "@/i18n/I18nContext";
import { useAuth } from "@/providers/auth-provider";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  titleKey: string;
  items: NavItem[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    titleKey: "nav.overview",
    items: [{ href: "/admin/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard }],
  },
  {
    titleKey: "nav.management",
    items: [
      { href: "/admin/groups", labelKey: "nav.groups", icon: Layers },
      { href: "/admin/members", labelKey: "nav.members", icon: Users },
    ],
  },
  {
    titleKey: "nav.transactions",
    items: [
      { href: "/admin/collections", labelKey: "nav.collections", icon: CalendarCheck2 },
      { href: "/admin/payments", labelKey: "nav.paymentHistory", icon: History },
      { href: "/admin/payouts", labelKey: "nav.payouts", icon: HandCoins },
      { href: "/admin/borrowings", labelKey: "nav.borrowings", icon: Landmark },
      { href: "/admin/savings", labelKey: "nav.savings", icon: PiggyBank },
    ],
  },
  {
    titleKey: "nav.documents",
    items: [
      { href: "/admin/receipts", labelKey: "nav.receipts", icon: FileText },
      { href: "/admin/reports", labelKey: "nav.reports", icon: BarChart3 },
    ],
  },
  {
    titleKey: "nav.communication",
    items: [
      { href: "/admin/announcements", labelKey: "nav.announcements", icon: Megaphone },
      { href: "/admin/notifications", labelKey: "nav.notifications", icon: Bell },
    ],
  },
  {
    titleKey: "nav.administration",
    items: [
      { href: "/admin/users", labelKey: "nav.usersPermissions", icon: Shield },
      { href: "/admin/audit-logs", labelKey: "nav.auditLogs", icon: ClipboardList },
      { href: "/admin/settings", labelKey: "nav.settings", icon: Settings },
    ],
  },
];

export function AdminShell({
  title,
  breadcrumbs,
  children,
}: {
  title: string;
  breadcrumbs?: { label: string; href?: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useAppPreferences();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const actionItemsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("action-items-badge"),
    queryFn: () => dashboardService.getAdminActionItems({ limit: 1 }),
    enabled: Boolean(user && user.role === "ADMIN"),
    staleTime: 60_000,
  });

  const actionCount = actionItemsQuery.data?.summary?.totalActionCount ?? 0;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    router.push(`/admin/members?q=${encodeURIComponent(globalSearch.trim())}`);
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setMobileOpen(false);
    await logout();
  };

  const displayName = user?.name ?? "Administrator";

  const renderSidebarLinks = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-[var(--border-soft)] px-4">
        <Link href="/admin/dashboard" onClick={() => setMobileOpen(false)}>
          <BrandLogo compact={!isMobile && collapsed} />
        </Link>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-[var(--text-secondary)]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Admin Navigation">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.titleKey}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {t(group.titleKey)}
              </div>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/admin/dashboard" && pathname.startsWith(`${item.href}/`));
                const translated = t(item.labelKey);
                const label = translated === item.labelKey ? item.href.replace("/admin/", "") : translated;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={!isMobile && collapsed ? label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#DCFCE7] text-[#14532D] dark:bg-[#14532D] dark:text-[#DCFCE7]"
                          : "text-[var(--text-secondary)] hover:bg-slate-100 hover:text-[var(--text-primary)] dark:hover:bg-slate-800/60",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active && "text-[#166534] dark:text-emerald-300",
                        )}
                      />
                      {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border-soft)] p-3 space-y-1">
        <Link
          href="/admin/profile"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-slate-100 hover:text-[var(--text-primary)] dark:hover:bg-slate-800/60",
            pathname === "/admin/profile" && "bg-[#DCFCE7] text-[#14532D]",
          )}
        >
          <UserCircle className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.profile")}</span>}
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.logout")}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <DemoBanner />
      <div className="flex flex-1 min-w-0">
        <aside
          className={cn(
            "no-print hidden lg:flex flex-col border-r border-[var(--border-soft)] bg-[var(--surface)] transition-all duration-200 shrink-0 sticky top-0 h-screen",
            collapsed ? "w-[74px]" : "w-64",
          )}
        >
          {renderSidebarLinks(false)}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--surface)] border-r border-[var(--border-soft)] h-full">
              {renderSidebarLinks(true)}
            </aside>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
          <header className="no-print sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--surface)]/95 backdrop-blur-sm">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] text-[var(--text-primary)]"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  {breadcrumbs && breadcrumbs.length > 0 && (
                    <nav
                      aria-label="Breadcrumb"
                      className="hidden sm:flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      {breadcrumbs.map((b, idx) => (
                        <React.Fragment key={`${b.label}-${idx}`}>
                          {idx > 0 && <span>/</span>}
                          {b.href ? (
                            <Link href={b.href} className="hover:text-[var(--text-primary)]">
                              {b.label}
                            </Link>
                          ) : (
                            <span>{b.label}</span>
                          )}
                        </React.Fragment>
                      ))}
                    </nav>
                  )}
                  <h1 className="truncate text-base sm:text-lg font-bold text-[var(--text-primary)]">
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <form onSubmit={handleSearchSubmit} className="hidden md:flex relative w-56">
                  <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder={t("common.search")}
                    className="h-9 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] pl-9 pr-3 text-xs text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                  />
                </form>

                <Link
                  href="/admin/notifications"
                  aria-label="Action alerts"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Bell className="h-4 w-4" />
                  {actionCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                      {actionCount > 99 ? "99+" : actionCount}
                    </span>
                  )}
                </Link>

                <LanguageSwitcher />
                <ThemeSwitcher />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((o) => !o)}
                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-2.5 text-xs font-medium cursor-pointer"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#166534] text-[11px] font-bold text-white">
                      {displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden sm:inline max-w-[120px] truncate text-[var(--text-primary)]">
                      {displayName}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-2 shadow-xl z-50">
                      <div className="px-3 py-2 border-b border-[var(--border-soft)]">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {displayName}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {user?.role ?? "ADMIN"} • {user?.phoneNumber ?? ""}
                        </p>
                      </div>
                      <div className="pt-1 space-y-0.5">
                        <Link
                          href="/admin/profile"
                          onClick={() => setProfileMenuOpen(false)}
                          className="block rounded-lg px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {t("nav.profile")}
                        </Link>
                        <Link
                          href="/change-password"
                          onClick={() => setProfileMenuOpen(false)}
                          className="block rounded-lg px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {t("nav.changePassword")}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleLogout()}
                          className="w-full text-left block rounded-lg px-3 py-1.5 text-xs text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          {t("nav.logout")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
        </div>
      </div>
    </div>
  );
}
