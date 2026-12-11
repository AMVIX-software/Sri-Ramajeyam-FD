"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, HandCoins, Plus, Wallet } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { maturitySettlementsService, payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { enrollmentsService, groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR, generateIdempotencyKey, getTodayIstDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  BackendPaymentMethod,
  MaturitySettlementView,
  PayoutRequestView,
} from "@/types/backend";

export default function AdminPayoutsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"requests" | "completed" | "maturity">("requests");
  const [groupFilter, setGroupFilter] = useState("ALL");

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
      limit: 50,
    }),
    queryFn: () =>
      payoutRequestsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        limit: 50,
      }),
    enabled: activeTab === "requests",
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.list({
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      limit: 50,
    }),
    queryFn: () =>
      payoutsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        limit: 50,
      }),
    enabled: activeTab === "completed",
  });

  const maturityQuery = useQuery({
    queryKey: queryKeys.maturitySettlements.list({
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      limit: 50,
    }),
    queryFn: () =>
      maturitySettlementsService.list({
        groupId: groupFilter !== "ALL" ? groupFilter : undefined,
        limit: 50,
      }),
    enabled: activeTab === "maturity",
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
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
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
      toast.success(`Payout request ${created.requestCode} submitted.`);
      setNewReqOpen(false);
      setNewReqEnrollmentId("");
      setNewReqNotes("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!approvingReq) throw new Error("No request selected");
      const hasDues = approvingReq.outstandingInstallmentsPaise > 0;
      if (hasDues && duesOverrideReason.trim().length < 3) {
        throw new Error("Override reason is mandatory when member has pending dues.");
      }
      return payoutRequestsService.approve(approvingReq.requestId, {
        duesOverrideApproved: hasDues,
        duesOverrideReason: hasDues ? duesOverrideReason.trim() : undefined,
      });
    },
    onSuccess: () => {
      toast.success("Payout request approved (approval does not disburse money).");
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
      toast.success("Updated applicable payout amount confirmed.");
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
      toast.success("Available group funds reserved for payout.");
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
      toast.success("Fund reservation released back to available balance.");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rejectCancelMutation = useMutation({
    mutationFn: () => {
      if (!rejectTarget) throw new Error("No request selected");
      if (rejectReason.trim().length < 3) throw new Error("Mandatory reason (3+ chars) required.");
      return rejectTarget.mode === "reject"
        ? payoutRequestsService.reject(rejectTarget.req.requestId, rejectReason.trim())
        : payoutRequestsService.cancel(rejectTarget.req.requestId, rejectReason.trim());
    },
    onSuccess: () => {
      toast.success("Payout request status updated.");
      setRejectTarget(null);
      setRejectReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disburseMutation = useMutation({
    mutationFn: () => {
      if (!disbursingReq) throw new Error("No request selected");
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
        `Payout ${res.payout.payoutCode} recorded (${res.receipt.receiptNumber}). ${res.adjustedFutureObligationsCount} future installment(s) updated.`,
      );
      setDisbursingReq(null);
      setDisburseKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateMaturityMutation = useMutation({
    mutationFn: () => {
      if (groupFilter === "ALL") throw new Error("Select a specific group to generate maturity settlements.");
      return maturitySettlementsService.generate(groupFilter, generateIdempotencyKey("matgen"));
    },
    onSuccess: (res) => {
      toast.success(`Maturity settlements: ${res.generatedCount} generated, ${res.skippedExistingCount} existing.`);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reviewMatMutation = useMutation({
    mutationFn: () => {
      if (!reviewingMat) throw new Error("No settlement selected");
      return maturitySettlementsService.review(reviewingMat.id, {
        decision: matDecision,
        reviewReason: matReason.trim(),
      });
    },
    onSuccess: () => {
      toast.success("Maturity review updated.");
      setReviewingMat(null);
      setMatReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disburseMatMutation = useMutation({
    mutationFn: () => {
      if (!disbursingMat) throw new Error("No settlement selected");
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
      toast.success(`Maturity payout ${res.payout.payoutCode} recorded!`);
      setDisbursingMat(null);
      setDisburseKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <AdminShell
      title={t("nav.payouts")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.payouts") },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "requests", label: "Payout Requests" },
                { id: "completed", label: "Completed Payouts" },
                { id: "maturity", label: "Regular Chit Maturity" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors",
                  activeTab === tab.id
                    ? "bg-[#166534] text-white"
                    : "border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)]",
                )}
              >
                {tab.label}
              </button>
            ))}

            <Select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-56"
            >
              <option value="ALL">All Regular Chit Groups</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex gap-2">
            {activeTab === "maturity" ? (
              <Button
                size="sm"
                disabled={groupFilter === "ALL" || generateMaturityMutation.isPending}
                onClick={() => generateMaturityMutation.mutate()}
              >
                Generate Group Maturity Settlements
              </Button>
            ) : (
              <Button size="sm" onClick={() => setNewReqOpen(true)}>
                <Plus className="h-4 w-4" /> New Payout Request
              </Button>
            )}
          </div>
        </div>

        {/* Tab 1: Payout Requests */}
        {activeTab === "requests" && (
          <>
            {requestsQuery.isError ? (
              <ErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
            ) : requestsQuery.isLoading ? (
              <LoadingState rows={5} />
            ) : (requestsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No payout requests"
                description="Multiple payouts per month are permitted whenever actual available cash allows."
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
                                Cross-Month Updated Amount Confirmation Required
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold mt-1">
                            {req.member?.name} ({req.member?.memberCode}) • {req.group?.groupCode} •{" "}
                            {req.enrollment?.enrollmentCode}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Requested M{req.requestedGroupMonth} ({formatPaiseToINR(req.originalQuotedAmountPaise)}) •
                            Current Applicable M{req.currentApplicableGroupMonth} (
                            <strong>{formatPaiseToINR(req.currentApplicablePayoutPaise)}</strong>) •
                            Waiting {req.waitingDays}d
                          </p>
                        </div>

                        <div className="text-right text-xs space-y-0.5">
                          <p>
                            Available Cash:{" "}
                            <strong className="tabular-nums text-[#166534]">
                              {formatPaiseToINR(req.usableFundsForRequestPaise ?? req.availableFundsPaise)}
                            </strong>
                          </p>
                          {(req.fundingShortfallPaise ?? 0) > 0 && (
                            <p className="text-[#DC2626] font-semibold tabular-nums">
                              Shortfall: {formatPaiseToINR(req.fundingShortfallPaise)}
                            </p>
                          )}
                          {req.outstandingInstallmentsPaise > 0 && (
                            <p className="text-[#D97706] tabular-nums">
                              Pending Dues: {formatPaiseToINR(req.outstandingInstallmentsPaise)}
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
                            Approve Request
                          </Button>
                        )}
                        {req.requiresUpdatedAmountConfirmation && (
                          <Button
                            size="sm"
                            variant="gold"
                            onClick={() => confirmUpdatedAmountMutation.mutate(req)}
                          >
                            Confirm M{req.currentApplicableGroupMonth} Amount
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
                              <Wallet className="h-3.5 w-3.5" /> Reserve Funds
                            </Button>
                          )}
                        {req.fundReservationId && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => releaseMutation.mutate(req)}
                          >
                            Release Reservation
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
                              <CheckCircle2 className="h-3.5 w-3.5" /> Record Payout Disbursement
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
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRejectTarget({ req, mode: "cancel" });
                                setRejectReason("");
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {/* Tab 2: Completed Payouts */}
        {activeTab === "completed" && (
          <Card>
            <CardHeader>
              <CardTitle>Disbursed Regular & Maturity Payouts</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {payoutsQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : payoutsQuery.isError ? (
                <ErrorState error={payoutsQuery.error} />
              ) : (payoutsQuery.data?.data ?? []).length === 0 ? (
                <div className="p-6 text-xs text-[var(--text-secondary)]">
                  No payouts have been disbursed yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                      <th className="px-4 py-3">Payout Code</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Disbursement Month</th>
                      <th className="px-4 py-3">Date / Method</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3 text-right">Voucher</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {(payoutsQuery.data?.data ?? []).map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono font-semibold">{p.payoutCode}</td>
                        <td className="px-4 py-3">{p.payoutType}</td>
                        <td className="px-4 py-3">
                          Month {p.actualDisbursementGroupMonth}
                          {p.requestedGroupMonth &&
                            p.requestedGroupMonth !== p.actualDisbursementGroupMonth && (
                              <span className="block text-[10px] text-[var(--text-secondary)]">
                                Requested M{p.requestedGroupMonth}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {formatDateDDMMYYYY(p.disbursementDate)} • {p.paymentMethod}
                        </td>
                        <td className="px-4 py-3 font-bold tabular-nums text-[#166534]">
                          {formatPaiseToINR(p.payoutAmountPaise)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/admin/receipts?id=${p.receiptId}`}>
                            <Button size="sm" variant="outline">
                              View Voucher
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 3: Maturity Settlements */}
        {activeTab === "maturity" && (
          <Card>
            <CardHeader>
              <CardTitle>Regular Chit Maturity Settlements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {maturityQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : maturityQuery.isError ? (
                <ErrorState error={maturityQuery.error} />
              ) : (maturityQuery.data?.data ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Select a Regular Chit group above and click{" "}
                  <strong>Generate Group Maturity Settlements</strong> once eligible.
                </p>
              ) : (
                (maturityQuery.data?.data ?? []).map((mat) => (
                  <div
                    key={mat.id}
                    className="rounded-xl border border-[var(--border-soft)] p-3.5 text-xs flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold">
                        <span className="font-mono text-[#166534]">{mat.settlementCode}</span> • Gross{" "}
                        {formatPaiseToINR(mat.grossEntitlementPaise)} • Pending Dues{" "}
                        {formatPaiseToINR(mat.currentOutstandingDuesPaise)}
                      </p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <StatusBadge status={mat.reviewStatus} />
                        <StatusBadge status={mat.disbursementStatus} />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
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
                          Review Settlement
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
                            Disburse Maturity
                          </Button>
                        )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* New Request Modal */}
      <Modal
        open={newReqOpen}
        onClose={() => setNewReqOpen(false)}
        title="Submit Regular Chit Payout Request"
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
              Active Regular Chit Enrollment
            </Label>
            <Select
              id="pr-enr"
              required
              value={newReqEnrollmentId}
              onChange={(e) => setNewReqEnrollmentId(e.target.value)}
            >
              <option value="">-- Select enrollment --</option>
              {(enrollmentsQuery.data?.data ?? [])
                .filter((e) => e.payoutStatus !== "RECEIVED")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.enrollmentCode} — {e.member?.name} ({e.group?.groupCode})
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="pr-notes">Notes (Optional)</Label>
            <Input
              id="pr-notes"
              value={newReqNotes}
              onChange={(e) => setNewReqNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setNewReqOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReqMutation.isPending || !newReqEnrollmentId}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Approve Payout Modal */}
      <Modal
        open={Boolean(approvingReq)}
        onClose={() => setApprovingReq(null)}
        title="Approve Payout Request"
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
                Request: <strong>{approvingReq.requestCode}</strong> ({approvingReq.member?.name})
              </p>
              <p>
                Current Applicable Payout (M{approvingReq.currentApplicableGroupMonth}):{" "}
                <strong>{formatPaiseToINR(approvingReq.currentApplicablePayoutPaise)}</strong>
              </p>
              <p>
                Outstanding Dues:{" "}
                <strong className={approvingReq.outstandingInstallmentsPaise > 0 ? "text-[#DC2626]" : ""}>
                  {formatPaiseToINR(approvingReq.outstandingInstallmentsPaise)}
                </strong>
              </p>
            </div>
            {approvingReq.outstandingInstallmentsPaise > 0 && (
              <div>
                <Label htmlFor="apr-override" required>
                  Mandatory Dues Override Reason
                </Label>
                <Input
                  id="apr-override"
                  required
                  minLength={3}
                  placeholder="Admin override approval justification"
                  value={duesOverrideReason}
                  onChange={(e) => setDuesOverrideReason(e.target.value)}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setApprovingReq(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={approveMutation.isPending}>
                Approve Request
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject / Cancel Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget?.mode === "reject" ? "Reject Payout Request" : "Cancel Payout Request"}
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
              Mandatory Reason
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
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={rejectCancelMutation.isPending}>
              Confirm
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Payout Request Confirmation */}
      <ConfirmDialog
        open={Boolean(disbursingReq)}
        onClose={() => setDisbursingReq(null)}
        onConfirm={() => disburseMutation.mutate()}
        title="Record External Payout Disbursement"
        description="Confirm this external payment was already paid. Subsequent monthly contributions for this enrollment increase automatically starting the following month (never the payout month itself)."
        details={
          disbursingReq
            ? [
                { label: "Request", value: disbursingReq.requestCode },
                { label: "Member / Enrollment", value: `${disbursingReq.member?.name} (${disbursingReq.enrollment?.enrollmentCode})` },
                { label: "Actual Month", value: `Month ${disbursingReq.currentApplicableGroupMonth}` },
                { label: "Payout Amount", value: formatPaiseToINR(disbursingReq.currentApplicablePayoutPaise) },
                { label: "Idempotency Key", value: disburseKey },
              ]
            : undefined
        }
        confirmLabel="Record Payout Disbursement"
        loading={disburseMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="disb-date" required>
              Disbursement Date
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
              Method
            </Label>
            <Select
              id="disb-method"
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value as BackendPaymentMethod)}
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="disb-ref">Reference Number</Label>
          <Input id="disb-ref" value={disburseRef} onChange={(e) => setDisburseRef(e.target.value)} />
        </div>
      </ConfirmDialog>

      {/* Review Maturity Settlement Modal */}
      <Modal
        open={Boolean(reviewingMat)}
        onClose={() => setReviewingMat(null)}
        title="Review Regular Chit Maturity Settlement"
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
              Decision
            </Label>
            <Select
              id="mat-dec"
              value={matDecision}
              onChange={(e) => setMatDecision(e.target.value as "APPROVED" | "ON_HOLD")}
            >
              <option value="APPROVED">APPROVED</option>
              <option value="ON_HOLD">ON HOLD</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="mat-reason" required>
              Review Reason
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
              Cancel
            </Button>
            <Button type="submit" disabled={reviewMatMutation.isPending}>
              Save Review
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Maturity Settlement Confirm */}
      <ConfirmDialog
        open={Boolean(disbursingMat)}
        onClose={() => setDisbursingMat(null)}
        onConfirm={() => disburseMatMutation.mutate()}
        title="Disburse Regular Chit Maturity Payout"
        details={
          disbursingMat
            ? [
                { label: "Settlement", value: disbursingMat.settlementCode },
                { label: "Gross Entitlement", value: formatPaiseToINR(disbursingMat.grossEntitlementPaise) },
                { label: "Idempotency Key", value: disburseKey },
              ]
            : undefined
        }
        confirmLabel="Disburse Maturity Payout"
        loading={disburseMatMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="mdisb-date" required>
              Date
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
              Method
            </Label>
            <Select
              id="mdisb-method"
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value as BackendPaymentMethod)}
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
            </Select>
          </div>
        </div>
      </ConfirmDialog>
    </AdminShell>
  );
}
