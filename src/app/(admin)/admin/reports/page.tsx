"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { reportsService } from "@/services/reports.service";
import { groupsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST, formatPaiseToINR, triggerBlobDownload } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  DateRangePreset,
  ReportExportFormat,
  ReportGroupTypeFilter,
} from "@/types/backend";

const REPORT_CATALOG: Array<{ endpoint: string; exportKey: string; label: string }> = [
  { endpoint: "regular-chit/groups", exportKey: "regular-chit-groups", label: "Regular Chit — Groups" },
  { endpoint: "regular-chit/collections", exportKey: "regular-chit-collections", label: "Regular Chit — Monthly Collections" },
  { endpoint: "regular-chit/outstanding", exportKey: "regular-chit-outstanding", label: "Regular Chit — Outstanding Dues" },
  { endpoint: "regular-chit/payouts", exportKey: "regular-chit-payouts", label: "Regular Chit — Payouts" },
  { endpoint: "regular-chit/maturity", exportKey: "regular-chit-maturity", label: "Regular Chit — Maturity" },
  { endpoint: "fund-chit/groups", exportKey: "fund-chit-groups", label: "Fund Chit — Groups" },
  { endpoint: "fund-chit/terms", exportKey: "fund-chit-terms", label: "Fund Chit — Terms" },
  { endpoint: "fund-chit/collections", exportKey: "fund-chit-collections", label: "Fund Chit — Cycle Collections" },
  { endpoint: "fund-chit/outstanding-savings", exportKey: "fund-chit-outstanding-savings", label: "Fund Chit — Outstanding Savings" },
  { endpoint: "fund-chit/fund-distributions", exportKey: "fund-chit-fund-distributions", label: "Fund Chit — Fund Distributions" },
  { endpoint: "fund-chit/fund-interest", exportKey: "fund-chit-fund-interest", label: "Fund Chit — Fund Interest" },
  { endpoint: "fund-chit/principal-repayments", exportKey: "fund-chit-principal-repayments", label: "Fund Chit — Principal Repayments" },
  { endpoint: "fund-chit/penalties", exportKey: "fund-chit-penalties", label: "Fund Chit — Penalties" },
  { endpoint: "fund-chit/member-benefits", exportKey: "fund-chit-member-benefits", label: "Fund Chit — Member Benefits" },
  { endpoint: "fund-chit/maturity", exportKey: "fund-chit-maturity", label: "Fund Chit — Maturity" },
  { endpoint: "fund-chit/early-exits", exportKey: "fund-chit-early-exits", label: "Fund Chit — Early Exits" },
  { endpoint: "fund-chit/renewals", exportKey: "fund-chit-renewals", label: "Fund Chit — Renewals" },
  { endpoint: "borrowings", exportKey: "borrowings", label: "Borrowings — Summary" },
  { endpoint: "borrowings/monthly", exportKey: "borrowings-monthly", label: "Borrowings — Monthly Schedule" },
  { endpoint: "borrowings/interest", exportKey: "borrowings-interest", label: "Borrowings — Interest" },
  { endpoint: "borrowings/principal-repayments", exportKey: "borrowings-principal-repayments", label: "Borrowings — Principal Repayments" },
  { endpoint: "inter-group-funding", exportKey: "inter-group-funding", label: "Inter-Group Funding" },
  { endpoint: "financial/cash-book", exportKey: "cash-book", label: "Financial — Cash Book" },
  { endpoint: "financial/cash-flow", exportKey: "cash-flow", label: "Financial — Cash Flow" },
  { endpoint: "financial/profit-loss", exportKey: "profit-loss", label: "Financial — Profit & Loss (Management)" },
  { endpoint: "financial/financial-position", exportKey: "financial-position", label: "Financial — Financial Position (Provisional)" },
  { endpoint: "financial/outstanding-dues", exportKey: "outstanding-dues", label: "Financial — Outstanding Dues & Aging" },
  { endpoint: "financial/trial-balance", exportKey: "trial-balance", label: "Financial — Trial Balance" },
  { endpoint: "financial/ledger", exportKey: "ledger", label: "Financial — General Ledger" },
  { endpoint: "financial/consolidated", exportKey: "consolidated", label: "Financial — Consolidated Summary" },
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
      limit: 50,
    }),
    [groupType, groupId, datePreset, fromDate, toDate, asOfDate],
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
    queryFn: () => reportsService.fetchReport(activeCatalog.endpoint, queryParams),
    enabled: tab === "reports",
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
      toast.success(`Exported ${file.filename}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const envelope = reportQuery.data;
  const rows = envelope?.data ?? [];
  const summaryEntries = Object.entries(envelope?.summary ?? {}).filter(
    ([, v]) => typeof v !== "object" || v === null,
  );
  const columns =
    rows.length > 0
      ? Object.keys(rows[0]!).filter((k) => {
          const v = rows[0]![k];
          return v === null || typeof v !== "object";
        })
      : [];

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
                { id: "reports", label: "Business & Financial Reports" },
                { id: "reconciliation", label: "Financial Reconciliation" },
                { id: "statements", label: "Statements" },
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
              <Download className="h-4 w-4" /> Excel (.xlsx)
            </Button>
            <Button
              size="sm"
              disabled={exporting || (tab === "statements" && !stmtId)}
              onClick={() => void handleExport("pdf")}
            >
              <Download className="h-4 w-4" /> PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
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
                    syncUrlParams(tab, e.target.value);
                  }}
                >
                  {REPORT_CATALOG.map((item) => (
                    <option key={item.exportKey} value={item.exportKey}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="ALL">All Groups</option>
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
              <option value="ALL_TIME">All Time</option>
              <option value="TODAY">Today</option>
              <option value="CURRENT_CALENDAR_MONTH">Current Month</option>
              <option value="PREVIOUS_CALENDAR_MONTH">Previous Month</option>
              <option value="CURRENT_FINANCIAL_YEAR">Current Indian FY</option>
              <option value="PREVIOUS_FINANCIAL_YEAR">Previous Indian FY</option>
              <option value="CUSTOM">Custom Range</option>
            </Select>

            <Input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              title="Historical As-Of Cutoff Date (IST)"
              aria-label="As-Of Date"
            />
          </CardContent>
          {datePreset === "CUSTOM" && (
            <CardContent className="pt-0 grid gap-3 sm:grid-cols-2">
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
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
                    Report: <strong>{envelope.reportType}</strong> • As-Of:{" "}
                    <strong>{envelope.asOfDate}</strong> ({envelope.timezone})
                  </span>
                  <span>Generated: {formatDateTimeIST(envelope.generatedAt)}</span>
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
                    <CardTitle>{activeCatalog.label} ({rows.length} rows)</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    {rows.length === 0 ? (
                      <div className="p-6 text-xs text-[var(--text-secondary)]">
                        No detailed rows returned for the selected filters.
                      </div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-soft)] bg-slate-50/70 dark:bg-slate-900/40 text-[var(--text-secondary)]">
                            {columns.slice(0, 10).map((col) => (
                              <th key={col} className="px-3.5 py-2.5 whitespace-nowrap">
                                {col.replace(/Paise$/, " (₹)").replace(/([A-Z])/g, " $1").trim()}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-soft)]">
                          {rows.map((row, idx) => (
                            <tr key={idx}>
                              {columns.slice(0, 10).map((col) => {
                                const val = row[col];
                                const formatted =
                                  col.endsWith("Paise") && typeof val === "number"
                                    ? formatPaiseToINR(val)
                                    : String(val ?? "—");
                                return (
                                  <td
                                    key={col}
                                    className={cn(
                                      "px-3.5 py-2.5 whitespace-nowrap",
                                      col.endsWith("Paise") && "font-semibold tabular-nums",
                                    )}
                                  >
                                    {formatted}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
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
                          Reconciliation Health
                        </span>
                        <StatusBadge
                          status={reconSummaryQuery.data.summary.isHealthy ? "HEALTHY" : "CRITICAL"}
                        />
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          Checks Executed
                        </span>
                        <strong className="text-lg">
                          {reconSummaryQuery.data.summary.passedChecks} /{" "}
                          {reconSummaryQuery.data.summary.totalChecks} passed
                        </strong>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          Discrepancies
                        </span>
                        <strong className="text-lg text-[#DC2626]">
                          {reconSummaryQuery.data.summary.discrepancyCount}
                        </strong>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="py-3">
                        <span className="text-xs text-[var(--text-secondary)] block">
                          Cutoff Date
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
                      <span>Read-Only Reconciliation Findings</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {(reconDetailsQuery.data?.data ?? []).length === 0 ? (
                      <p className="text-[var(--text-secondary)]">
                        Zero financial discrepancies detected across payments, allocations, ledger balances, borrowings, and receipts.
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
                            Expected: {formatPaiseToINR(f.expectedAmountPaise)} • Actual:{" "}
                            {formatPaiseToINR(f.actualAmountPaise)} • Diff:{" "}
                            <strong>{formatPaiseToINR(f.differencePaise)}</strong>
                          </p>
                          <p className="text-[11px] italic">
                            Investigation: {f.recommendedInvestigationAction}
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
              <CardTitle>Generate Member or Group Statement</CardTitle>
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
                  <option value="members">Consolidated Member Statement</option>
                  <option value="groups">Group Financial Statement</option>
                </Select>
                <Select value={stmtId} onChange={(e) => setStmtId(e.target.value)}>
                  <option value="">-- Select {stmtScope === "members" ? "Member" : "Group"} --</option>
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
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-[var(--text-secondary)]">Loading reports...</div>
      }
    >
      <AdminReportsInner />
    </Suspense>
  );
}
