"use client";

import React, { useCallback, useMemo } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowRight, CheckCircle2, Clock, HandCoins, Lock, ShieldAlert } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { summarizeGroupPayouts } from "@/lib/group-detail-tabs";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import { useAppPreferences } from "@/i18n/I18nContext";
import type {
  BackendGroupStatus,
  GroupEnrollmentRow,
  PayoutRequestView,
  SafeFundReservation,
  SafePayout,
} from "@/types/backend";

export interface GroupPayoutsTabProps {
  groupId: string;
  groupStatus: BackendGroupStatus;
  requests: PayoutRequestView[];
  payouts: SafePayout[];
  reservations: SafeFundReservation[];
  enrollmentMap: ReadonlyMap<string, GroupEnrollmentRow>;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

export function GroupPayoutsTab({
  groupId,
  groupStatus,
  requests,
  payouts,
  reservations,
  enrollmentMap,
  isLoading,
  isError,
  error,
  onRetry,
}: GroupPayoutsTabProps) {
  const { t, hasKey } = useAppPreferences();
  const methodLabel = useCallback(
    (method: string) => (hasKey(`methods.${method}`) ? t(`methods.${method}`) : method),
    [hasKey, t],
  );

  const summary = useMemo(
    () => summarizeGroupPayouts(requests, payouts, reservations),
    [requests, payouts, reservations],
  );

  const requestColumns = useMemo<ColumnDef<PayoutRequestView, unknown>[]>(
    () => [
      {
        accessorKey: "requestCode",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.tabs.requestCode")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-[#166534]">
            {row.original.requestCode}
          </span>
        ),
      },
      {
        id: "memberName",
        accessorFn: (r) => r.member?.name ?? "",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.member")} />
        ),
        cell: ({ row }) => {
          const req = row.original;
          return (
            <div>
              {req.member ? (
                <Link
                  href={`/admin/members/${req.member.id}`}
                  className="font-semibold text-[#166534] hover:underline"
                >
                  {req.member.name}
                </Link>
              ) : (
                "—"
              )}
              {req.member?.memberCode && (
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  {req.member.memberCode}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "enrollmentCode",
        accessorFn: (r) => r.enrollment?.enrollmentCode ?? "",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.enrollmentCode")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.enrollment?.enrollmentCode ?? "—"}</span>
        ),
      },
      {
        accessorKey: "currentApplicableGroupMonth",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.tabs.requestMonth")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {t("adminOps.groupDetail.monthN", { number: row.original.currentApplicableGroupMonth })}
          </span>
        ),
      },
      {
        accessorKey: "currentApplicablePayoutPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.applicablePayout")}
            align="right"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums">
            {formatPaiseToINR(row.original.currentApplicablePayoutPaise)}
          </span>
        ),
      },
      {
        id: "reservation",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.tabs.reservationStatus")}
          />
        ),
        cell: ({ row }) => {
          const req = row.original;
          return req.fundReservationId || (req.ownReservedAmountPaise ?? 0) > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-medium">
              <Lock className="h-3 w-3" />{" "}
              {formatPaiseToINR(req.ownReservedAmountPaise ?? req.currentApplicablePayoutPaise)}
            </span>
          ) : (
            <span className="text-[var(--text-secondary)]">—</span>
          );
        },
      },
      {
        accessorKey: "status",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="block text-right">{t("adminOps.groupDetail.action")}</span>,
        cell: () => (
          <div className="text-right">
            <Link href={`/admin/payouts?groupId=${encodeURIComponent(groupId)}`}>
              <Button size="sm" variant="outline">
                {t("adminOps.groupDetail.tabs.processWorkflow")}
              </Button>
            </Link>
          </div>
        ),
      },
    ],
    [groupId, t],
  );

  const payoutColumns = useMemo<ColumnDef<SafePayout, unknown>[]>(
    () => [
      {
        accessorKey: "payoutCode",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.tabs.payoutCode")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-[#166534]">
            {row.original.payoutCode}
          </span>
        ),
      },
      {
        id: "memberName",
        accessorFn: (p) => enrollmentMap.get(p.enrollmentId)?.member.name ?? p.memberId,
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.member")} />
        ),
        cell: ({ row }) => {
          const payout = row.original;
          const enrollment = enrollmentMap.get(payout.enrollmentId);
          return enrollment ? (
            <Link
              href={`/admin/members/${enrollment.member.id}`}
              className="font-semibold text-[#166534] hover:underline"
            >
              {enrollment.member.name}
            </Link>
          ) : (
            <span>{payout.memberId}</span>
          );
        },
      },
      {
        id: "enrollmentCode",
        accessorFn: (p) => enrollmentMap.get(p.enrollmentId)?.enrollmentCode ?? p.enrollmentId,
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.enrollmentCode")} />
        ),
        cell: ({ row }) => {
          const payout = row.original;
          const enrollment = enrollmentMap.get(payout.enrollmentId);
          return (
            <span className="font-mono text-xs">
              {enrollment?.enrollmentCode ?? payout.enrollmentId}
            </span>
          );
        },
      },
      {
        accessorKey: "disbursementDate",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.tabs.disbursementDate")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.disbursementDate)}</span>
        ),
      },
      {
        accessorKey: "applicablePayoutGroupMonth",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.month")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {t("adminOps.groupDetail.monthN", {
              number: row.original.applicablePayoutGroupMonth,
            })}
          </span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.method")} />
        ),
        cell: ({ row }) => <span className="text-xs">{methodLabel(row.original.paymentMethod)}</span>,
      },
      {
        accessorKey: "payoutAmountPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.amount")} align="right" />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums text-[#166534]">
            {formatPaiseToINR(row.original.payoutAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    ],
    [enrollmentMap, methodLabel, t],
  );

  if (groupStatus === "DRAFT") {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div>
              <p className="font-semibold">{t("adminOps.groupDetail.tabs.draftPayoutTitle")}</p>
              <p className="mt-1">{t("adminOps.groupDetail.tabs.draftPayoutDescription")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return <LoadingState rows={4} />;
  }

  if (isError) {
    return <ErrorState error={error} onRetry={onRetry} />;
  }

  return (
    <div className="space-y-4">
      {/* Payout Overview Summary Cards (preserving distinction between Reserved vs Disbursed) */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent>
            <span className="text-xs text-[var(--text-secondary)] block">
              {t("adminOps.groupDetail.tabs.pendingAndApproved")}
            </span>
            <span className="text-xl font-bold tabular-nums">
              {summary.pendingRequests.length +
                summary.approvedRequests.length +
                summary.awaitingFundsRequests.length}
            </span>
            <span className="block text-[11px] text-[var(--text-secondary)] mt-0.5">
              {t("adminOps.groupDetail.tabs.awaitingApprovalOrFunds", {
                pending: summary.pendingRequests.length,
                awaiting: summary.awaitingFundsRequests.length,
              })}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <span className="text-xs text-[var(--text-secondary)] block">
              {t("adminOps.groupDetail.tabs.activeReservations")}
            </span>
            <span className="text-xl font-bold tabular-nums text-[#D97706]">
              {summary.activeReservations.length}
            </span>
            <span className="block text-[11px] text-[var(--text-secondary)] mt-0.5">
              {formatPaiseToINR(summary.totalActiveReservedPaise)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <span className="text-xs text-[var(--text-secondary)] block">
              {t("adminOps.groupDetail.tabs.disbursedCount")}
            </span>
            <span className="text-xl font-bold tabular-nums text-[#166534]">
              {summary.disbursedPayouts.length}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <span className="text-xs text-[var(--text-secondary)] block">
              {t("adminOps.groupDetail.tabs.totalDisbursedAmount")}
            </span>
            <span className="text-xl font-bold tabular-nums text-[#166534]">
              {formatPaiseToINR(summary.totalDisbursedPaise)}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Group Payout Requests Queue */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#D97706]" />
            <span>
              {t("adminOps.groupDetail.tabs.payoutRequestsHeading", { count: requests.length })}
            </span>
          </CardTitle>
          <Link href={`/admin/payouts?groupId=${encodeURIComponent(groupId)}`}>
            <Button size="sm" variant="outline">
              {t("adminOps.groupDetail.tabs.manageInPayouts")} <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            columns={requestColumns}
            data={requests}
            getRowId={(r) => r.requestId}
            manualSorting={false}
            enableClientPagination={requests.length > 20}
            initialPageSize={20}
            emptyIcon={HandCoins}
            emptyTitle={t("adminOps.groupDetail.tabs.noPayoutRequestsTitle")}
            emptyDescription={t("adminOps.groupDetail.tabs.noPayoutRequestsDesc")}
            mobileCardRender={(req) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#166534]">{req.requestCode}</span>
                    <p className="font-semibold text-sm">{req.member?.name ?? "—"}</p>
                    <span className="text-[var(--text-secondary)]">
                      {req.enrollment?.enrollmentCode ?? "—"} •{" "}
                      {t("adminOps.groupDetail.monthN", { number: req.currentApplicableGroupMonth })}
                    </span>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
                  <strong className="tabular-nums">
                    {formatPaiseToINR(req.currentApplicablePayoutPaise)}
                  </strong>
                  <Link href={`/admin/payouts?groupId=${encodeURIComponent(groupId)}`}>
                    <Button size="sm" variant="outline">
                      {t("adminOps.groupDetail.tabs.processWorkflow")}
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          />
        </CardContent>
      </Card>

      {/* Disbursed Payouts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#166534]" />
            <span>
              {t("adminOps.groupDetail.tabs.disbursedPayoutsHeading", {
                count: payouts.length,
              })}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            columns={payoutColumns}
            data={payouts}
            getRowId={(p) => p.id}
            manualSorting={false}
            enableClientPagination={payouts.length > 20}
            initialPageSize={20}
            emptyIcon={HandCoins}
            emptyTitle={t("adminOps.groupDetail.tabs.noDisbursedPayoutsTitle")}
            emptyDescription={t("adminOps.groupDetail.tabs.noDisbursedPayoutsDesc")}
            mobileCardRender={(payout) => {
              const enrollment = enrollmentMap.get(payout.enrollmentId);
              return (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#166534]">
                        {payout.payoutCode}
                      </span>
                      <p className="font-semibold text-sm">
                        {enrollment ? enrollment.member.name : payout.memberId}
                      </p>
                      <span className="text-[var(--text-secondary)]">
                        {formatDateDDMMYYYY(payout.disbursementDate)} •{" "}
                        {methodLabel(payout.paymentMethod)}
                      </span>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-bold tabular-nums text-[#166534]">
                        {formatPaiseToINR(payout.payoutAmountPaise)}
                      </p>
                      <StatusBadge status={payout.status} />
                    </div>
                  </div>
                </div>
              );
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
