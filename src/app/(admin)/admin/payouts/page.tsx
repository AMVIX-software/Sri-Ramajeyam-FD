"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "@/lib/toast";
import { CheckCircle2, HandCoins, Plus, Wallet } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader, DataTablePagination } from "@/components/tables";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { maturitySettlementsService, payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { enrollmentsService, groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR, generateIdempotencyKey, getTodayIstDate } from "@/lib/format";
import { buildServerPagination } from "@/lib/table-utils";
import type {
  BackendPaymentMethod,
  MaturitySettlementView,
  PayoutRequestView,
  SafePayout,
} from "@/types/backend";

const PAYOUT_TABS = ["requests", "completed", "maturity"] as const;
type PayoutTab = (typeof PAYOUT_TABS)[number];

function AdminPayoutsContent() {
  const { t, hasKey } = useAppPreferences();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const { activeTab, setActiveTab } = useUrlTabs<PayoutTab>({
    allowedTabs: PAYOUT_TABS,
    defaultTab: "requests",
  });
  const [groupFilter, setGroupFilter] = useState(() => searchParams.get("groupId") ?? "ALL");
  const [reqPage, setReqPage] = useState(1);
  const [reqLimit, setReqLimit] = useState(20);
  const [completedPage, setCompletedPage] = useState(1);
  const [completedLimit, setCompletedLimit] = useState(20);
  const [maturityPage, setMaturityPage] = useState(1);
  const [maturityLimit, setMaturityLimit] = useState(20);

  // New payout request modal
  const [newReqOpen, setNewReqOpen] = useState(false);
  const [newReqEnrollmentId, setNewReqEnrollmentId] = useState("");
  const [newReqNotes, setNewReqNotes] = useState("");

  // Approve modal
  const [approvingReq, setApprovingReq] = useState<PayoutRequestView | null>(null);
  const [duesOverrideReason, setDuesOverrideReason] = useState("");

  // Reject / Cancel modal
  const [rejectTarget, setRejectTarget] = useState<{ req: PayoutRequestView; mode: "reject" | "cancel" } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Disburse Payout Request modal
  const [disbursingReq, setDisbursingReq] = useState<PayoutRequestView | null>(null);
  const [disburseDate, setDisburseDate] = useState(getTodayIstDate());
  const [disburseMethod, setDisburseMethod] = useState<BackendPaymentMethod>("BANK_TRANSFER");
  const [disburseRef, setDisburseRef] = useState("");
  const [disburseNotes, setDisburseNotes] = useState("");
  const [disburseKey, setDisburseKey] = useState("");

  // Maturity Review & Disburse
  const [reviewingMat, setReviewingMat] = useState<MaturitySettlementView | null>(null);
  const [matDecision, setMatDecision] = useState<"APPROVED" | "ON_HOLD">("APPROVED");
  const [matReason, setMatReason] = useState("");
  const [disbursingMat, setDisbursingMat] = useState<MaturitySettlementView | null>(null);

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.payoutRequests.list({
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      page: reqPage,
      limit: reqLimit,
    }),
    queryFn: () =>
      payoutRequestsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        page: reqPage,
        limit: reqLimit,
      }),
    enabled: activeTab === "requests",
    placeholderData: keepPreviousData,
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.list({
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      page: completedPage,
      limit: completedLimit,
    }),
    queryFn: () =>
      payoutsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        page: completedPage,
        limit: completedLimit,
      }),
    enabled: activeTab === "completed",
    placeholderData: keepPreviousData,
  });

  const maturityQuery = useQuery({
    queryKey: queryKeys.maturitySettlements.list({
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      page: maturityPage,
      limit: maturityLimit,
    }),
    queryFn: () =>
      maturitySettlementsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        page: maturityPage,
        limit: maturityLimit,
      }),
    enabled: activeTab === "maturity",
    placeholderData: keepPreviousData,
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.enrollments.list({ limit: 100, status: "ACTIVE" }),
    queryFn: () => enrollmentsService.list({ limit: 100, status: "ACTIVE" }),
    enabled: newReqOpen,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.payoutRequests.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payouts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.maturitySettlements.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
  };

  const createReqMutation = useMutation({
    mutationFn: () =>
      payoutRequestsService.create({
        enrollmentId: newReqEnrollmentId,
        requestNotes: newReqNotes.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(t("adminFinance.payouts.submitted", { code: created.requestCode }));
      setNewReqOpen(false);
      setNewReqEnrollmentId("");
      setNewReqNotes("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!approvingReq) throw new Error(t("adminFinance.payouts.errNoRequest"));
      const hasDues = approvingReq.outstandingInstallmentsPaise > 0;
      if (hasDues && duesOverrideReason.trim().length < 3) {
        throw new Error(t("adminFinance.payouts.errOverrideReason"));
      }
      return payoutRequestsService.approve(approvingReq.requestId, {
        duesOverrideApproved: hasDues,
        duesOverrideReason: hasDues ? duesOverrideReason.trim() : undefined,
      });
    },
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.approved"));
      setApprovingReq(null);
      setDuesOverrideReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const confirmUpdatedAmountMutation = useMutation({
    mutationFn: (req: PayoutRequestView) =>
      payoutRequestsService.confirmUpdatedAmount(req.requestId, {
        confirmedApplicableAmountPaise: req.currentApplicablePayoutPaise,
        confirmationNotes: "Confirmed updated cross-month payout entitlement",
      }),
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.updatedAmountConfirmed"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reserveMutation = useMutation({
    mutationFn: (req: PayoutRequestView) =>
      payoutRequestsService.reserve(
        req.requestId,
        generateIdempotencyKey("resv"),
        req.currentApplicablePayoutPaise,
      ),
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.reserved"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const releaseMutation = useMutation({
    mutationFn: (req: PayoutRequestView) =>
      payoutRequestsService.releaseReservation(
        req.requestId,
        "Released reservation by administrator",
        generateIdempotencyKey("rel"),
      ),
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.released"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rejectCancelMutation = useMutation({
    mutationFn: () => {
      if (!rejectTarget) throw new Error(t("adminFinance.payouts.errNoRequest"));
      if (rejectReason.trim().length < 3) throw new Error(t("adminFinance.payouts.errReason"));
      return rejectTarget.mode === "reject"
        ? payoutRequestsService.reject(rejectTarget.req.requestId, rejectReason.trim())
        : payoutRequestsService.cancel(rejectTarget.req.requestId, rejectReason.trim());
    },
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.statusUpdated"));
      setRejectTarget(null);
      setRejectReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disburseMutation = useMutation({
    mutationFn: () => {
      if (!disbursingReq) throw new Error(t("adminFinance.payouts.errNoRequest"));
      return payoutRequestsService.disburse(
        disbursingReq.requestId,
        {
          disbursementDate: disburseDate,
          paymentMethod: disburseMethod,
          referenceNumber: disburseRef.trim() || undefined,
          confirmedApplicableAmountPaise: disbursingReq.currentApplicablePayoutPaise,
          notes: disburseNotes.trim() || undefined,
        },
        disburseKey,
      );
    },
    onSuccess: (res) => {
      toast.success(
        t("adminFinance.payouts.disbursed", {
          code: res.payout.payoutCode,
          receipt: res.receipt.receiptNumber,
          count: String(res.adjustedFutureObligationsCount),
        }),
      );
      setDisbursingReq(null);
      setDisburseKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateMaturityMutation = useMutation({
    mutationFn: () => {
      if (groupFilter === "ALL") throw new Error(t("adminFinance.payouts.errSelectGroup"));
      return maturitySettlementsService.generate(groupFilter, generateIdempotencyKey("matgen"));
    },
    onSuccess: (res) => {
      toast.success(
        t("adminFinance.payouts.maturityGenerated", {
          generated: String(res.generatedCount),
          existing: String(res.skippedExistingCount),
        }),
      );
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reviewMatMutation = useMutation({
    mutationFn: () => {
      if (!reviewingMat) throw new Error(t("adminFinance.payouts.errNoSettlement"));
      return maturitySettlementsService.review(reviewingMat.id, {
        decision: matDecision,
        reviewReason: matReason.trim(),
      });
    },
    onSuccess: () => {
      toast.success(t("adminFinance.payouts.reviewUpdated"));
      setReviewingMat(null);
      setMatReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disburseMatMutation = useMutation({
    mutationFn: () => {
      if (!disbursingMat) throw new Error(t("adminFinance.payouts.errNoSettlement"));
      return maturitySettlementsService.disburse(
        disbursingMat.id,
        {
          disbursementDate: disburseDate,
          paymentMethod: disburseMethod,
          referenceNumber: disburseRef.trim() || undefined,
          confirmedApplicableAmountPaise: disbursingMat.grossEntitlementPaise,
        },
        disburseKey,
      );
    },
    onSuccess: (res) => {
      toast.success(t("adminFinance.payouts.maturityDisbursed", { code: res.payout.payoutCode }));
      setDisbursingMat(null);
      setDisburseKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const completedColumns = useMemo<ColumnDef<SafePayout, unknown>[]>(
    () => [
      {
        accessorKey: "payoutCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.colPayoutCode")} />
        ),
        cell: ({ row }) => <span className="font-mono font-semibold">{row.original.payoutCode}</span>,
      },
      {
        accessorKey: "payoutType",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.colType")} />
        ),
        cell: ({ row }) => <span>{row.original.payoutType}</span>,
      },
      {
        accessorKey: "actualDisbursementGroupMonth",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.colDisbMonth")} />
        ),
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div>
              {t("adminFinance.payouts.monthN", { month: String(p.actualDisbursementGroupMonth) })}
              {p.requestedGroupMonth &&
                p.requestedGroupMonth !== p.actualDisbursementGroupMonth && (
                  <span className="block text-[10px] text-[var(--text-secondary)]">
                    {t("adminFinance.payouts.requestedShort", {
                      month: String(p.requestedGroupMonth),
                    })}
                  </span>
                )}
            </div>
          );
        },
      },
      {
        accessorKey: "disbursementDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.colDateMethod")} />
        ),
        cell: ({ row }) => {
          const p = row.original;
          return (
            <span className="text-xs">
              {formatDateDDMMYYYY(p.disbursementDate)} •{" "}
              {hasKey(`methods.${p.paymentMethod}`) ? t(`methods.${p.paymentMethod}`) : p.paymentMethod}
            </span>
          );
        },
      },
      {
        accessorKey: "payoutAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.amount")} />
        ),
        cell: ({ row }) => (
          <span className="font-bold tabular-nums text-[#166534]">
            {formatPaiseToINR(row.original.payoutAmountPaise)}
          </span>
        ),
      },
      {
        id: "voucher",
        enableSorting: false,
        header: () => (
          <span className="block text-right">{t("adminFinance.payouts.colVoucher")}</span>
        ),
        cell: ({ row }) => (
          <div className="text-right">
            <Link href={`/admin/receipts?id=${row.original.receiptId}`}>
              <Button size="sm" variant="outline">
                {t("adminFinance.payouts.viewVoucher")}
              </Button>
            </Link>
          </div>
        ),
      },
    ],
    [hasKey, t],
  );

  const maturityColumns = useMemo<ColumnDef<MaturitySettlementView, unknown>[]>(
    () => [
      {
        accessorKey: "settlementCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.settlement")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-[#166534]">
            {row.original.settlementCode}
          </span>
        ),
      },
      {
        accessorKey: "grossEntitlementPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.gross")} />
        ),
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatPaiseToINR(row.original.grossEntitlementPaise)}
          </span>
        ),
      },
      {
        accessorKey: "currentOutstandingDuesPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.payouts.pendingDues")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums text-[#D97706]">
            {formatPaiseToINR(row.original.currentOutstandingDuesPaise)}
          </span>
        ),
      },
      {
        accessorKey: "reviewStatus",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge status={row.original.reviewStatus} />
            <StatusBadge status={row.original.disbursementStatus} />
          </div>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) => {
          const mat = row.original;
          return (
            <div className="flex flex-wrap justify-end gap-2">
              {mat.disbursementStatus !== "DISBURSED" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReviewingMat(mat);
                    setMatDecision("APPROVED");
                    setMatReason("");
                  }}
                >
                  {t("adminFinance.payouts.reviewSettlement")}
                </Button>
              )}
              {mat.reviewStatus === "APPROVED" &&
                mat.disbursementStatus !== "DISBURSED" &&
                (mat.fundingShortfallPaise ?? 0) === 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setDisbursingMat(mat);
                      setDisburseDate(getTodayIstDate());
                      setDisburseMethod("BANK_TRANSFER");
                      setDisburseRef("");
                      setDisburseKey(generateIdempotencyKey("matdisb"));
                    }}
                  >
                    {t("adminFinance.payouts.disburseMaturity")}
                  </Button>
                )}
            </div>
          );
        },
      },
    ],
    [t],
  );

  return (
    <AdminShell
      title={t("nav.payouts")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.payouts") },
      ]}
    >
      <div className="space-y-5">
        <Tabs value={activeTab} onValueChange={(nextTab) => setActiveTab(nextTab as PayoutTab)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList ariaLabel={t("nav.payouts")} className="flex-1 min-w-0">
              <TabsTrigger value="requests">{t("adminFinance.payouts.tabRequests")}</TabsTrigger>
              <TabsTrigger value="completed">{t("adminFinance.payouts.tabCompleted")}</TabsTrigger>
              <TabsTrigger value="maturity">{t("adminFinance.payouts.tabMaturity")}</TabsTrigger>
            </TabsList>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={groupFilter}
                onChange={(e) => {
                  setGroupFilter(e.target.value);
                  setReqPage(1);
                  setCompletedPage(1);
                  setMaturityPage(1);
                }}
                className="w-56"
              >
                <option value="ALL">{t("adminFinance.payouts.allGroups")}</option>
                {(groupsQuery.data?.data ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.groupCode} — {g.name}
                  </option>
                ))}
              </Select>

              {activeTab === "maturity" ? (
                <Button
                  size="sm"
                  disabled={groupFilter === "ALL" || generateMaturityMutation.isPending}
                  onClick={() => generateMaturityMutation.mutate()}
                >
                  {t("adminFinance.payouts.generateMaturity")}
                </Button>
              ) : (
                <Button size="sm" onClick={() => setNewReqOpen(true)}>
                  <Plus className="h-4 w-4" /> {t("adminFinance.payouts.newRequest")}
                </Button>
              )}
            </div>
          </div>

          <TabsContent value={activeTab} className="space-y-4">

        {/* Tab 1: Payout Requests */}
        {activeTab === "requests" && (
          <>
            {requestsQuery.isError ? (
              <ErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
            ) : requestsQuery.isLoading ? (
              <LoadingState rows={5} />
            ) : (requestsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title={t("adminFinance.payouts.emptyTitle")}
                description={t("adminFinance.payouts.emptyDesc")}
                icon={HandCoins}
              />
            ) : (
              <div className="space-y-3">
                {(requestsQuery.data?.data ?? []).map((req) => (
                  <Card key={req.requestId}>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-xs text-[#166534]">
                              {req.requestCode}
                            </span>
                            <StatusBadge status={req.status} />
                            {req.requiresUpdatedAmountConfirmation && (
                              <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold">
                                {t("adminFinance.payouts.crossMonthRequired")}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold mt-1">
                            {req.member?.name} ({req.member?.memberCode}) • {req.group?.groupCode} •{" "}
                            {req.enrollment?.enrollmentCode}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {t("adminFinance.payouts.requestedLine", {
                              month: String(req.requestedGroupMonth),
                              amount: formatPaiseToINR(req.originalQuotedAmountPaise),
                            })}{" "}
                            • {t("adminFinance.payouts.currentApplicable", { month: String(req.currentApplicableGroupMonth) })} (
                            <strong>{formatPaiseToINR(req.currentApplicablePayoutPaise)}</strong>) •{" "}
                            {t("adminFinance.payouts.waitingDays", { days: String(req.waitingDays) })}
                          </p>
                        </div>

                        <div className="text-right text-xs space-y-0.5">
                          <p>
                            {t("adminFinance.payouts.availableCash")}:{" "}
                            <strong className="tabular-nums text-[#166534]">
                              {formatPaiseToINR(req.usableFundsForRequestPaise ?? req.availableFundsPaise)}
                            </strong>
                          </p>
                          {(req.fundingShortfallPaise ?? 0) > 0 && (
                            <p className="text-[#DC2626] font-semibold tabular-nums">
                              {t("adminFinance.payouts.shortfall")}: {formatPaiseToINR(req.fundingShortfallPaise)}
                            </p>
                          )}
                          {req.outstandingInstallmentsPaise > 0 && (
                            <p className="text-[#D97706] tabular-nums">
                              {t("adminFinance.payouts.pendingDues")}: {formatPaiseToINR(req.outstandingInstallmentsPaise)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-soft)]">
                        {req.status === "PENDING" && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setApprovingReq(req);
                              setDuesOverrideReason("");
                            }}
                          >
                            {t("adminFinance.payouts.approveRequest")}
                          </Button>
                        )}
                        {req.requiresUpdatedAmountConfirmation && (
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() => confirmUpdatedAmountMutation.mutate(req)}
                          >
                            {t("adminFinance.payouts.confirmAmount", { month: String(req.currentApplicableGroupMonth) })}
                          </Button>
                        )}
                        {(req.status === "APPROVED" || req.status === "AWAITING_FUNDS") &&
                          !req.fundReservationId &&
                          (req.fundingShortfallPaise ?? 0) === 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => reserveMutation.mutate(req)}
                            >
                              <Wallet className="h-3.5 w-3.5" /> {t("adminFinance.payouts.reserveFunds")}
                            </Button>
                          )}
                        {req.fundReservationId && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => releaseMutation.mutate(req)}
                          >
                            {t("adminFinance.payouts.releaseReservation")}
                          </Button>
                        )}
                        {(req.status === "APPROVED" ||
                          req.status === "AWAITING_FUNDS" ||
                          req.status === "RESERVED") &&
                          !req.requiresUpdatedAmountConfirmation &&
                          (req.fundingShortfallPaise ?? 0) === 0 && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setDisbursingReq(req);
                                setDisburseDate(getTodayIstDate());
                                setDisburseMethod("BANK_TRANSFER");
                                setDisburseRef("");
                                setDisburseNotes("");
                                setDisburseKey(generateIdempotencyKey("disb"));
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> {t("adminFinance.payouts.recordDisbursement")}
                            </Button>
                          )}
                        {(req.status === "PENDING" ||
                          req.status === "APPROVED" ||
                          req.status === "AWAITING_FUNDS") && (
                          <>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setRejectTarget({ req, mode: "reject" });
                                setRejectReason("");
                              }}
                            >
                              {t("adminFinance.payouts.reject")}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRejectTarget({ req, mode: "cancel" });
                                setRejectReason("");
                              }}
                            >
                              {t("common.cancel")}
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {requestsQuery.data?.meta && (
                  <Card>
                    <DataTablePagination
                      page={requestsQuery.data.meta.page}
                      limit={requestsQuery.data.meta.limit}
                      total={requestsQuery.data.meta.total}
                      totalPages={requestsQuery.data.meta.totalPages}
                      onPageChange={setReqPage}
                      onPageSizeChange={(nextLimit) => {
                        setReqLimit(nextLimit);
                        setReqPage(1);
                      }}
                      disabled={requestsQuery.isFetching}
                    />
                  </Card>
                )}
              </div>
            )}
          </>
        )}

        {/* Tab 2: Completed Payouts */}
        {activeTab === "completed" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminFinance.payouts.completedTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={completedColumns}
                data={payoutsQuery.data?.data ?? []}
                getRowId={(p) => p.id}
                manualSorting
                pagination={buildServerPagination(
                  payoutsQuery.data?.meta,
                  completedPage,
                  completedLimit,
                  setCompletedPage,
                  (nextLimit) => {
                    setCompletedLimit(nextLimit);
                    setCompletedPage(1);
                  },
                )}
                isLoading={payoutsQuery.isLoading}
                isFetching={payoutsQuery.isFetching}
                isError={payoutsQuery.isError}
                error={payoutsQuery.error}
                onRetry={() => void payoutsQuery.refetch()}
                emptyIcon={HandCoins}
                emptyTitle={t("adminFinance.payouts.noCompleted")}
                mobileCardRender={(p) => (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold">{p.payoutCode}</span>
                        <p className="text-[var(--text-secondary)]">
                          {p.payoutType} • {t("adminFinance.payouts.monthN", { month: String(p.actualDisbursementGroupMonth) })}
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          {formatDateDDMMYYYY(p.disbursementDate)} •{" "}
                          {hasKey(`methods.${p.paymentMethod}`) ? t(`methods.${p.paymentMethod}`) : p.paymentMethod}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums text-sm text-[#166534]">
                        {formatPaiseToINR(p.payoutAmountPaise)}
                      </span>
                    </div>
                    <div className="flex justify-end pt-2 border-t border-[var(--border-soft)]">
                      <Link href={`/admin/receipts?id=${p.receiptId}`}>
                        <Button size="sm" variant="outline">
                          {t("adminFinance.payouts.viewVoucher")}
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              />
            </CardContent>
          </Card>
        )}

        {/* Tab 3: Maturity Settlements */}
        {activeTab === "maturity" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminFinance.payouts.maturityTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={maturityColumns}
                data={maturityQuery.data?.data ?? []}
                getRowId={(mat) => mat.id}
                manualSorting
                pagination={buildServerPagination(
                  maturityQuery.data?.meta,
                  maturityPage,
                  maturityLimit,
                  setMaturityPage,
                  (nextLimit) => {
                    setMaturityLimit(nextLimit);
                    setMaturityPage(1);
                  },
                )}
                isLoading={maturityQuery.isLoading}
                isFetching={maturityQuery.isFetching}
                isError={maturityQuery.isError}
                error={maturityQuery.error}
                onRetry={() => void maturityQuery.refetch()}
                emptyIcon={Wallet}
                emptyTitle={t("adminFinance.payouts.maturityTitle")}
                emptyDescription={`${t("adminFinance.payouts.maturityHintPre")} ${t("adminFinance.payouts.generateMaturity")} ${t("adminFinance.payouts.maturityHintPost")}`}
                mobileCardRender={(mat) => (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold text-[#166534]">
                          {mat.settlementCode}
                        </span>
                        <p className="text-[var(--text-secondary)]">
                          {t("adminFinance.payouts.gross")} {formatPaiseToINR(mat.grossEntitlementPaise)} •{" "}
                          {t("adminFinance.payouts.pendingDues")} {formatPaiseToINR(mat.currentOutstandingDuesPaise)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={mat.reviewStatus} />
                        <StatusBadge status={mat.disbursementStatus} />
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
                      {mat.disbursementStatus !== "DISBURSED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReviewingMat(mat);
                            setMatDecision("APPROVED");
                            setMatReason("");
                          }}
                        >
                          {t("adminFinance.payouts.reviewSettlement")}
                        </Button>
                      )}
                      {mat.reviewStatus === "APPROVED" &&
                        mat.disbursementStatus !== "DISBURSED" &&
                        (mat.fundingShortfallPaise ?? 0) === 0 && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setDisbursingMat(mat);
                              setDisburseDate(getTodayIstDate());
                              setDisburseMethod("BANK_TRANSFER");
                              setDisburseRef("");
                              setDisburseKey(generateIdempotencyKey("matdisb"));
                            }}
                          >
                            {t("adminFinance.payouts.disburseMaturity")}
                          </Button>
                        )}
                    </div>
                  </div>
                )}
              />
            </CardContent>
          </Card>
        )}
          </TabsContent>
        </Tabs>
      </div>

      {/* New Request Modal */}
      <Modal
        open={newReqOpen}
        onClose={() => setNewReqOpen(false)}
        title={t("adminFinance.payouts.modalNewTitle")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReqMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="pr-enr" required>
              {t("adminFinance.payouts.activeEnrollment")}
            </Label>
            <Select
              id="pr-enr"
              required
              value={newReqEnrollmentId}
              onChange={(e) => setNewReqEnrollmentId(e.target.value)}
            >
              <option value="">{t("adminFinance.payouts.selectEnrollment")}</option>
              {(enrollmentsQuery.data?.data ?? [])
                .filter((e) => e.payoutStatus !== "RECEIVED")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.enrollmentCode} (Chit #{e.enrollmentNumber}) — {e.member?.name} ({e.group?.groupCode})
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="pr-notes">{t("adminFinance.payouts.notesOptional")}</Label>
            <Input
              id="pr-notes"
              value={newReqNotes}
              onChange={(e) => setNewReqNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setNewReqOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createReqMutation.isPending || !newReqEnrollmentId}>
              {t("adminFinance.payouts.submitRequest")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Approve Payout Modal */}
      <Modal
        open={Boolean(approvingReq)}
        onClose={() => setApprovingReq(null)}
        title={t("adminFinance.payouts.modalApproveTitle")}
      >
        {approvingReq && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              approveMutation.mutate();
            }}
            className="space-y-4 text-xs"
          >
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1">
              <p>
                {t("adminFinance.payouts.request")}: <strong>{approvingReq.requestCode}</strong> ({approvingReq.member?.name})
              </p>
              <p>
                {t("adminFinance.payouts.currentApplicablePayout", { month: String(approvingReq.currentApplicableGroupMonth) })}:{" "}
                <strong>{formatPaiseToINR(approvingReq.currentApplicablePayoutPaise)}</strong>
              </p>
              <p>
                {t("adminFinance.payouts.outstandingDues")}:{" "}
                <strong className={approvingReq.outstandingInstallmentsPaise > 0 ? "text-[#DC2626]" : ""}>
                  {formatPaiseToINR(approvingReq.outstandingInstallmentsPaise)}
                </strong>
              </p>
            </div>
            {approvingReq.outstandingInstallmentsPaise > 0 && (
              <div>
                <Label htmlFor="apr-override" required>
                  {t("adminFinance.payouts.duesOverrideReason")}
                </Label>
                <Input
                  id="apr-override"
                  required
                  minLength={3}
                  placeholder={t("adminFinance.payouts.overridePlaceholder")}
                  value={duesOverrideReason}
                  onChange={(e) => setDuesOverrideReason(e.target.value)}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setApprovingReq(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={approveMutation.isPending}>
                {t("adminFinance.payouts.approveRequest")}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject / Cancel Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget?.mode === "reject" ? t("adminFinance.payouts.modalRejectTitle") : t("adminFinance.payouts.modalCancelTitle")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            rejectCancelMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="rej-reason" required>
              {t("adminFinance.payouts.mandatoryReason")}
            </Label>
            <Input
              id="rej-reason"
              required
              minLength={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="danger" disabled={rejectCancelMutation.isPending}>
              {t("common.confirm")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Payout Request Confirmation */}
      <ConfirmDialog
        open={Boolean(disbursingReq)}
        onClose={() => setDisbursingReq(null)}
        onConfirm={() => disburseMutation.mutate()}
        title={t("adminFinance.payouts.disbDialogTitle")}
        description={t("adminFinance.payouts.disbDialogDesc")}
        details={
          disbursingReq
            ? [
                { label: t("adminFinance.payouts.request"), value: disbursingReq.requestCode },
                { label: t("adminFinance.payouts.memberEnrollment"), value: `${disbursingReq.member?.name} (${disbursingReq.enrollment?.enrollmentCode})` },
                { label: t("adminFinance.payouts.actualMonth"), value: t("adminFinance.payouts.monthN", { month: String(disbursingReq.currentApplicableGroupMonth) }) },
                { label: t("adminFinance.payouts.payoutAmount"), value: formatPaiseToINR(disbursingReq.currentApplicablePayoutPaise) },
                { label: t("adminFinance.common.idempotencyKey"), value: disburseKey },
              ]
            : undefined
        }
        confirmLabel={t("adminFinance.payouts.recordDisbursement")}
        loading={disburseMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="disb-date" required>
              {t("adminFinance.payouts.disbursementDate")}
            </Label>
            <Input
              id="disb-date"
              type="date"
              value={disburseDate}
              onChange={(e) => setDisburseDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="disb-method" required>
              {t("common.method")}
            </Label>
            <Select
              id="disb-method"
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value as BackendPaymentMethod)}
            >
              <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
              <option value="UPI">{t("methods.UPI")}</option>
              <option value="CASH">{t("methods.CASH")}</option>
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="disb-ref">{t("adminFinance.common.referenceNumber")}</Label>
          <Input id="disb-ref" value={disburseRef} onChange={(e) => setDisburseRef(e.target.value)} />
        </div>
      </ConfirmDialog>

      {/* Review Maturity Settlement Modal */}
      <Modal
        open={Boolean(reviewingMat)}
        onClose={() => setReviewingMat(null)}
        title={t("adminFinance.payouts.modalReviewTitle")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reviewMatMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="mat-dec" required>
              {t("adminFinance.payouts.decision")}
            </Label>
            <Select
              id="mat-dec"
              value={matDecision}
              onChange={(e) => setMatDecision(e.target.value as "APPROVED" | "ON_HOLD")}
            >
              <option value="APPROVED">{t("adminFinance.payouts.decisionApproved")}</option>
              <option value="ON_HOLD">{t("adminFinance.payouts.decisionOnHold")}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="mat-reason" required>
              {t("adminFinance.payouts.reviewReason")}
            </Label>
            <Input
              id="mat-reason"
              required
              minLength={3}
              value={matReason}
              onChange={(e) => setMatReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setReviewingMat(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={reviewMatMutation.isPending}>
              {t("adminFinance.payouts.saveReview")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Maturity Settlement Confirm */}
      <ConfirmDialog
        open={Boolean(disbursingMat)}
        onClose={() => setDisbursingMat(null)}
        onConfirm={() => disburseMatMutation.mutate()}
        title={t("adminFinance.payouts.matDialogTitle")}
        details={
          disbursingMat
            ? [
                { label: t("adminFinance.payouts.settlement"), value: disbursingMat.settlementCode },
                { label: t("adminFinance.payouts.grossEntitlement"), value: formatPaiseToINR(disbursingMat.grossEntitlementPaise) },
                { label: t("adminFinance.common.idempotencyKey"), value: disburseKey },
              ]
            : undefined
        }
        confirmLabel={t("adminFinance.payouts.disburseMaturityPayout")}
        loading={disburseMatMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="mdisb-date" required>
              {t("common.date")}
            </Label>
            <Input
              id="mdisb-date"
              type="date"
              value={disburseDate}
              onChange={(e) => setDisburseDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mdisb-method" required>
              {t("common.method")}
            </Label>
            <Select
              id="mdisb-method"
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value as BackendPaymentMethod)}
            >
              <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
              <option value="UPI">{t("methods.UPI")}</option>
              <option value="CASH">{t("methods.CASH")}</option>
            </Select>
          </div>
        </div>
      </ConfirmDialog>
    </AdminShell>
  );
}

export default function AdminPayoutsPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="">
          <LoadingState rows={4} />
        </AdminShell>
      }
    >
      <AdminPayoutsContent />
    </Suspense>
  );
}
