"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Home,
  Layers,
  CreditCard,
  FileText,
  User,
  Bell,
  PiggyBank,
  HandCoins,
  CalendarCheck2,
  LogOut,
} from "lucide-react";
import { BrandLogo, DemoBanner, LanguageSwitcher, ThemeSwitcher } from "@/components/common/CommonUi";
import { useAppPreferences } from "@/i18n/I18nContext";
import { useAuth } from "@/providers/auth-provider";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { cn } from "@/lib/utils";

const MEMBER_DESKTOP_LINKS = [
  { href: "/member/dashboard", labelKey: "nav.home", icon: Home },
  { href: "/member/groups", labelKey: "nav.myGroups", icon: Layers },
  { href: "/member/contributions", labelKey: "nav.myContributions", icon: CalendarCheck2 },
  { href: "/member/payments", labelKey: "nav.paymentHistory", icon: CreditCard },
  { href: "/member/payouts", labelKey: "nav.payoutDetails", icon: HandCoins },
  { href: "/member/savings", labelKey: "nav.mySavings", icon: PiggyBank },
  { href: "/member/receipts", labelKey: "nav.receipts", icon: FileText },
  { href: "/member/notifications", labelKey: "nav.notifications", icon: Bell },
  { href: "/member/profile", labelKey: "nav.profile", icon: User },
];

const MEMBER_BOTTOM_TABS = [
  { href: "/member/dashboard", labelKey: "nav.home", icon: Home },
  { href: "/member/groups", labelKey: "nav.myGroups", icon: Layers },
  { href: "/member/payments", labelKey: "nav.payments", icon: CreditCard },
  { href: "/member/receipts", labelKey: "nav.receipts", icon: FileText },
  { href: "/member/profile", labelKey: "nav.profile", icon: User },
];

export function MemberShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useAppPreferences();
  const { user, memberProfile, logout } = useAuth();

  const upcomingQuery = useQuery({
    queryKey: queryKeys.dashboard.member("upcoming-badge"),
    queryFn: () => dashboardService.getMemberUpcomingPayments(),
    enabled: Boolean(user && user.role === "MEMBER"),
    staleTime: 60_000,
  });

  const dueCount = (upcomingQuery.data?.summary?.totalItems as number | undefined) ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] pb-20 md:pb-0">
      <DemoBanner />
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/member/dashboard" className="shrink-0">
              <BrandLogo compact />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[var(--text-primary)]">{title}</h1>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {memberProfile
                  ? `${memberProfile.name} (${memberProfile.memberCode})`
                  : user?.name ?? "Member Portal"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/member/notifications"
              aria-label="Upcoming dues and alerts"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)]"
            >
              <Bell className="h-4 w-4" />
              {dueCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {dueCount > 99 ? "99+" : dueCount}
                </span>
              )}
            </Link>
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 sm:px-6 py-5">
        <aside className="no-print hidden md:block w-56 shrink-0">
          <div className="sticky top-20 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-3 space-y-1">
            {MEMBER_DESKTOP_LINKS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/member/dashboard" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#DCFCE7] text-[#14532D] dark:bg-[#14532D] dark:text-[#DCFCE7]"
                      : "text-[var(--text-secondary)] hover:bg-slate-100 hover:text-[var(--text-primary)] dark:hover:bg-slate-800/60",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-[var(--border-soft)]">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
      </div>

      <nav
        aria-label="Member mobile navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-soft)] bg-[var(--surface)]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {MEMBER_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href ||
              (tab.href !== "/member/dashboard" && pathname.startsWith(`${tab.href}/`));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-[#166534] dark:text-emerald-300" : "text-[var(--text-secondary)]",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
                <span className="truncate max-w-[68px]">{t(tab.labelKey)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
