"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Landmark, Plus, ArrowLeftRight, DollarSign, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";
import {
  borrowingInterestService,
  borrowingsService,
  fundingSourcesService,
  interGroupFundingService,
} from "@/services/borrowings.service";
import { groupsService } from "@/services/groups.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
  triggerBlobDownload,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  BackendPaymentMethod,
  BorrowingDetailsView,
  BorrowingInterestType,
  FundingSourceType,
} from "@/types/backend";

export default function AdminBorrowingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"agreements" | "sources" | "interest" | "intergroup">("agreements");

  // Funding Source Create
  const [fsOpen, setFsOpen] = useState(false);
  const [fsName, setFsName] = useState("");
  const [fsType, setFsType] = useState<FundingSourceType>("INDIVIDUAL");
  const [fsPhone, setFsPhone] = useState("");

  // Create Borrowing
  const [borOpen, setBorOpen] = useState(false);
  const [borGroupId, setBorGroupId] = useState("");
  const [borSourceId, setBorSourceId] = useState("");
  const [borAmount, setBorAmount] = useState("100000");
  const [borIntType, setBorIntType] = useState<BorrowingInterestType>("PERCENTAGE");
  const [borRateBps, setBorRateBps] = useState("150");
  const [borFixedInt, setBorFixedInt] = useState("1500");
  const [borPurpose, setBorPurpose] = useState("");

  // Drawdown Receipt
  const [receiptTarget, setReceiptTarget] = useState<BorrowingDetailsView | null>(null);
  const [recAmt, setRecAmt] = useState("");
  const [recDate, setRecDate] = useState(getTodayIstDate());
  const [recMethod, setRecMethod] = useState<BackendPaymentMethod>("BANK_TRANSFER");
  const [recRef, setRecRef] = useState("");
  const [recKey, setRecKey] = useState("");

  // Repay Principal
  const [repayTarget, setRepayTarget] = useState<BorrowingDetailsView | null>(null);
  const [repayAmt, setRepayAmt] = useState("");
  const [repayDate, setRepayDate] = useState(getTodayIstDate());
  const [repayMethod, setRepayMethod] = useState<BackendPaymentMethod>("BANK_TRANSFER");
  const [repayRef, setRepayRef] = useState("");
  const [repayKey, setRepayKey] = useState("");

  // Pay Interest Modal
  const [payIntBorrowing, setPayIntBorrowing] = useState<BorrowingDetailsView | null>(null);
  const [payIntDueId, setPayIntDueId] = useState("");
  const [payIntAmt, setPayIntAmt] = useState("");
  const [payIntDate, setPayIntDate] = useState(getTodayIstDate());
  const [payIntKey, setPayIntKey] = useState("");

  // Inter-Group Create
  const [igOpen, setIgOpen] = useState(false);
  const [igBorrowingGroup, setIgBorrowingGroup] = useState("");
  const [igLendingGroup, setIgLendingGroup] = useState("");
  const [igAmount, setIgAmount] = useState("50000");

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const sourcesQuery = useQuery({
    queryKey: queryKeys.fundingSources.list({ limit: 100 }),
    queryFn: () => fundingSourcesService.list({ limit: 100 }),
  });

  const borrowingsQuery = useQuery({
    queryKey: queryKeys.borrowings.list({ limit: 50 }),
    queryFn: () => borrowingsService.list({ limit: 50 }),
  });

  const interestQuery = useQuery({
    queryKey: queryKeys.borrowingInterest.list({ limit: 50 }),
    queryFn: () => borrowingInterestService.list({ limit: 50 }),
    enabled: tab === "interest",
  });

  const interGroupQuery = useQuery({
    queryKey: queryKeys.interGroupFunding.list({ limit: 50 }),
    queryFn: () => interGroupFundingService.list({ limit: 50 }),
    enabled: tab === "intergroup",
    retry: false,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.borrowings.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.fundingSources.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.borrowingInterest.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.interGroupFunding.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
  };

  const createFsMutation = useMutation({
    mutationFn: () =>
      fundingSourcesService.create({
        name: fsName.trim(),
        sourceType: fsType,
        phoneNumber: fsPhone.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(`Funding source ${created.fundingSourceCode} added.`);
      setFsOpen(false);
      setFsName("");
      setFsPhone("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createBorMutation = useMutation({
    mutationFn: () => {
      const principalPaise = rupeesToPaise(borAmount);
      if (!principalPaise || principalPaise <= 0) throw new Error("Invalid principal amount");
      return borrowingsService.create({
        borrowingGroupId: borGroupId,
        sourceType: "EXTERNAL",
        fundingSourceId: borSourceId,
        approvedPrincipalPaise: principalPaise,
        interestType: borIntType,
        monthlyInterestRateBps: borIntType === "PERCENTAGE" ? Number(borRateBps) : undefined,
        originalMonthlyInterestPaise:
          borIntType === "FIXED_AMOUNT" ? (rupeesToPaise(borFixedInt) ?? 0) : undefined,
        purpose: borPurpose.trim() || undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(`Borrowing agreement ${created.borrowingCode} created in PENDING status.`);
      setBorOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveBorMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.approve(id, "Approved by admin"),
    onSuccess: () => {
      toast.success("Borrowing approved. Approved principal is not cash until drawn down.");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const closeDrawdownMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.closeDrawdown(id, "Remaining drawdown closed"),
    onSuccess: () => {
      toast.success("Remaining undrawn borrowing facility closed.");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const closeAgreementMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.closeAgreement(id, "Full settlement complete"),
    onSuccess: () => {
      toast.success("Borrowing agreement formally closed.");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const receiptMutation = useMutation({
    mutationFn: () => {
      if (!receiptTarget) throw new Error("No borrowing selected");
      const amtPaise = rupeesToPaise(recAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error("Enter positive drawdown amount");
      return borrowingsService.recordReceipt(
        receiptTarget.id,
        {
          receivedAmountPaise: amtPaise,
          receivedDate: recDate,
          paymentMethod: recMethod,
          referenceNumber: recRef.trim() || undefined,
        },
        recKey,
      );
    },
    onSuccess: (res) => {
      toast.success(`Borrowing receipt ${res.borrowingReceiptCode} recorded.`);
      setReceiptTarget(null);
      setRecKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const repayMutation = useMutation({
    mutationFn: () => {
      if (!repayTarget) throw new Error("No borrowing selected");
      const amtPaise = rupeesToPaise(repayAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error("Enter positive repayment amount");
      return borrowingsService.repayPrincipal(
        repayTarget.id,
        {
          repaymentAmountPaise: amtPaise,
          repaymentDate: repayDate,
          paymentMethod: repayMethod,
          referenceNumber: repayRef.trim() || undefined,
        },
        repayKey,
      );
    },
    onSuccess: (res) => {
      toast.success(`Principal repayment ${res.repaymentCode} posted.`);
      setRepayTarget(null);
      setRepayKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateInterestMutation = useMutation({
    mutationFn: () => borrowingInterestService.generate({}, generateIdempotencyKey("bint")),
    onSuccess: (res) => {
      toast.success(`Generated ${res.generatedCount} interest obligation(s) for ${res.targetPeriod}.`);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const payInterestMutation = useMutation({
    mutationFn: () => {
      if (!payIntBorrowing || !payIntDueId) throw new Error("Select borrowing & due obligation");
      const amtPaise = rupeesToPaise(payIntAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error("Enter positive interest payment");
      return borrowingsService.payInterest(
        payIntBorrowing.id,
        {
          paidAmountPaise: amtPaise,
          paymentDate: payIntDate,
          paymentMethod: "BANK_TRANSFER",
          allocations: [{ interestObligationId: payIntDueId, allocatedAmountPaise: amtPaise }],
        },
        payIntKey,
      );
    },
    onSuccess: (res) => {
      toast.success(`Interest payment ${res.interestPaymentCode} recorded.`);
      setPayIntBorrowing(null);
      setPayIntKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createIgMutation = useMutation({
    mutationFn: () => {
      const principalPaise = rupeesToPaise(igAmount);
      if (!principalPaise || principalPaise <= 0) throw new Error("Enter positive amount");
      return interGroupFundingService.create({
        borrowingGroupId: igBorrowingGroup,
        lendingGroupId: igLendingGroup,
        approvedPrincipalPaise: principalPaise,
        interestType: "PERCENTAGE",
        monthlyInterestRateBps: 100,
      });
    },
    onSuccess: () => {
      toast.success("Inter-group funding agreement created.");
      setIgOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const exportBorrowingReport = async () => {
    try {
      const file = await reportsService.exportReport("borrowings", "xlsx");
      triggerBlobDownload(file.blob, file.filename);
      toast.success("Borrowings Excel workbook exported.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AdminShell
      title="External Borrowings & Inter-Group Funding"
      breadcrumbs={[
        { label: "Dashboard", href: "/admin/dashboard" },
        { label: "Borrowings & Funding" },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "agreements", label: "Borrowing Agreements" },
                { id: "sources", label: "Funding Sources" },
                { id: "interest", label: "Calendar Interest Dues" },
                { id: "intergroup", label: "Inter-Group Funding" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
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
            <Button size="sm" variant="outline" onClick={() => void exportBorrowingReport()}>
              Export Borrowings Excel
            </Button>
            {tab === "sources" ? (
              <Button size="sm" onClick={() => setFsOpen(true)}>
                <Plus className="h-4 w-4" /> Add Funding Source
              </Button>
            ) : tab === "intergroup" ? (
              <Button size="sm" onClick={() => setIgOpen(true)}>
                <Plus className="h-4 w-4" /> New Inter-Group Transfer
              </Button>
            ) : tab === "interest" ? (
              <Button
                size="sm"
                disabled={generateInterestMutation.isPending}
                onClick={() => generateInterestMutation.mutate()}
              >
                Generate Current Month Interest
              </Button>
            ) : (
              <Button size="sm" onClick={() => setBorOpen(true)}>
                <Plus className="h-4 w-4" /> New Borrowing Agreement
              </Button>
            )}
          </div>
        </div>

        {/* Agreements Tab */}
        {tab === "agreements" && (
          <>
            {borrowingsQuery.isError ? (
              <ErrorState error={borrowingsQuery.error} />
            ) : borrowingsQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : (borrowingsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No borrowing agreements"
                description="Create a funding source and external borrowing agreement when a group requires temporary liquidity."
                icon={Landmark}
              />
            ) : (
              <div className="space-y-3">
                {(borrowingsQuery.data?.data ?? []).map((b) => (
                  <Card key={b.id}>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-xs text-[#166534]">
                              {b.borrowingCode}
                            </span>
                            <StatusBadge status={b.agreementStatus} />
                            <StatusBadge status={b.receiptStatus} />
                            <StatusBadge status={b.repaymentStatus} />
                          </div>
                          <p className="text-sm font-semibold mt-1">
                            {b.borrowingGroupSummary?.groupCode ?? b.borrowingGroupId} ←{" "}
                            {b.fundingSourceSummary?.name ??
                              b.lendingGroupSummary?.name ??
                              b.sourceType}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {b.interestType === "PERCENTAGE"
                              ? `${formatBpsToPercent(b.monthlyInterestRateBps)} / month reducing balance`
                              : `${formatPaiseToINR(b.originalMonthlyInterestPaise)} fixed proportional / month`}{" "}
                            • Due 5th • Upward whole-rupee ceiling
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[var(--bg-canvas)] rounded-xl p-2.5 border border-[var(--border-soft)]">
                          <div>
                            <span className="text-[var(--text-secondary)] block">Approved</span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(b.approvedPrincipalPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">Received (Cash)</span>
                            <strong className="tabular-nums text-[#166534]">
                              {formatPaiseToINR(b.totalReceivedPrincipalPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">Undrawn Avail.</span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(b.availableDrawdownPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">Outst. Principal</span>
                            <strong className="tabular-nums text-[#DC2626]">
                              {formatPaiseToINR(b.outstandingPrincipalPaise)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-soft)]">
                        {b.agreementStatus === "PENDING" && (
                          <Button size="sm" onClick={() => approveBorMutation.mutate(b.id)}>
                            Approve Facility
                          </Button>
                        )}
                        {(b.agreementStatus === "APPROVED" || b.agreementStatus === "ACTIVE") &&
                          b.availableDrawdownPaise > 0 &&
                          !b.drawdownClosed && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setReceiptTarget(b);
                                setRecAmt(String(b.availableDrawdownPaise / 100));
                                setRecDate(getTodayIstDate());
                                setRecMethod("BANK_TRANSFER");
                                setRecRef("");
                                setRecKey(generateIdempotencyKey("borrec"));
                              }}
                            >
                              <DollarSign className="h-3.5 w-3.5" /> Record Borrowing Receipt
                            </Button>
                          )}
                        {b.availableDrawdownPaise > 0 && !b.drawdownClosed && b.agreementStatus !== "PENDING" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => closeDrawdownMutation.mutate(b.id)}
                          >
                            Close Remaining Drawdown
                          </Button>
                        )}
                        {b.outstandingPrincipalPaise > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRepayTarget(b);
                              setRepayAmt(String(b.outstandingPrincipalPaise / 100));
                              setRepayDate(getTodayIstDate());
                              setRepayMethod("BANK_TRANSFER");
                              setRepayRef("");
                              setRepayKey(generateIdempotencyKey("borrep"));
                            }}
                          >
                            Repay Principal
                          </Button>
                        )}
                        {b.outstandingPrincipalPaise === 0 &&
                          b.totalInterestOutstandingPaise === 0 &&
                          b.drawdownClosed &&
                          b.agreementStatus !== "CLOSED" && (
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() => closeAgreementMutation.mutate(b.id)}
                            >
                              Close Agreement
                            </Button>
                          )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {/* Funding Sources Tab */}
        {tab === "sources" && (
          <Card>
            <CardHeader>
              <CardTitle>External Funding Sources</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {sourcesQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : (sourcesQuery.data?.data ?? []).length === 0 ? (
                <div className="p-6 text-xs text-[var(--text-secondary)]">
                  No external funding sources added yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                      <th className="px-4 py-3">Code / Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Outst. Principal</th>
                      <th className="px-4 py-3">Outst. Interest</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {(sourcesQuery.data?.data ?? []).map((fs) => (
                      <tr key={fs.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-[#166534] block">
                            {fs.fundingSourceCode}
                          </span>
                          <span className="font-semibold">{fs.name}</span>
                        </td>
                        <td className="px-4 py-3 text-xs">{fs.sourceType}</td>
                        <td className="px-4 py-3 text-xs">{fs.phoneNumber ?? fs.email ?? "—"}</td>
                        <td className="px-4 py-3 font-bold tabular-nums">
                          {formatPaiseToINR(fs.outstandingPrincipalPaise)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#D97706]">
                          {formatPaiseToINR(fs.outstandingInterestPaise)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={fs.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Interest Dues Tab */}
        {tab === "interest" && (
          <Card>
            <CardHeader>
              <CardTitle>External Borrowing Monthly Interest Dues (5th of Month)</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {interestQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : interestQuery.isError ? (
                <ErrorState error={interestQuery.error} />
              ) : (interestQuery.data?.data ?? []).length === 0 ? (
                <div className="p-6 text-xs text-[var(--text-secondary)]">
                  No borrowing interest obligations generated yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                      <th className="px-4 py-2.5">Code / Period</th>
                      <th className="px-4 py-2.5">Due Date</th>
                      <th className="px-4 py-2.5">Opening Principal</th>
                      <th className="px-4 py-2.5">Interest Due</th>
                      <th className="px-4 py-2.5">Outstanding</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {(interestQuery.data?.data ?? []).map((io) => (
                      <tr key={io.id}>
                        <td className="px-4 py-2.5 font-mono">
                          {io.interestDueCode} ({io.interestPeriod})
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">{formatDateDDMMYYYY(io.dueDate)}</td>
                        <td className="px-4 py-2.5 tabular-nums">
                          {formatPaiseToINR(io.openingPrincipalPaise)}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">
                          {formatPaiseToINR(io.interestDuePaise)}
                        </td>
                        <td className="px-4 py-2.5 font-bold tabular-nums text-[#DC2626]">
                          {formatPaiseToINR(io.interestOutstandingPaise)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={io.isOverdue ? "OVERDUE" : io.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {io.interestOutstandingPaise > 0 && (
                            <Button
                              size="sm"
                              onClick={() => {
                                const bor = (borrowingsQuery.data?.data ?? []).find(
                                  (x) => x.id === io.borrowingId,
                                );
                                if (!bor) return;
                                setPayIntBorrowing(bor);
                                setPayIntDueId(io.id);
                                setPayIntAmt(String(io.interestOutstandingPaise / 100));
                                setPayIntDate(getTodayIstDate());
                                setPayIntKey(generateIdempotencyKey("intpay"));
                              }}
                            >
                              Pay Interest
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Inter-Group Funding Tab */}
        {tab === "intergroup" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-[#166534]" />
                <span>Shared Inter-Group Funding Agreements</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {interGroupQuery.isError ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Inter-Group Funding Restricted / Disabled</p>
                    <p className="mt-0.5">{getErrorMessage(interGroupQuery.error)}</p>
                  </div>
                </div>
              ) : interGroupQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (interGroupQuery.data?.data ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No inter-group funding transfers recorded. Note: Internal transfers are eliminated in consolidated reporting.
                </p>
              ) : (
                (interGroupQuery.data?.data ?? []).map((ig) => (
                  <div
                    key={ig.id}
                    className="rounded-xl border border-[var(--border-soft)] p-3 text-xs flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#166534]">
                        {ig.borrowingCode}
                      </span>{" "}
                      • Lender: {ig.lendingGroupSummary?.name ?? ig.lendingGroupId} → Borrower:{" "}
                      {ig.borrowingGroupSummary?.name ?? ig.borrowingGroupId}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums">
                        {formatPaiseToINR(ig.totalReceivedPrincipalPaise)} /{" "}
                        {formatPaiseToINR(ig.approvedPrincipalPaise)}
                      </span>
                      <StatusBadge status={ig.agreementStatus} />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add Funding Source Modal */}
      <Modal open={fsOpen} onClose={() => setFsOpen(false)} title="Add External Funding Source">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFsMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fs-name" required>
              Lender / Organization Name
            </Label>
            <Input id="fs-name" required value={fsName} onChange={(e) => setFsName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="fs-type" required>
              Source Type
            </Label>
            <Select
              id="fs-type"
              value={fsType}
              onChange={(e) => setFsType(e.target.value as FundingSourceType)}
            >
              <option value="INDIVIDUAL">INDIVIDUAL</option>
              <option value="ORGANIZATION">ORGANIZATION</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="fs-phone">Contact Phone</Label>
            <Input id="fs-phone" value={fsPhone} onChange={(e) => setFsPhone(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setFsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createFsMutation.isPending}>
              Create Source
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Borrowing Modal */}
      <Modal open={borOpen} onClose={() => setBorOpen(false)} title="New External Borrowing Agreement">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBorMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="b-grp" required>
              Borrowing Group
            </Label>
            <Select id="b-grp" required value={borGroupId} onChange={(e) => setBorGroupId(e.target.value)}>
              <option value="">-- Select group --</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="b-src" required>
              Funding Source
            </Label>
            <Select id="b-src" required value={borSourceId} onChange={(e) => setBorSourceId(e.target.value)}>
              <option value="">-- Select funding source --</option>
              {(sourcesQuery.data?.data ?? []).map((fs) => (
                <option key={fs.id} value={fs.id}>
                  {fs.fundingSourceCode} — {fs.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-amt" required>
                Approved Principal (₹)
              </Label>
              <Input
                id="b-amt"
                type="number"
                required
                value={borAmount}
                onChange={(e) => setBorAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-itype" required>
                Interest Type
              </Label>
              <Select
                id="b-itype"
                value={borIntType}
                onChange={(e) => setBorIntType(e.target.value as BorrowingInterestType)}
              >
                <option value="PERCENTAGE">PERCENTAGE (% monthly)</option>
                <option value="FIXED_AMOUNT">FIXED_AMOUNT (proportional ₹)</option>
              </Select>
            </div>
          </div>
          {borIntType === "PERCENTAGE" ? (
            <div>
              <Label htmlFor="b-bps" required>
                Monthly Interest Rate (bps — 150 bps = 1.50%)
              </Label>
              <Input
                id="b-bps"
                type="number"
                required
                value={borRateBps}
                onChange={(e) => setBorRateBps(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="b-fix" required>
                Monthly Fixed Interest Reference (₹)
              </Label>
              <Input
                id="b-fix"
                type="number"
                required
                value={borFixedInt}
                onChange={(e) => setBorFixedInt(e.target.value)}
              />
            </div>
          )}
          <div>
            <Label htmlFor="b-purp">Purpose</Label>
            <Input id="b-purp" value={borPurpose} onChange={(e) => setBorPurpose(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setBorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createBorMutation.isPending}>
              Create Agreement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Confirm */}
      <ConfirmDialog
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        onConfirm={() => receiptMutation.mutate()}
        title="Record Borrowing Drawdown Receipt"
        description="Only actual received principal increases cash and earns calendar-month interest from the next month."
        details={
          receiptTarget
            ? [
                { label: "Agreement", value: receiptTarget.borrowingCode },
                { label: "Available Undrawn", value: formatPaiseToINR(receiptTarget.availableDrawdownPaise) },
                { label: "Idempotency Key", value: recKey },
              ]
            : undefined
        }
        confirmLabel="Record Receipt"
        loading={receiptMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rec-b-amt" required>
              Received Amount (₹)
            </Label>
            <Input id="rec-b-amt" type="number" value={recAmt} onChange={(e) => setRecAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rec-b-date" required>
              Receipt Date
            </Label>
            <Input id="rec-b-date" type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="rec-b-ref">Reference Number</Label>
          <Input id="rec-b-ref" value={recRef} onChange={(e) => setRecRef(e.target.value)} />
        </div>
      </ConfirmDialog>

      {/* Repay Principal Confirm */}
      <ConfirmDialog
        open={Boolean(repayTarget)}
        onClose={() => setRepayTarget(null)}
        onConfirm={() => repayMutation.mutate()}
        title="Record Borrowing Principal Repayment"
        details={
          repayTarget
            ? [
                { label: "Agreement", value: repayTarget.borrowingCode },
                { label: "Outstanding Principal", value: formatPaiseToINR(repayTarget.outstandingPrincipalPaise) },
                { label: "Idempotency Key", value: repayKey },
              ]
            : undefined
        }
        confirmLabel="Post Principal Repayment"
        loading={repayMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rep-b-amt" required>
              Repayment Amount (₹)
            </Label>
            <Input id="rep-b-amt" type="number" value={repayAmt} onChange={(e) => setRepayAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rep-b-date" required>
              Repayment Date
            </Label>
            <Input id="rep-b-date" type="date" value={repayDate} onChange={(e) => setRepayDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      {/* Pay Borrowing Interest Confirm */}
      <ConfirmDialog
        open={Boolean(payIntBorrowing)}
        onClose={() => setPayIntBorrowing(null)}
        onConfirm={() => payInterestMutation.mutate()}
        title="Record Borrowing Interest Payment"
        details={
          payIntBorrowing
            ? [
                { label: "Agreement", value: payIntBorrowing.borrowingCode },
                { label: "Interest Due ID", value: payIntDueId },
                { label: "Idempotency Key", value: payIntKey },
              ]
            : undefined
        }
        confirmLabel="Record Interest Payment"
        loading={payInterestMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="pint-amt" required>
              Paid Interest (₹)
            </Label>
            <Input id="pint-amt" type="number" value={payIntAmt} onChange={(e) => setPayIntAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="pint-date" required>
              Payment Date
            </Label>
            <Input id="pint-date" type="date" value={payIntDate} onChange={(e) => setPayIntDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      {/* Inter-Group Funding Modal */}
      <Modal open={igOpen} onClose={() => setIgOpen(false)} title="Create Inter-Group Funding Transfer">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createIgMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="ig-lend" required>
              Lending Group
            </Label>
            <Select id="ig-lend" required value={igLendingGroup} onChange={(e) => setIgLendingGroup(e.target.value)}>
              <option value="">-- Select lending group --</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ig-bor" required>
              Borrowing Group
            </Label>
            <Select id="ig-bor" required value={igBorrowingGroup} onChange={(e) => setIgBorrowingGroup(e.target.value)}>
              <option value="">-- Select borrowing group --</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ig-amt" required>
              Approved Transfer Principal (₹)
            </Label>
            <Input id="ig-amt" type="number" required value={igAmount} onChange={(e) => setIgAmount(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setIgOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createIgMutation.isPending}>
              Submit Transfer Agreement
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
