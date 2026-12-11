"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell, AlertCircle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { dashboardService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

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

  const actionsQuery = useQuery({
    queryKey: queryKeys.dashboard.admin("action-items-page"),
    queryFn: () => dashboardService.getAdminActionItems({ limit: 50 }),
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
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Live Operational Alerts:</strong> This panel displays real backend action items (overdue dues, pending approvals, maturity settlements, and reconciliation checks). Automated WhatsApp/SMS delivery remains disabled.
            </div>
          </CardContent>
        </Card>

        {actionsQuery.isError ? (
          <ErrorState error={actionsQuery.error} onRetry={() => void actionsQuery.refetch()} />
        ) : actionsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title="Zero pending action alerts"
            description="All scheduled collections, approvals, settlements, and reconciliation checks are up to date."
            icon={Bell}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                Active Backend Action Alerts ({actionsQuery.data?.summary?.totalActionCount ?? items.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-soft)] p-0">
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
                      Due/Cutoff: {formatDateDDMMYYYY(item.dueDate)} • Amount:{" "}
                      {formatPaiseToINR(item.amountPaise)}
                    </span>
                  </div>
                  <Link href={resolveCategoryRoute(item.category)}>
                    <Button size="sm" variant="outline">
                      Review Module
                    </Button>
                  </Link>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AdminShell>
  );
}
