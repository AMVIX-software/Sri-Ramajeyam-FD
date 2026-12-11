"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Plus } from "lucide-react";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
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
import { fundChitService } from "@/services/fund-chit.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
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
  const queryClient = useQueryClient();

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
    queryKey: queryKeys.fundChit.settlements({ termId, limit: 100 }),
    queryFn: () => fundChitService.listSettlements({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const earlyExitsQuery = useQuery({
    queryKey: queryKeys.fundChit.earlyExits({ termId, limit: 100 }),
    queryFn: () => fundChitService.listEarlyExitRequests({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const expensesQuery = useQuery({
    queryKey: queryKeys.fundChit.expenses({ termId, limit: 100 }),
    queryFn: () => fundChitService.listExpenses({ termId, limit: 100 }),
    enabled: Boolean(termId),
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
      toast.success(`Calculated savings interest snapshots for ${count} enrollment(s).`);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveBenefitMut = useMutation({
    mutationFn: () => {
      if (!benefitTarget) throw new Error("No calculation selected");
      const paise = rupeesToPaise(benefitAmount);
      if (paise === null || paise < 0) throw new Error("Invalid benefit amount");
      return fundChitService.approveIndividualBenefit({
        maturityCalculationId: benefitTarget.id,
        approvedBenefitPaise: paise,
        reason: benefitReason.trim(),
        confirmProfitShortfall: confirmShortfall,
        fundingPlan: "GROUP_CASH_AND_COLLECTIONS",
      });
    },
    onSuccess: (res) => {
      toast.success(`Approved benefit ${formatPaiseToINR(res.approval.approvedBenefitPaise)}.`);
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
      toast.success("Maturity settlements generated from approved benefits & actual liabilities.");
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
      toast.success("Settlement reviewed.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveSetMut = useMutation({
    mutationFn: (id: string) => fundChitService.approveSettlement(id, "Approved for settlement"),
    onSuccess: () => {
      toast.success("Settlement approved.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const applyOffsetsMut = useMutation({
    mutationFn: (id: string) =>
      fundChitService.applySettlementOffsets(id, generateIdempotencyKey("offset")),
    onSuccess: () => {
      toast.success("Non-cash liability offsets posted (principal -> interest -> penalty).");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const paySetMut = useMutation({
    mutationFn: () => {
      if (!paySetTarget) throw new Error("No settlement selected");
      const paise = rupeesToPaise(paySetAmt);
      if (!paise || paise <= 0) throw new Error("Enter positive amount");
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
      toast.success("Maturity settlement payout recorded.");
      setPaySetTarget(null);
      setPaySetKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveExitMut = useMutation({
    mutationFn: () => {
      if (!exitTarget) throw new Error("No request");
      const paise = rupeesToPaise(exitInt) ?? 0;
      return fundChitService.approveEarlyExit(exitTarget.id, {
        approvedEarlyExitInterestPaise: paise,
        interestEligibilityRationale: exitRationale.trim(),
      });
    },
    onSuccess: () => {
      toast.success("Early exit approved & settlement generated.");
      setExitTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createExpMut = useMutation({
    mutationFn: () => {
      const paise = rupeesToPaise(expAmt);
      if (!paise || paise <= 0) throw new Error("Invalid expense amount");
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
      toast.success("Group expense recorded (PENDING approval).");
      setExpOpen(false);
      setExpDesc("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveExpMut = useMutation({
    mutationFn: (id: string) => fundChitService.approveExpense(id, "Approved"),
    onSuccess: () => {
      toast.success("Expense approved.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const postExpMut = useMutation({
    mutationFn: (id: string) =>
      fundChitService.postExpense(id, generateIdempotencyKey("exp")),
    onSuccess: () => {
      toast.success("Expense posted to ledger.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (!termId) {
    return (
      <Card>
        <CardContent className="text-xs text-[var(--text-secondary)]">
          Select a Fund Chit Term first.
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
          1. Calculate Maximum Savings Interest
        </Button>
        <Button
          size="sm"
          disabled={genMaturityMut.isPending}
          onClick={() => genMaturityMut.mutate("DEDUCT_UNPAID_SAVINGS")}
        >
          2. Generate Maturity Settlements
        </Button>
        <Button size="sm" variant="outline" onClick={() => setExpOpen(true)}>
          <Plus className="h-4 w-4" /> Record Group Expense
        </Button>
      </div>

      {/* Savings Interest & Benefit Approval */}
      <Card>
        <CardHeader>
          <CardTitle>
            Savings Interest Calculations & Benefit Approvals ({calcs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
            Maximum Calculated Savings Interest is an upper ceiling only — never guaranteed income. Approve individual benefits below before generating settlements.
          </div>
          {savingsIntQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : savingsIntQuery.isError ? (
            <ErrorState error={savingsIntQuery.error} />
          ) : calcs.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Click <strong>1. Calculate Maximum Savings Interest</strong> to evaluate enrollment cycle weights.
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
                    Scheduled: {formatPaiseToINR(c.totalScheduledSavingsPaise)} • Paid:{" "}
                    {formatPaiseToINR(c.totalPaidSavingsPaise)} • Max Calculated Interest (Non-Guaranteed):{" "}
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
                  Approve Member Benefit
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Maturity & Early Exit Settlements */}
      <Card>
        <CardHeader>
          <CardTitle>Maturity & Early Exit Settlements ({settlements.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {settlementsQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : settlements.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No settlements generated yet.</p>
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
                    <span className="text-[var(--text-secondary)]">{s.settlementType}</span>
                  </div>
                  <span>Offsets Posted: {s.offsetsPosted ? "Yes (Non-Cash)" : "No"}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[var(--bg-canvas)] p-2.5 rounded-lg">
                  <div>
                    <span className="text-[var(--text-secondary)] block">Gross Maturity</span>
                    <strong>{formatPaiseToINR(s.grossScheduledMaturityPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Savings Ded.</span>
                    <strong>{formatPaiseToINR(s.savingsDeductionPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Fund / Pen Ded.</span>
                    <strong>
                      {formatPaiseToINR(
                        s.fundPrincipalDeductionPaise +
                          s.fundInterestDeductionPaise +
                          s.penaltyDeductionPaise,
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Net Payable</span>
                    <strong className="text-[#166534]">
                      {formatPaiseToINR(s.netMaturityPayablePaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Pending Cash</span>
                    <strong className="text-[#D97706]">
                      {formatPaiseToINR(s.pendingSettlementPaise)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {s.settlementStatus === "REVIEW_REQUIRED" && (
                    <Button size="sm" variant="outline" onClick={() => reviewSetMut.mutate(s)}>
                      Complete Review
                    </Button>
                  )}
                  {(s.settlementStatus === "CALCULATION_PENDING" ||
                    s.settlementStatus === "REVIEW_REQUIRED") && (
                    <Button size="sm" onClick={() => approveSetMut.mutate(s.id)}>
                      Approve Settlement
                    </Button>
                  )}
                  {s.settlementStatus === "APPROVED" && !s.offsetsPosted && (
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => applyOffsetsMut.mutate(s.id)}
                    >
                      Post Non-Cash Offsets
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
                        <CheckCircle2 className="h-3.5 w-3.5" /> Record Settlement Payout
                      </Button>
                    )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Early Exit Requests & Group Expenses */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Early Exit Requests ({earlyExits.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {earlyExits.length === 0 ? (
              <p className="text-[var(--text-secondary)]">No early exit requests.</p>
            ) : (
              earlyExits.map((er) => (
                <div
                  key={er.id}
                  className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold">{er.requestCode}</span> • Paid Savings{" "}
                    {formatPaiseToINR(er.paidSavingsAtRequestPaise)} • Penalty{" "}
                    {formatPaiseToINR(er.earlyExitPenaltyPaise)}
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
                      Review Exit
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Group Expenses ({expenses.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {expenses.length === 0 ? (
              <p className="text-[var(--text-secondary)]">No group expenses logged for this term.</p>
            ) : (
              expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold">{ex.expenseCode}</span> •{" "}
                    {ex.expenseCategory} • {formatPaiseToINR(ex.expenseAmountPaise)} on{" "}
                    {formatDateDDMMYYYY(ex.expenseDate)}
                    <p className="text-[11px] text-[var(--text-secondary)]">{ex.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ex.approvalStatus} />
                    {ex.approvalStatus === "PENDING" && (
                      <Button size="sm" variant="outline" onClick={() => approveExpMut.mutate(ex.id)}>
                        Approve
                      </Button>
                    )}
                    {ex.approvalStatus === "APPROVED" && (
                      <Button size="sm" onClick={() => postExpMut.mutate(ex.id)}>
                        Post Cash
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Benefit Approval Modal */}
      <Modal
        open={Boolean(benefitTarget)}
        onClose={() => setBenefitTarget(null)}
        title="Approve Member Savings Benefit"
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
              Max Calculated Ceiling:{" "}
              <strong>{formatPaiseToINR(benefitTarget.maximumCalculatedInterestPaise)}</strong>
            </p>
            <div>
              <Label htmlFor="ba-amt" required>
                Approved Benefit (₹, up to calculated maximum)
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
                Approval Rationale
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
              <span>Confirm funding source if benefit exceeds distributable profit</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setBenefitTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={approveBenefitMut.isPending}>
                Save Benefit Approval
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
        title="Record Maturity Settlement Cash Payout"
        details={
          paySetTarget
            ? [
                { label: "Settlement", value: paySetTarget.settlementCode },
                { label: "Pending Settlement Cash", value: formatPaiseToINR(paySetTarget.pendingSettlementPaise) },
                { label: "Idempotency Key", value: paySetKey },
              ]
            : undefined
        }
        confirmLabel="Post Settlement Cash Payout"
        loading={paySetMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ps-amt" required>
              Cash Paid (₹)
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
              Payment Date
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
        title={`Approve Early Exit — ${exitTarget?.requestCode ?? ""}`}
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
              Cap: <strong>{formatPaiseToINR(exitTarget.completedPeriodInterestCapPaise)}</strong>
            </p>
            <div>
              <Label htmlFor="ee-int" required>
                Approved Early Exit Interest (₹)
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
                Rationale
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
                Cancel
              </Button>
              <Button type="submit" disabled={approveExitMut.isPending}>
                Approve Early Exit
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Create Expense Modal */}
      <Modal open={expOpen} onClose={() => setExpOpen(false)} title="Record Group Expense">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createExpMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="ex-cat" required>
              Category
            </Label>
            <Select
              id="ex-cat"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as FundChitExpenseCategory)}
            >
              <option value="OPERATIONAL">OPERATIONAL</option>
              <option value="ADMINISTRATIVE">ADMINISTRATIVE</option>
              <option value="MEETING">MEETING</option>
              <option value="STATIONERY">STATIONERY</option>
              <option value="BANK_CHARGES">BANK_CHARGES</option>
              <option value="LEGAL_COMPLIANCE">LEGAL_COMPLIANCE</option>
              <option value="OTHER">OTHER</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ex-amt" required>
                Amount (₹)
              </Label>
              <Input id="ex-amt" type="number" required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ex-date" required>
                Date
              </Label>
              <Input id="ex-date" type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="ex-desc" required>
              Description
            </Label>
            <Input id="ex-desc" required minLength={3} value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setExpOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createExpMut.isPending}>
              Create Expense
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
