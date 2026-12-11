"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { collectionsService, paymentsService } from "@/services/collections.service";
import { groupsService } from "@/services/groups.service";
import { membersService } from "@/services/members.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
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
      if (!groupId || !memberId) throw new Error("Select both a Regular Chit group and member.");
      if (computedAllocations.rows.length === 0 || computedAllocations.totalPaise <= 0) {
        throw new Error("Allocate a positive amount to at least one open obligation.");
      }
      for (const item of computedAllocations.rows) {
        const obl = openObligations.find((o) => o.id === item.obligationId);
        if (obl && item.allocatedAmountPaise > obl.outstandingAmountPaise) {
          throw new Error(
            `Allocation for ${obl.obligationCode} exceeds outstanding ${formatPaiseToINR(obl.outstandingAmountPaise)}.`,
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
      toast.success(`Payment ${res.payment.paymentCode} recorded & Receipt ${res.receipt.receiptNumber} issued.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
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
      title="Record Multi-Obligation Payment"
      breadcrumbs={[
        { label: "Dashboard", href: "/admin/dashboard" },
        { label: "Payments", href: "/admin/payments" },
        { label: "Record Payment" },
      ]}
    >
      <div className="max-w-3xl space-y-5">
        {uncertainTimeout && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#DC2626] shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">Uncertain Network / Timeout Response</p>
              <p>
                Do NOT submit a new transaction with a fresh key until checking{" "}
                <strong>Payment History</strong>. Your current idempotency key (
                <code>{idempotencyKey}</code>) is preserved if you safely retry the identical request.
              </p>
            </div>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>1. Select Group & Member</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="rec-group" required>
                Regular Chit Group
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
                <option value="">-- Select group --</option>
                {(groupsQuery.data?.data ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.groupCode} — {g.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="rec-member" required>
                Member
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
                <option value="">-- Select member --</option>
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
              <CardTitle>2. Allocate Against Open Installment Obligations</CardTitle>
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
                  No unpaid Regular Chit obligations found for this member in the selected group.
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
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          Due {formatDateDDMMYYYY(obl.dueDate)} • Outstanding:{" "}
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
                          Full Due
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
            <CardTitle>3. External Payment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="rec-method" required>
                  Payment Method
                </Label>
                <Select
                  id="rec-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as BackendPaymentMethod)}
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="rec-date" required>
                  Payment Date
                </Label>
                <Input
                  id="rec-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rec-ref">Reference Number</Label>
                <Input
                  id="rec-ref"
                  placeholder="UPI / UTR Ref"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rec-notes">Notes (Optional)</Label>
              <Textarea
                id="rec-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-soft)]">
              <div className="text-xs">
                Total Allocated Payment:{" "}
                <strong className="text-base text-[#166534] tabular-nums">
                  {formatPaiseToINR(computedAllocations.totalPaise)}
                </strong>
              </div>
              <Button
                disabled={computedAllocations.totalPaise <= 0 || submitMutation.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                {submitMutation.isPending ? "Posting..." : "Review & Confirm Payment"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => submitMutation.mutate()}
        title="Confirm Multi-Obligation Payment"
        description="Confirm that cleared funds have already been received externally."
        details={[
          { label: "Member", value: selectedMember ? `${selectedMember.name} (${selectedMember.memberCode})` : memberId },
          { label: "Group", value: selectedGroup ? `${selectedGroup.groupCode} — ${selectedGroup.name}` : groupId },
          { label: "Obligations Covered", value: computedAllocations.rows.map((r) => r.code).join(", ") },
          { label: "Total Amount", value: formatPaiseToINR(computedAllocations.totalPaise) },
          { label: "Method / Date", value: `${paymentMethod} on ${formatDateDDMMYYYY(paymentDate)}` },
          { label: "Idempotency Key", value: idempotencyKey },
        ]}
        confirmLabel="Post Verified Payment"
        loading={submitMutation.isPending}
      />
    </AdminShell>
  );
}
