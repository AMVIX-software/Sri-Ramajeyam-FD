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
  const { t, locale } = useAppPreferences();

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
                {member?.memberCode ?? "MEMBER"}
              </span>
              <span className="text-xs text-[#C9A227] font-semibold">
                {locale === "ta" ? "ஸ்ரீ ராமஜெயம்" : "Sri Ramajeyam"}
              </span>
            </div>
            <h2 className="text-xl font-bold">
              {t("dashboard.welcomeMember")}, {member?.name ?? "Member"}
            </h2>
            <p className="text-xs text-emerald-100">
              {summary?.totalEnrollments ?? 0} total enrollment(s) •{" "}
              {summary?.activeRegularChitEnrollments ?? 0} Regular Chit •{" "}
              {summary?.activeFundChitEnrollments ?? 0} Fund Chit
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Total Paid (Contributions & Savings)"
            value={formatPaiseToINR(summary?.totalActualSavingsAndContributionsPaidPaise)}
            subtitle={`${summary?.recentReceiptsCount ?? 0} issued receipts`}
            icon={IndianRupee}
            tone="success"
            loading={loading}
            href="/member/payments"
          />
          <StatCard
            title={t("dashboard.myOutstanding")}
            value={formatPaiseToINR(summary?.totalOutstandingInstallmentsPaise)}
            subtitle={`${summary?.upcomingPaymentsCount ?? 0} open obligation(s)`}
            icon={AlertCircle}
            tone={(summary?.totalOutstandingInstallmentsPaise ?? 0) > 0 ? "warning" : "success"}
            loading={loading}
            href="/member/contributions"
          />
          <StatCard
            title="Regular Chit Payout"
            value={
              (summary?.regularChitPayoutReceivedPaise ?? 0) > 0
                ? formatPaiseToINR(summary?.regularChitPayoutReceivedPaise)
                : summary?.regularChitPayoutStatus
                  ? `${summary.regularChitPayoutStatus.receivedCount} Received / ${summary.regularChitPayoutStatus.notReceivedCount} Pending`
                  : "—"
            }
            subtitle={
              summary?.regularChitPayoutStatus
                ? `${summary.regularChitPayoutStatus.pendingRequestsCount} open request(s)`
                : "No payout requests"
            }
            icon={HandCoins}
            tone="gold"
            loading={loading}
            href="/member/payouts"
          />
          <StatCard
            title="Fund Principal / Interest Due"
            value={formatPaiseToINR(
              (summary?.fundPrincipalOutstandingPaise ?? 0) +
                (summary?.fundInterestOutstandingPaise ?? 0),
            )}
            subtitle={`${summary?.fundAgreementsCount ?? 0} fund agreement(s) • Repaid ${formatPaiseToINR(summary?.principalRepaidPaise)}`}
            icon={PiggyBank}
            loading={loading}
            href="/member/savings"
          />
          <StatCard
            title="Approved Benefit (vs Est. Maximum)"
            value={formatPaiseToINR(summary?.approvedMaturityBenefitPaise)}
            subtitle={`Est. Max Eligible (Non-Guaranteed): ${formatPaiseToINR(summary?.estimatedEligibleSavingsInterestPaise)}`}
            icon={CalendarClock}
            tone="gold"
            loading={loading}
            href="/member/savings"
          />
          <StatCard
            title="Active Groups & Statements"
            value={summary?.totalEnrollments ?? 0}
            subtitle="View enrollment schedules & download statements"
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
              <CardTitle>Upcoming & Overdue Dues ({upcoming.length})</CardTitle>
              <Link href="/member/contributions" className="text-xs text-[#166534] font-medium hover:underline">
                View All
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
                  title="No pending installments"
                  description="All current dues are settled."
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
                        {u.category} • Due {formatDateDDMMYYYY(u.dueDate)}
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
              <CardTitle>Recent Receipts ({recentReceipts.length})</CardTitle>
              <Link href="/member/receipts" className="text-xs text-[#166534] font-medium hover:underline">
                All Receipts
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading ? (
                <LoadingState rows={3} />
              ) : recentReceipts.length === 0 ? (
                <EmptyState
                  title="No receipts yet"
                  description="Verified payments and disbursements issue official receipts here."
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
                          <Download className="h-3.5 w-3.5" /> PDF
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
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-soft)] p-0">
              {recentTx.slice(0, 8).map((tx, idx) => (
                <div
                  key={`${tx.code}-${idx}`}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold">{tx.category.replace(/_/g, " ")}</span>{" "}
                    <span className="font-mono text-[var(--text-secondary)]">({tx.code})</span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {formatDateDDMMYYYY(tx.date)} • {tx.paymentMethod}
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
