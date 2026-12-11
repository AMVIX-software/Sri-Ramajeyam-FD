"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, RotateCcw, Eye, History } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable } from "@/components/tables/DataTable";
import { Button, Card, CardContent, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { paymentsService } from "@/services/collections.service";
import { groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR, generateIdempotencyKey } from "@/lib/format";
import type { BackendPaymentMethod, BackendPaymentStatus, SafePayment } from "@/types/backend";

export default function AdminPaymentsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState(1);

  const [detailPaymentId, setDetailPaymentId] = useState<string | null>(null);
  const [reversing, setReversing] = useState<SafePayment | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseIdempotencyKey, setReverseIdempotencyKey] = useState("");

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const queryParams = {
    page,
    limit: 20,
    groupId: groupFilter !== "ALL" ? groupFilter : undefined,
    status: statusFilter !== "ALL" ? (statusFilter as BackendPaymentStatus) : undefined,
    paymentMethod: methodFilter !== "ALL" ? (methodFilter as BackendPaymentMethod) : undefined,
    search: search.trim() || undefined,
  };

  const paymentsQuery = useQuery({
    queryKey: queryKeys.payments.list(queryParams),
    queryFn: () => paymentsService.list(queryParams),
  });

  const detailQuery = useQuery({
    queryKey: queryKeys.payments.detail(detailPaymentId ?? ""),
    queryFn: () => paymentsService.getById(detailPaymentId!),
    enabled: Boolean(detailPaymentId),
  });

  const reverseMutation = useMutation({
    mutationFn: () => {
      if (!reversing) throw new Error("No payment selected");
      if (reverseReason.trim().length < 3) {
        throw new Error("Reversal reason (minimum 3 characters) is mandatory.");
      }
      return paymentsService.reverse(reversing.id, reverseReason.trim(), reverseIdempotencyKey);
    },
    onSuccess: (res) => {
      toast.success(`Payment ${res.payment.paymentCode} reversed and ledger offset posted.`);
      setReversing(null);
      setReverseReason("");
      setReverseIdempotencyKey("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const groupMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of groupsQuery.data?.data ?? []) {
      m.set(g.id, `${g.groupCode} — ${g.name}`);
    }
    return m;
  }, [groupsQuery.data]);

  const columns = useMemo<ColumnDef<SafePayment, unknown>[]>(
    () => [
      {
        accessorKey: "paymentCode",
        header: () => "Payment Code",
        cell: ({ row }) => (
          <div>
            <span className="font-mono font-semibold text-xs block">{row.original.paymentCode}</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {formatDateDDMMYYYY(row.original.paymentDate)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "groupId",
        header: () => t("common.group"),
        cell: ({ row }) => (
          <span className="text-xs">{groupMap.get(row.original.groupId) ?? row.original.groupId}</span>
        ),
      },
      {
        accessorKey: "receivedAmountPaise",
        header: () => t("common.amount"),
        cell: ({ row }) => (
          <span className="tabular-nums font-bold">
            {formatPaiseToINR(row.original.receivedAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        header: () => t("common.method"),
        cell: ({ row }) => (
          <div>
            <span className="text-xs">{row.original.paymentMethod}</span>
            {row.original.referenceNumber && (
              <span className="block text-[10px] font-mono text-[var(--text-secondary)]">
                {row.original.referenceNumber}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: () => t("common.status"),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: () => t("common.actions"),
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Button size="sm" variant="outline" onClick={() => setDetailPaymentId(row.original.id)}>
              <Eye className="h-3.5 w-3.5" /> Details
            </Button>
            {row.original.status === "CONFIRMED" && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setReversing(row.original);
                  setReverseReason("");
                  setReverseIdempotencyKey(generateIdempotencyKey("rev"));
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reverse
              </Button>
            )}
          </div>
        ),
      },
    ],
    [groupMap, t],
  );

  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;

  return (
    <AdminShell
      title={t("nav.paymentHistory")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.paymentHistory") },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code / reference..."
              className="w-48"
            />
            <Select
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setPage(1);
              }}
              className="w-48"
            >
              <option value="ALL">All Groups</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-40"
            >
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="REVERSED">REVERSED</option>
            </Select>
            <Select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              className="w-36"
            >
              <option value="ALL">All Methods</option>
              <option value="CASH">CASH</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">BANK TRANSFER</option>
            </Select>
          </div>
          <Link href="/admin/payments/record">
            <Button>
              <Plus className="h-4 w-4" /> Record Payment
            </Button>
          </Link>
        </div>

        {paymentsQuery.isError ? (
          <ErrorState error={paymentsQuery.error} onRetry={() => void paymentsQuery.refetch()} />
        ) : paymentsQuery.isLoading ? (
          <LoadingState rows={6} />
        ) : payments.length === 0 ? (
          <EmptyState
            title="No payments found"
            description="No payment transactions match your filters."
            icon={History}
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <DataTable columns={columns} data={payments} />
            </CardContent>
          </Card>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </Button>
            <span>
              Page {meta.page} / {meta.totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      {/* Allocation Detail Modal */}
      <Modal
        open={Boolean(detailPaymentId)}
        onClose={() => setDetailPaymentId(null)}
        title="Payment & Allocation Details"
      >
        {detailQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : detailQuery.isError ? (
          <ErrorState error={detailQuery.error} />
        ) : detailQuery.data ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1">
              <p>
                Code: <strong className="font-mono">{detailQuery.data.paymentCode}</strong> •{" "}
                <StatusBadge status={detailQuery.data.status} />
              </p>
              <p>
                Amount: <strong>{formatPaiseToINR(detailQuery.data.receivedAmountPaise)}</strong> •{" "}
                {detailQuery.data.paymentMethod} ({formatDateDDMMYYYY(detailQuery.data.paymentDate)})
              </p>
              {detailQuery.data.reversalReason && (
                <p className="text-[#DC2626]">Reversal Reason: {detailQuery.data.reversalReason}</p>
              )}
            </div>
            <p className="font-semibold">Obligation Allocations ({detailQuery.data.allocations.length})</p>
            <div className="divide-y divide-[var(--border-soft)] rounded-xl border border-[var(--border-soft)]">
              {detailQuery.data.allocations.map((a) => (
                <div key={a.id} className="px-3 py-2 flex justify-between">
                  <span className="font-mono">{a.obligationId}</span>
                  <span className="font-bold tabular-nums">
                    {formatPaiseToINR(a.allocatedAmountPaise)}
                    {a.isReversed ? " (REVERSED)" : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Reverse Payment Confirm */}
      <ConfirmDialog
        open={Boolean(reversing)}
        onClose={() => setReversing(null)}
        onConfirm={() => reverseMutation.mutate()}
        title="Reverse Verified Payment"
        description="Reversing creates a contra-entry in the ledger, restores member obligation dues, and marks the associated receipt REVERSED. Original payment records are preserved immutably."
        details={
          reversing
            ? [
                { label: "Payment Code", value: reversing.paymentCode },
                { label: "Amount", value: formatPaiseToINR(reversing.receivedAmountPaise) },
                { label: "Idempotency Key", value: reverseIdempotencyKey },
              ]
            : undefined
        }
        confirmVariant="danger"
        confirmLabel="Post Reversal"
        loading={reverseMutation.isPending}
      >
        <div>
          <Label htmlFor="rev-reason" required>
            Mandatory Reversal Reason
          </Label>
          <Input
            id="rev-reason"
            required
            placeholder="e.g. Cheque bounced / Duplicate entry"
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </AdminShell>
  );
}
