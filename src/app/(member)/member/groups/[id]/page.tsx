"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CreditCard, Download, Eye, HandCoins, Layers, XCircle } from "lucide-react";
import { toast } from "@/lib/toast";
import { MemberShell } from "@/components/layouts/MemberShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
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
import { groupsService } from "@/services/groups.service";
import { obligationsService, paymentsService } from "@/services/collections.service";
import { payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { dashboardService, reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { useAppPreferences } from "@/i18n/I18nContext";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { formatDateDDMMYYYY, formatPaiseToINR, triggerBlobDownload } from "@/lib/format";
import { resolveMemberGroups } from "@/lib/member-groups";
import type { MemberEnrollmentSummaryRow } from "@/types/backend";

const MEMBER_GROUP_TABS = ["overview", "obligations", "payouts", "payments"] as const;
type MemberGroupTab = (typeof MEMBER_GROUP_TABS)[number];

function MemberGroupDetailContent() {
  const { t, hasKey } = useAppPreferences();
  const methodLabel = (m: string) => (hasKey(`methods.${m}`) ? t(`methods.${m}`) : m);
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const groupId = params.id;
  const initialEnrollmentId = searchParams.get("enrollmentId");
  const queryClient = useQueryClient();
  const { activeTab, setActiveTab } = useUrlTabs<MemberGroupTab>({
    allowedTabs: MEMBER_GROUP_TABS,
    defaultTab: "overview",
  });

  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState<string>(
    initialEnrollmentId ?? "ALL",
  );
  const [payoutModalEnrollment, setPayoutModalEnrollment] =
    useState<MemberEnrollmentSummaryRow | null>(null);
  const [payoutNotes, setPayoutNotes] = useState("");

  const groupQuery = useQuery({
    queryKey: queryKeys.groups.detail(groupId),
    queryFn: () => groupsService.getById(groupId),
    retry: false,
  });

  const memberEnrollmentsQuery = useQuery({
    queryKey: queryKeys.dashboard.member("enrollments"),
    queryFn: () => dashboardService.getMemberEnrollments(),
  });

  const obligationsQuery = useQuery({
    queryKey: queryKeys.obligations.me({ groupId, limit: 100 }),
    queryFn: () => obligationsService.listMine({ groupId, limit: 100 }),
    enabled: activeTab === "obligations" || activeTab === "overview",
  });

  const payoutRequestsQuery = useQuery({
    queryKey: queryKeys.payoutRequests.me({ groupId, limit: 50 }),
    queryFn: () => payoutRequestsService.listMine({ groupId, limit: 50 }),
    enabled: activeTab === "payouts",
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.me({ groupId, limit: 50 }),
    queryFn: () => payoutsService.listMine({ groupId, limit: 50 }),
    enabled: activeTab === "payouts",
  });

  const paymentsQuery = useQuery({
    queryKey: queryKeys.payments.me({ groupId, limit: 50 }),
    queryFn: () => paymentsService.listMine({ groupId, limit: 50 }),
    enabled: activeTab === "payments",
  });

  const groupAgg = useMemo(() => {
    const groups = resolveMemberGroups(memberEnrollmentsQuery.data);
    return groups.find((g) => g.groupId === groupId && g.groupType === "FIXED_CHIT") ?? null;
  }, [memberEnrollmentsQuery.data, groupId]);

  const enrollments = useMemo(() => groupAgg?.enrollments ?? [], [groupAgg]);

  const enrollmentById = useMemo(
    () => new Map(enrollments.map((e) => [e.enrollmentId, e])),
    [enrollments],
  );

  const invalidatePayoutAndGroupState = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.payoutRequests.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payouts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
  };

  const requestPayoutMut = useMutation({
    mutationFn: () => {
      if (!payoutModalEnrollment) {
        throw new Error("No enrollment selected");
      }
      return payoutRequestsService.create({
        enrollmentId: payoutModalEnrollment.enrollmentId,
        requestNotes: payoutNotes.trim() || undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(
        t("memberPages.groupDetail.payoutRequestedToast", {
          code: created.requestCode,
          enrollment: payoutModalEnrollment?.enrollmentCode ?? "",
        }),
      );
      setPayoutModalEnrollment(null);
      setPayoutNotes("");
      invalidatePayoutAndGroupState();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelRequestMut = useMutation({
    mutationFn: (requestId: string) =>
      payoutRequestsService.cancel(requestId, "Cancelled by member"),
    onSuccess: () => {
      toast.success(t("memberPages.payouts.requestCancelled"));
      invalidatePayoutAndGroupState();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleDownloadStatement = async (enrollmentId?: string) => {
    try {
      const file = enrollmentId
        ? await reportsService.exportStatement("enrollments", "pdf", enrollmentId)
        : await reportsService.exportStatement("me", "pdf", undefined, { groupId });
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("memberPages.groupDetail.statementDownloaded"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (groupQuery.isLoading || obligationsQuery.isLoading || memberEnrollmentsQuery.isLoading) {
    return (
      <MemberShell title={t("memberPages.groupDetail.title")}>
        <LoadingState rows={5} />
      </MemberShell>
    );
  }

  if (groupQuery.isError && obligationsQuery.isError) {
    return (
      <MemberShell title={t("memberPages.groupDetail.title")}>
        <ErrorState error={groupQuery.error} />
      </MemberShell>
    );
  }

  const grp = groupQuery.data;
  const allObligations = obligationsQuery.data?.data ?? [];
  const filteredObligations =
    selectedEnrollmentId === "ALL"
      ? allObligations
      : allObligations.filter((o) => o.enrollmentId === selectedEnrollmentId);

  const allRequests = payoutRequestsQuery.data?.data ?? [];
  const filteredRequests =
    selectedEnrollmentId === "ALL"
      ? allRequests
      : allRequests.filter((r) => r.enrollment?.id === selectedEnrollmentId);

  const allPayouts = payoutsQuery.data?.data ?? [];
  const filteredPayouts =
    selectedEnrollmentId === "ALL"
      ? allPayouts
      : allPayouts.filter((p) => p.enrollmentId === selectedEnrollmentId);

  const payments = paymentsQuery.data?.data ?? [];

  return (
    <MemberShell
      title={grp?.name ?? t("memberPages.groupDetail.scheduleTitle")}
      breadcrumbLabel={grp?.name}
    >
      <div className="space-y-5">
        {/* Group Header Summary */}
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                {grp ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[var(--text-secondary)]">
                        {grp.groupCode}
                      </span>
                      <StatusBadge status={grp.status} />
                    </div>
                    <h2 className="text-lg font-bold mt-1">{grp.name}</h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {t("memberPages.groupDetail.termLine", {
                        start: grp.startMonth,
                        end: grp.endMonth,
                        base: formatPaiseToINR(grp.baseContributionPaise),
                        post: formatPaiseToINR(grp.postPayoutContributionPaise),
                      })}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t("memberPages.groupDetail.subtitle")}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                onClick={() =>
                  void handleDownloadStatement(
                    selectedEnrollmentId !== "ALL" ? selectedEnrollmentId : undefined,
                  )
                }
              >
                <Download className="h-4 w-4" /> {t("memberPages.groupDetail.downloadStatement")}
              </Button>
            </div>

            {groupAgg && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groupDetail.myEnrollmentsHeading", {
                      count: groupAgg.totalEnrollments,
                    })}
                  </span>
                  <strong className="tabular-nums text-[#166534]">
                    {groupAgg.activeEnrollments} / {groupAgg.totalEnrollments}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groups.monthlyBaseContribution")}
                  </span>
                  <strong className="tabular-nums">
                    {formatPaiseToINR(groupAgg.monthlyBaseContributionPaise)}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groupDetail.monthlyRate")}
                  </span>
                  <strong className="tabular-nums">
                    {formatPaiseToINR(groupAgg.currentMonthContributionPaise)}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groups.currentMonthDue")}
                  </span>
                  <strong className="tabular-nums">
                    {formatPaiseToINR(groupAgg.currentMonthDuePaise)}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groups.paidThisMonth")}
                  </span>
                  <strong className="tabular-nums text-[#166534]">
                    {formatPaiseToINR(groupAgg.currentMonthPaidPaise)}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">
                    {t("memberPages.groups.totalOutstanding")}
                  </span>
                  <strong className="tabular-nums text-[#D97706]">
                    {formatPaiseToINR(groupAgg.totalOutstandingPaise)}
                  </strong>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Filter Bar when multiple enrollments exist (stays available above tabs) */}
        {enrollments.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="gd-chit-filter">
              {t("memberPages.groupDetail.filterByChit")}
            </Label>
            <Select
              id="gd-chit-filter"
              value={selectedEnrollmentId}
              onChange={(e) => setSelectedEnrollmentId(e.target.value)}
              className="w-full sm:w-64"
            >
              <option value="ALL">
                {t("memberPages.groupDetail.allChitsInGroup", { count: enrollments.length })}
              </option>
              {enrollments.map((enr, index) => (
                <option key={enr.enrollmentId} value={enr.enrollmentId}>
                  {t("memberPages.groupDetail.chitNumber", {
                    number: enr.enrollmentNumber ?? index + 1,
                  })}{" "}
                  — {enr.enrollmentCode}
                </option>
              ))}
            </Select>
          </div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={(nextTab) => setActiveTab(nextTab as MemberGroupTab)}
        >
          <TabsList ariaLabel={grp?.name ?? t("memberPages.groupDetail.title")}>
            <TabsTrigger
              value="overview"
              badge={enrollments.length || undefined}
              icon={<Layers className="h-3.5 w-3.5" />}
            >
              {t("memberPages.groupDetail.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger
              value="obligations"
              badge={filteredObligations.length || undefined}
              icon={<CalendarDays className="h-3.5 w-3.5" />}
            >
              {t("memberPages.groupDetail.tabs.installments")}
            </TabsTrigger>
            <TabsTrigger
              value="payouts"
              icon={<HandCoins className="h-3.5 w-3.5" />}
            >
              {t("memberPages.groupDetail.tabs.payouts")}
            </TabsTrigger>
            <TabsTrigger
              value="payments"
              icon={<CreditCard className="h-3.5 w-3.5" />}
            >
              {t("memberPages.groupDetail.tabs.payments")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            {/* Individual Enrollments List */}
            {enrollments.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-xs text-[var(--text-secondary)]">
                  {t("memberPages.groupDetail.noEnrollments")}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {t("memberPages.groupDetail.myEnrollmentsHeading", { count: enrollments.length })}
                  </CardTitle>
                  {selectedEnrollmentId !== "ALL" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedEnrollmentId("ALL")}
                    >
                      {t("memberPages.groupDetail.showAllChits")}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  {enrollments.map((enr, index) => {
                    const chitNumber = enr.enrollmentNumber ?? index + 1;
                    const isSelected = selectedEnrollmentId === enr.enrollmentId;
                    const isReceived =
                      enr.payoutStatus === "RECEIVED" || enr.payoutOrFundStatus === "PAYOUT_RECEIVED";

                    return (
                      <div
                        key={enr.enrollmentId}
                        data-testid={`enrollment-card-${enr.enrollmentCode}`}
                        className={`rounded-xl border p-4 space-y-3 text-xs transition-colors ${
                          isSelected
                            ? "border-[#166534] bg-emerald-50/30 dark:bg-emerald-950/20"
                            : "border-[var(--border-soft)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534] dark:text-emerald-400">
                              {t("memberPages.groupDetail.chitNumber", { number: chitNumber })}
                            </span>
                            <h3 className="text-sm font-bold font-mono">{enr.enrollmentCode}</h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={enr.enrollmentStatus} />
                            {isReceived ? (
                              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-semibold">
                                {t("memberPages.groupDetail.payoutReceived")}
                              </span>
                            ) : enr.activePayoutRequest ? (
                              <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-semibold">
                                {t("memberPages.groupDetail.activeRequestBadge", {
                                  code: enr.activePayoutRequest.requestCode,
                                  status: enr.activePayoutRequest.status,
                                })}
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-[var(--text-secondary)] px-2.5 py-0.5 text-[11px] font-medium">
                                {t("memberPages.groupDetail.payoutNotReceived")}
                              </span>
                            )}
                          </div>
                        </div>

                        {isReceived && enr.confirmedPayoutMonth && (
                          <div className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-2.5 py-1.5 text-[11px] text-[#166534] dark:text-emerald-300 font-medium">
                            {t("memberPages.groupDetail.payoutReceivedInfo", {
                              month: enr.confirmedPayoutMonth,
                              amount: formatPaiseToINR(enr.confirmedPayoutAmountPaise ?? 0),
                            })}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-soft)] p-2.5">
                          <div>
                            <span className="text-[var(--text-secondary)] block">
                              {t("memberPages.groupDetail.monthlyRate")}
                            </span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(
                                enr.currentMonthContributionPaise ?? enr.fixedContributionOrSavingsPaise,
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">
                              {t("memberPages.groupDetail.currentMonthDue")}
                            </span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(enr.currentMonthDuePaise ?? 0)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">
                              {t("memberPages.groupDetail.paid")}
                            </span>
                            <strong className="tabular-nums text-[#166534]">
                              {formatPaiseToINR(enr.currentMonthPaidPaise ?? 0)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">
                              {t("memberPages.groupDetail.outstanding")}
                            </span>
                            <strong className="tabular-nums text-[#D97706]">
                              {formatPaiseToINR(enr.outstandingAmountDuePaise)}
                            </strong>
                          </div>
                          <div className="col-span-2 flex items-center justify-between pt-1 border-t border-[var(--border-soft)]">
                            <span className="text-[var(--text-secondary)]">
                              {t("memberPages.groupDetail.maturity")}
                            </span>
                            <StatusBadge status={enr.maturityStatus} />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant={isSelected ? "primary" : "outline"}
                            onClick={() => {
                              setSelectedEnrollmentId(enr.enrollmentId);
                              setActiveTab("obligations");
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" /> {t("memberPages.groupDetail.viewDetails")}
                          </Button>

                          {enr.canRequestPayout && (
                            <Button
                              size="sm"
                              data-testid={`request-payout-${enr.enrollmentCode}`}
                              onClick={() => {
                                setPayoutModalEnrollment(enr);
                                setPayoutNotes("");
                              }}
                            >
                              <HandCoins className="h-3.5 w-3.5" />{" "}
                              {t("memberPages.groupDetail.requestPayout")}
                            </Button>
                          )}

                          {enr.payoutReceiptId && (
                            <Link href={`/member/receipts?id=${enr.payoutReceiptId}`}>
                              <Button size="sm" variant="outline">
                                {t("memberPages.groupDetail.payoutVoucher")}
                              </Button>
                            </Link>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleDownloadStatement(enr.enrollmentId)}
                          >
                            <Download className="h-3.5 w-3.5" />{" "}
                            {t("memberPages.groupDetail.enrollmentStatement")}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="obligations">
            {/* Contribution Installment Schedule */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("memberPages.groupDetail.scheduleHeading", { count: filteredObligations.length })}
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-[var(--border-soft)] p-0">
                {obligationsQuery.isLoading ? (
                  <div className="p-4">
                    <LoadingState rows={4} />
                  </div>
                ) : obligationsQuery.isError ? (
                  <div className="p-4">
                    <ErrorState
                      error={obligationsQuery.error}
                      onRetry={() => void obligationsQuery.refetch()}
                    />
                  </div>
                ) : filteredObligations.length === 0 ? (
                  <div className="p-5 text-xs text-[var(--text-secondary)]">
                    {t("memberPages.groupDetail.noObligations", { link: t("nav.mySavings") })}
                  </div>
                ) : (
                  filteredObligations.map((o) => {
                    const enr = enrollmentById.get(o.enrollmentId);
                    return (
                      <div
                        key={o.id}
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold">
                            {enr ? `${enr.enrollmentCode} • ` : ""}
                            {t("memberPages.groupDetail.monthLine", {
                              month: o.monthNumber,
                              label: o.obligationMonth,
                            })}
                          </span>
                          <span className="block text-[11px] text-[var(--text-secondary)]">
                            {o.obligationCode} •{" "}
                            {t("memberPages.groupDetail.dueLine", {
                              date: formatDateDDMMYYYY(o.dueDate),
                            })}
                            {o.additionalContributionPaise > 0
                              ? t("memberPages.groupDetail.includesPostPayout", {
                                  amount: formatPaiseToINR(o.additionalContributionPaise),
                                })
                              : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="tabular-nums font-semibold">
                            {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                          </span>
                          <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payouts">
            {payoutRequestsQuery.isLoading || payoutsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : payoutRequestsQuery.isError || payoutsQuery.isError ? (
              <ErrorState
                error={payoutRequestsQuery.error ?? payoutsQuery.error}
                onRetry={() => {
                  void payoutRequestsQuery.refetch();
                  void payoutsQuery.refetch();
                }}
              />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("memberPages.groupDetail.payoutRequestsHistory", {
                        count: filteredRequests.length,
                      })}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {filteredRequests.length === 0 ? (
                      <p className="text-[var(--text-secondary)]">
                        {t("memberPages.groupDetail.noPayoutActivity")}
                      </p>
                    ) : (
                      filteredRequests.map((r) => (
                        <div
                          key={r.requestId}
                          className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[#166534]">{r.requestCode}</span>
                              <span className="font-mono text-[var(--text-secondary)]">
                                {r.enrollment?.enrollmentCode}
                              </span>
                              <StatusBadge status={r.status} />
                            </div>
                            <p className="text-[var(--text-secondary)] mt-0.5">
                              M{r.requestedGroupMonth} ({formatPaiseToINR(r.originalQuotedAmountPaise)}) •{" "}
                              {formatPaiseToINR(r.currentApplicablePayoutPaise)}
                            </p>
                          </div>
                          {r.status === "PENDING" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={cancelRequestMut.isPending}
                              onClick={() => cancelRequestMut.mutate(r.requestId)}
                            >
                              <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("memberPages.groupDetail.disbursedPayoutsHistory", {
                        count: filteredPayouts.length,
                      })}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {filteredPayouts.length === 0 ? (
                      <p className="text-[var(--text-secondary)]">
                        {t("memberPages.groupDetail.noPayoutActivity")}
                      </p>
                    ) : (
                      filteredPayouts.map((p) => {
                        const enr = enrollmentById.get(p.enrollmentId);
                        return (
                          <div
                            key={p.id}
                            className="rounded-xl border border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#166534]">{p.payoutCode}</span>
                              {enr ? ` • ${enr.enrollmentCode}` : ""}
                              <p className="text-[var(--text-secondary)] mt-0.5">
                                M{p.actualDisbursementGroupMonth} • {formatDateDDMMYYYY(p.disbursementDate)}{" "}
                                • {methodLabel(p.paymentMethod)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold tabular-nums">
                                {formatPaiseToINR(p.payoutAmountPaise)}
                              </span>
                              <Link href={`/member/receipts?id=${p.receiptId}`}>
                                <Button size="sm" variant="outline">
                                  {t("memberPages.groupDetail.payoutVoucher")}
                                </Button>
                              </Link>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          <TabsContent value="payments">
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("memberPages.groupDetail.paymentHistoryHeading", { count: payments.length })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {paymentsQuery.isLoading ? (
                  <LoadingState rows={3} />
                ) : paymentsQuery.isError ? (
                  <ErrorState
                    error={paymentsQuery.error}
                    onRetry={() => void paymentsQuery.refetch()}
                  />
                ) : payments.length === 0 ? (
                  <p className="text-[var(--text-secondary)]">
                    {t("memberPages.groupDetail.noPayments")}
                  </p>
                ) : (
                  payments.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#166534]">{p.paymentCode}</span>
                        <p className="text-[var(--text-secondary)]">
                          {formatDateDDMMYYYY(p.paymentDate)} • {methodLabel(p.paymentMethod)}
                          {p.referenceNumber ? ` • ${p.referenceNumber}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold tabular-nums">
                          {formatPaiseToINR(p.receivedAmountPaise)}
                        </span>
                        <StatusBadge status={p.status} />
                        <Link href="/member/receipts">
                          <Button size="sm" variant="outline">
                            {t("memberPages.payments.receipts")}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Enrollment-Specific Payout Request Modal */}
      <Modal
        open={Boolean(payoutModalEnrollment)}
        onClose={() => setPayoutModalEnrollment(null)}
        title={t("memberPages.groupDetail.requestPayoutModalTitle", {
          code: payoutModalEnrollment?.enrollmentCode ?? "",
        })}
      >
        {payoutModalEnrollment && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              requestPayoutMut.mutate();
            }}
            className="space-y-4 text-xs"
          >
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1.5">
              <p>
                <span className="text-[var(--text-secondary)]">{t("common.group")}:</span>{" "}
                <strong>{grp?.name ?? payoutModalEnrollment.groupName}</strong>
              </p>
              <p>
                <span className="text-[var(--text-secondary)]">
                  {t("memberPages.groupDetail.selectedChit")}:
                </span>{" "}
                <strong>
                  {t("memberPages.groupDetail.chitNumber", {
                    number: payoutModalEnrollment.enrollmentNumber ?? 1,
                  })}{" "}
                  ({payoutModalEnrollment.enrollmentCode})
                </strong>
              </p>
              {payoutModalEnrollment.currentApplicablePayoutPaise != null && (
                <p>
                  <span className="text-[var(--text-secondary)]">
                    {t("memberPages.groupDetail.applicablePayout", {
                      month: payoutModalEnrollment.currentMonthNumber ?? 1,
                    })}
                    :
                  </span>{" "}
                  <strong className="text-[#166534] tabular-nums">
                    {formatPaiseToINR(payoutModalEnrollment.currentApplicablePayoutPaise)}
                  </strong>
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="gd-pr-notes">{t("memberPages.groupDetail.requestNotes")}</Label>
              <Input
                id="gd-pr-notes"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setPayoutModalEnrollment(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={requestPayoutMut.isPending}>
                {t("memberPages.groupDetail.submitPayoutRequest")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </MemberShell>
  );
}

export default function MemberGroupDetailPage() {
  return (
    <Suspense
      fallback={
        <MemberShell title="">
          <LoadingState rows={5} />
        </MemberShell>
      }
    >
      <MemberGroupDetailContent />
    </Suspense>
  );
}
