"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, IndianRupee, Ban } from "lucide-react";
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
import { membersService } from "@/services/members.service";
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
  AllocationMethod,
  BackendPaymentMethod,
  SafeFundChitEnrollment,
  SafeFundChitPenalty,
} from "@/types/backend";

export function FundChitEnrollmentsCollectionsPanel({
  termId,
}: {
  termId: string;
}) {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [savingsRupees, setSavingsRupees] = useState("4000");
  const [joiningCycle, setJoiningCycle] = useState("1");

  const [payTarget, setPayTarget] = useState<SafeFundChitEnrollment | null>(null);
  const [payRupees, setPayRupees] = useState("");
  const [payDate, setPayDate] = useState(getTodayIstDate());
  const [payMethod, setPayMethod] = useState<BackendPaymentMethod>("UPI");
  const [allocMethod, setAllocMethod] = useState<AllocationMethod>("OLDEST_THEN_ADVANCE");
  const [payRef, setPayRef] = useState("");
  const [payKey, setPayKey] = useState("");

  const [waiveTarget, setWaiveTarget] = useState<SafeFundChitPenalty | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [waiveKey, setWaiveKey] = useState("");

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.enrollments({ termId, limit: 100 }),
    queryFn: () => fundChitService.listEnrollments({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const obligationsQuery = useQuery({
    queryKey: queryKeys.fundChit.obligations({ termId, limit: 100 }),
    queryFn: () => fundChitService.listObligations({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const penaltiesQuery = useQuery({
    queryKey: queryKeys.fundChit.penalties({ termId, limit: 100 }),
    queryFn: () => fundChitService.listPenalties({ termId, limit: 100 }),
    enabled: Boolean(termId),
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100, status: "ACTIVE" }),
    queryFn: () => membersService.list({ limit: 100, status: "ACTIVE" }),
    enabled: enrollOpen || (enrollmentsQuery.data?.data?.length ?? 0) > 0,
  });

  const memberNameMap = new Map<string, string>();
  for (const m of membersQuery.data?.data ?? []) {
    memberNameMap.set(m.id, `${m.name} (${m.memberCode})`);
  }

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
  };

  const enrollMut = useMutation({
    mutationFn: () => {
      const amountPaise = rupeesToPaise(savingsRupees);
      if (!memberId || !amountPaise || amountPaise <= 0) {
        throw new Error(t("fundChitAdmin.enrollments.errSelectMember"));
      }
      return fundChitService.createEnrollment({
        memberId,
        termId,
        savingsAmountPaise: amountPaise,
        joiningCycleNumber: Number(joiningCycle) || 1,
      });
    },
    onSuccess: (created) => {
      toast.success(t("fundChitAdmin.enrollments.enrollCreated", { code: created.enrollmentCode }));
      setEnrollOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const genOblMut = useMutation({
    mutationFn: () =>
      fundChitService.generateObligations({
        termId,
        includeFutureCycles: true,
      }),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.enrollments.obligationsGenerated"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const genPenaltyMut = useMutation({
    mutationFn: () => fundChitService.generatePenalties({ termId }),
    onSuccess: () => {
      toast.success(t("fundChitAdmin.enrollments.penaltyCheckDone"));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const payMut = useMutation({
    mutationFn: () => {
      if (!payTarget) throw new Error(t("fundChitAdmin.enrollments.errNoEnrollment"));
      const paise = rupeesToPaise(payRupees);
      if (!paise || paise <= 0) throw new Error(t("fundChitAdmin.enrollments.errPositiveAmount"));
      return fundChitService.recordSavingsPayment(
        {
          enrollmentId: payTarget.id,
          receivedAmountPaise: paise,
          paymentDate: payDate,
          paymentMethod: payMethod,
          allocationMethod: allocMethod,
          referenceNumber: payRef.trim() || undefined,
        },
        payKey,
      );
    },
    onSuccess: (res) => {
      toast.success(t("fundChitAdmin.enrollments.depositRecorded", { code: res.paymentCode }));
      setPayTarget(null);
      setPayKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const waiveMut = useMutation({
    mutationFn: () => {
      if (!waiveTarget) throw new Error(t("fundChitAdmin.enrollments.errNoPenalty"));
      return fundChitService.waivePenalty(waiveTarget.id, waiveReason.trim(), waiveKey);
    },
    onSuccess: () => {
      toast.success(t("fundChitAdmin.enrollments.penaltyWaived"));
      setWaiveTarget(null);
      setWaiveReason("");
      setWaiveKey("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (!termId) {
    return (
      <Card>
        <CardContent className="text-xs text-[var(--text-secondary)]">
          {t("fundChitAdmin.enrollments.selectTermFirst")}
        </CardContent>
      </Card>
    );
  }

  const enrollments = enrollmentsQuery.data?.data ?? [];
  const obligations = obligationsQuery.data?.data ?? [];
  const penalties = penaltiesQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setEnrollOpen(true)}>
            <Plus className="h-4 w-4" /> {t("fundChitAdmin.enrollments.enrollMember")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={genOblMut.isPending}
            onClick={() => genOblMut.mutate()}
          >
            {t("fundChitAdmin.enrollments.generateObligations")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={genPenaltyMut.isPending}
            onClick={() => genPenaltyMut.mutate()}
          >
            {t("fundChitAdmin.enrollments.assessPenalties")}
          </Button>
        </div>
      </div>

      {/* Enrollments */}
      <Card>
        <CardHeader>
          <CardTitle>{t("fundChitAdmin.enrollments.termEnrollments", { count: enrollments.length })}</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {enrollmentsQuery.isLoading ? (
            <LoadingState rows={3} />
          ) : enrollmentsQuery.isError ? (
            <ErrorState error={enrollmentsQuery.error} />
          ) : enrollments.length === 0 ? (
            <div className="p-5 text-xs text-[var(--text-secondary)]">{t("fundChitAdmin.enrollments.noEnrollments")}</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                  <th className="px-4 py-2.5">{t("fundChitAdmin.enrollments.colEnrollmentMember")}</th>
                  <th className="px-4 py-2.5">{t("fundChitAdmin.enrollments.colFixedSavings")}</th>
                  <th className="px-4 py-2.5">{t("fundChitAdmin.enrollments.colTotalScheduled")}</th>
                  <th className="px-4 py-2.5">{t("common.status")}</th>
                  <th className="px-4 py-2.5 text-right">{t("fundChitAdmin.enrollments.colCollectSavings")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {enrollments.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2.5">
                      <span className="font-mono font-semibold text-[#166534]">
                        {e.enrollmentCode}
                      </span>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {memberNameMap.get(e.memberId) ?? e.memberId} • {t("fundChitAdmin.enrollments.joinCycle", { cycle: e.joiningCycleNumber })}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold tabular-nums">
                      {formatPaiseToINR(e.savingsAmountPaise)}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {formatPaiseToINR(e.totalScheduledSavingsPaise)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={e.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayTarget(e);
                          setPayRupees(String(e.savingsAmountPaise / 100));
                          setPayDate(getTodayIstDate());
                          setPayMethod("UPI");
                          setAllocMethod("OLDEST_THEN_ADVANCE");
                          setPayRef("");
                          setPayKey(generateIdempotencyKey("fcsav"));
                        }}
                      >
                        <IndianRupee className="h-3.5 w-3.5" /> {t("fundChitAdmin.enrollments.recordSavings")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Savings Obligations with Payment Deadlines */}
      <Card>
        <CardHeader>
          <CardTitle>{t("fundChitAdmin.enrollments.obligationsTitle", { count: obligations.length })}</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto max-h-80 overflow-y-auto">
          {obligations.length === 0 ? (
            <div className="p-5 text-xs text-[var(--text-secondary)]">{t("fundChitAdmin.enrollments.noObligations")}</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colCodeCycle")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colCollectionDate")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colEffectiveDeadline")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colPaidScheduled")}</th>
                  <th className="px-4 py-2">{t("common.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {obligations.slice(0, 60).map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2 font-mono">
                      {o.obligationCode} (C{o.cycleNumber})
                    </td>
                    <td className="px-4 py-2 tabular-nums">{formatDateDDMMYYYY(o.collectionDate)}</td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatDateDDMMYYYY(o.effectivePaymentDeadline)}
                    </td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.scheduledAmountPaise)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Penalties */}
      {penalties.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("fundChitAdmin.enrollments.penaltiesTitle", { count: penalties.length })}</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colPenaltySource")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colCycle")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colAssessed")}</th>
                  <th className="px-4 py-2">{t("fundChitAdmin.enrollments.colOutstanding")}</th>
                  <th className="px-4 py-2">{t("common.status")}</th>
                  <th className="px-4 py-2 text-right">{t("fundChitAdmin.enrollments.colAction")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {penalties.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2 font-mono">
                      {p.penaltyCode} ({p.sourceType})
                    </td>
                    <td className="px-4 py-2">{t("fundChitAdmin.enrollments.cycleN", { cycle: p.assessmentCycleNumber })}</td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatPaiseToINR(p.assessedPenaltyAmountPaise)}
                    </td>
                    <td className="px-4 py-2 font-bold tabular-nums text-[#DC2626]">
                      {formatPaiseToINR(p.outstandingPenaltyAmountPaise)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      {p.outstandingPenaltyAmountPaise > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setWaiveTarget(p);
                            setWaiveReason("");
                            setWaiveKey(generateIdempotencyKey("waive"));
                          }}
                        >
                          <Ban className="h-3.5 w-3.5" /> {t("fundChitAdmin.enrollments.waive")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Enroll Member Modal */}
      <Modal open={enrollOpen} onClose={() => setEnrollOpen(false)} title={t("fundChitAdmin.enrollments.enrollModalTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enrollMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fc-em" required>
              {t("fundChitAdmin.enrollments.member")}
            </Label>
            <Select id="fc-em" required value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">{t("fundChitAdmin.enrollments.chooseMember")}</option>
              {(membersQuery.data?.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.memberCode})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fc-amt" required>
                {t("fundChitAdmin.enrollments.fixedSavingsLabel")}
              </Label>
              <Input
                id="fc-amt"
                type="number"
                required
                min={100}
                value={savingsRupees}
                onChange={(e) => setSavingsRupees(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="fc-jc" required>
                {t("fundChitAdmin.enrollments.joiningCycleLabel")}
              </Label>
              <Input
                id="fc-jc"
                type="number"
                required
                min={1}
                value={joiningCycle}
                onChange={(e) => setJoiningCycle(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEnrollOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={enrollMut.isPending}>
              {t("fundChitAdmin.enrollments.enrollMember")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Savings Payment Confirm */}
      <ConfirmDialog
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        onConfirm={() => payMut.mutate()}
        title={t("fundChitAdmin.enrollments.depositTitle")}
        description={t("fundChitAdmin.enrollments.depositDescription")}
        details={
          payTarget
            ? [
                { label: t("fundChitAdmin.enrollments.enrollment"), value: payTarget.enrollmentCode },
                { label: t("fundChitAdmin.common.idempotencyKey"), value: payKey },
              ]
            : undefined
        }
        confirmLabel={t("fundChitAdmin.enrollments.postSavings")}
        loading={payMut.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="fcp-amt" required>
              {t("fundChitAdmin.enrollments.amountRupees")}
            </Label>
            <Input
              id="fcp-amt"
              type="number"
              required
              value={payRupees}
              onChange={(e) => setPayRupees(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fcp-date" required>
              {t("fundChitAdmin.enrollments.paymentDate")}
            </Label>
            <Input
              id="fcp-date"
              type="date"
              required
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fcp-method" required>
              {t("common.method")}
            </Label>
            <Select
              id="fcp-method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as BackendPaymentMethod)}
            >
              <option value="UPI">UPI</option>
              <option value="CASH">{t("methods.CASH")}</option>
              <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="fcp-alloc" required>
              {t("fundChitAdmin.enrollments.allocationMethod")}
            </Label>
            <Select
              id="fcp-alloc"
              value={allocMethod}
              onChange={(e) => setAllocMethod(e.target.value as AllocationMethod)}
            >
              <option value="OLDEST_THEN_ADVANCE">{t("fundChitAdmin.enrollments.allocOldestThenAdvance")}</option>
              <option value="OLDEST_FIRST">{t("fundChitAdmin.enrollments.allocOldestOnly")}</option>
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="fcp-ref">{t("fundChitAdmin.enrollments.referenceNumber")}</Label>
          <Input id="fcp-ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
        </div>
      </ConfirmDialog>

      {/* Waive Penalty Confirm */}
      <ConfirmDialog
        open={Boolean(waiveTarget)}
        onClose={() => setWaiveTarget(null)}
        onConfirm={() => waiveMut.mutate()}
        title={t("fundChitAdmin.enrollments.waiveTitle")}
        details={
          waiveTarget
            ? [
                { label: t("fundChitAdmin.enrollments.penaltyCode"), value: waiveTarget.penaltyCode },
                { label: t("fundChitAdmin.enrollments.colOutstanding"), value: formatPaiseToINR(waiveTarget.outstandingPenaltyAmountPaise) },
                { label: "Idempotency Key", value: waiveKey },
              ]
            : undefined
        }
        confirmVariant="danger"
        confirmLabel={t("fundChitAdmin.enrollments.waivePenalty")}
        loading={waiveMut.isPending}
      >
        <div>
          <Label htmlFor="w-reason" required>
            {t("fundChitAdmin.enrollments.waiverReason")}
          </Label>
          <Input
            id="w-reason"
            required
            minLength={3}
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
