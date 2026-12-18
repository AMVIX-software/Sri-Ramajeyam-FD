"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { HandCoins, Plus, XCircle } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal } from "@/components/ui/primitives";
import { maturitySettlementsService, payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { dashboardService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import { resolveMemberGroups } from "@/lib/member-groups";

export default function MemberPayoutsPage() {
  const { t, hasKey } = useAppPreferences();
  const methodLabel = (m: string) => (hasKey(`methods.${m}`) ? t(`methods.${m}`) : m);
  const queryClient = useQueryClient();

  const [reqOpen, setReqOpen] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState("");
  const [notes, setNotes] = useState("");

  const reqQuery = useQuery({
    queryKey: queryKeys.payoutRequests.me(),
    queryFn: () => payoutRequestsService.listMine({ limit: 50 }),
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.me(),
    queryFn: () => payoutsService.listMine({ limit: 50 }),
  });

  const maturityQuery = useQuery({
    queryKey: queryKeys.maturitySettlements.me(),
    queryFn: () => maturitySettlementsService.listMine({ limit: 50 }),
  });

  const memberEnrollmentsQuery = useQuery({
    queryKey: queryKeys.dashboard.member("enrollments"),
    queryFn: () => dashboardService.getMemberEnrollments(),
  });

  const regularGroups = useMemo(
    () =>
      resolveMemberGroups(memberEnrollmentsQuery.data).filter(
        (g) => g.groupType === "FIXED_CHIT",
      ),
    [memberEnrollmentsQuery.data],
  );

  const enrollmentLookup = useMemo(() => {
    const map = new Map<
      string,
      {
        enrollmentCode: string;
        enrollmentNumber?: number;
        groupName: string;
        currentApplicablePayoutPaise?: number | null;
      }
    >();
    for (const grp of regularGroups) {
      for (const enr of grp.enrollments) {
        map.set(enr.enrollmentId, {
          enrollmentCode: enr.enrollmentCode,
          enrollmentNumber: enr.enrollmentNumber,
          groupName: grp.groupName,
          currentApplicablePayoutPaise: enr.currentApplicablePayoutPaise,
        });
      }
    }
    return map;
  }, [regularGroups]);

  const selectedEnrollmentDetail = useMemo(
    () => regularGroups.flatMap((g) => g.enrollments).find((e) => e.enrollmentId === enrollmentId) ?? null,
    [regularGroups, enrollmentId],
  );

  const hasEligibleChit = useMemo(
    () => regularGroups.some((g) => g.enrollments.some((e) => Boolean(e.canRequestPayout))),
    [regularGroups],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.payoutRequests.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payouts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  };

  const submitMut = useMutation({
    mutationFn: () =>
      payoutRequestsService.create({
        enrollmentId,
        requestNotes: notes.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(t("memberPages.payouts.requestSubmitted", { code: created.requestCode }));
      setReqOpen(false);
      setEnrollmentId("");
      setNotes("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMut = useMutation({
    mutationFn: (requestId: string) =>
      payoutRequestsService.cancel(requestId, "Cancelled by member"),
    onSuccess: () => {
      toast.success(t("memberPages.payouts.requestCancelled"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const requests = reqQuery.data?.data ?? [];
  const payouts = payoutsQuery.data?.data ?? [];
  const settlements = maturityQuery.data?.data ?? [];

  return (
    <MemberShell title={t("nav.payoutDetails")}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-secondary)]">
            {t("memberPages.payouts.intro")}
          </p>
          <Button size="sm" onClick={() => setReqOpen(true)}>
            <Plus className="h-4 w-4" /> {t("memberPages.payouts.submitRequest")}
          </Button>
        </div>

        {(reqQuery.isError || payoutsQuery.isError) && (
          <ErrorState error={reqQuery.error ?? payoutsQuery.error} />
        )}

        {reqQuery.isLoading || payoutsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : requests.length === 0 && payouts.length === 0 && settlements.length === 0 ? (
          <EmptyState
            title={t("memberPages.payouts.emptyTitle")}
            description={t("memberPages.payouts.emptyDesc")}
            icon={HandCoins}
          />
        ) : (
          <>
            {requests.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.payouts.requestsHeading", { count: requests.length })}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {requests.map((r) => (
                    <div
                      key={r.requestId}
                      className="rounded-xl border border-[var(--border-soft)] p-3.5 text-xs flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#166534]">
                            {r.requestCode}
                          </span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-[var(--text-secondary)] mt-1">
                          {t("memberPages.payouts.requestedLine", {
                            group: r.group?.name ?? "",
                            enrollment: r.enrollment?.enrollmentCode ?? "",
                            month: r.requestedGroupMonth,
                            quoted: formatPaiseToINR(r.originalQuotedAmountPaise),
                            entitled: formatPaiseToINR(r.currentApplicablePayoutPaise),
                          })}
                        </p>
                      </div>
                      {r.status === "PENDING" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={cancelMut.isPending}
                          onClick={() => cancelMut.mutate(r.requestId)}
                        >
                          <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                        </Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {payouts.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.payouts.disbursedHeading", { count: payouts.length })}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {payouts.map((p) => {
                    const enr = enrollmentLookup.get(p.enrollmentId);
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-[#166534]">{p.payoutCode}</span>
                            {enr && (
                              <span className="text-[var(--text-secondary)]">
                                • {enr.groupName} ({enr.enrollmentCode})
                              </span>
                            )}
                          </div>
                          <p className="text-[var(--text-secondary)] mt-0.5">
                            {t("memberPages.payouts.disbursedLine", {
                              month: p.actualDisbursementGroupMonth,
                              date: formatDateDDMMYYYY(p.disbursementDate),
                              method: methodLabel(p.paymentMethod),
                            })}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold tabular-nums text-sm">
                            {formatPaiseToINR(p.payoutAmountPaise)}
                          </span>
                          <Link href={`/member/receipts?id=${p.receiptId}`}>
                            <Button size="sm" variant="outline">
                              {t("memberPages.payouts.voucherPdf")}
                            </Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {settlements.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("memberPages.payouts.settlementsHeading", { count: settlements.length })}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {settlements.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold">{s.settlementCode}</span> •{" "}
                        {t("memberPages.payouts.gross", { amount: formatPaiseToINR(s.grossEntitlementPaise) })}
                      </div>
                      <div className="flex gap-2">
                        <StatusBadge status={s.reviewStatus} />
                        <StatusBadge status={s.disbursementStatus} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <Modal open={reqOpen} onClose={() => setReqOpen(false)} title={t("memberPages.payouts.modalTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label required>{t("memberPages.payouts.selectChitLabel")}</Label>
            {memberEnrollmentsQuery.isLoading ? (
              <LoadingState rows={2} />
            ) : !hasEligibleChit && regularGroups.length > 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                {t("memberPages.payouts.noEligibleChits")}
              </p>
            ) : null}

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {regularGroups.map((grp) => (
                <div
                  key={grp.groupId}
                  className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-2"
                >
                  <p className="text-xs font-bold">
                    {grp.groupName} <span className="font-mono text-[var(--text-secondary)]">({grp.groupCode})</span>
                  </p>
                  <div className="space-y-1.5">
                    {grp.enrollments.map((enr, index) => {
                      const chitNo = enr.enrollmentNumber ?? index + 1;
                      const eligible = Boolean(enr.canRequestPayout);
                      const isReceived =
                        enr.payoutStatus === "RECEIVED" || enr.payoutOrFundStatus === "PAYOUT_RECEIVED";

                      const statusDesc = isReceived
                        ? t("memberPages.payouts.alreadyWithdrawn", {
                            month: enr.confirmedPayoutMonth ?? "—",
                            amount: formatPaiseToINR(enr.confirmedPayoutAmountPaise ?? 0),
                          })
                        : enr.activePayoutRequest
                          ? t("memberPages.payouts.activeRequestExists", {
                              code: enr.activePayoutRequest.requestCode,
                              status: enr.activePayoutRequest.status,
                            })
                          : t("memberPages.payouts.notWithdrawn");

                      return (
                        <label
                          key={enr.enrollmentId}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                            eligible
                              ? enrollmentId === enr.enrollmentId
                                ? "border-[#166534] bg-emerald-50/60 dark:bg-emerald-950/30 cursor-pointer"
                                : "border-[var(--border-soft)] bg-[var(--surface)] cursor-pointer hover:border-[#166534]/50"
                              : "border-[var(--border-soft)] opacity-60 cursor-not-allowed"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="payout-enrollment-id"
                              value={enr.enrollmentId}
                              disabled={!eligible}
                              checked={enrollmentId === enr.enrollmentId}
                              onChange={() => setEnrollmentId(enr.enrollmentId)}
                              className="accent-[#166534]"
                            />
                            <div>
                              <span className="font-semibold">
                                {t("memberPages.groupDetail.chitNumber", { number: chitNo })} ({enr.enrollmentCode})
                              </span>
                              <span className="block text-[11px] text-[var(--text-secondary)]">
                                {statusDesc}
                              </span>
                            </div>
                          </div>
                          {eligible && enr.currentApplicablePayoutPaise != null && (
                            <span className="font-bold tabular-nums text-[#166534]">
                              {formatPaiseToINR(enr.currentApplicablePayoutPaise)}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedEnrollmentDetail?.currentApplicablePayoutPaise != null && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/30 px-3 py-2 text-xs flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">
                {t("memberPages.payouts.applicablePayoutAmount")}
              </span>
              <strong className="text-sm tabular-nums text-[#166534]">
                {formatPaiseToINR(selectedEnrollmentDetail.currentApplicablePayoutPaise)}
              </strong>
            </div>
          )}

          <div>
            <Label htmlFor="mpr-notes">{t("memberPages.payouts.notesOptional")}</Label>
            <Input id="mpr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setReqOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={submitMut.isPending || !enrollmentId}>
              {t("memberPages.payouts.submitBtn")}
            </Button>
          </div>
        </form>
      </Modal>
    </MemberShell>
  );
}
