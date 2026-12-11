"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, ClipboardList, Info } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { NotificationList } from "@/components/notifications/NotificationList";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { notificationsService } from "@/services/notifications.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

const REMINDER_DAYS = 3;

function resolveCategoryRoute(category: string): string {
  if (category.includes("PAYOUT")) return "/admin/payouts";
  if (category.includes("BORROWING")) return "/admin/borrowings";
  if (category.includes("SAVINGS") || category.includes("FUND") || category.includes("MATURITY")) {
    return "/admin/savings";
  }
  if (category.includes("RECONCILIATION")) return "/admin/reports?tab=reconciliation";
  return "/admin/collections";
}

export default function AdminNotificationsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const [confirmReminders, setConfirmReminders] = useState(false);

  const actionsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("action-items-page"),
    queryFn: () => dashboardService.getAdminActionItems({ limit: 50 }),
  });

  const reminders = useMutation({
    mutationFn: () => notificationsService.generateReminders(REMINDER_DAYS),
    onSuccess: (result) => {
      setConfirmReminders(false);
      toast.success(
        t("notifications.remindersResult", {
          created: result.notificationsCreated,
          members: result.membersWithDues,
          date: formatDateDDMMYYYY(result.reminderDate),
        })
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const items = actionsQuery.data?.data ?? [];

  return (
    <AdminShell
      title={t("nav.notifications")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.notifications") },
      ]}
    >
      <div className="space-y-4">
        <Card className="border-amber-200 bg-amber-50/70 dark:bg-amber-950/25 dark:border-amber-900">
          <CardContent className="p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <div>{t("notifications.inAppOnlyNote")}</div>
          </CardContent>
        </Card>

        <NotificationList />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#166534]" />
              <span>{t("notifications.remindersTitle")}</span>
            </CardTitle>
            <Button size="sm" onClick={() => setConfirmReminders(true)} disabled={reminders.isPending}>
              {t("notifications.generateReminders")}
            </Button>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            {t("notifications.remindersDescription", { days: REMINDER_DAYS })}
          </CardContent>
        </Card>

        {actionsQuery.isError ? (
          <ErrorState error={actionsQuery.error} onRetry={() => void actionsQuery.refetch()} />
        ) : actionsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title={t("notifications.operationalEmptyTitle")}
            description={t("notifications.operationalEmptyDescription")}
            icon={ClipboardList}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                {t("notifications.operationalTitle", {
                  count: actionsQuery.data?.summary?.totalActionCount ?? items.length,
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-soft)] p-0">
              <p className="px-5 py-3 text-[11px] text-[var(--text-secondary)]">
                {t("notifications.operationalNote")}
              </p>
              {items.map((item, idx) => (
                <div
                  key={`${item.entityId}-${idx}`}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.category.replace(/_/g, " ")}
                    </span>{" "}
                    <span className="font-mono text-[#166534]">({item.referenceCode})</span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      {t("notifications.dueCutoff", {
                        date: formatDateDDMMYYYY(item.dueDate),
                        amount: formatPaiseToINR(item.amountPaise),
                      })}
                    </span>
                  </div>
                  <Link href={resolveCategoryRoute(item.category)}>
                    <Button size="sm" variant="outline">
                      {t("notifications.reviewModule")}
                    </Button>
                  </Link>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={confirmReminders}
        onClose={() => setConfirmReminders(false)}
        onConfirm={() => reminders.mutate()}
        loading={reminders.isPending}
        title={t("notifications.generateReminders")}
        description={t("notifications.remindersDescription", { days: REMINDER_DAYS })}
        confirmLabel={t("common.confirm")}
      />
    </AdminShell>
  );
}
