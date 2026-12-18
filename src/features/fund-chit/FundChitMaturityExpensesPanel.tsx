"use client";

import React, { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { CheckCircle2, Plus } from "lucide-react";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTablePagination } from "@/components/tables";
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
import { fundChitService } from "@/services/fund-chit.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import type {
  FundChitExpenseCategory,
  PendingSavingsSettlementMethod,
  SafeEarlyExitRequest,
  SafeFundChitSettlement,
  SafeSavingsInterestCalculation,
} from "@/types/backend";

export function FundChitMaturityExpensesPanel({ termId }: { termId: string }) {
  const { t, hasKey } = useAppPreferences();
  const queryClient = useQueryClient();
  const statusLabel = (s: string) => (hasKey(`status.${s}`) ? t(`status.${s}`) : s);
  const categoryLabel = (c: string) =>
    hasKey(`fundChitAdmin.maturity.category.${c}`) ? t(`fundChitAdmin.maturity.category.${c}`) : c;

  const [benefitTarget, setBenefitTarget] = useState<SafeSavingsInterestCalculation | null>(null);
  const [benefitAmount, setBenefitAmount] = useState("");
  const [benefitReason, setBenefitReason] = useState("");
  const [confirmShortfall, setConfirmShortfall] = useState(true);

  const [paySetTarget, setPaySetTarget] = useState<SafeFundChitSettlement | null>(null);
  const [paySetAmt, setPaySetAmt] = useState("");
  const [paySetDate, setPaySetDate] = useState(getTodayIstDate());
  const [paySetKey, setPaySetKey] = useState("");

  const [exitTarget, setExitTarget] = useState<SafeEarlyExitRequest | null>(null);
  const [exitInt, setExitInt] = useState("0");
  const [exitRationale, setExitRationale] = useState("");

  const [expOpen, setExpOpen] = useState(false);
  const [expCategory, setExpCategory] = useState<FundChitExpenseCategory>("OPERATIONAL");
  const [expDesc, setExpDesc] = useState("");
  const [expAmt, setExpAmt] = useState("500");
  const [expDate, setExpDate] = useState(getTodayIstDate());
  const [settlePage, setSettlePage] = useState(1);
  const [expPage, setExpPage] = useState(1);

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.enrollments({ termId, limit: 100 }),
    queryFn: () => fundChitService.listEnrollments({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const savingsIntQuery = useQuery({
    queryKey: queryKeys.fundChit.savingsInterest({ termId, limit: 100 }),
    queryFn: () => fundChitService.listSavingsInterest({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const settlementsQuery = useQuery({
    queryKey: queryKeys.fundChit.settlements({ termId, page: settlePage, limit: 20 }),
    queryFn: () => fundChitService.listSettlements({ termId, page: settlePage, limit: 20 }),
    enabled: Boolean(termId),
    placeholderData: keepPreviousData,
  });

  const earlyExitsQuery = useQuery({
    queryKey: queryKeys.fundChit.earlyExits({ termId, limit: 100 }),
    queryFn: () => fundChitService.listEarlyExitRequests({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const expensesQuery = useQuery({
    queryKey: queryKeys.fundChit.expenses({ termId, page: expPage, limit: 20 }),
    queryFn: () => fundChitService.listExpenses({ termId, page: expPage, limit: 20 }),
    enabled: Boolean(termId),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
  };

  const calcAllInterestMut = useMutation({
    mutationFn: async () => {
      const enrollments = enrollmentsQuery.data?.data ?? [];
      for (const e of enrollments) {
        await fundChitService.calculateSavingsInterest(e.id);
      }
      return enrollments.length;
    },
    onSuccess: (count) => {
      toast.success(t("fundChitAdmin.maturity.interestCalculated", { count }));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveBenefitMut = useMutation({
    mutationFn: () => {
      if (!benefitTarget) throw new Error(t("fundChitAdmin.maturity.errNoCalculation"));
      const paise = rupeesToPaise(benefitAmount);
      if (paise === null || paise < 0) throw new Error(t("fundChitAdmin.maturity.errInvalidBenefit"));
      return fundChitService.approveIndividualBenefit({
        maturityCalculationId: benefitTarget.id,
        approvedBenefitPaise: paise,
        reason: benefitReason.trim(),
        confirmProfitShortfall: confirmShortfall,
        fundingPlan: "GROUP_CASH_AND_COLLECTIONS",
      });
    },
    onSuccess: (res) => {
      toast.success(
        t("fundChitAdmin.maturity.benefitApproved", {
          amount: formatPaiseToINR(res.approval.approvedBenefitPaise),
        }),
      );
      setBenefitTarget(null);
      setBenefitReason("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const genMaturityMut = useMutation({
    mutationFn: (method: PendingSavingsSettlementMethod) =>
      fundChitService.generateMaturitySettlements({
        termId,
        pendingSavingsSettlementMethod: method,
      }),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.settlementsGenerated"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reviewSetMut = useMutation({
    mutationFn: (s: SafeFundChitSettlement) =>
      fundChitService.reviewSettlement(s.id, {
        pendingSavingsSettlementMethod: "DEDUCT_UNPAID_SAVINGS",
        reviewNotes: "Reviewed and verified pending savings & deductions",
      }),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.settlementReviewed"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveSetMut = useMutation({
    mutationFn: (id: string) => fundChitService.approveSettlement(id, "Approved for settlement"),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.settlementApproved"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const applyOffsetsMut = useMutation({
    mutationFn: (id: string) =>
      fundChitService.applySettlementOffsets(id, generateIdempotencyKey("offset")),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.offsetsPosted"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const paySetMut = useMutation({
    mutationFn: () => {
      if (!paySetTarget) throw new Error(t("fundChitAdmin.maturity.errNoSettlement"));
      const paise = rupeesToPaise(paySetAmt);
      if (!paise || paise <= 0) throw new Error(t("fundChitAdmin.maturity.errPositiveAmount"));
      return fundChitService.recordSettlementPayment(
        paySetTarget.id,
        {
          paidAmountPaise: paise,
          paymentDate: paySetDate,
          paymentMethod: "BANK_TRANSFER",
        },
        paySetKey,
      );
    },
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.payoutRecorded"));
      setPaySetTarget(null);
      setPaySetKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveExitMut = useMutation({
    mutationFn: () => {
      if (!exitTarget) throw new Error(t("fundChitAdmin.maturity.errNoRequest"));
      const paise = rupeesToPaise(exitInt) ?? 0;
      return fundChitService.approveEarlyExit(exitTarget.id, {
        approvedEarlyExitInterestPaise: paise,
        interestEligibilityRationale: exitRationale.trim(),
      });
    },
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.earlyExitApproved"));
      setExitTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createExpMut = useMutation({
    mutationFn: () => {
      const paise = rupeesToPaise(expAmt);
      if (!paise || paise <= 0) throw new Error(t("fundChitAdmin.maturity.errInvalidExpense"));
      return fundChitService.createExpense({
        termId,
        expenseCategory: expCategory,
        description: expDesc.trim(),
        expenseAmountPaise: paise,
        expenseDate: expDate,
        paymentMethod: "CASH",
      });
    },
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.expenseRecorded"));
      setExpOpen(false);
      setExpDesc("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveExpMut = useMutation({
    mutationFn: (id: string) => fundChitService.approveExpense(id, "Approved"),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.expenseApproved"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const postExpMut = useMutation({
    mutationFn: (id: string) =>
      fundChitService.postExpense(id, generateIdempotencyKey("exp")),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.maturity.expensePosted"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (!termId) {
    return (
      <Card>
        <CardContent className="text-xs text-[var(--text-secondary)]">
          {t("fundChitAdmin.maturity.selectTermFirst")}
        </CardContent>
      </Card>
    );
  }

  const calcs = savingsIntQuery.data?.data ?? [];
  const settlements = settlementsQuery.data?.data ?? [];
  const earlyExits = earlyExitsQuery.data?.data ?? [];
  const expenses = expensesQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={calcAllInterestMut.isPending}
          onClick={() => calcAllInterestMut.mutate()}
        >
          {t("fundChitAdmin.maturity.step1")}
        </Button>
        <Button
          size="sm"
          disabled={genMaturityMut.isPending}
          onClick={() => genMaturityMut.mutate("DEDUCT_UNPAID_SAVINGS")}
        >
          {t("fundChitAdmin.maturity.step2")}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setExpOpen(true)}>
          <Plus className="h-4 w-4" /> {t("fundChitAdmin.maturity.recordExpense")}
        </Button>
      </div>

      {/* Savings Interest & Benefit Approval */}
      <Card>
        <CardHeader>
          <CardTitle>
            {t("fundChitAdmin.maturity.calcTitle", { count: calcs.length })}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
            {t("fundChitAdmin.maturity.calcDisclaimer")}
          </div>
          {savingsIntQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : savingsIntQuery.isError ? (
            <ErrorState error={savingsIntQuery.error} />
          ) : calcs.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              {t("fundChitAdmin.maturity.calcEmptyPrefix")}{" "}
              <strong>{t("fundChitAdmin.maturity.step1")}</strong>{" "}
              {t("fundChitAdmin.maturity.calcEmptySuffix")}
            </p>
          ) : (
            calcs.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[var(--border-soft)] p-3 text-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <span className="font-mono font-bold text-[#166534]">{c.calculationCode}</span>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    {t("fundChitAdmin.maturity.scheduled")} {formatPaiseToINR(c.totalScheduledSavingsPaise)} •{" "}
                    {t("fundChitAdmin.maturity.paid")} {formatPaiseToINR(c.totalPaidSavingsPaise)} •{" "}
                    {t("fundChitAdmin.maturity.maxInterest")}{" "}
                    <strong className="text-[#166534]">
                      {formatPaiseToINR(c.maximumCalculatedInterestPaise)}
                    </strong>
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setBenefitTarget(c);
                    setBenefitAmount(String(c.maximumCalculatedInterestPaise / 100));
                    setBenefitReason("Approved according to group net surplus & timely savings");
                  }}
                >
                  {t("fundChitAdmin.maturity.approveBenefit")}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Maturity & Early Exit Settlements */}
      <Card>
        <CardHeader>
          <CardTitle>{t("fundChitAdmin.maturity.settlementsTitle", { count: settlements.length })}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {settlementsQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : settlements.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t("fundChitAdmin.maturity.noSettlements")}</p>
          ) : (
            settlements.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-[var(--border-soft)] p-3.5 text-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#166534]">{s.settlementCode}</span>
                    <StatusBadge status={s.settlementStatus} />
                    <span className="text-[var(--text-secondary)]">{statusLabel(s.settlementType)}</span>
                  </div>
                  <span>
                    {t("fundChitAdmin.maturity.offsetsPostedLabel")}{" "}
                    {s.offsetsPosted ? t("fundChitAdmin.maturity.yesNonCash") : t("common.no")}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[var(--bg-canvas)] p-2.5 rounded-lg">
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.maturity.grossMaturity")}</span>
                    <strong>{formatPaiseToINR(s.grossScheduledMaturityPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.maturity.savingsDed")}</span>
                    <strong>{formatPaiseToINR(s.savingsDeductionPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.maturity.fundPenDed")}</span>
                    <strong>
                      {formatPaiseToINR(
                        s.fundPrincipalDeductionPaise +
                          s.fundInterestDeductionPaise +
                          s.penaltyDeductionPaise,
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.maturity.netPayable")}</span>
                    <strong className="text-[#166534]">
                      {formatPaiseToINR(s.netMaturityPayablePaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.maturity.pendingCash")}</span>
                    <strong className="text-[#D97706]">
                      {formatPaiseToINR(s.pendingSettlementPaise)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {s.settlementStatus === "REVIEW_REQUIRED" && (
                    <Button size="sm" variant="outline" onClick={() => reviewSetMut.mutate(s)}>
                      {t("fundChitAdmin.maturity.completeReview")}
                    </Button>
                  )}
                  {(s.settlementStatus === "CALCULATION_PENDING" ||
                    s.settlementStatus === "REVIEW_REQUIRED") && (
                    <Button size="sm" onClick={() => approveSetMut.mutate(s.id)}>
                      {t("fundChitAdmin.maturity.approveSettlement")}
                    </Button>
                  )}
                  {s.settlementStatus === "APPROVED" && !s.offsetsPosted && (
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => applyOffsetsMut.mutate(s.id)}
                    >
                      {t("fundChitAdmin.maturity.postOffsets")}
                    </Button>
                  )}
                  {(s.settlementStatus === "APPROVED" ||
                    s.settlementStatus === "PARTIALLY_SETTLED") &&
                    s.pendingSettlementPaise > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPaySetTarget(s);
                          setPaySetAmt(String(s.pendingSettlementPaise / 100));
                          setPaySetDate(getTodayIstDate());
                          setPaySetKey(generateIdempotencyKey("fcsetpay"));
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> {t("fundChitAdmin.maturity.recordPayout")}
                      </Button>
                    )}
                </div>
              </div>
            ))
          )}
          {settlementsQuery.data?.meta && settlementsQuery.data.meta.totalPages > 1 && (
            <div className="-mx-5 -mb-5">
              <DataTablePagination
                page={settlementsQuery.data.meta.page}
                limit={settlementsQuery.data.meta.limit}
                total={settlementsQuery.data.meta.total}
                totalPages={settlementsQuery.data.meta.totalPages}
                onPageChange={setSettlePage}
                disabled={settlementsQuery.isFetching}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Early Exit Requests & Group Expenses */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("fundChitAdmin.maturity.earlyExitTitle", { count: earlyExits.length })}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {earlyExits.length === 0 ? (
              <p className="text-[var(--text-secondary)]">{t("fundChitAdmin.maturity.noEarlyExits")}</p>
            ) : (
              earlyExits.map((er) => (
                <div
                  key={er.id}
                  className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold">{er.requestCode}</span> •{" "}
                    {t("fundChitAdmin.maturity.paidSavings")} {formatPaiseToINR(er.paidSavingsAtRequestPaise)} •{" "}
                    {t("fundChitAdmin.maturity.penalty")} {formatPaiseToINR(er.earlyExitPenaltyPaise)}
                    <div className="mt-1">
                      <StatusBadge status={er.status} />
                    </div>
                  </div>
                  {er.status === "PENDING" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setExitTarget(er);
                        setExitInt("0");
                        setExitRationale("Approved early exit per completed cycles");
                      }}
                    >
                      {t("fundChitAdmin.maturity.reviewExit")}
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("fundChitAdmin.maturity.expensesTitle", { count: expenses.length })}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {expenses.length === 0 ? (
              <p className="text-[var(--text-secondary)]">{t("fundChitAdmin.maturity.noExpenses")}</p>
            ) : (
              expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold">{ex.expenseCode}</span> •{" "}
                    {categoryLabel(ex.expenseCategory)} •{" "}
                    {t("fundChitAdmin.maturity.expenseAmountOnDate", {
                      amount: formatPaiseToINR(ex.expenseAmountPaise),
                      date: formatDateDDMMYYYY(ex.expenseDate),
                    })}
                    <p className="text-[11px] text-[var(--text-secondary)]">{ex.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ex.approvalStatus} />
                    {ex.approvalStatus === "PENDING" && (
                      <Button size="sm" variant="outline" onClick={() => approveExpMut.mutate(ex.id)}>
                        {t("fundChitAdmin.maturity.approve")}
                      </Button>
                    )}
                    {ex.approvalStatus === "APPROVED" && (
                      <Button size="sm" onClick={() => postExpMut.mutate(ex.id)}>
                        {t("fundChitAdmin.maturity.postCash")}
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
            {expensesQuery.data?.meta && expensesQuery.data.meta.totalPages > 1 && (
              <div className="-mx-5 -mb-5">
                <DataTablePagination
                  page={expensesQuery.data.meta.page}
                  limit={expensesQuery.data.meta.limit}
                  total={expensesQuery.data.meta.total}
                  totalPages={expensesQuery.data.meta.totalPages}
                  onPageChange={setExpPage}
                  disabled={expensesQuery.isFetching}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Benefit Approval Modal */}
      <Modal
        open={Boolean(benefitTarget)}
        onClose={() => setBenefitTarget(null)}
        title={t("fundChitAdmin.maturity.benefitModalTitle")}
      >
        {benefitTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              approveBenefitMut.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <p>
              {t("fundChitAdmin.maturity.maxCeiling")}{" "}
              <strong>{formatPaiseToINR(benefitTarget.maximumCalculatedInterestPaise)}</strong>
            </p>
            <div>
              <Label htmlFor="ba-amt" required>
                {t("fundChitAdmin.maturity.approvedBenefitLabel")}
              </Label>
              <Input
                id="ba-amt"
                type="number"
                required
                value={benefitAmount}
                onChange={(e) => setBenefitAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ba-reason" required>
                {t("fundChitAdmin.maturity.approvalRationale")}
              </Label>
              <Input
                id="ba-reason"
                required
                minLength={3}
                value={benefitReason}
                onChange={(e) => setBenefitReason(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmShortfall}
                onChange={(e) => setConfirmShortfall(e.target.checked)}
              />
              <span>{t("fundChitAdmin.maturity.confirmShortfall")}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setBenefitTarget(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={approveBenefitMut.isPending}>
                {t("fundChitAdmin.maturity.saveBenefit")}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Settlement Payment Confirm */}
      <ConfirmDialog
        open={Boolean(paySetTarget)}
        onClose={() => setPaySetTarget(null)}
        onConfirm={() => paySetMut.mutate()}
        title={t("fundChitAdmin.maturity.payoutTitle")}
        details={
          paySetTarget
            ? [
                { label: t("fundChitAdmin.maturity.settlement"), value: paySetTarget.settlementCode },
                { label: t("fundChitAdmin.maturity.pendingSettlementCash"), value: formatPaiseToINR(paySetTarget.pendingSettlementPaise) },
                { label: t("fundChitAdmin.common.idempotencyKey"), value: paySetKey },
              ]
            : undefined
        }
        confirmLabel={t("fundChitAdmin.maturity.postPayout")}
        loading={paySetMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ps-amt" required>
              {t("fundChitAdmin.maturity.cashPaid")}
            </Label>
            <Input
              id="ps-amt"
              type="number"
              value={paySetAmt}
              onChange={(e) => setPaySetAmt(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ps-date" required>
              {t("fundChitAdmin.maturity.paymentDate")}
            </Label>
            <Input
              id="ps-date"
              type="date"
              value={paySetDate}
              onChange={(e) => setPaySetDate(e.target.value)}
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Early Exit Approval Modal */}
      <Modal
        open={Boolean(exitTarget)}
        onClose={() => setExitTarget(null)}
        title={t("fundChitAdmin.maturity.exitModalTitle", { code: exitTarget?.requestCode ?? "" })}
      >
        {exitTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              approveExitMut.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <p>
              {t("fundChitAdmin.maturity.cap")} <strong>{formatPaiseToINR(exitTarget.completedPeriodInterestCapPaise)}</strong>
            </p>
            <div>
              <Label htmlFor="ee-int" required>
                {t("fundChitAdmin.maturity.exitInterest")}
              </Label>
              <Input
                id="ee-int"
                type="number"
                required
                value={exitInt}
                onChange={(e) => setExitInt(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ee-rat" required>
                {t("fundChitAdmin.maturity.rationale")}
              </Label>
              <Input
                id="ee-rat"
                required
                minLength={3}
                value={exitRationale}
                onChange={(e) => setExitRationale(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setExitTarget(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={approveExitMut.isPending}>
                {t("fundChitAdmin.maturity.approveExit")}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Create Expense Modal */}
      <Modal open={expOpen} onClose={() => setExpOpen(false)} title={t("fundChitAdmin.maturity.recordExpense")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createExpMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="ex-cat" required>
              {t("fundChitAdmin.maturity.categoryLabel")}
            </Label>
            <Select
              id="ex-cat"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as FundChitExpenseCategory)}
            >
              <option value="OPERATIONAL">{categoryLabel("OPERATIONAL")}</option>
              <option value="ADMINISTRATIVE">{categoryLabel("ADMINISTRATIVE")}</option>
              <option value="MEETING">{categoryLabel("MEETING")}</option>
              <option value="STATIONERY">{categoryLabel("STATIONERY")}</option>
              <option value="BANK_CHARGES">{categoryLabel("BANK_CHARGES")}</option>
              <option value="LEGAL_COMPLIANCE">{categoryLabel("LEGAL_COMPLIANCE")}</option>
              <option value="OTHER">{categoryLabel("OTHER")}</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ex-amt" required>
                {t("fundChitAdmin.maturity.amountRupees")}
              </Label>
              <Input id="ex-amt" type="number" required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ex-date" required>
                {t("common.date")}
              </Label>
              <Input id="ex-date" type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="ex-desc" required>
              {t("fundChitAdmin.maturity.description")}
            </Label>
            <Input id="ex-desc" required minLength={3} value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setExpOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createExpMut.isPending}>
              {t("fundChitAdmin.maturity.createExpense")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
