"use client";

import React, { Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { Check, PiggyBank, Plus, XCircle } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import type { SafeFundRequest } from "@/types/backend";

const MEMBER_SAVINGS_TABS = ["enrollments", "requests", "repayments", "settlements"] as const;
type MemberSavingsTab = (typeof MEMBER_SAVINGS_TABS)[number];

function MemberFundChitContent() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const { activeTab, setActiveTab } = useUrlTabs<MemberSavingsTab>({
    allowedTabs: MEMBER_SAVINGS_TABS,
    defaultTab: "enrollments",
  });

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
    enabled: activeTab === "requests",
  });

  const agreementsQuery = useQuery({
    queryKey: queryKeys.fundChit.myFundAgreements(),
    queryFn: () => fundChitService.listMyFundAgreements({ limit: 50 }),
    enabled: activeTab === "repayments",
  });

  const interestDuesQuery = useQuery({
    queryKey: queryKeys.fundChit.myInterestDues(),
    queryFn: () => fundChitService.listMyFundInterestDues({ limit: 50 }),
    enabled: activeTab === "repayments",
  });

  const penaltiesQuery = useQuery({
    queryKey: queryKeys.fundChit.myPenalties(),
    queryFn: () => fundChitService.listMyPenalties({ limit: 50 }),
    enabled: activeTab === "repayments",
  });

  const settlementsQuery = useQuery({
    queryKey: queryKeys.fundChit.mySettlements(),
    queryFn: () => fundChitService.listMySettlements({ limit: 50 }),
    enabled: activeTab === "settlements",
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  };

  const createReqMut = useMutation({
    mutationFn: () => {
      const paise = rupeesToPaise(reqAmount);
      if (!reqEnrollmentId || !paise || paise <= 0) throw new Error(t("memberPages.savings.invalidInput"));
      return fundChitService.createFundRequest({
        enrollmentId: reqEnrollmentId,
        requestedAmountPaise: paise,
        requestedPurpose: reqPurpose.trim() || undefined,
      });
    },
    onSuccess: (r) => {
      toast.success(t("memberPages.savings.fundRequestSubmitted", { code: r.requestCode }));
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
      toast.success(t("memberPages.savings.termsAccepted"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const declineTermsMut = useMutation({
    mutationFn: (id: string) => fundChitService.declineFundTerms(id, "Declined by member"),
    onSuccess: () => {
      toast.success(t("memberPages.savings.termsDeclined"));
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
      toast.success(t("memberPages.savings.exitSubmitted", { code: er.requestCode }));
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
            {t("memberPages.savings.disclaimer")}
          </div>
          {enrollments.length > 0 && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setFundReqOpen(true)}>
                <Plus className="h-4 w-4" /> {t("memberPages.savings.requestFund")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setExitOpen(true)}>
                {t("memberPages.savings.requestEarlyExit")}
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
              title={t("memberPages.savings.partialLoadError")}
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
            title={t("memberPages.savings.emptyTitle")}
            description={t("memberPages.savings.emptyDesc")}
            icon={PiggyBank}
          />
        ) : (
          <Tabs value={activeTab} onValueChange={(nextTab) => setActiveTab(nextTab as MemberSavingsTab)}>
            <TabsList ariaLabel={t("nav.mySavings")}>
              <TabsTrigger value="enrollments" badge={enrollments.length}>
                {t("memberPages.savings.tabs.enrollments")}
              </TabsTrigger>
              <TabsTrigger value="requests" badge={requests.length || undefined}>
                {t("memberPages.savings.tabs.requests")}
              </TabsTrigger>
              <TabsTrigger value="repayments">
                {t("memberPages.savings.tabs.interestRepayments")}
              </TabsTrigger>
              <TabsTrigger value="settlements">
                {t("memberPages.savings.tabs.maturity")}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="enrollments">
              {/* My Fund Chit Enrollments */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.savings.enrollmentsHeading", { count: enrollments.length })}</CardTitle>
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
                          {t("memberPages.savings.enrollmentLine", {
                            savings: formatPaiseToINR(e.savingsAmountPaise),
                            total: formatPaiseToINR(e.totalScheduledSavingsPaise),
                            cycle: e.joiningCycleNumber,
                          })}
                        </p>
                      </div>
                      <StatusBadge status={e.status} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="requests">
              {requestsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : requestsQuery.isError ? (
                <ErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
              ) : requests.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-xs text-[var(--text-secondary)]">
                    {t("memberPages.savings.noRequests")}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("memberPages.savings.requestsHeading", { count: requests.length })}</CardTitle>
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
                            {t("memberPages.savings.requested", {
                              amount: formatPaiseToINR(r.requestedAmountPaise),
                            })}
                            {r.proposedAmountPaise
                              ? ` • ${t("memberPages.savings.adminProposed", {
                                  amount: formatPaiseToINR(r.proposedAmountPaise),
                                  terms:
                                    r.proposedInterestType === "PERCENTAGE"
                                      ? formatBpsToPercent(r.proposedInterestRateBps)
                                      : formatPaiseToINR(r.proposedFixedInterestPaise),
                                })}`
                              : null}
                          </p>
                        </div>
                        {r.status === "AWAITING_MEMBER_ACCEPTANCE" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              disabled={acceptTermsMut.isPending}
                              onClick={() => acceptTermsMut.mutate(r)}
                            >
                              <Check className="h-3.5 w-3.5" /> {t("memberPages.savings.acceptTerms")}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={declineTermsMut.isPending}
                              onClick={() => declineTermsMut.mutate(r.id)}
                            >
                              <XCircle className="h-3.5 w-3.5" /> {t("memberPages.savings.decline")}
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="repayments" className="space-y-4">
              {agreementsQuery.isLoading || interestDuesQuery.isLoading || penaltiesQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (
                <>
                  {agreements.length === 0 && interestDues.length === 0 && penalties.length === 0 && (
                    <Card>
                      <CardContent className="p-6 text-xs text-[var(--text-secondary)]">
                        {t("memberPages.savings.noRepayments")}
                      </CardContent>
                    </Card>
                  )}

                  {agreements.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>{t("memberPages.savings.agreementsHeading", { count: agreements.length })}</CardTitle>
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
                                {t("memberPages.savings.agreementLine", {
                                  distributed: formatPaiseToINR(ag.totalDistributedPrincipalPaise),
                                  repaid: formatPaiseToINR(ag.totalPrincipalRepaidPaise),
                                  outstanding: formatPaiseToINR(ag.outstandingPrincipalPaise),
                                })}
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
                        <CardTitle>{t("memberPages.savings.interestHeading", { count: interestDues.length })}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs">
                        {interestDues.map((d) => (
                          <div key={d.id} className="rounded-xl border border-[var(--border-soft)] p-3 flex justify-between">
                            <span>
                              {t("memberPages.savings.interestLine", {
                                code: d.interestDueCode,
                                cycle: d.interestCycleNumber,
                                date: formatDateDDMMYYYY(d.effectivePaymentDeadline),
                              })}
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
                        <CardTitle>{t("memberPages.savings.penaltiesHeading", { count: penalties.length })}</CardTitle>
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
                </>
              )}
            </TabsContent>

            <TabsContent value="settlements">
              {settlementsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : settlementsQuery.isError ? (
                <ErrorState error={settlementsQuery.error} onRetry={() => void settlementsQuery.refetch()} />
              ) : settlements.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-xs text-[var(--text-secondary)]">
                    {t("memberPages.savings.noSettlements")}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("memberPages.savings.settlementsHeading", { count: settlements.length })}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {settlements.map((s) => (
                      <div key={s.id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>{s.settlementCode} ({s.settlementType})</span>
                          <StatusBadge status={s.settlementStatus} />
                        </div>
                        <p className="text-[var(--text-secondary)]">
                          {t("memberPages.savings.settlementLine", {
                            gross: formatPaiseToINR(s.grossScheduledMaturityPaise),
                            ded: formatPaiseToINR(s.savingsDeductionPaise),
                            net: formatPaiseToINR(s.netMaturityPayablePaise),
                            pending: formatPaiseToINR(s.pendingSettlementPaise),
                          })}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Request Fund Modal */}
      <Modal open={fundReqOpen} onClose={() => setFundReqOpen(false)} title={t("memberPages.savings.fundModalTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReqMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mfr-enr" required>
              {t("memberPages.savings.myEnrollment")}
            </Label>
            <Select
              id="mfr-enr"
              required
              value={reqEnrollmentId}
              onChange={(e) => setReqEnrollmentId(e.target.value)}
            >
              <option value="">{t("memberPages.savings.chooseEnrollment")}</option>
              {enrollments.map((e) => (
                <option key={e.id} value={e.id}>
                  {t("memberPages.savings.optionSavings", { code: e.enrollmentCode, amount: formatPaiseToINR(e.savingsAmountPaise) })}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mfr-amt" required>
              {t("memberPages.savings.requestedAmount")}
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
            <Label htmlFor="mfr-purp">{t("memberPages.savings.purpose")}</Label>
            <Input id="mfr-purp" value={reqPurpose} onChange={(e) => setReqPurpose(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setFundReqOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createReqMut.isPending}>
              {t("memberPages.savings.submitRequest")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Early Exit Request Modal */}
      <Modal open={exitOpen} onClose={() => setExitOpen(false)} title={t("memberPages.savings.exitModalTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            earlyExitMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mee-enr" required>
              {t("memberPages.savings.fundEnrollment")}
            </Label>
            <Select
              id="mee-enr"
              required
              value={exitEnrollmentId}
              onChange={(e) => setExitEnrollmentId(e.target.value)}
            >
              <option value="">{t("memberPages.savings.chooseEnrollment")}</option>
              {enrollments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.enrollmentCode}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mee-reason" required>
              {t("memberPages.savings.exitReason")}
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
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={earlyExitMut.isPending}>
              {t("memberPages.savings.submitExit")}
            </Button>
          </div>
        </form>
      </Modal>
    </MemberShell>
  );
}

export default function MemberFundChitPage() {
  return (
    <Suspense
      fallback={
        <MemberShell title="">
          <LoadingState rows={4} />
        </MemberShell>
      }
    >
      <MemberFundChitContent />
    </Suspense>
  );
}
