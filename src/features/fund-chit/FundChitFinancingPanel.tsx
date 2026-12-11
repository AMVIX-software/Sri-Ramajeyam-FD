"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DollarSign, Plus } from "lucide-react";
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
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import type {
  FundInterestType,
  SafeFundAgreement,
  SafeFundRequest,
} from "@/types/backend";

export function FundChitFinancingPanel({ termId }: { termId: string }) {
  const queryClient = useQueryClient();

  const [newReqOpen, setNewReqOpen] = useState(false);
  const [reqEnrollmentId, setReqEnrollmentId] = useState("");
  const [reqAmount, setReqAmount] = useState("50000");
  const [reqPurpose, setReqPurpose] = useState("");

  const [proposeReq, setProposeReq] = useState<SafeFundRequest | null>(null);
  const [propAmount, setPropAmount] = useState("");
  const [propType, setPropType] = useState<FundInterestType>("PERCENTAGE");
  const [propBps, setPropBps] = useState("150");
  const [propFixed, setPropFixed] = useState("1000");

  const [distTarget, setDistTarget] = useState<SafeFundAgreement | null>(null);
  const [distAmt, setDistAmt] = useState("");
  const [distDate, setDistDate] = useState(getTodayIstDate());
  const [distKey, setDistKey] = useState("");

  const [repTarget, setRepTarget] = useState<SafeFundAgreement | null>(null);
  const [repAmt, setRepAmt] = useState("");
  const [repDate, setRepDate] = useState(getTodayIstDate());
  const [repKey, setRepKey] = useState("");

  const [intPayTarget, setIntPayTarget] = useState<SafeFundAgreement | null>(null);
  const [intPayAmt, setIntPayAmt] = useState("");
  const [intPayDate, setIntPayDate] = useState(getTodayIstDate());
  const [intPayKey, setIntPayKey] = useState("");

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.enrollments({ termId, limit: 100 }),
    queryFn: () => fundChitService.listEnrollments({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.fundChit.fundRequests({ termId, limit: 100 }),
    queryFn: () => fundChitService.listFundRequests({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const agreementsQuery = useQuery({
    queryKey: queryKeys.fundChit.fundAgreements({ termId, limit: 100 }),
    queryFn: () => fundChitService.listFundAgreements({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const interestDuesQuery = useQuery({
    queryKey: queryKeys.fundChit.interestDues({ termId, limit: 100 }),
    queryFn: () => fundChitService.listFundInterestDues({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
  };

  const createReqMut = useMutation({
    mutationFn: () => {
      const paise = rupeesToPaise(reqAmount);
      if (!reqEnrollmentId || !paise || paise <= 0) throw new Error("Enter valid enrollment & amount");
      return fundChitService.createFundRequest({
        enrollmentId: reqEnrollmentId,
        requestedAmountPaise: paise,
        requestedPurpose: reqPurpose.trim() || undefined,
      });
    },
    onSuccess: (r) => {
      toast.success(`Fund request ${r.requestCode} submitted.`);
      setNewReqOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const proposeMut = useMutation({
    mutationFn: () => {
      if (!proposeReq) throw new Error("No request");
      const paise = rupeesToPaise(propAmount);
      if (!paise || paise <= 0) throw new Error("Invalid proposed amount");
      return fundChitService.proposeFundTerms(proposeReq.id, {
        proposedAmountPaise: paise,
        proposedInterestType: propType,
        proposedInterestRateBps: propType === "PERCENTAGE" ? Number(propBps) : undefined,
        proposedFixedInterestPaise:
          propType === "FIXED_AMOUNT" ? (rupeesToPaise(propFixed) ?? 0) : undefined,
      });
    },
    onSuccess: () => {
      toast.success("Negotiated terms proposed (requires member acceptance before approval).");
      setProposeReq(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveReqMut = useMutation({
    mutationFn: (id: string) =>
      fundChitService.approveFundRequest(id, "Admin verified eligibility & approved"),
    onSuccess: () => {
      toast.success("Fund request approved and agreement issued. Distribute cash to begin principal & interest.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const distMut = useMutation({
    mutationFn: () => {
      if (!distTarget) throw new Error("No agreement");
      const paise = rupeesToPaise(distAmt);
      if (!paise || paise <= 0) throw new Error("Invalid distribution amount");
      return fundChitService.recordDistribution(
        distTarget.id,
        {
          distributedAmountPaise: paise,
          distributionDate: distDate,
          paymentMethod: "BANK_TRANSFER",
        },
        distKey,
      );
    },
    onSuccess: (res) => {
      toast.success(`Fund distribution ${res.distributionCode} posted.`);
      setDistTarget(null);
      setDistKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const genIntMut = useMutation({
    mutationFn: () => fundChitService.generateFundInterest({ termId }),
    onSuccess: () => {
      toast.success("Fund interest obligations checked/generated for active distributed agreements.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const repMut = useMutation({
    mutationFn: () => {
      if (!repTarget) throw new Error("No agreement");
      const paise = rupeesToPaise(repAmt);
      if (!paise || paise <= 0) throw new Error("Invalid repayment amount");
      return fundChitService.recordPrincipalRepayment(
        {
          enrollmentId: repTarget.enrollmentId,
          fundAgreementId: repTarget.id,
          repaymentAmountPaise: paise,
          repaymentDate: repDate,
          paymentMethod: "BANK_TRANSFER",
          allocationMethod: "OLDEST_FIRST",
        },
        repKey,
      );
    },
    onSuccess: (res) => {
      toast.success(`Principal repayment ${res.repaymentCode} posted.`);
      setRepTarget(null);
      setRepKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const payIntMut = useMutation({
    mutationFn: () => {
      if (!intPayTarget) throw new Error("No agreement");
      const paise = rupeesToPaise(intPayAmt);
      if (!paise || paise <= 0) throw new Error("Invalid payment amount");
      return fundChitService.recordFundInterestPayment(
        {
          fundAgreementId: intPayTarget.id,
          paidAmountPaise: paise,
          paymentDate: intPayDate,
          paymentMethod: "UPI",
          allocationMethod: "OLDEST_FIRST",
        },
        intPayKey,
      );
    },
    onSuccess: () => {
      toast.success("Fund interest payment recorded.");
      setIntPayTarget(null);
      setIntPayKey("");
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

  const requests = requestsQuery.data?.data ?? [];
  const agreements = agreementsQuery.data?.data ?? [];
  const interestDues = interestDuesQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setNewReqOpen(true)}>
          <Plus className="h-4 w-4" /> Submit Member Fund Request
        </Button>
        <Button size="sm" variant="outline" disabled={genIntMut.isPending} onClick={() => genIntMut.mutate()}>
          Generate Next-Cycle Fund Interest
        </Button>
      </div>

      {/* Fund Requests */}
      <Card>
        <CardHeader>
          <CardTitle>Fund Requests & Negotiated Terms ({requests.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {requestsQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : requestsQuery.isError ? (
            <ErrorState error={requestsQuery.error} />
          ) : requests.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No fund requests for this term.</p>
          ) : (
            requests.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[var(--border-soft)] p-3 text-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#166534]">{r.requestCode}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-[var(--text-secondary)] mt-1">
                    Requested: <strong>{formatPaiseToINR(r.requestedAmountPaise)}</strong>
                    {r.proposedAmountPaise && (
                      <>
                        {" "}
                        • Proposed: <strong>{formatPaiseToINR(r.proposedAmountPaise)}</strong> (
                        {r.proposedInterestType === "PERCENTAGE"
                          ? formatBpsToPercent(r.proposedInterestRateBps)
                          : formatPaiseToINR(r.proposedFixedInterestPaise)}
                        , Acceptance: {r.memberAcceptanceStatus})
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(r.status === "PENDING" || r.status === "UNDER_REVIEW") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setProposeReq(r);
                        setPropAmount(String(r.requestedAmountPaise / 100));
                      }}
                    >
                      Propose Terms
                    </Button>
                  )}
                  {r.status === "ACCEPTED" && (
                    <Button size="sm" onClick={() => approveReqMut.mutate(r.id)}>
                      Approve Agreement
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Fund Agreements */}
      <Card>
        <CardHeader>
          <CardTitle>Fund Agreements, Distributions & Repayments ({agreements.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {agreementsQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : agreements.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No fund agreements yet.</p>
          ) : (
            agreements.map((ag) => (
              <div
                key={ag.id}
                className="rounded-xl border border-[var(--border-soft)] p-3.5 text-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#166534]">{ag.agreementCode}</span>
                    <StatusBadge status={ag.agreementStatus} />
                    <StatusBadge status={ag.distributionStatus} />
                    <StatusBadge status={ag.repaymentStatus} />
                  </div>
                  <span className="text-[var(--text-secondary)]">
                    {ag.interestType === "PERCENTAGE"
                      ? `${formatBpsToPercent(ag.interestRateBps)} / cycle`
                      : `${formatPaiseToINR(ag.originalFixedInterestPaise)} proportional`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[var(--bg-canvas)] p-2.5 rounded-lg">
                  <div>
                    <span className="text-[var(--text-secondary)] block">Approved</span>
                    <strong>{formatPaiseToINR(ag.approvedPrincipalPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Actual Distributed</span>
                    <strong className="text-[#166534]">
                      {formatPaiseToINR(ag.totalDistributedPrincipalPaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Principal Repaid</span>
                    <strong>{formatPaiseToINR(ag.totalPrincipalRepaidPaise)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Outstanding Principal</span>
                    <strong className="text-[#DC2626]">
                      {formatPaiseToINR(ag.outstandingPrincipalPaise)}
                    </strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ag.availableDrawdownPaise > 0 && !ag.drawdownClosed && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setDistTarget(ag);
                        setDistAmt(String(ag.availableDrawdownPaise / 100));
                        setDistDate(getTodayIstDate());
                        setDistKey(generateIdempotencyKey("fcdist"));
                      }}
                    >
                      <DollarSign className="h-3.5 w-3.5" /> Distribute Funds
                    </Button>
                  )}
                  {ag.outstandingPrincipalPaise > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRepTarget(ag);
                        setRepAmt(String(ag.outstandingPrincipalPaise / 100));
                        setRepDate(getTodayIstDate());
                        setRepKey(generateIdempotencyKey("fcrep"));
                      }}
                    >
                      Repay Principal
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIntPayTarget(ag);
                      setIntPayAmt("1000");
                      setIntPayDate(getTodayIstDate());
                      setIntPayKey(generateIdempotencyKey("fcintp"));
                    }}
                  >
                    Record Interest Payment
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Fund Interest Dues */}
      {interestDues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Generated Fund Interest Obligations ({interestDues.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                  <th className="px-4 py-2">Code / Cycle</th>
                  <th className="px-4 py-2">Opening Principal</th>
                  <th className="px-4 py-2">Rounded Interest</th>
                  <th className="px-4 py-2">Outstanding</th>
                  <th className="px-4 py-2">Deadline</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {interestDues.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2 font-mono">
                      {d.interestDueCode} (C{d.interestCycleNumber})
                    </td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatPaiseToINR(d.openingPrincipalPaise)}
                    </td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatPaiseToINR(d.roundedInterestPaise)}
                    </td>
                    <td className="px-4 py-2 font-bold tabular-nums text-[#DC2626]">
                      {formatPaiseToINR(d.outstandingInterestPaise)}
                    </td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatDateDDMMYYYY(d.effectivePaymentDeadline)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge status={d.isOverdue ? "OVERDUE" : d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* New Request Modal */}
      <Modal open={newReqOpen} onClose={() => setNewReqOpen(false)} title="Submit Fund Request">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReqMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fr-enr" required>
              Fund Chit Enrollment
            </Label>
            <Select
              id="fr-enr"
              required
              value={reqEnrollmentId}
              onChange={(e) => setReqEnrollmentId(e.target.value)}
            >
              <option value="">-- Choose enrollment --</option>
              {(enrollmentsQuery.data?.data ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.enrollmentCode} (Savings {formatPaiseToINR(e.savingsAmountPaise)}/cycle)
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="fr-amt" required>
              Requested Amount (₹)
            </Label>
            <Input
              id="fr-amt"
              type="number"
              required
              value={reqAmount}
              onChange={(e) => setReqAmount(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fr-purp">Purpose</Label>
            <Input id="fr-purp" value={reqPurpose} onChange={(e) => setReqPurpose(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setNewReqOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReqMut.isPending}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Propose Negotiated Terms Modal */}
      <Modal
        open={Boolean(proposeReq)}
        onClose={() => setProposeReq(null)}
        title={`Propose Fund Terms — ${proposeReq?.requestCode ?? ""}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            proposeMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="p-amt" required>
              Proposed Principal Amount (₹)
            </Label>
            <Input
              id="p-amt"
              type="number"
              required
              value={propAmount}
              onChange={(e) => setPropAmount(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="p-type" required>
              Interest Type
            </Label>
            <Select
              id="p-type"
              value={propType}
              onChange={(e) => setPropType(e.target.value as FundInterestType)}
            >
              <option value="PERCENTAGE">PERCENTAGE (% per cycle)</option>
              <option value="FIXED_AMOUNT">FIXED_AMOUNT (proportional ₹)</option>
            </Select>
          </div>
          {propType === "PERCENTAGE" ? (
            <div>
              <Label htmlFor="p-bps" required>
                Interest Rate (bps — 150 = 1.5%)
              </Label>
              <Input
                id="p-bps"
                type="number"
                required
                value={propBps}
                onChange={(e) => setPropBps(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="p-fix" required>
                Fixed Interest per Cycle (₹)
              </Label>
              <Input
                id="p-fix"
                type="number"
                required
                value={propFixed}
                onChange={(e) => setPropFixed(e.target.value)}
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setProposeReq(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={proposeMut.isPending}>
              Send Proposal for Member Acceptance
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(distTarget)}
        onClose={() => setDistTarget(null)}
        onConfirm={() => distMut.mutate()}
        title="Record Fund Distribution"
        description="Only distributed cash increases member fund principal and accrues interest from the next cycle."
        details={
          distTarget
            ? [
                { label: "Agreement", value: distTarget.agreementCode },
                { label: "Available Drawdown", value: formatPaiseToINR(distTarget.availableDrawdownPaise) },
                { label: "Idempotency Key", value: distKey },
              ]
            : undefined
        }
        confirmLabel="Post Distribution"
        loading={distMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="d-amt" required>
              Amount (₹)
            </Label>
            <Input id="d-amt" type="number" value={distAmt} onChange={(e) => setDistAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="d-date" required>
              Date
            </Label>
            <Input id="d-date" type="date" value={distDate} onChange={(e) => setDistDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(repTarget)}
        onClose={() => setRepTarget(null)}
        onConfirm={() => repMut.mutate()}
        title="Record Member Principal Repayment"
        details={
          repTarget
            ? [
                { label: "Agreement", value: repTarget.agreementCode },
                { label: "Outstanding Principal", value: formatPaiseToINR(repTarget.outstandingPrincipalPaise) },
                { label: "Idempotency Key", value: repKey },
              ]
            : undefined
        }
        confirmLabel="Post Principal Repayment"
        loading={repMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rp-amt" required>
              Amount (₹)
            </Label>
            <Input id="rp-amt" type="number" value={repAmt} onChange={(e) => setRepAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rp-date" required>
              Date
            </Label>
            <Input id="rp-date" type="date" value={repDate} onChange={(e) => setRepDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(intPayTarget)}
        onClose={() => setIntPayTarget(null)}
        onConfirm={() => payIntMut.mutate()}
        title="Record Fund Interest Payment"
        details={
          intPayTarget
            ? [
                { label: "Agreement", value: intPayTarget.agreementCode },
                { label: "Idempotency Key", value: intPayKey },
              ]
            : undefined
        }
        confirmLabel="Post Interest Payment"
        loading={payIntMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ip-amt" required>
              Paid Interest (₹)
            </Label>
            <Input
              id="ip-amt"
              type="number"
              value={intPayAmt}
              onChange={(e) => setIntPayAmt(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ip-date" required>
              Date
            </Label>
            <Input
              id="ip-date"
              type="date"
              value={intPayDate}
              onChange={(e) => setIntPayDate(e.target.value)}
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
