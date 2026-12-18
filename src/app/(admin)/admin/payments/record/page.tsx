"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { AlertTriangle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { collectionsService, paymentsService } from "@/services/collections.service";
import { groupsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { NormalizedApiError } from "@/types/api";
import {
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import type { BackendPaymentMethod } from "@/types/backend";

export default function AdminRecordPaymentPage() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [groupId, setGroupId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [allocMap, setAllocMap] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<BackendPaymentMethod>("UPI");
  const [paymentDate, setPaymentDate] = useState<string>(getTodayIstDate());
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uncertainTimeout, setUncertainTimeout] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey("pay"));

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100 }),
    queryFn: () => membersService.list({ limit: 100 }),
  });

  const obligationsQuery = useQuery({
    queryKey: queryKeys.collections.list({
      groupId: groupId || undefined,
      memberId: memberId || undefined,
      limit: 100,
    }),
    queryFn: () =>
      collectionsService.list({
        groupId,
        memberId,
        limit: 100,
      }),
    enabled: Boolean(groupId && memberId),
  });

  const openObligations = useMemo(
    () => (obligationsQuery.data?.data ?? []).filter((o) => o.outstandingAmountPaise > 0),
    [obligationsQuery.data],
  );

  const computedAllocations = useMemo(() => {
    const rows: Array<{ obligationId: string; code: string; allocatedAmountPaise: number }> = [];
    let totalPaise = 0;
    for (const obl of openObligations) {
      const raw = allocMap[obl.id];
      if (!raw || Number(raw) <= 0) continue;
      const paise = rupeesToPaise(raw);
      if (paise && paise > 0) {
        rows.push({
          obligationId: obl.id,
          code: obl.obligationCode,
          allocatedAmountPaise: paise,
        });
        totalPaise += paise;
      }
    }
    return { rows, totalPaise };
  }, [openObligations, allocMap]);

  const submitMutation = useMutation({
    mutationFn: () => {
      if (!groupId || !memberId) throw new Error(t("adminOps.recordPayment.selectBoth"));
      if (computedAllocations.rows.length === 0 || computedAllocations.totalPaise <= 0) {
        throw new Error(t("adminOps.recordPayment.allocateAtLeastOne"));
      }
      for (const item of computedAllocations.rows) {
        const obl = openObligations.find((o) => o.id === item.obligationId);
        if (obl && item.allocatedAmountPaise > obl.outstandingAmountPaise) {
          throw new Error(
            t("adminOps.recordPayment.allocationExceeds", { code: obl.obligationCode, amount: formatPaiseToINR(obl.outstandingAmountPaise) }),
          );
        }
      }
      return paymentsService.create(
        {
          memberId,
          groupId,
          receivedAmountPaise: computedAllocations.totalPaise,
          paymentDate,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
          allocations: computedAllocations.rows.map((r) => ({
            obligationId: r.obligationId,
            allocatedAmountPaise: r.allocatedAmountPaise,
          })),
        },
        idempotencyKey,
      );
    },
    onSuccess: (res) => {
      setConfirmOpen(false);
      setUncertainTimeout(false);
      toast.success(t("adminOps.recordPayment.recorded", { payment: res.payment.paymentCode, receipt: res.receipt.receiptNumber }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
      router.push("/admin/payments");
    },
    onError: (err) => {
      setConfirmOpen(false);
      if (err instanceof NormalizedApiError && (err.isTimeout || err.isNetworkError)) {
        // Keep exact same idempotencyKey and warn admin to verify status before any retry
        setUncertainTimeout(true);
      }
      toast.error(getErrorMessage(err));
    },
  });

  const selectedMember = (membersQuery.data?.data ?? []).find((m) => m.id === memberId);
  const selectedGroup = (groupsQuery.data?.data ?? []).find((g) => g.id === groupId);

  return (
    <AdminShell
      title={t("adminOps.recordPayment.title")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("adminOps.recordPayment.breadcrumbPayments"), href: "/admin/payments" },
        { label: t("adminOps.recordPayment.breadcrumb") },
      ]}
    >
      <div className="max-w-3xl space-y-5">
        {uncertainTimeout && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#DC2626] shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">{t("adminOps.recordPayment.uncertainTitle")}</p>
              <p>
                {t("adminOps.recordPayment.uncertainBody", { key: idempotencyKey })}
              </p>
            </div>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("adminOps.recordPayment.step1")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="rec-group" required>
                {t("adminOps.recordPayment.groupLabel")}
              </Label>
              <Select
                id="rec-group"
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setAllocMap({});
                  setIdempotencyKey(generateIdempotencyKey("pay"));
                }}
              >
                <option value="">{t("adminOps.recordPayment.selectGroup")}</option>
                {(groupsQuery.data?.data ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.groupCode} — {g.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="rec-member" required>
                {t("common.member")}
              </Label>
              <Select
                id="rec-member"
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value);
                  setAllocMap({});
                  setIdempotencyKey(generateIdempotencyKey("pay"));
                }}
              >
                <option value="">{t("adminOps.recordPayment.selectMember")}</option>
                {(membersQuery.data?.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.memberCode})
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {groupId && memberId && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminOps.recordPayment.step2")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {obligationsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : obligationsQuery.isError ? (
                <ErrorState
                  error={obligationsQuery.error}
                  onRetry={() => void obligationsQuery.refetch()}
                />
              ) : openObligations.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  {t("adminOps.recordPayment.noObligations")}
                </p>
              ) : (
                <div className="space-y-2">
                  {openObligations.map((obl) => (
                    <div
                      key={obl.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">
                          {obl.obligationCode} • M{obl.monthNumber} ({obl.obligationMonth})
                          {obl.enrollment && (
                            <span className="ml-2 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                              {t("adminOps.recordPayment.chitTag", {
                                number: obl.enrollment.enrollmentNumber,
                                code: obl.enrollment.enrollmentCode,
                              })}
                            </span>
                          )}
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          {t("adminOps.recordPayment.dueOn", { date: formatDateDDMMYYYY(obl.dueDate) })} • {t("financial.outstandingAmount")}:{" "}
                          <strong className="text-[#DC2626]">
                            {formatPaiseToINR(obl.outstandingAmountPaise)}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="₹0"
                          className="w-32 h-9 text-right tabular-nums"
                          value={allocMap[obl.id] ?? ""}
                          onChange={(e) =>
                            setAllocMap((prev) => ({ ...prev, [obl.id]: e.target.value }))
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setAllocMap((prev) => ({
                              ...prev,
                              [obl.id]: String(obl.outstandingAmountPaise / 100),
                            }))
                          }
                        >
                          {t("adminOps.recordPayment.fullDue")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("adminOps.recordPayment.step3")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="rec-method" required>
                  {t("adminOps.recordPayment.paymentMethod")}
                </Label>
                <Select
                  id="rec-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as BackendPaymentMethod)}
                >
                  <option value="CASH">{t("methods.CASH")}</option>
                  <option value="UPI">{t("methods.UPI")}</option>
                  <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="rec-date" required>
                  {t("adminOps.recordPayment.paymentDate")}
                </Label>
                <Input
                  id="rec-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rec-ref">{t("adminOps.recordPayment.referenceNumber")}</Label>
                <Input
                  id="rec-ref"
                  placeholder={t("adminOps.recordPayment.refPlaceholder")}
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rec-notes">{t("adminOps.recordPayment.notesOptional")}</Label>
              <Textarea
                id="rec-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-soft)]">
              <div className="text-xs">
                {t("adminOps.recordPayment.totalAllocated")}:{" "}
                <strong className="text-base text-[#166534] tabular-nums">
                  {formatPaiseToINR(computedAllocations.totalPaise)}
                </strong>
              </div>
              <Button
                disabled={computedAllocations.totalPaise <= 0 || submitMutation.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                {submitMutation.isPending ? t("adminOps.recordPayment.posting") : t("adminOps.recordPayment.reviewConfirm")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => submitMutation.mutate()}
        title={t("adminOps.recordPayment.confirmTitle")}
        description={t("adminOps.recordPayment.confirmDescription")}
        details={[
          { label: t("common.member"), value: selectedMember ? `${selectedMember.name} (${selectedMember.memberCode})` : memberId },
          { label: t("common.group"), value: selectedGroup ? `${selectedGroup.groupCode} — ${selectedGroup.name}` : groupId },
          { label: t("adminOps.recordPayment.obligationsCovered"), value: computedAllocations.rows.map((r) => r.code).join(", ") },
          { label: t("adminOps.recordPayment.totalAmount"), value: formatPaiseToINR(computedAllocations.totalPaise) },
          { label: t("adminOps.recordPayment.methodDate"), value: t("adminOps.collections.methodOnDate", { method: t(`methods.${paymentMethod}`), date: formatDateDDMMYYYY(paymentDate) }) },
          { label: t("adminOps.collections.idempotencyKey"), value: idempotencyKey },
        ]}
        confirmLabel={t("adminOps.recordPayment.postVerified")}
        loading={submitMutation.isPending}
      />
    </AdminShell>
  );
}
