"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Download } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { paymentsService } from "@/services/collections.service";
import { fundChitService } from "@/services/fund-chit.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

export default function MemberPaymentsPage() {
  const { t, hasKey } = useAppPreferences();
  const methodLabel = (m: string) => (hasKey(`methods.${m}`) ? t(`methods.${m}`) : m);

  const regularPaymentsQuery = useQuery({
    queryKey: queryKeys.payments.me({ limit: 50 }),
    queryFn: () => paymentsService.listMine({ limit: 50 }),
  });

  const fundPaymentsQuery = useQuery({
    queryKey: queryKeys.fundChit.myPayments({ limit: 50 }),
    queryFn: () => fundChitService.listMyPayments({ limit: 50 }),
  });

  const regRows = regularPaymentsQuery.data?.data ?? [];
  const fundRows = fundPaymentsQuery.data?.data ?? [];

  return (
    <MemberShell title={t("nav.paymentHistory")}>
      <div className="space-y-5">
        {regularPaymentsQuery.isError && (
          <ErrorState
            error={regularPaymentsQuery.error}
            onRetry={() => void regularPaymentsQuery.refetch()}
          />
        )}
        {fundPaymentsQuery.isError && (
          <ErrorState
            error={fundPaymentsQuery.error}
            onRetry={() => void fundPaymentsQuery.refetch()}
          />
        )}
        {regularPaymentsQuery.isLoading || fundPaymentsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : regularPaymentsQuery.isError || fundPaymentsQuery.isError ? null : regRows.length === 0 &&
          fundRows.length === 0 ? (
          <EmptyState
            title={t("memberPages.payments.emptyTitle")}
            description={t("memberPages.payments.emptyDesc")}
            icon={CreditCard}
          />
        ) : (
          <>
            {regRows.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.payments.regularHeading", { count: regRows.length })}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {regRows.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <p className="font-mono font-semibold text-[#166534]">{p.paymentCode}</p>
                        <p className="text-[var(--text-secondary)]">
                          {formatDateDDMMYYYY(p.paymentDate)} • {methodLabel(p.paymentMethod)}
                          {p.referenceNumber ? t("memberPages.payments.ref", { ref: p.referenceNumber }) : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold tabular-nums">
                          {formatPaiseToINR(p.receivedAmountPaise)}
                        </span>
                        <StatusBadge status={p.status} />
                        <Link href="/member/receipts">
                          <Button size="sm" variant="outline">
                            <Download className="h-3.5 w-3.5" /> {t("memberPages.payments.receipts")}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {fundRows.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.payments.fundHeading", { count: fundRows.length })}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {fundRows.map((fp) => (
                    <div
                      key={fp.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <p className="font-mono font-semibold text-[#166534]">{fp.paymentCode}</p>
                        <p className="text-[var(--text-secondary)]">
                          {formatDateDDMMYYYY(fp.paymentDate)} • {methodLabel(fp.paymentMethod)} ({fp.allocationMethod})
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold tabular-nums">
                          {formatPaiseToINR(fp.receivedAmountPaise)}
                        </span>
                        <StatusBadge status={fp.status} />
                        <Link href={`/member/receipts?id=${fp.receiptId}`}>
                          <Button size="sm" variant="outline">
                            <Download className="h-3.5 w-3.5" /> {t("memberPages.payments.receipt")}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </MemberShell>
  );
}
