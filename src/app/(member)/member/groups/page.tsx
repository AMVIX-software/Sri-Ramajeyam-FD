"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatPaiseToINR } from "@/lib/format";
import { resolveMemberGroups } from "@/lib/member-groups";

export default function MemberGroupsPage() {
  const { t } = useAppPreferences();

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.dashboard.member("enrollments"),
    queryFn: () => dashboardService.getMemberEnrollments(),
  });

  const groups = resolveMemberGroups(enrollmentsQuery.data);

  return (
    <MemberShell title={t("nav.myGroups")}>
      <div className="space-y-4">
        {enrollmentsQuery.isError ? (
          <ErrorState
            error={enrollmentsQuery.error}
            onRetry={() => void enrollmentsQuery.refetch()}
          />
        ) : enrollmentsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : groups.length === 0 ? (
          <EmptyState
            title={t("memberPages.groups.emptyTitle")}
            description={t("memberPages.groups.emptyDesc")}
            icon={Layers}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {groups.map((grp) => {
              const isFundChit = grp.groupType === "FUND_CHIT";
              const isRegularChit = grp.groupType === "FIXED_CHIT";
              const showAdjustedRate =
                isRegularChit &&
                grp.currentMonthContributionPaise !== grp.monthlyBaseContributionPaise;

              return (
                <Card key={`${grp.groupType}:${grp.groupId}`} data-testid={`member-group-card-${grp.groupId}`}>
                  <CardContent className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {grp.groupCode ?? grp.groupId}
                        </span>
                        <h2 className="text-base font-bold mt-0.5">{grp.groupName}</h2>
                        <p className="text-xs font-semibold text-[#166534] dark:text-emerald-400 mt-0.5">
                          {t("memberPages.groups.myChitsCount", { count: grp.totalEnrollments })}
                          {grp.activeEnrollments !== grp.totalEnrollments
                            ? ` • ${t("memberPages.groups.activeCount", { active: grp.activeEnrollments })}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={grp.groupType} />
                        <StatusBadge status={grp.groupStatus} />
                      </div>
                    </div>

                    {grp.termInfo && (
                      <div className="text-xs text-[var(--text-secondary)]">
                        {t("memberPages.groups.term")} <strong>{grp.termInfo.termCode}</strong> •{" "}
                        <StatusBadge status={grp.termInfo.collectionSchedule} />
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.monthlyBaseContribution")}
                        </span>
                        <strong className="tabular-nums">
                          {formatPaiseToINR(grp.monthlyBaseContributionPaise)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.progress")}
                        </span>
                        <strong className="tabular-nums">
                          {grp.completedCyclesOrMonths} / {grp.durationMonths}
                        </strong>
                      </div>
                      {showAdjustedRate && (
                        <div className="col-span-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-amber-900 dark:text-amber-200">
                            {t("memberPages.groups.currentMonthRate")}
                          </span>
                          <strong className="tabular-nums text-amber-950 dark:text-amber-100">
                            {formatPaiseToINR(grp.currentMonthContributionPaise)}
                          </strong>
                        </div>
                      )}
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.currentMonthDue")}
                        </span>
                        <strong className="tabular-nums">
                          {formatPaiseToINR(grp.currentMonthDuePaise)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.paidThisMonth")}
                        </span>
                        <strong className="tabular-nums text-[#166534]">
                          {formatPaiseToINR(grp.currentMonthPaidPaise)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.outstandingThisMonth")}
                        </span>
                        <strong className="tabular-nums text-[#D97706]">
                          {formatPaiseToINR(grp.currentMonthOutstandingPaise)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.previousMonthsOverdue")}
                        </span>
                        <strong className="tabular-nums text-[#DC2626]">
                          {formatPaiseToINR(grp.previousMonthsOutstandingPaise)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.paidDueToDate")}
                        </span>
                        <strong className="tabular-nums text-[#166534]">
                          {formatPaiseToINR(grp.actualAmountPaidToDatePaise)}
                        </strong>{" "}
                        / {formatPaiseToINR(grp.scheduledAmountDueToDatePaise)}
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {t("memberPages.groups.totalOutstanding")}
                        </span>
                        <strong className="tabular-nums text-[#D97706]">
                          {formatPaiseToINR(grp.totalOutstandingPaise)}
                        </strong>
                      </div>
                    </div>

                    {isRegularChit && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {grp.payoutSummary.receivedCount > 0 && (
                          <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2.5 py-0.5 font-medium">
                            {t("memberPages.groups.payoutReceivedCount", {
                              count: grp.payoutSummary.receivedCount,
                            })}
                          </span>
                        )}
                        {grp.payoutSummary.notReceivedCount > 0 && (
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-[var(--text-secondary)] px-2.5 py-0.5 font-medium">
                            {t("memberPages.groups.payoutNotReceivedCount", {
                              count: grp.payoutSummary.notReceivedCount,
                            })}
                          </span>
                        )}
                        {grp.payoutSummary.activeRequestCount > 0 && (
                          <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 px-2.5 py-0.5 font-medium">
                            {t("memberPages.groups.activeRequestCount", {
                              count: grp.payoutSummary.activeRequestCount,
                            })}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex gap-2">
                      {/* Fund Chit groups live in a separate collection (/fund-chit/groups);
                          Fund Chit cards always route to /member/savings (Phase 10B D-1). */}
                      <Link
                        href={isFundChit ? "/member/savings" : `/member/groups/${grp.groupId}`}
                        className="flex-1"
                      >
                        <Button variant="outline" className="w-full" size="sm">
                          {isFundChit
                            ? t("memberPages.groups.viewSavingsDetails")
                            : t("memberPages.groups.viewGroupDetails")}
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </MemberShell>
  );
}
