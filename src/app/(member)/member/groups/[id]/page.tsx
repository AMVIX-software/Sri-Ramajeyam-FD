"use client";

import React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { MemberShell } from "@/components/layouts/MemberShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { groupsService } from "@/services/groups.service";
import { obligationsService } from "@/services/collections.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { useAppPreferences } from "@/i18n/I18nContext";
import { queryKeys } from "@/hooks/queries/query-keys";
import { formatDateDDMMYYYY, formatPaiseToINR, triggerBlobDownload } from "@/lib/format";

export default function MemberGroupDetailPage() {
  const { t } = useAppPreferences();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const groupId = params.id;
  const enrollmentId = searchParams.get("enrollmentId");

  const groupQuery = useQuery({
    queryKey: queryKeys.groups.detail(groupId),
    queryFn: () => groupsService.getById(groupId),
    retry: false,
  });

  const obligationsQuery = useQuery({
    queryKey: queryKeys.obligations.me({ groupId, enrollmentId: enrollmentId ?? undefined, limit: 100 }),
    queryFn: () =>
      obligationsService.listMine({
        groupId,
        enrollmentId: enrollmentId ?? undefined,
        limit: 100,
      }),
  });

  const handleDownloadStatement = async () => {
    try {
      const file = enrollmentId
        ? await reportsService.exportStatement("enrollments", "pdf", enrollmentId)
        : await reportsService.exportStatement("me", "pdf");
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("memberPages.groupDetail.statementDownloaded"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (groupQuery.isLoading || obligationsQuery.isLoading) {
    return (
      <MemberShell title={t("memberPages.groupDetail.title")}>
        <LoadingState rows={5} />
      </MemberShell>
    );
  }

  if (groupQuery.isError && obligationsQuery.isError) {
    return (
      <MemberShell title={t("memberPages.groupDetail.title")}>
        <ErrorState error={groupQuery.error} />
      </MemberShell>
    );
  }

  const grp = groupQuery.data;
  const obligations = obligationsQuery.data?.data ?? [];

  return (
    <MemberShell title={grp?.name ?? t("memberPages.groupDetail.scheduleTitle")}>
      <div className="space-y-4">
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {grp ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {grp.groupCode}
                    </span>
                    <StatusBadge status={grp.status} />
                  </div>
                  <h2 className="text-lg font-bold mt-1">{grp.name}</h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {t("memberPages.groupDetail.termLine", {
                      start: grp.startMonth,
                      end: grp.endMonth,
                      base: formatPaiseToINR(grp.baseContributionPaise),
                      post: formatPaiseToINR(grp.postPayoutContributionPaise),
                    })}
                  </p>
                </>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  {t("memberPages.groupDetail.subtitle")}
                </p>
              )}
            </div>
            <Button size="sm" onClick={() => void handleDownloadStatement()}>
              <Download className="h-4 w-4" /> {t("memberPages.groupDetail.downloadStatement")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("memberPages.groupDetail.scheduleHeading", { count: obligations.length })}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-soft)] p-0">
            {obligations.length === 0 ? (
              <div className="p-5 text-xs text-[var(--text-secondary)]">
                {t("memberPages.groupDetail.noObligations", { link: t("nav.mySavings") })}
              </div>
            ) : (
              obligations.map((o) => (
                <div
                  key={o.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold">
                      {t("memberPages.groupDetail.monthLine", { month: o.monthNumber, label: o.obligationMonth })}
                    </span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {t("memberPages.groupDetail.dueLine", { date: formatDateDDMMYYYY(o.dueDate) })}
                      {o.additionalContributionPaise > 0
                        ? t("memberPages.groupDetail.includesPostPayout", {
                            amount: formatPaiseToINR(o.additionalContributionPaise),
                          })
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums font-semibold">
                      {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                    </span>
                    <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </MemberShell>
  );
}
