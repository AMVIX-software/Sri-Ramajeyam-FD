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
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

export default function MemberGroupsPage() {
  const { t } = useAppPreferences();

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.dashboard.member("enrollments"),
    queryFn: () => dashboardService.getMemberEnrollments(),
  });

  const rows = enrollmentsQuery.data?.data ?? [];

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
        ) : rows.length === 0 ? (
          <EmptyState
            title="No active or historical enrollments"
            description="Enrollments assigned by the group administrator will appear here independently."
            icon={Layers}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((enr) => (
              <Card key={enr.enrollmentId}>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-[var(--text-secondary)]">
                        {enr.groupCode} • {enr.enrollmentCode}
                      </span>
                      <h2 className="text-base font-bold mt-0.5">{enr.groupName}</h2>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={enr.groupType} />
                      <StatusBadge status={enr.enrollmentStatus} />
                    </div>
                  </div>

                  {enr.termInfo && (
                    <div className="text-xs text-[var(--text-secondary)]">
                      Term: <strong>{enr.termInfo.termCode}</strong> •{" "}
                      <StatusBadge status={enr.termInfo.collectionSchedule} />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                    <div>
                      <span className="text-[var(--text-secondary)] block">Progress</span>
                      <strong className="tabular-nums">
                        {enr.completedCyclesOrMonths} / {enr.totalDuration}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block">Installment Rate</span>
                      <strong className="tabular-nums">
                        {formatPaiseToINR(enr.fixedContributionOrSavingsPaise)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block">Paid / Due to Date</span>
                      <strong className="tabular-nums text-[#166534]">
                        {formatPaiseToINR(enr.actualAmountPaidToDatePaise)}
                      </strong>{" "}
                      / {formatPaiseToINR(enr.scheduledAmountDueToDatePaise)}
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block">Outstanding</span>
                      <strong className="tabular-nums text-[#D97706]">
                        {formatPaiseToINR(enr.outstandingAmountDuePaise)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span>
                      Next due:{" "}
                      {enr.nextCollectionDate
                        ? `${formatDateDDMMYYYY(enr.nextCollectionDate)} (${formatPaiseToINR(enr.nextDueAmountPaise)})`
                        : "None"}
                    </span>
                    <StatusBadge status={enr.payoutOrFundStatus} />
                  </div>

                  <div className="pt-1 flex gap-2">
                    {/* Fund Chit groups live in a separate collection (/fund-chit/groups); the
                        /member/groups/[id] page reads Regular Chit /groups/:id + /obligations/me only. */}
                    <Link
                      href={
                        enr.groupType === "FUND_CHIT"
                          ? "/member/savings"
                          : `/member/groups/${enr.groupId}?enrollmentId=${enr.enrollmentId}`
                      }
                      className="flex-1"
                    >
                      <Button variant="outline" className="w-full" size="sm">
                        View Schedule & Statement
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </MemberShell>
  );
}
