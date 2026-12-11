"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { HandCoins, Plus, XCircle } from "lucide-react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { enrollmentsService } from "@/services/groups.service";
import { maturitySettlementsService, payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";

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

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.enrollments.me,
    queryFn: () => enrollmentsService.listMine(),
    enabled: reqOpen,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.payoutRequests.all });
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
                      {(r.status === "PENDING" || r.status === "APPROVED" || r.status === "AWAITING_FUNDS") && (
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
                  {payouts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#166534]">{p.payoutCode}</span>{" "}
                        •{" "}
                        {t("memberPages.payouts.disbursedLine", {
                          month: p.actualDisbursementGroupMonth,
                          date: formatDateDDMMYYYY(p.disbursementDate),
                          method: methodLabel(p.paymentMethod),
                        })}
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
                  ))}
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
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mpr-enr" required>
              {t("memberPages.payouts.eligibleEnrollment")}
            </Label>
            <Select
              id="mpr-enr"
              required
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
            >
              <option value="">{t("memberPages.payouts.selectEnrollment")}</option>
              {(enrollmentsQuery.data ?? [])
                .filter((e) => e.status === "ACTIVE" && e.payoutStatus === "NOT_RECEIVED")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.enrollmentCode} — {e.group?.name}
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mpr-notes">{t("memberPages.payouts.notesOptional")}</Label>
            <Input id="mpr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setReqOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={submitMut.isPending}>
              {t("memberPages.payouts.submitBtn")}
            </Button>
          </div>
        </form>
      </Modal>
    </MemberShell>
  );
}
