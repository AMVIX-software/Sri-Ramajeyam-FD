"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarClock } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { fundChitService } from "@/services/fund-chit.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

export default function MemberNotificationsPage() {
  const { t } = useAppPreferences();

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

  return (
    <MemberShell title={t("nav.notifications")}>
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200">
          In-Portal Due Alerts: Automated WhatsApp and SMS notifications remain disabled until a production messaging provider is authorized.
        </div>

        {upcomingQuery.isError && <ErrorState error={upcomingQuery.error} />}
        {upcomingQuery.isLoading || fundReqsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : upcoming.length === 0 && pendingAcceptances.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="You have no upcoming due alerts or pending fund proposal confirmations."
            icon={Bell}
          />
        ) : (
          <div className="space-y-2.5">
            {pendingAcceptances.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 text-[#D97706]" />
                      <p className="text-sm font-semibold">
                        Action Required: Review Proposed Fund Terms ({r.requestCode})
                      </p>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Admin proposed {formatPaiseToINR(r.proposedAmountPaise)}. Accept or decline under My Savings.
                    </p>
                  </div>
                  <Link href="/member/savings">
                    <Button size="sm">Review Proposal</Button>
                  </Link>
                </CardContent>
              </Card>
            ))}

            {upcoming.map((u) => (
              <Card key={`${u.referenceCode}-${u.dueDate}`}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {u.category.replace(/_/g, " ")} ({u.referenceCode})
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Due Date: {formatDateDDMMYYYY(u.dueDate)} • Amount:{" "}
                      <strong>{formatPaiseToINR(u.outstandingAmountPaise)}</strong>
                    </p>
                  </div>
                  <StatusBadge status={u.isOverdue ? "OVERDUE" : "PENDING"} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </MemberShell>
  );
}
