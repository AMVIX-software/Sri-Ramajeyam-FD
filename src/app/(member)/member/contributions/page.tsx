"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2 } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, Select } from "@/components/ui/primitives";
import { obligationsService } from "@/services/collections.service";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import type { ObligationPaymentStatus } from "@/types/backend";

export default function MemberContributionsPage() {
  const { t } = useAppPreferences();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [enrollmentFilter, setEnrollmentFilter] = useState("ALL");

  const queryParams = {
    limit: 100,
    enrollmentId: enrollmentFilter !== "ALL" ? enrollmentFilter : undefined,
    paymentStatus: statusFilter !== "ALL" ? (statusFilter as ObligationPaymentStatus) : undefined,
  };

  const obsQuery = useQuery({
    queryKey: queryKeys.obligations.me(queryParams),
    queryFn: () => obligationsService.listMine(queryParams),
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.dashboard.member("enrollments"),
    queryFn: () => dashboardService.getMemberEnrollments(),
  });

  const regularEnrollments = useMemo(
    () => (enrollmentsQuery.data?.data ?? []).filter((e) => e.groupType === "FIXED_CHIT"),
    [enrollmentsQuery.data],
  );

  const enrollmentMap = useMemo(
    () => new Map(regularEnrollments.map((e) => [e.enrollmentId, e])),
    [regularEnrollments],
  );

  const rows = obsQuery.data?.data ?? [];

  return (
    <MemberShell title={t("nav.myContributions")}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-48"
          >
            <option value="ALL">{t("memberPages.contributions.allStatuses")}</option>
            <option value="UNPAID">{t("status.UNPAID")}</option>
            <option value="PARTIALLY_PAID">{t("status.PARTIALLY_PAID")}</option>
            <option value="PAID">{t("status.PAID")}</option>
          </Select>

          {regularEnrollments.length > 1 && (
            <Select
              value={enrollmentFilter}
              onChange={(e) => setEnrollmentFilter(e.target.value)}
              className="w-64"
            >
              <option value="ALL">{t("memberPages.contributions.allChits")}</option>
              {regularEnrollments.map((enr, idx) => (
                <option key={enr.enrollmentId} value={enr.enrollmentId}>
                  {enr.groupName} •{" "}
                  {t("memberPages.groupDetail.chitNumber", {
                    number: enr.enrollmentNumber ?? idx + 1,
                  })}{" "}
                  ({enr.enrollmentCode})
                </option>
              ))}
            </Select>
          )}
        </div>

        {obsQuery.isError ? (
          <ErrorState error={obsQuery.error} onRetry={() => void obsQuery.refetch()} />
        ) : obsQuery.isLoading ? (
          <LoadingState rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={t("memberPages.contributions.emptyTitle")}
            description={t("memberPages.contributions.emptyDesc")}
            icon={CalendarCheck2}
          />
        ) : (
          <div className="space-y-2.5">
            {rows.map((o) => {
              const rem = o.outstandingAmountPaise;
              const enr = enrollmentMap.get(o.enrollmentId);
              return (
                <Card key={o.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">
                        <span className="font-mono text-xs text-[#166534] mr-2">
                          {o.obligationCode}
                        </span>
                        {enr ? `${enr.groupName} • ${enr.enrollmentCode} • ` : ""}
                        {t("memberPages.contributions.monthLine", {
                          month: o.monthNumber,
                          label: o.obligationMonth,
                        })}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {t("memberPages.contributions.due", { date: formatDateDDMMYYYY(o.dueDate) })}
                        {o.additionalContributionPaise > 0 &&
                          t("memberPages.contributions.postPayout", {
                            amount: formatPaiseToINR(o.additionalContributionPaise),
                          })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right text-xs">
                        <p className="font-bold tabular-nums">
                          {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                        </p>
                        {rem > 0 && (
                          <p className="text-[11px] text-[#DC2626]">
                            {t("memberPages.contributions.remaining", { amount: formatPaiseToINR(rem) })}
                          </p>
                        )}
                      </div>
                      <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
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
