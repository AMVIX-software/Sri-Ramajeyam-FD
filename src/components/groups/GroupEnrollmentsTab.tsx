"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronDown, ChevronUp, Eye, Plus, RefreshCw, Users, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableRowActions,
  DataTableToolbar,
} from "@/components/tables";
import { Button, Card, CardContent, CardHeader, CardTitle, Select } from "@/components/ui/primitives";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  filterAndSortGroupEnrollments,
  type EnrollmentObligationTotal,
  type EnrollmentPayoutFilter,
  type EnrollmentSortOption,
} from "@/lib/group-detail-tabs";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { BackendGroupStatus, GroupEnrollmentRow, SafePayment } from "@/types/backend";

const PAGE_SIZE = 20;

export interface GroupEnrollmentsTabProps {
  groupStatus: BackendGroupStatus;
  distinctMemberCount: number;
  totalEnrollmentsCount: number;
  enrollments: GroupEnrollmentRow[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onOpenBulkEnroll: () => void;
  onInspectEnrollment: (enrollment: GroupEnrollmentRow) => void;
  onCancelEnrollment: (enrollmentId: string) => void;
  isCancelling: boolean;
  memberChitCounts: ReadonlyMap<string, number>;
  obligationTotalsMap: ReadonlyMap<string, EnrollmentObligationTotal>;
  recentPayments: SafePayment[];
}

export function GroupEnrollmentsTab({
  groupStatus,
  distinctMemberCount,
  totalEnrollmentsCount,
  enrollments,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  onRefresh,
  onOpenBulkEnroll,
  onInspectEnrollment,
  onCancelEnrollment,
  isCancelling,
  memberChitCounts,
  obligationTotalsMap,
  recentPayments,
}: GroupEnrollmentsTabProps) {
  const { t } = useAppPreferences();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [payoutFilter, setPayoutFilter] = useState<EnrollmentPayoutFilter>("ALL");
  const [sortBy, setSortBy] = useState<EnrollmentSortOption>("code_asc");
  const [showRecentPayments, setShowRecentPayments] = useState(false);

  const filteredEnrollments = useMemo(
    () =>
      filterAndSortGroupEnrollments(enrollments, {
        search: debouncedSearch,
        statusFilter,
        payoutFilter,
        sortBy,
        obligationTotalsMap,
      }),
    [enrollments, debouncedSearch, statusFilter, payoutFilter, sortBy, obligationTotalsMap],
  );

  const hasActiveFilters =
    Boolean(searchInput.trim()) || statusFilter !== "ALL" || payoutFilter !== "ALL";

  const resetFilters = () => {
    setSearchInput("");
    setStatusFilter("ALL");
    setPayoutFilter("ALL");
  };

  const columns = useMemo<ColumnDef<GroupEnrollmentRow, unknown>[]>(
    () => [
      {
        accessorKey: "enrollmentNumber",
        enableSorting: true,
        meta: { label: t("adminOps.groupDetail.enrollmentCode") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.enrollmentCode")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            {row.original.enrollmentCode}{" "}
            {t("adminOps.groupDetail.slot", { number: row.original.enrollmentNumber })}
          </span>
        ),
      },
      {
        id: "memberName",
        accessorFn: (enr) => enr.member.name,
        enableSorting: true,
        meta: { label: t("common.member") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.member")} />
        ),
        cell: ({ row }) => {
          const enr = row.original;
          const memberCount = memberChitCounts.get(enr.member.id) ?? 1;
          return (
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/admin/members/${enr.member.id}`}
                  className="font-semibold text-[#166534] hover:underline"
                >
                  {enr.member.name}
                </Link>
                {memberCount > 1 && (
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                    {t("adminOps.groupDetail.multiChitMemberBadge", { count: memberCount })}
                  </span>
                )}
              </div>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {enr.member.memberCode} • {enr.member.phoneNumber}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "joiningMonthNumber",
        enableSorting: true,
        meta: { label: t("adminOps.groupDetail.joiningMonth") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.joiningMonth")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {t("adminOps.groupDetail.monthN", { number: row.original.joiningMonthNumber })}
          </span>
        ),
      },
      {
        id: "payoutStatus",
        accessorFn: (enr) => enr.confirmedPayoutMonth ?? 0,
        enableSorting: true,
        meta: { label: t("adminOps.groupDetail.payoutStatus") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.payoutStatus")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.confirmedPayoutMonth
              ? t("adminOps.groupDetail.disbursedMonth", {
                  number: row.original.confirmedPayoutMonth,
                })
              : t("adminOps.groupDetail.notReceived")}
          </span>
        ),
      },
      {
        id: "outstanding",
        accessorFn: (enr) => obligationTotalsMap.get(enr.enrollmentId)?.outstandingPaise ?? 0,
        enableSorting: true,
        meta: { label: t("adminOps.collections.totalOutstanding") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.collections.totalOutstanding")} />
        ),
        cell: ({ row }) => {
          const totals = obligationTotalsMap.get(row.original.enrollmentId);
          return (
            <span className="text-xs tabular-nums">
              {totals
                ? t("adminOps.groupDetail.duePaidOutstanding", {
                    due: formatPaiseToINR(totals.duePaise),
                    paid: formatPaiseToINR(totals.paidPaise),
                    outstanding: formatPaiseToINR(totals.outstandingPaise),
                  })
                : "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        enableSorting: true,
        meta: { label: t("common.status") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="block text-right">{t("adminOps.groupDetail.action")}</span>,
        cell: ({ row }) => {
          const enr = row.original;
          return (
            <DataTableRowActions
              primary={
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => onInspectEnrollment(enr)}>
                    <Eye className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.viewObligations")}
                  </Button>
                  {groupStatus === "DRAFT" &&
                    enr.status === "ACTIVE" &&
                    !enr.confirmedPayoutMonth && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isCancelling}
                        onClick={() => onCancelEnrollment(enr.enrollmentId)}
                      >
                        <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                      </Button>
                    )}
                </div>
              }
            />
          );
        },
      },
    ],
    [
      t,
      memberChitCounts,
      obligationTotalsMap,
      groupStatus,
      isCancelling,
      onInspectEnrollment,
      onCancelEnrollment,
    ],
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#166534]" />
              <span>
                {t("adminOps.groupDetail.enrollmentsHeading", { count: totalEnrollmentsCount })}
              </span>
            </CardTitle>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {t("adminOps.groupDetail.tabs.enrollmentsSummary", {
                members: distinctMemberCount,
                chits: totalEnrollmentsCount,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={isFetching} onClick={onRefresh}>
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />{" "}
              {t("common.refresh")}
            </Button>
            <Button
              size="sm"
              disabled={groupStatus !== "DRAFT" && groupStatus !== "ACTIVE"}
              onClick={onOpenBulkEnroll}
            >
              <Plus className="h-4 w-4" /> {t("adminOps.groupDetail.enrollAddSlot")}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <DataTable
            columns={columns}
            data={filteredEnrollments}
            getRowId={(enr) => enr.enrollmentId}
            manualSorting={false}
            enableClientPagination
            initialPageSize={PAGE_SIZE}
            pageSizeOptions={[10, 20, 50]}
            isLoading={isLoading}
            isFetching={isFetching}
            isError={isError}
            error={error}
            onRetry={onRetry}
            emptyIcon={Users}
            emptyTitle={
              hasActiveFilters
                ? t("adminOps.groupDetail.tabs.noFilteredEnrollments")
                : t("adminOps.groupDetail.tabs.noEnrollmentsTitle")
            }
            emptyDescription={
              hasActiveFilters
                ? t("adminOps.groupDetail.tabs.tryClearingFilters")
                : t("adminOps.groupDetail.noEnrollments")
            }
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
            emptyAction={
              !hasActiveFilters && (groupStatus === "DRAFT" || groupStatus === "ACTIVE") ? (
                <Button size="sm" onClick={onOpenBulkEnroll}>
                  <Plus className="h-4 w-4" /> {t("adminOps.groupDetail.enrollAddSlot")}
                </Button>
              ) : undefined
            }
            renderToolbar={(table) => (
              <div className="px-4 pt-4">
                <DataTableToolbar
                  table={table}
                  searchValue={searchInput}
                  onSearchChange={setSearchInput}
                  searchPlaceholder={t("adminOps.groupDetail.tabs.searchEnrollmentsPlaceholder")}
                  showColumnVisibility
                  hasActiveFilters={hasActiveFilters}
                  onResetFilters={resetFilters}
                  filters={
                    <>
                      <Select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label={t("adminOps.groupDetail.tabs.filterEnrollmentStatus")}
                        className="w-full sm:w-40"
                      >
                        <option value="ALL">{t("adminOps.groupDetail.tabs.allStatuses")}</option>
                        <option value="ACTIVE">{t("status.ACTIVE")}</option>
                        <option value="CANCELLED">{t("status.CANCELLED")}</option>
                        <option value="MATURED">{t("status.MATURED")}</option>
                      </Select>

                      <Select
                        value={payoutFilter}
                        onChange={(e) => setPayoutFilter(e.target.value as EnrollmentPayoutFilter)}
                        aria-label={t("adminOps.groupDetail.tabs.filterPayoutStatus")}
                        className="w-full sm:w-44"
                      >
                        <option value="ALL">
                          {t("adminOps.groupDetail.tabs.allPayoutStatuses")}
                        </option>
                        <option value="NOT_DISBURSED">{t("adminOps.groupDetail.notReceived")}</option>
                        <option value="DISBURSED">
                          {t("adminOps.groupDetail.tabs.payoutDisbursedOnly")}
                        </option>
                      </Select>

                      <Select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as EnrollmentSortOption)}
                        aria-label={t("adminOps.groupDetail.tabs.sortByLabel")}
                        className="w-full sm:w-44"
                      >
                        <option value="code_asc">{t("adminOps.groupDetail.tabs.sortCodeAsc")}</option>
                        <option value="member_asc">
                          {t("adminOps.groupDetail.tabs.sortMemberAsc")}
                        </option>
                        <option value="joining_asc">
                          {t("adminOps.groupDetail.tabs.sortJoiningAsc")}
                        </option>
                        <option value="dues_desc">{t("adminOps.groupDetail.tabs.sortDuesDesc")}</option>
                      </Select>
                    </>
                  }
                />
              </div>
            )}
            mobileCardRender={(enr) => {
              const memberCount = memberChitCounts.get(enr.member.id) ?? 1;
              const totals = obligationTotalsMap.get(enr.enrollmentId);
              return (
                <div className="space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#166534]">
                        {enr.enrollmentCode} {t("adminOps.groupDetail.slot", { number: enr.enrollmentNumber })}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <Link
                          href={`/admin/members/${enr.member.id}`}
                          className="font-semibold text-sm hover:underline"
                        >
                          {enr.member.name}
                        </Link>
                        {memberCount > 1 && (
                          <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                            {t("adminOps.groupDetail.multiChitMemberBadge", { count: memberCount })}
                          </span>
                        )}
                      </div>
                      <span className="text-[var(--text-secondary)]">
                        {enr.member.memberCode} • {t("adminOps.groupDetail.monthN", { number: enr.joiningMonthNumber })}
                      </span>
                    </div>
                    <StatusBadge status={enr.status} />
                  </div>
                  {totals && (
                    <p className="text-[var(--text-secondary)] tabular-nums">
                      {t("adminOps.groupDetail.duePaidOutstanding", {
                        due: formatPaiseToINR(totals.duePaise),
                        paid: formatPaiseToINR(totals.paidPaise),
                        outstanding: formatPaiseToINR(totals.outstandingPaise),
                      })}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-[var(--border-soft)]">
                    <Button size="sm" variant="outline" onClick={() => onInspectEnrollment(enr)}>
                      <Eye className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.viewObligations")}
                    </Button>
                    {groupStatus === "DRAFT" &&
                      enr.status === "ACTIVE" &&
                      !enr.confirmedPayoutMonth && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isCancelling}
                          onClick={() => onCancelEnrollment(enr.enrollmentId)}
                        >
                          <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                        </Button>
                      )}
                  </div>
                </div>
              );
            }}
          />
        </CardContent>
      </Card>

      {/* Secondary Collapsible Group Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            {t("adminOps.groupDetail.recentPaymentsForGroup", { count: recentPayments.length })}
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowRecentPayments((prev) => !prev)}
          >
            {showRecentPayments ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> {t("common.hide")}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> {t("common.viewDetails")}
              </>
            )}
          </Button>
        </CardHeader>
        {showRecentPayments && (
          <CardContent className="space-y-2 text-xs">
            {recentPayments.length === 0 ? (
              <p className="text-[var(--text-secondary)]">
                {t("adminOps.groupDetail.noPaymentsForGroup")}
              </p>
            ) : (
              recentPayments.slice(0, 15).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--border-soft)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#166534]">{p.paymentCode}</span>
                    <span className="text-[var(--text-secondary)] ml-2">
                      {formatDateDDMMYYYY(p.paymentDate)} • {p.paymentMethod}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums">{formatPaiseToINR(p.receivedAmountPaise)}</span>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
