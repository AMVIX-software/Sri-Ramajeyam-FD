"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { NotificationList } from "@/components/notifications/NotificationList";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { fundChitService } from "@/services/fund-chit.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

export default function MemberNotificationsPage() {
  const { t, hasKey } = useAppPreferences();

  const upcomingQuery = useQuery({
    queryKey: queryKeys.dashboard.member("upcoming-payments"),
    queryFn: () => dashboardService.getMemberUpcomingPayments(),
  });

  const fundReqsQuery = useQuery({
    queryKey: queryKeys.fundChit.myFundRequests(),
    queryFn: () => fundChitService.listMyFundRequests({ limit: 50 }),
  });

  const upcoming = upcomingQuery.data?.data ?? [];
  const pendingAcceptances = (fundReqsQuery.data?.data ?? []).filter(
    (r) => r.status === "AWAITING_MEMBER_ACCEPTANCE",
  );
  const categoryLabel = (category: string) =>
    hasKey(`dueCategories.${category}`) ? t(`dueCategories.${category}`) : category.replace(/_/g, " ");

  return (
    <MemberShell title={t("nav.notifications")}>
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200">
          {t("notifications.inAppOnlyNote")}
        </div>

        <NotificationList />

        <Card>
          <CardHeader>
            <CardTitle>{t("notifications.liveAlertsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingQuery.isError || fundReqsQuery.isError ? (
              <ErrorState
                error={upcomingQuery.error ?? fundReqsQuery.error}
                onRetry={() => {
                  void upcomingQuery.refetch();
                  void fundReqsQuery.refetch();
                }}
              />
            ) : upcomingQuery.isLoading || fundReqsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : upcoming.length === 0 && pendingAcceptances.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{t("notifications.liveAlertsEmpty")}</p>
            ) : (
              <>
                {pendingAcceptances.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-soft)] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <CalendarClock className="h-4 w-4 text-[#D97706]" />
                        <p className="text-sm font-semibold">
                          {t("notifications.reviewFundTerms", { code: r.requestCode })}
                        </p>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        {t("notifications.adminProposed", { amount: formatPaiseToINR(r.proposedAmountPaise) })}
                      </p>
                    </div>
                    <Link href="/member/savings">
                      <Button size="sm">{t("notifications.reviewProposal")}</Button>
                    </Link>
                  </div>
                ))}
                {upcoming.map((u) => (
                  <div
                    key={`${u.referenceCode}-${u.dueDate}`}
                    className="rounded-xl border border-[var(--border-soft)] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {categoryLabel(u.category)} ({u.referenceCode})
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {t("notifications.dueLine", {
                          date: formatDateDDMMYYYY(u.dueDate),
                          amount: formatPaiseToINR(u.outstandingAmountPaise),
                        })}
                      </p>
                    </div>
                    <StatusBadge status={u.isOverdue ? "OVERDUE" : "PENDING"} />
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </MemberShell>
  );
}
