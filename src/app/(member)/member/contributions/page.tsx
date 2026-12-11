"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2 } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, Select } from "@/components/ui/primitives";
import { obligationsService } from "@/services/collections.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import type { ObligationPaymentStatus } from "@/types/backend";

export default function MemberContributionsPage() {
  const { t } = useAppPreferences();
  const [statusFilter, setStatusFilter] = useState("ALL");

  const queryParams = {
    limit: 100,
    paymentStatus: statusFilter !== "ALL" ? (statusFilter as ObligationPaymentStatus) : undefined,
  };

  const obsQuery = useQuery({
    queryKey: queryKeys.obligations.me(queryParams),
    queryFn: () => obligationsService.listMine(queryParams),
  });

  const rows = obsQuery.data?.data ?? [];

  return (
    <MemberShell title={t("nav.myContributions")}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-48"
          >
            <option value="ALL">All Statuses</option>
            <option value="UNPAID">UNPAID</option>
            <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
            <option value="PAID">PAID</option>
          </Select>
        </div>

        {obsQuery.isError ? (
          <ErrorState error={obsQuery.error} onRetry={() => void obsQuery.refetch()} />
        ) : obsQuery.isLoading ? (
          <LoadingState rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No contribution obligations"
            description="Your Regular Chit installment schedule appears here."
            icon={CalendarCheck2}
          />
        ) : (
          <div className="space-y-2.5">
            {rows.map((o) => {
              const rem = o.outstandingAmountPaise;
              return (
                <Card key={o.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">
                        <span className="font-mono text-xs text-[#166534] mr-2">
                          {o.obligationCode}
                        </span>
                        Month {o.monthNumber} ({o.obligationMonth})
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Due {formatDateDDMMYYYY(o.dueDate)}
                        {o.additionalContributionPaise > 0 &&
                          ` • Post-payout +${formatPaiseToINR(o.additionalContributionPaise)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right text-xs">
                        <p className="font-bold tabular-nums">
                          {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                        </p>
                        {rem > 0 && (
                          <p className="text-[11px] text-[#DC2626]">
                            Remaining: {formatPaiseToINR(rem)}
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
