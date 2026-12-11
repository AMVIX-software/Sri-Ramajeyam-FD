"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, PiggyBank, Plus, XCircle } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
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
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import type { SafeFundRequest } from "@/types/backend";

export default function MemberFundChitPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [fundReqOpen, setFundReqOpen] = useState(false);
  const [reqEnrollmentId, setReqEnrollmentId] = useState("");
  const [reqAmount, setReqAmount] = useState("25000");
  const [reqPurpose, setReqPurpose] = useState("");

  const [exitOpen, setExitOpen] = useState(false);
  const [exitEnrollmentId, setExitEnrollmentId] = useState("");
  const [exitReason, setExitReason] = useState("");

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.myEnrollments(),
    queryFn: () => fundChitService.listMyEnrollments({ limit: 50 }),
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.fundChit.myFundRequests(),
    queryFn: () => fundChitService.listMyFundRequests({ limit: 50 }),
  });

  const agreementsQuery = useQuery({
    queryKey: queryKeys.fundChit.myFundAgreements(),
    queryFn: () => fundChitService.listMyFundAgreements({ limit: 50 }),
  });

  const interestDuesQuery = useQuery({
    queryKey: queryKeys.fundChit.myInterestDues(),
    queryFn: () => fundChitService.listMyFundInterestDues({ limit: 50 }),
  });

  const penaltiesQuery = useQuery({
    queryKey: queryKeys.fundChit.myPenalties(),
    queryFn: () => fundChitService.listMyPenalties({ limit: 50 }),
  });

  const settlementsQuery = useQuery({
    queryKey: queryKeys.fundChit.mySettlements(),
    queryFn: () => fundChitService.listMySettlements({ limit: 50 }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  };

  const createReqMut = useMutation({
    mutationFn: () => {
      const paise = rupeesToPaise(reqAmount);
      if (!reqEnrollmentId || !paise || paise <= 0) throw new Error("Enter valid amount & enrollment");
      return fundChitService.createFundRequest({
        enrollmentId: reqEnrollmentId,
        requestedAmountPaise: paise,
        requestedPurpose: reqPurpose.trim() || undefined,
      });
    },
    onSuccess: (r) => {
      toast.success(`Fund request ${r.requestCode} submitted.`);
      setFundReqOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const acceptTermsMut = useMutation({
    mutationFn: (r: SafeFundRequest) =>
      fundChitService.acceptFundTerms(r.id, {
        termsVersion: r.proposedTermsVersion ?? 1,
        acceptanceEvidence: "Accepted by member via Member Portal",
      }),
    onSuccess: () => {
      toast.success("Proposed fund terms accepted.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const declineTermsMut = useMutation({
    mutationFn: (id: string) => fundChitService.declineFundTerms(id, "Declined by member"),
    onSuccess: () => {
      toast.success("Proposed fund terms declined.");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const earlyExitMut = useMutation({
    mutationFn: () =>
      fundChitService.createEarlyExitRequest({
        enrollmentId: exitEnrollmentId,
        requestDate: getTodayIstDate(),
        reason: exitReason.trim(),
      }),
    onSuccess: (er) => {
      toast.success(`Early exit request ${er.requestCode} submitted.`);
      setExitOpen(false);
      setExitReason("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const enrollments = enrollmentsQuery.data?.data ?? [];
  const requests = requestsQuery.data?.data ?? [];
  const agreements = agreementsQuery.data?.data ?? [];
  const interestDues = interestDuesQuery.data?.data ?? [];
  const penalties = penaltiesQuery.data?.data ?? [];
  const settlements = settlementsQuery.data?.data ?? [];

  return (
    <MemberShell title={t("nav.mySavings")}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
            Savings interest estimates represent maximum cycle-weighted eligibility — actual member benefits require admin approval.
          </div>
          {enrollments.length > 0 && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setFundReqOpen(true)}>
                <Plus className="h-4 w-4" /> Request Fund
              </Button>
              <Button size="sm" variant="outline" onClick={() => setExitOpen(true)}>
                Request Early Exit
              </Button>
            </div>
          )}
        </div>

        {[requestsQuery, agreementsQuery, interestDuesQuery, penaltiesQuery, settlementsQuery]
          .filter((q) => q.isError)
          .slice(0, 1)
          .map((q, i) => (
            // A failed sub-query must not be shown as "no fund requests / no dues / no penalties".
            <ErrorState
              key={i}
              title="Some Fund Chit details could not be loaded"
              error={q.error}
              onRetry={() => {
                void requestsQuery.refetch();
                void agreementsQuery.refetch();
                void interestDuesQuery.refetch();
                void penaltiesQuery.refetch();
                void settlementsQuery.refetch();
              }}
            />
          ))}

        {enrollmentsQuery.isError ? (
          <ErrorState error={enrollmentsQuery.error} onRetry={() => void enrollmentsQuery.refetch()} />
        ) : enrollmentsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : enrollments.length === 0 ? (
          <EmptyState
            title="No Fund Chit enrollments"
            description="Enrollments across Amavasai, Pournami, or Monthly Fund Chit terms appear independently here."
            icon={PiggyBank}
          />
        ) : (
          <>
            {/* My Fund Chit Enrollments */}
            <Card>
              <CardHeader>
                <CardTitle>My Fund Chit Enrollments ({enrollments.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {enrollments.map((e) => (
                  <div
                    key={e.id}
                    className="rounded-xl border border-[var(--border-soft)] p-3.5 text-xs flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#166534]">{e.enrollmentCode}</span>
                      <p className="text-[var(--text-secondary)] mt-0.5">
                        Cycle Savings: <strong>{formatPaiseToINR(e.savingsAmountPaise)}</strong> •
                        Total Scheduled: <strong>{formatPaiseToINR(e.totalScheduledSavingsPaise)}</strong>{" "}
                        • Joined Cycle {e.joiningCycleNumber}
                      </p>
                    </div>
                    <StatusBadge status={e.status} />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Fund Requests (incl. Pending Member Acceptance) */}
            {requests.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>My Fund Requests ({requests.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">{r.requestCode}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-[var(--text-secondary)] mt-1">
                          Requested: {formatPaiseToINR(r.requestedAmountPaise)}
                          {r.proposedAmountPaise && (
                            <>
                              {" "}
                              • Admin Proposed: <strong>{formatPaiseToINR(r.proposedAmountPaise)}</strong> (
                              {r.proposedInterestType === "PERCENTAGE"
                                ? formatBpsToPercent(r.proposedInterestRateBps)
                                : formatPaiseToINR(r.proposedFixedInterestPaise)}
                              )
                            </>
                          )}
                        </p>
                      </div>
                      {r.status === "AWAITING_MEMBER_ACCEPTANCE" && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={acceptTermsMut.isPending}
                            onClick={() => acceptTermsMut.mutate(r)}
                          >
                            <Check className="h-3.5 w-3.5" /> Accept Negotiated Terms
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={declineTermsMut.isPending}
                            onClick={() => declineTermsMut.mutate(r.id)}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Decline
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Fund Agreements & Interest & Penalties */}
            {agreements.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>My Fund Agreements ({agreements.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {agreements.map((ag) => (
                    <div
                      key={ag.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#166534]">
                          {ag.agreementCode}
                        </span>
                        <p className="text-[var(--text-secondary)] mt-0.5">
                          Distributed: {formatPaiseToINR(ag.totalDistributedPrincipalPaise)} • Repaid:{" "}
                          {formatPaiseToINR(ag.totalPrincipalRepaidPaise)} • Outstanding:{" "}
                          <strong className="text-[#DC2626]">
                            {formatPaiseToINR(ag.outstandingPrincipalPaise)}
                          </strong>
                        </p>
                      </div>
                      <StatusBadge status={ag.agreementStatus} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {interestDues.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Fund Interest Obligations ({interestDues.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {interestDues.map((d) => (
                    <div key={d.id} className="rounded-xl border border-[var(--border-soft)] p-3 flex justify-between">
                      <span>
                        {d.interestDueCode} (Cycle {d.interestCycleNumber}) • Due{" "}
                        {formatDateDDMMYYYY(d.effectivePaymentDeadline)}
                      </span>
                      <div className="flex items-center gap-2">
                        <strong className="tabular-nums">{formatPaiseToINR(d.outstandingInterestPaise)}</strong>
                        <StatusBadge status={d.isOverdue ? "OVERDUE" : d.status} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {penalties.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Penalties ({penalties.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {penalties.map((p) => (
                    <div key={p.id} className="rounded-xl border border-[var(--border-soft)] p-3 flex justify-between">
                      <span>
                        {p.penaltyCode} ({p.sourceType} C{p.assessmentCycleNumber})
                      </span>
                      <div className="flex items-center gap-2">
                        <strong className="tabular-nums">
                          {formatPaiseToINR(p.outstandingPenaltyAmountPaise)}
                        </strong>
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {settlements.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Maturity & Early Exit Settlements ({settlements.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {settlements.map((s) => (
                    <div key={s.id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{s.settlementCode} ({s.settlementType})</span>
                        <StatusBadge status={s.settlementStatus} />
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        Gross: {formatPaiseToINR(s.grossScheduledMaturityPaise)} • Savings Ded:{" "}
                        {formatPaiseToINR(s.savingsDeductionPaise)} • Net Payable:{" "}
                        <strong className="text-[#166534]">
                          {formatPaiseToINR(s.netMaturityPayablePaise)}
                        </strong>{" "}
                        • Pending Settlement: {formatPaiseToINR(s.pendingSettlementPaise)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Request Fund Modal */}
      <Modal open={fundReqOpen} onClose={() => setFundReqOpen(false)} title="Submit Fund Request">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReqMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mfr-enr" required>
              My Fund Chit Enrollment
            </Label>
            <Select
              id="mfr-enr"
              required
              value={reqEnrollmentId}
              onChange={(e) => setReqEnrollmentId(e.target.value)}
            >
              <option value="">-- Choose enrollment --</option>
              {enrollments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.enrollmentCode} (Savings {formatPaiseToINR(e.savingsAmountPaise)}/cycle)
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mfr-amt" required>
              Requested Amount (₹)
            </Label>
            <Input
              id="mfr-amt"
              type="number"
              required
              value={reqAmount}
              onChange={(e) => setReqAmount(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mfr-purp">Purpose</Label>
            <Input id="mfr-purp" value={reqPurpose} onChange={(e) => setReqPurpose(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setFundReqOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReqMut.isPending}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Early Exit Request Modal */}
      <Modal open={exitOpen} onClose={() => setExitOpen(false)} title="Request Early Exit">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            earlyExitMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mee-enr" required>
              Fund Chit Enrollment
            </Label>
            <Select
              id="mee-enr"
              required
              value={exitEnrollmentId}
              onChange={(e) => setExitEnrollmentId(e.target.value)}
            >
              <option value="">-- Choose enrollment --</option>
              {enrollments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.enrollmentCode}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mee-reason" required>
              Reason for Early Exit
            </Label>
            <Input
              id="mee-reason"
              required
              minLength={3}
              value={exitReason}
              onChange={(e) => setExitReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setExitOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={earlyExitMut.isPending}>
              Submit Early Exit
            </Button>
          </div>
        </form>
      </Modal>
    </MemberShell>
  );
}
