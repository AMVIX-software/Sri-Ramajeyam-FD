"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Printer, ShieldCheck } from "lucide-react";
import { toast } from "@/lib/toast";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader, DataTableToolbar } from "@/components/tables";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { reportsService } from "@/services/reports.service";
import { groupsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST, formatPaiseToINR, triggerBlobDownload } from "@/lib/format";
import { buildServerPagination } from "@/lib/table-utils";
import { cn } from "@/lib/utils";
import type {
  DateRangePreset,
  ReportExportFormat,
  ReportGroupTypeFilter,
} from "@/types/backend";

const REPORT_CATALOG: Array<{ endpoint: string; exportKey: string }> = [
  { endpoint: "regular-chit/groups", exportKey: "regular-chit-groups" },
  { endpoint: "regular-chit/collections", exportKey: "regular-chit-collections" },
  { endpoint: "regular-chit/outstanding", exportKey: "regular-chit-outstanding" },
  { endpoint: "regular-chit/payouts", exportKey: "regular-chit-payouts" },
  { endpoint: "regular-chit/maturity", exportKey: "regular-chit-maturity" },
  { endpoint: "fund-chit/groups", exportKey: "fund-chit-groups" },
  { endpoint: "fund-chit/terms", exportKey: "fund-chit-terms" },
  { endpoint: "fund-chit/collections", exportKey: "fund-chit-collections" },
  { endpoint: "fund-chit/outstanding-savings", exportKey: "fund-chit-outstanding-savings" },
  { endpoint: "fund-chit/fund-distributions", exportKey: "fund-chit-fund-distributions" },
  { endpoint: "fund-chit/fund-interest", exportKey: "fund-chit-fund-interest" },
  { endpoint: "fund-chit/principal-repayments", exportKey: "fund-chit-principal-repayments" },
  { endpoint: "fund-chit/penalties", exportKey: "fund-chit-penalties" },
  { endpoint: "fund-chit/member-benefits", exportKey: "fund-chit-member-benefits" },
  { endpoint: "fund-chit/maturity", exportKey: "fund-chit-maturity" },
  { endpoint: "fund-chit/early-exits", exportKey: "fund-chit-early-exits" },
  { endpoint: "fund-chit/renewals", exportKey: "fund-chit-renewals" },
  { endpoint: "borrowings", exportKey: "borrowings" },
  { endpoint: "borrowings/monthly", exportKey: "borrowings-monthly" },
  { endpoint: "borrowings/interest", exportKey: "borrowings-interest" },
  { endpoint: "borrowings/principal-repayments", exportKey: "borrowings-principal-repayments" },
  { endpoint: "inter-group-funding", exportKey: "inter-group-funding" },
  { endpoint: "financial/cash-book", exportKey: "cash-book" },
  { endpoint: "financial/cash-flow", exportKey: "cash-flow" },
  { endpoint: "financial/profit-loss", exportKey: "profit-loss" },
  { endpoint: "financial/financial-position", exportKey: "financial-position" },
  { endpoint: "financial/outstanding-dues", exportKey: "outstanding-dues" },
  { endpoint: "financial/trial-balance", exportKey: "trial-balance" },
  { endpoint: "financial/ledger", exportKey: "ledger" },
  { endpoint: "financial/consolidated", exportKey: "consolidated" },
];

function AdminReportsInner() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTab = (searchParams.get("tab") as "reports" | "reconciliation" | "statements") || "reports";
  const initialReportKey = searchParams.get("reportType") || "cash-book";

  const [tab, setTab] = useState<"reports" | "reconciliation" | "statements">(initialTab);
  const [selectedExportKey, setSelectedExportKey] = useState<string>(initialReportKey);
  const [groupType] = useState<ReportGroupTypeFilter>("ALL");
  const [groupId, setGroupId] = useState("ALL");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("ALL_TIME");
  const [asOfDate, setAsOfDate] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const debouncedReportSearch = useDebouncedValue(reportSearch.trim(), 300);
  const [reportPage, setReportPage] = useState(1);
  const [reportLimit, setReportLimit] = useState(20);
  const [exporting, setExporting] = useState(false);

  // Statements state
  const [stmtScope, setStmtScope] = useState<"members" | "groups" | "terms">("members");
  const [stmtId, setStmtId] = useState("");

  const activeCatalog =
    REPORT_CATALOG.find((r) => r.exportKey === selectedExportKey) ?? REPORT_CATALOG[22]!;

  const queryParams = useMemo(
    () => ({
      groupType,
      groupId: groupId !== "ALL" ? groupId : undefined,
      datePreset: datePreset !== "CUSTOM" ? datePreset : undefined,
      fromDate: datePreset === "CUSTOM" && fromDate ? fromDate : undefined,
      toDate: datePreset === "CUSTOM" && toDate ? toDate : undefined,
      asOfDate: asOfDate || undefined,
      search: debouncedReportSearch || undefined,
      page: reportPage,
      limit: reportLimit,
    }),
    [
      groupType,
      groupId,
      datePreset,
      fromDate,
      toDate,
      asOfDate,
      debouncedReportSearch,
      reportPage,
      reportLimit,
    ],
  );

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100 }),
    queryFn: () => membersService.list({ limit: 100 }),
    enabled: tab === "statements",
  });

  const reportQuery = useQuery({
    queryKey: queryKeys.reports.view(activeCatalog.endpoint, queryParams),
    queryFn: ({ signal }) => reportsService.fetchReport(activeCatalog.endpoint, queryParams, signal),
    enabled: tab === "reports",
    placeholderData: keepPreviousData,
  });

  const reconSummaryQuery = useQuery({
    queryKey: queryKeys.reports.reconciliation("summary", queryParams),
    queryFn: () => reportsService.getReconciliationSummary(queryParams),
    enabled: tab === "reconciliation",
  });

  const reconDetailsQuery = useQuery({
    queryKey: queryKeys.reports.reconciliation("details", queryParams),
    queryFn: () => reportsService.getReconciliationDetails(queryParams),
    enabled: tab === "reconciliation",
  });

  const statementQuery = useQuery({
    queryKey: queryKeys.statements.view(stmtScope, stmtId, queryParams),
    queryFn: () => reportsService.fetchStatement(stmtScope, stmtId, queryParams),
    enabled: tab === "statements" && Boolean(stmtId),
  });

  const syncUrlParams = (nextTab: string, nextReportKey: string) => {
    const sp = new URLSearchParams();
    sp.set("tab", nextTab);
    if (nextReportKey) sp.set("reportType", nextReportKey);
    router.replace(`/admin/reports?${sp.toString()}`);
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(true);
    try {
      const file =
        tab === "reconciliation"
          ? await reportsService.exportReconciliation(format, queryParams)
          : tab === "statements" && stmtId
            ? await reportsService.exportStatement(stmtScope, format, stmtId, queryParams)
            : await reportsService.exportReport(activeCatalog.exportKey, format, queryParams);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("adminFinance.reports.exported", { filename: file.filename }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const envelope = reportQuery.data;
  const rows = useMemo(() => envelope?.data ?? [], [envelope?.data]);
  const summaryEntries = Object.entries(envelope?.summary ?? {}).filter(
    ([, v]) => typeof v !== "object" || v === null,
  );
  const columnKeys = useMemo(
    () =>
      rows.length > 0
        ? Object.keys(rows[0]!).filter((k) => {
            const v = rows[0]![k];
            return v === null || typeof v !== "object";
          })
        : [],
    [rows],
  );

  const reportColumns = useMemo<ColumnDef<Record<string, unknown>, unknown>[]>(
    () =>
      columnKeys.slice(0, 12).map((col) => {
        const label = col.replace(/Paise$/, " (₹)").replace(/([A-Z])/g, " $1").trim();
        const isPaise = col.endsWith("Paise");
        return {
          id: col,
          accessorFn: (r) => r[col],
          enableSorting: false,
          meta: { label },
          header: ({ column }) => <DataTableColumnHeader column={column} title={label} />,
          cell: ({ row }) => {
            const val = row.original[col];
            const formatted =
              isPaise && typeof val === "number" ? formatPaiseToINR(val) : String(val ?? "—");
            return (
              <span
                className={cn(
                  "whitespace-nowrap",
                  isPaise && "font-semibold tabular-nums",
                )}
              >
                {formatted}
              </span>
            );
          },
        };
      }),
    [columnKeys],
  );

  return (
    <AdminShell
      title={t("nav.reports")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.reports") },
      ]}
    >
      <div className="space-y-5">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "reports", label: t("adminFinance.reports.tabReports") },
                { id: "reconciliation", label: t("adminFinance.reports.tabReconciliation") },
                { id: "statements", label: t("adminFinance.reports.tabStatements") },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  syncUrlParams(item.id, selectedExportKey);
                }}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors",
                  tab === item.id
                    ? "bg-[#166534] text-white"
                    : "border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)]",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={exporting || (tab === "statements" && !stmtId)}
              onClick={() => void handleExport("csv")}
            >
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={exporting || (tab === "statements" && !stmtId)}
              onClick={() => void handleExport("xlsx")}
            >
              <Download className="h-4 w-4" /> {t("adminFinance.reports.excelXlsx")}
            </Button>
            <Button
              size="sm"
              disabled={exporting || (tab === "statements" && !stmtId)}
              onClick={() => void handleExport("pdf")}
            >
              <Download className="h-4 w-4" /> PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> {t("common.print")}
            </Button>
          </div>
        </div>

        {/* Common Filters */}
        <Card className="no-print">
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {tab === "reports" && (
              <div className="lg:col-span-2">
                  <Select
                    value={selectedExportKey}
                    onChange={(e) => {
                      setSelectedExportKey(e.target.value);
                      setReportPage(1);
                      syncUrlParams(tab, e.target.value);
                    }}
                  >
                  {REPORT_CATALOG.map((item) => (
                    <option key={item.exportKey} value={item.exportKey}>
                      {t(`adminFinance.reports.catalog.${item.exportKey}`)}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="ALL">{t("adminFinance.reports.allGroups")}</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>

            <Select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateRangePreset)}
            >
              <option value="ALL_TIME">{t("adminFinance.reports.presets.ALL_TIME")}</option>
              <option value="TODAY">{t("adminFinance.reports.presets.TODAY")}</option>
              <option value="CURRENT_CALENDAR_MONTH">{t("adminFinance.reports.presets.CURRENT_CALENDAR_MONTH")}</option>
              <option value="PREVIOUS_CALENDAR_MONTH">{t("adminFinance.reports.presets.PREVIOUS_CALENDAR_MONTH")}</option>
              <option value="CURRENT_FINANCIAL_YEAR">{t("adminFinance.reports.presets.CURRENT_FINANCIAL_YEAR")}</option>
              <option value="PREVIOUS_FINANCIAL_YEAR">{t("adminFinance.reports.presets.PREVIOUS_FINANCIAL_YEAR")}</option>
              <option value="CUSTOM">{t("adminFinance.reports.presets.CUSTOM")}</option>
            </Select>

            <Input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              title={t("adminFinance.reports.asOfTitle")}
              aria-label={t("adminFinance.reports.asOfLabel")}
            />
          </CardContent>
          {datePreset === "CUSTOM" && (
            <CardContent className="pt-0 grid gap-3 sm:grid-cols-2">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label={t("adminFinance.reports.fromDate")}
              />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label={t("adminFinance.reports.toDate")}
              />
            </CardContent>
          )}
        </Card>

        {/* Tab 1: Standard Reports */}
        {tab === "reports" && (
          <>
            {reportQuery.isError ? (
              <ErrorState error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />
            ) : reportQuery.isLoading ? (
              <LoadingState rows={6} />
            ) : envelope ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)] flex flex-wrap justify-between gap-2">
                  <span>
                    {t("adminFinance.reports.reportLabel")}: <strong>{envelope.reportType}</strong> • {t("adminFinance.reports.asOf")}:{" "}
                    <strong>{envelope.asOfDate}</strong> ({envelope.timezone})
                  </span>
                  <span>{t("adminFinance.reports.generated", { date: formatDateTimeIST(envelope.generatedAt) })}</span>
                </div>

                {envelope.warnings && envelope.warnings.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    {envelope.warnings.map((w) => (
                      <p key={w}>• {w}</p>
                    ))}
                  </div>
                )}

                {summaryEntries.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {summaryEntries.slice(0, 12).map(([k, v]) => (
                      <Card key={k}>
                        <CardContent className="py-3">
                          <span className="text-[11px] text-[var(--text-secondary)] block">
                            {k.replace(/Paise$/, "").replace(/([A-Z])/g, " $1").trim()}
                          </span>
                          <span className="text-base font-bold tabular-nums">
                            {k.endsWith("Paise") && typeof v === "number"
                              ? formatPaiseToINR(v)
                              : String(v ?? "—")}
                          </span>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("adminFinance.reports.reportTitle", {
                        name: t(`adminFinance.reports.catalog.${activeCatalog.exportKey}`),
                        count: String(envelope.pagination?.total ?? rows.length),
                      })}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <DataTable
                      columns={reportColumns}
                      data={rows}
                      getRowId={(r, idx) => String(r.id ?? r._id ?? r.code ?? idx)}
                      manualSorting
                      pagination={buildServerPagination(
                        envelope.pagination,
                        reportPage,
                        reportLimit,
                        setReportPage,
                        (nextLimit) => {
                          setReportLimit(nextLimit);
                          setReportPage(1);
                        },
                        [10, 20, 50],
                      )}
                      isFetching={reportQuery.isFetching}
                      emptyTitle={t("adminFinance.reports.noRows")}
                      hasActiveFilters={Boolean(reportSearch.trim())}
                      onResetFilters={() => {
                        setReportSearch("");
                        setReportPage(1);
                      }}
                      renderToolbar={(table) => (
                        <div className="px-4 pt-3 no-print">
                          <DataTableToolbar
                            table={table}
                            searchValue={reportSearch}
                            onSearchChange={(val) => {
                              setReportSearch(val);
                              setReportPage(1);
                            }}
                            searchPlaceholder={t("common.search")}
                            showColumnVisibility
                            hasActiveFilters={Boolean(reportSearch.trim())}
                            onResetFilters={() => {
                              setReportSearch("");
                              setReportPage(1);
                            }}
                          />
                        </div>
                      )}
                    />
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </>
        )}

        {/* Tab 2: Reconciliation */}
        {tab === "reconciliation" && (
          <div className="space-y-4">
            {reconSummaryQuery.isLoading || reconDetailsQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : reconSummaryQuery.isError ? (
              <ErrorState error={reconSummaryQuery.error} />
            ) : (
              <>
                {reconSummaryQuery.data?.summary && (
                  <div className="grid gap-3 sm:grid-cols-4">
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          {t("adminFinance.reports.reconHealth")}
                        </span>
                        <StatusBadge
                          status={reconSummaryQuery.data.summary.isHealthy ? "HEALTHY" : "CRITICAL"}
                        />
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          {t("adminFinance.reports.checksExecuted")}
                        </span>
                        <strong className="text-lg">
                          {t("adminFinance.reports.checksPassed", {
                            passed: String(reconSummaryQuery.data.summary.passedChecks),
                            total: String(reconSummaryQuery.data.summary.totalChecks),
                          })}
                        </strong>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          {t("adminFinance.reports.discrepancies")}
                        </span>
                        <strong className="text-lg text-[#DC2626]">
                          {reconSummaryQuery.data.summary.discrepancyCount}
                        </strong>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          {t("adminFinance.reports.cutoffDate")}
                        </span>
                        <strong className="text-sm">{reconSummaryQuery.data.summary.cutoffDate}</strong>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#166534]" />
                      <span>{t("adminFinance.reports.findingsTitle")}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {(reconDetailsQuery.data?.data ?? []).length === 0 ? (
                      <p className="text-[var(--text-secondary)]">
                        {t("adminFinance.reports.noDiscrepancies")}
                      </p>
                    ) : (
                      (reconDetailsQuery.data?.data ?? []).map((f, idx) => (
                        <div
                          key={`${f.entityId}-${idx}`}
                          className="rounded-xl border border-red-200 bg-red-50/40 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">
                              {f.checkType} ({f.entityType}: {f.entityId})
                            </span>
                            <StatusBadge status={f.severity} />
                          </div>
                          <p>{f.description}</p>
                          <p className="text-[var(--text-secondary)]">
                            {t("adminFinance.reports.expected")}: {formatPaiseToINR(f.expectedAmountPaise)} •{" "}
                            {t("adminFinance.reports.actual")}: {formatPaiseToINR(f.actualAmountPaise)} • {t("adminFinance.reports.diff")}:{" "}
                            <strong>{formatPaiseToINR(f.differencePaise)}</strong>
                          </p>
                          <p className="text-[11px] italic">
                            {t("adminFinance.reports.investigation")}: {f.recommendedInvestigationAction}
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Statements */}
        {tab === "statements" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminFinance.reports.statementTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  value={stmtScope}
                  onChange={(e) => {
                    setStmtScope(e.target.value as "members" | "groups");
                    setStmtId("");
                  }}
                >
                  <option value="members">{t("adminFinance.reports.stmtMember")}</option>
                  <option value="groups">{t("adminFinance.reports.stmtGroup")}</option>
                </Select>
                <Select value={stmtId} onChange={(e) => setStmtId(e.target.value)}>
                  <option value="">
                    {stmtScope === "members" ? t("adminFinance.reports.selectMember") : t("adminFinance.reports.selectGroup")}
                  </option>
                  {stmtScope === "members"
                    ? (membersQuery.data?.data ?? []).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.memberCode} — {m.name}
                        </option>
                      ))
                    : (groupsQuery.data?.data ?? []).map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.groupCode} — {g.name}
                        </option>
                      ))}
                </Select>
              </div>

              {stmtId && (
                statementQuery.isLoading ? (
                  <LoadingState rows={3} />
                ) : statementQuery.data ? (
                  <pre className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-4 text-xs overflow-x-auto max-h-96">
                    {JSON.stringify(statementQuery.data.data?.[0] ?? statementQuery.data.summary, null, 2)}
                  </pre>
                ) : null
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminReportsPage() {
  const { t } = useAppPreferences();
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-[var(--text-secondary)]">{t("adminFinance.reports.loading")}</div>
      }
    >
      <AdminReportsInner />
    </Suspense>
  );
}
