"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Layers,
  IndianRupee,
  AlertCircle,
  HandCoins,
  Wallet,
  Plus,
  UserPlus,
  FileText,
  Landmark,
  ShieldAlert,
} from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, StatCard } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Select } from "@/components/ui/primitives";
import {
  CashFlowTrendsChart,
  CollectionTrendsChart,
  IncomeExpenseTrendsChart,
  InflowCompositionPieChart,
} from "@/components/charts/DashboardCharts";
import { dashboardService } from "@/services/reports.service";
import { groupsService } from "@/services/groups.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAuth } from "@/providers/auth-provider";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import type {
  DateRangePreset,
  ReportGroupTypeFilter,
  TrendGranularity,
} from "@/types/backend";

export default function AdminDashboardPage() {
  const { t, hasKey } = useAppPreferences();
  const { user } = useAuth();

  const [groupType, setGroupType] = useState<ReportGroupTypeFilter>("ALL");
  const [groupId, setGroupId] = useState<string>("ALL");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("ALL_TIME");
  const [granularity, setGranularity] = useState<TrendGranularity>("MONTHLY");

  const filterParams = {
    groupType,
    groupId: groupId !== "ALL" ? groupId : undefined,
    datePreset,
    granularity,
  };

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const opSummaryQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("summary", filterParams),
    queryFn: () => dashboardService.getAdminSummary(filterParams),
  });

  const finSummaryQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("financial-summary", filterParams),
    queryFn: () => dashboardService.getAdminFinancialSummary(filterParams),
  });

  const colTrendsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("collection-trends", filterParams),
    queryFn: () => dashboardService.getCollectionTrends(filterParams),
  });

  const cfTrendsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("cash-flow-trends", filterParams),
    queryFn: () => dashboardService.getCashFlowTrends(filterParams),
  });

  const ieTrendsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("income-expense-trends", filterParams),
    queryFn: () => dashboardService.getIncomeExpenseTrends(filterParams),
  });

  const actionItemsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("action-items", filterParams),
    queryFn: () => dashboardService.getAdminActionItems({ groupType, limit: 10 }),
  });

  const recentTxQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("recent-transactions", filterParams),
    queryFn: () => dashboardService.getAdminRecentTransactions({ limit: 8 }),
  });

  const op = opSummaryQuery.data?.summary;
  const fin = finSummaryQuery.data?.summary;
  const counts = actionItemsQuery.data?.summary?.counts;
  const loading = opSummaryQuery.isLoading || finSummaryQuery.isLoading;

  const basisRaw = fin?.accountingBasis ?? "ACCRUAL_AND_CASH_SEPARATED";
  const basisLabel = hasKey(`adminCore.dashboard.basisValues.${basisRaw}`)
    ? t(`adminCore.dashboard.basisValues.${basisRaw}`)
    : basisRaw.replace(/_/g, " ");

  const inflowPieItems = fin
    ? [
        {
          name: t("adminCore.dashboard.inflow.regular"),
          valuePaise: fin.cashInflows.regularChitCollectionsPaise,
        },
        {
          name: t("adminCore.dashboard.inflow.fundSavings"),
          valuePaise: fin.cashInflows.fundChitSavingsCollectionsPaise,
        },
        {
          name: t("adminCore.dashboard.inflow.principal"),
          valuePaise: fin.cashInflows.principalRepaymentsReceivedPaise,
        },
        {
          name: t("adminCore.dashboard.inflow.interestPenalty"),
          valuePaise:
            fin.cashInflows.fundInterestCollectionsPaise + fin.cashInflows.penaltyCollectionsPaise,
        },
        {
          name: t("adminCore.dashboard.inflow.borrowing"),
          valuePaise: fin.cashInflows.externalBorrowingReceiptsPaise,
        },
      ]
    : [];

  return (
    <AdminShell
      title={t("nav.dashboard")}
      breadcrumbs={[{ label: t("nav.dashboard") }]}
    >
      <div className="space-y-6">
        {/* Welcome + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-full">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t("dashboard.welcomeAdmin")}, {user?.name ?? t("adminCore.dashboard.administrator")}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] break-words">
              {t("adminCore.dashboard.asOfDate")}:{" "}
              <strong>{fin?.period?.asOfDate ?? opSummaryQuery.data?.asOfDate ?? t("adminCore.dashboard.today")}</strong> •{" "}
              {t("adminCore.dashboard.basis")}:{" "}
              <strong>
                {basisLabel}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={groupType}
              onChange={(e) => setGroupType(e.target.value as ReportGroupTypeFilter)}
              className="w-40"
              aria-label={t("adminCore.dashboard.filters.groupType")}
            >
              <option value="ALL">{t("adminCore.dashboard.filters.allGroupTypes")}</option>
              <option value="FIXED_CHIT">{t("adminCore.dashboard.filters.regularOnly")}</option>
              <option value="FUND_CHIT">{t("adminCore.dashboard.filters.fundOnly")}</option>
            </Select>
            <Select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-48"
              aria-label={t("adminCore.dashboard.filters.group")}
            >
              <option value="ALL">{t("adminCore.dashboard.filters.allGroups")}</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateRangePreset)}
              className="w-48"
              aria-label={t("adminCore.dashboard.filters.datePreset")}
            >
              <option value="ALL_TIME">{t("adminCore.dashboard.filters.allTime")}</option>
              <option value="TODAY">{t("adminCore.dashboard.filters.today")}</option>
              <option value="CURRENT_CALENDAR_MONTH">{t("adminCore.dashboard.filters.currentMonth")}</option>
              <option value="PREVIOUS_CALENDAR_MONTH">{t("adminCore.dashboard.filters.previousMonth")}</option>
              <option value="CURRENT_FINANCIAL_YEAR">{t("adminCore.dashboard.filters.currentFy")}</option>
              <option value="PREVIOUS_FINANCIAL_YEAR">{t("adminCore.dashboard.filters.previousFy")}</option>
            </Select>
            <Select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value as TrendGranularity)}
              className="w-32"
              aria-label={t("adminCore.dashboard.filters.granularity")}
            >
              <option value="MONTHLY">{t("adminCore.dashboard.filters.monthly")}</option>
              <option value="WEEKLY">{t("adminCore.dashboard.filters.weekly")}</option>
              <option value="DAILY">{t("adminCore.dashboard.filters.daily")}</option>
              <option value="YEARLY">{t("adminCore.dashboard.filters.yearly")}</option>
            </Select>
          </div>
        </div>

        {(opSummaryQuery.isError || finSummaryQuery.isError) && (
          <ErrorState
            error={opSummaryQuery.error ?? finSummaryQuery.error}
            onRetry={() => {
              void opSummaryQuery.refetch();
              void finSummaryQuery.refetch();
            }}
          />
        )}

        {/* Warnings */}
        {finSummaryQuery.data?.warnings && finSummaryQuery.data.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
            {finSummaryQuery.data.warnings.map((w) => (
              <p key={w}>• {w}</p>
            ))}
          </div>
        )}

        {/* Row 1: Cash & Financial Liquidity (Strictly separated from Revenue/P&L) */}
        <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title={t("adminCore.dashboard.cards.cashBalance")}
            value={formatPaiseToINR(fin?.actualTotalCashBalancePaise)}
            subtitle={t("adminCore.dashboard.cards.cashBalanceSub", { available: formatPaiseToINR(fin?.availableCashBalancePaise), reserved: formatPaiseToINR(fin?.reservedFundsPaise) })}
            icon={Wallet}
            tone="success"
            loading={loading}
            href="/admin/reports?tab=reports&reportType=cash-book"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.inOut")}
            value={formatPaiseToINR(fin?.cashInflows?.totalCashInflowsPaise)}
            subtitle={t("adminCore.dashboard.cards.inOutSub", { outflows: formatPaiseToINR(fin?.cashOutflows?.totalCashOutflowsPaise), today: formatPaiseToINR(fin?.todaysActualCollectionsPaise) })}
            icon={IndianRupee}
            loading={loading}
            href="/admin/reports?tab=reports&reportType=cash-flow"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.outstanding")}
            value={formatPaiseToINR(
              (fin?.outstandingPositionsAsOfCutoff?.outstandingMemberDuesPaise ?? 0) +
                (fin?.outstandingPositionsAsOfCutoff?.outstandingMemberFundPrincipalPaise ?? 0),
            )}
            subtitle={t("adminCore.dashboard.cards.outstandingSub", { dues: formatPaiseToINR(fin?.outstandingPositionsAsOfCutoff?.outstandingMemberDuesPaise), principal: formatPaiseToINR(fin?.outstandingPositionsAsOfCutoff?.outstandingMemberFundPrincipalPaise) })}
            icon={AlertCircle}
            tone="warning"
            loading={loading}
            href="/admin/reports?tab=reports&reportType=outstanding-dues"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.pnl")}
            value={formatPaiseToINR(fin?.profitAndLossSummary?.profitOrLossPaise)}
            subtitle={t("adminCore.dashboard.cards.pnlSub", { income: formatPaiseToINR((fin?.profitAndLossSummary?.recognizedInterestIncomePaise ?? 0) + (fin?.profitAndLossSummary?.recognizedPenaltyIncomePaise ?? 0)), expenses: formatPaiseToINR((fin?.profitAndLossSummary?.borrowingInterestExpensePaise ?? 0) + (fin?.profitAndLossSummary?.groupExpensesPaise ?? 0) + (fin?.profitAndLossSummary?.recognizedMemberBenefitsPaise ?? 0)) })}
            icon={FileText}
            tone="gold"
            loading={loading}
            href="/admin/reports?tab=reports&reportType=profit-loss"
          />
        </div>

        {/* Row 2: Operational & Liability Summary */}
        <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title={t("adminCore.dashboard.cards.members")}
            value={`${op?.totalDistinctEnrolledMembers ?? 0} / ${op?.totalRegisteredMembers ?? 0}`}
            subtitle={t("adminCore.dashboard.cards.membersSub", { total: String(op?.totalEnrollments ?? 0), active: String(op?.activeEnrollments ?? 0) })}
            icon={Users}
            loading={loading}
            href="/admin/members"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.groups")}
            value={t("adminCore.dashboard.cards.groupsValue", { regular: String(op?.activeRegularChitGroups ?? 0), fund: String(op?.activeFundChitTerms ?? 0) })}
            subtitle={t("adminCore.dashboard.cards.groupsSub", { regular: String(op?.totalRegularChitGroups ?? 0), fund: String(op?.totalFundChitGroups ?? 0) })}
            icon={Layers}
            loading={loading}
            href="/admin/groups"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.borrowing")}
            value={formatPaiseToINR(
              fin?.outstandingPositionsAsOfCutoff?.outstandingExternalBorrowingPrincipalPaise,
            )}
            subtitle={t("adminCore.dashboard.cards.borrowingSub", { interest: formatPaiseToINR(fin?.outstandingPositionsAsOfCutoff?.outstandingBorrowingInterestPaise) })}
            icon={Landmark}
            tone={
              (fin?.outstandingPositionsAsOfCutoff?.outstandingExternalBorrowingPrincipalPaise ??
                0) > 0
                ? "warning"
                : "default"
            }
            loading={loading}
            href="/admin/borrowings"
          />
          <StatCard
            title={t("adminCore.dashboard.cards.pending")}
            value={(op?.pendingPayoutRequests ?? 0) + (op?.pendingMaturitySettlements ?? 0)}
            subtitle={t("adminCore.dashboard.cards.pendingSub", { liabilities: formatPaiseToINR(fin?.outstandingPositionsAsOfCutoff?.pendingMaturityLiabilitiesPaise) })}
            icon={HandCoins}
            tone="gold"
            loading={loading}
            href="/admin/payouts"
          />
        </div>

        {/* Action Items Quick Strip */}
        {counts && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D97706]" />
                <span>{t("adminCore.dashboard.actionItems.title", { count: String(actionItemsQuery.data?.summary?.totalActionCount ?? 0) })}</span>
              </CardTitle>
              <Link href="/admin/notifications" className="text-xs text-[#166534] font-medium hover:underline">
                {t("adminCore.dashboard.actionItems.viewAll")} →
              </Link>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <Link
                href="/admin/collections"
                className="rounded-xl border border-[var(--border-soft)] p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <span className="text-[var(--text-secondary)] block">{t("adminCore.dashboard.actionItems.overdueRegular")}</span>
                <strong className="text-sm">
                  {t("adminCore.dashboard.actionItems.overdueRegularValue", { overdue: String(counts.overdueRegularChitContributions), dueToday: String(counts.collectionsDueToday) })}
                </strong>
              </Link>
              <Link
                href="/admin/payouts"
                className="rounded-xl border border-[var(--border-soft)] p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <span className="text-[var(--text-secondary)] block">{t("adminCore.dashboard.actionItems.payouts")}</span>
                <strong className="text-sm">
                  {t("adminCore.dashboard.actionItems.payoutsValue", { approvals: String(counts.pendingPayoutApprovals), awaiting: String(counts.approvedPayoutsAwaitingFunds) })}
                </strong>
              </Link>
              <Link
                href="/admin/savings"
                className="rounded-xl border border-[var(--border-soft)] p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <span className="text-[var(--text-secondary)] block">{t("adminCore.dashboard.actionItems.fund")}</span>
                <strong className="text-sm">
                  {t("adminCore.dashboard.actionItems.fundValue", { overdue: String(counts.overdueSavingsInstallments + counts.overdueFundInterest), settlements: String(counts.pendingMaturitySettlements) })}
                </strong>
              </Link>
              <Link
                href="/admin/reports?tab=reconciliation"
                className="rounded-xl border border-[var(--border-soft)] p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <span className="text-[var(--text-secondary)] block">{t("adminCore.dashboard.actionItems.reconciliation")}</span>
                <strong
                  className={
                    counts.financialReconciliationDiscrepancies > 0
                      ? "text-sm text-[#DC2626]"
                      : "text-sm text-[#166534]"
                  }
                >
                  {t("adminCore.dashboard.actionItems.issues", { count: String(counts.financialReconciliationDiscrepancies) })}
                </strong>
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.quickActions")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Link href="/admin/payments/record">
              <Button size="sm">
                <Plus className="h-4 w-4" /> {t("adminCore.dashboard.quick.recordPayment")}
              </Button>
            </Link>
            <Link href="/admin/members/new">
              <Button size="sm" variant="outline">
                <UserPlus className="h-4 w-4" /> {t("pages.addMember")}
              </Button>
            </Link>
            <Link href="/admin/groups/new">
              <Button size="sm" variant="outline">
                <Layers className="h-4 w-4" /> {t("adminCore.dashboard.quick.createRegular")}
              </Button>
            </Link>
            <Link href="/admin/savings">
              <Button size="sm" variant="outline">
                {t("adminCore.dashboard.quick.fundWorkspace")}
              </Button>
            </Link>
            <Link href="/admin/borrowings">
              <Button size="sm" variant="outline">
                {t("nav.borrowings")}
              </Button>
            </Link>
            <Link href="/admin/reports">
              <Button size="sm" variant="gold">
                {t("adminCore.dashboard.quick.reports")}
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Live Charts */}
        <div className="grid gap-5 lg:grid-cols-2">
          <CollectionTrendsChart
            data={colTrendsQuery.data?.data ?? []}
            loading={colTrendsQuery.isLoading}
          />
          <CashFlowTrendsChart
            data={cfTrendsQuery.data?.data ?? []}
            loading={cfTrendsQuery.isLoading}
          />
          <IncomeExpenseTrendsChart
            data={ieTrendsQuery.data?.data ?? []}
            loading={ieTrendsQuery.isLoading}
          />
          <InflowCompositionPieChart items={inflowPieItems} loading={finSummaryQuery.isLoading} />
        </div>

        {/* Recent Ledger Transactions */}
        <Card>
          <CardHeader>
            <CardTitle>{t("adminCore.dashboard.recent.title")}</CardTitle>
            <Link href="/admin/reports?tab=reports&reportType=ledger" className="text-xs text-[#166534] font-medium hover:underline">
              {t("adminCore.dashboard.recent.fullLedger")} →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-soft)] p-0">
            {(recentTxQuery.data?.data ?? []).length === 0 ? (
              <div className="p-5 text-xs text-[var(--text-secondary)]">
                {t("adminCore.dashboard.recent.empty")}
              </div>
            ) : (
              (recentTxQuery.data?.data ?? []).map((tx) => (
                <div
                  key={String(tx.id)}
                  className="px-5 py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#166534]">
                      {String(tx.transactionCode)}
                    </span>{" "}
                    • {hasKey(`adminCore.dashboard.txTypes.${String(tx.transactionType)}`) ? t(`adminCore.dashboard.txTypes.${String(tx.transactionType)}`) : String(tx.transactionType).replace(/_/g, " ")}
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {String(tx.groupCode ?? "")} • {formatDateDDMMYYYY(String(tx.effectiveDate))}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold tabular-nums">
                      {formatPaiseToINR(Number(tx.totalAmountPaise ?? 0))}
                    </span>
                    {Boolean(tx.isReversal) && (
                      <div className="mt-0.5">
                        <StatusBadge status="REVERSED" />
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
