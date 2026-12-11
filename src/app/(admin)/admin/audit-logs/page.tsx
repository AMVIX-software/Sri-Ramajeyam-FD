"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Search } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { auditService } from "@/services/reports.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";

export default function AdminAuditLogsPage() {
  const { t } = useAppPreferences();
  const [actionFilter, setActionFilter] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const queryParams = {
    page,
    limit: 25,
    action: actionFilter.trim() || undefined,
    entityType: entityTypeFilter.trim() || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  };

  const logsQuery = useQuery({
    queryKey: queryKeys.auditLogs.list(queryParams),
    queryFn: () => auditService.list(queryParams),
  });

  const logs = logsQuery.data?.data ?? [];
  const meta = logsQuery.data?.meta;

  return (
    <AdminShell
      title={t("nav.auditLogs")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.auditLogs") },
      ]}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56">
            <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              placeholder={t("adminCore.auditLogs.actionPlaceholder")}
              className="pl-9"
            />
          </div>
          <Input
            value={entityTypeFilter}
            onChange={(e) => {
              setEntityTypeFilter(e.target.value);
              setPage(1);
            }}
            placeholder={t("adminCore.auditLogs.entityPlaceholder")}
            className="w-full sm:w-48"
          />
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="w-40"
          />
          <Input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="w-40"
          />
        </div>

        {logsQuery.isError ? (
          <ErrorState error={logsQuery.error} onRetry={() => void logsQuery.refetch()} />
        ) : logsQuery.isLoading ? (
          <LoadingState rows={5} />
        ) : logs.length === 0 ? (
          <EmptyState
            title={t("adminCore.auditLogs.emptyTitle")}
            description={t("adminCore.auditLogs.emptyDesc")}
            icon={ClipboardList}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#166534]" />
                <span>{t("adminCore.auditLogs.trailTitle", { count: String(meta?.total ?? logs.length) })}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-soft)] p-0">
              {logs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono font-semibold text-[#166534] dark:text-emerald-300">
                        {log.action}
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {log.entityType}: <span className="font-mono">{log.entityId}</span>
                      </span>
                    </div>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {formatDateTimeIST(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {t("adminCore.auditLogs.actor")}: {log.actorUserId} ({log.actorRole ?? t("adminCore.auditLogs.system")})
                    {log.reason ? ` • ${t("adminCore.auditLogs.reason")}: ${log.reason}` : ""}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t("common.prev")}
            </Button>
            <span>
              {t("common.pageOf", { page: String(meta.page), total: String(meta.totalPages) })}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
