"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Layers,
  IndianRupee,
  CalendarClock,
  AlertCircle,
  HandCoins,
  PiggyBank,
  Download,
} from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState, StatCard } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

export default function MemberDashboardPage() {
  const { t, hasKey, locale } = useAppPreferences();
  const categoryLabel = (c: string) =>
    hasKey(`dueCategories.${c}`) ? t(`dueCategories.${c}`) : c.replace(/_/g, " ");
  const methodLabel = (m: string) => (hasKey(`methods.${m}`) ? t(`methods.${m}`) : m);

  const summaryQuery = useQuery({
    queryKey: queryKeys.dashboard.member("summary"),
    queryFn: () => dashboardService.getMemberSummary(),
  });

  const upcomingQuery = useQuery({
    queryKey: queryKeys.dashboard.member("upcoming-payments"),
    queryFn: () => dashboardService.getMemberUpcomingPayments(),
  });

  const txQuery = useQuery({
    queryKey: queryKeys.dashboard.member("recent-transactions"),
    queryFn: () => dashboardService.getMemberRecentTransactions(),
  });

  if (summaryQuery.isError) {
    return (
      <MemberShell title={t("nav.home")}>
        <ErrorState error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
      </MemberShell>
    );
  }

  const loading = summaryQuery.isLoading;
  const summary = summaryQuery.data?.summary;
  const member = summary?.memberProfile;
  const upcoming = upcomingQuery.data?.data ?? [];
  const recentTx = txQuery.data?.data ?? [];
  const recentReceipts = summary?.recentReceipts ?? [];

  return (
    <MemberShell title={t("nav.home")}>
      <div className="space-y-5">
        <Card className="bg-gradient-to-br from-[#166534] to-[#14532D] text-white border-none">
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-medium text-emerald-100">
                {member?.memberCode ?? t("memberPages.dashboard.memberFallback")}
              </span>
              <span className="text-xs text-[#C9A227] font-semibold">
                {locale === "ta" ? "ஸ்ரீ ராமஜெயம்" : "Sri Ramajeyam"}
              </span>
            </div>
            <h2 className="text-xl font-bold">
              {t("dashboard.welcomeMember")}, {member?.name ?? t("memberPages.dashboard.memberFallback")}
            </h2>
            <p className="text-xs text-emerald-100">
              {t("memberPages.dashboard.enrollmentSummary", {
                total: summary?.totalEnrollments ?? 0,
                regular: summary?.activeRegularChitEnrollments ?? 0,
                fund: summary?.activeFundChitEnrollments ?? 0,
              })}
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title={t("memberPages.dashboard.totalPaidTitle")}
            value={formatPaiseToINR(summary?.totalActualSavingsAndContributionsPaidPaise)}
            subtitle={t("memberPages.dashboard.issuedReceipts", { count: summary?.recentReceiptsCount ?? 0 })}
            icon={IndianRupee}
            tone="success"
            loading={loading}
            href="/member/payments"
          />
          <StatCard
            title={t("dashboard.myOutstanding")}
            value={formatPaiseToINR(summary?.totalOutstandingInstallmentsPaise)}
            subtitle={t("memberPages.dashboard.openObligations", { count: summary?.upcomingPaymentsCount ?? 0 })}
            icon={AlertCircle}
            tone={(summary?.totalOutstandingInstallmentsPaise ?? 0) > 0 ? "warning" : "success"}
            loading={loading}
            href="/member/contributions"
          />
          <StatCard
            title={t("memberPages.dashboard.regularPayoutTitle")}
            value={
              (summary?.regularChitPayoutReceivedPaise ?? 0) > 0
                ? formatPaiseToINR(summary?.regularChitPayoutReceivedPaise)
                : summary?.regularChitPayoutStatus
                  ? t("memberPages.dashboard.receivedPending", { received: summary.regularChitPayoutStatus.receivedCount, pending: summary.regularChitPayoutStatus.notReceivedCount })
                  : "—"
            }
            subtitle={
              summary?.regularChitPayoutStatus
                ? t("memberPages.dashboard.openRequests", { count: summary.regularChitPayoutStatus.pendingRequestsCount })
                : t("memberPages.dashboard.noPayoutRequests")
            }
            icon={HandCoins}
            tone="gold"
            loading={loading}
            href="/member/payouts"
          />
          <StatCard
            title={t("memberPages.dashboard.fundDueTitle")}
            value={formatPaiseToINR(
              (summary?.fundPrincipalOutstandingPaise ?? 0) +
                (summary?.fundInterestOutstandingPaise ?? 0),
            )}
            subtitle={t("memberPages.dashboard.fundSubtitle", { count: summary?.fundAgreementsCount ?? 0, amount: formatPaiseToINR(summary?.principalRepaidPaise) })}
            icon={PiggyBank}
            loading={loading}
            href="/member/savings"
          />
          <StatCard
            title={t("memberPages.dashboard.approvedBenefitTitle")}
            value={formatPaiseToINR(summary?.approvedMaturityBenefitPaise)}
            subtitle={t("memberPages.dashboard.estMaxEligible", { amount: formatPaiseToINR(summary?.estimatedEligibleSavingsInterestPaise) })}
            icon={CalendarClock}
            tone="gold"
            loading={loading}
            href="/member/savings"
          />
          <StatCard
            title={t("memberPages.dashboard.activeGroupsTitle")}
            value={summary?.totalEnrollments ?? 0}
            subtitle={t("memberPages.dashboard.activeGroupsSubtitle")}
            icon={Layers}
            loading={loading}
            href="/member/groups"
          />
        </div>

        {summary?.estimatedBenefitDisclaimer && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-3 text-xs text-amber-900 dark:text-amber-200">
            {summary.estimatedBenefitDisclaimer}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Upcoming Payments */}
          <Card>
            <CardHeader>
              <CardTitle>{t("memberPages.dashboard.upcomingTitle", { count: upcoming.length })}</CardTitle>
              <Link href="/member/contributions" className="text-xs text-[#166534] font-medium hover:underline">
                {t("memberPages.dashboard.viewAll")}
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingQuery.isError ? (
                <ErrorState
                  error={upcomingQuery.error}
                  onRetry={() => void upcomingQuery.refetch()}
                />
              ) : upcomingQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : upcoming.length === 0 ? (
                <EmptyState
                  title={t("memberPages.dashboard.noPendingTitle")}
                  description={t("memberPages.dashboard.noPendingDesc")}
                  icon={CalendarClock}
                />
              ) : (
                upcoming.slice(0, 5).map((u) => (
                  <div
                    key={`${u.referenceCode}-${u.dueDate}`}
                    className="rounded-xl border border-[var(--border-soft)] px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold">{u.referenceCode}</span>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {t("memberPages.dashboard.categoryDue", { category: categoryLabel(u.category), date: formatDateDDMMYYYY(u.dueDate) })}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold tabular-nums block">
                        {formatPaiseToINR(u.outstandingAmountPaise)}
                      </span>
                      <StatusBadge status={u.isOverdue ? "OVERDUE" : "PENDING"} />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Receipts */}
          <Card>
            <CardHeader>
              <CardTitle>{t("memberPages.dashboard.recentReceipts", { count: recentReceipts.length })}</CardTitle>
              <Link href="/member/receipts" className="text-xs text-[#166534] font-medium hover:underline">
                {t("memberPages.dashboard.allReceipts")}
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading ? (
                <LoadingState rows={3} />
              ) : recentReceipts.length === 0 ? (
                <EmptyState
                  title={t("memberPages.dashboard.noReceiptsTitle")}
                  description={t("memberPages.dashboard.noReceiptsDesc")}
                  icon={Download}
                />
              ) : (
                recentReceipts.slice(0, 5).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-soft)] px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#166534]">{r.receiptNumber}</span>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {r.groupName} • {formatDateDDMMYYYY(r.paymentDate)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums">{formatPaiseToINR(r.amountPaise)}</span>
                      <Link href={`/member/receipts?id=${r.id}`}>
                        <Button size="sm" variant="outline">
                          <Download className="h-3.5 w-3.5" /> {t("memberPages.dashboard.pdf")}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Transactions */}
        {recentTx.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t("memberPages.dashboard.recentActivity")}</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-soft)] p-0">
              {recentTx.slice(0, 8).map((tx, idx) => (
                <div
                  key={`${tx.code}-${idx}`}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold">{categoryLabel(tx.category)}</span>{" "}
                    <span className="font-mono text-[var(--text-secondary)]">({tx.code})</span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {formatDateDDMMYYYY(tx.date)} • {methodLabel(tx.paymentMethod)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold tabular-nums">{formatPaiseToINR(tx.amountPaise)}</span>
                    <div className="mt-0.5">
                      <StatusBadge status={tx.status} />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </MemberShell>
  );
}
