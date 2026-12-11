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
  const { t } = useAppPreferences();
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
      toast.success(`Payout request ${created.requestCode} submitted for admin review.`);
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
      toast.success("Payout request cancelled.");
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
            Payout requests are subject to available group funds and admin approval. Post-payout installment increases begin only after actual disbursement.
          </p>
          <Button size="sm" onClick={() => setReqOpen(true)}>
            <Plus className="h-4 w-4" /> Submit Payout Request
          </Button>
        </div>

        {(reqQuery.isError || payoutsQuery.isError) && (
          <ErrorState error={reqQuery.error ?? payoutsQuery.error} />
        )}

        {reqQuery.isLoading || payoutsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : requests.length === 0 && payouts.length === 0 && settlements.length === 0 ? (
          <EmptyState
            title="No payout requests or disbursements"
            description="Submit a payout request for any eligible active Regular Chit enrollment."
            icon={HandCoins}
          />
        ) : (
          <>
            {requests.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>My Payout Requests ({requests.length})</CardTitle>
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
                          {r.group?.name} ({r.enrollment?.enrollmentCode}) • Requested M
                          {r.requestedGroupMonth} ({formatPaiseToINR(r.originalQuotedAmountPaise)}) • Current Entitled{" "}
                          <strong>{formatPaiseToINR(r.currentApplicablePayoutPaise)}</strong>
                        </p>
                      </div>
                      {(r.status === "PENDING" || r.status === "APPROVED" || r.status === "AWAITING_FUNDS") && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={cancelMut.isPending}
                          onClick={() => cancelMut.mutate(r.requestId)}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel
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
                  <CardTitle>Disbursed Payouts ({payouts.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {payouts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#166534]">{p.payoutCode}</span>{" "}
                        • Month {p.actualDisbursementGroupMonth} •{" "}
                        {formatDateDDMMYYYY(p.disbursementDate)} ({p.paymentMethod})
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold tabular-nums text-sm">
                          {formatPaiseToINR(p.payoutAmountPaise)}
                        </span>
                        <Link href={`/member/receipts?id=${p.receiptId}`}>
                          <Button size="sm" variant="outline">
                            Voucher PDF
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
                  <CardTitle>Regular Chit Maturity Settlements ({settlements.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {settlements.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold">{s.settlementCode}</span> • Gross{" "}
                        {formatPaiseToINR(s.grossEntitlementPaise)}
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

      <Modal open={reqOpen} onClose={() => setReqOpen(false)} title="Submit Payout Request">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="mpr-enr" required>
              Eligible Active Enrollment
            </Label>
            <Select
              id="mpr-enr"
              required
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
            >
              <option value="">-- Select enrollment --</option>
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
            <Label htmlFor="mpr-notes">Notes (Optional)</Label>
            <Input id="mpr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setReqOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitMut.isPending}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </MemberShell>
  );
}
