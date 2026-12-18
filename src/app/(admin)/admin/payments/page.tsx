"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { Plus, RotateCcw, Eye, History } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableRowActions,
  DataTableToolbar,
} from "@/components/tables";
import { Button, Card, CardContent, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { paymentsService } from "@/services/collections.service";
import { groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR, generateIdempotencyKey } from "@/lib/format";
import { buildServerPagination } from "@/lib/table-utils";
import type { BackendPaymentMethod, BackendPaymentStatus, SafePayment } from "@/types/backend";

export default function AdminPaymentsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState<string>("");
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [detailPaymentId, setDetailPaymentId] = useState<string | null>(null);
  const [reversing, setReversing] = useState<SafePayment | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseIdempotencyKey, setReverseIdempotencyKey] = useState("");

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      status: statusFilter !== "ALL" ? (statusFilter as BackendPaymentStatus) : undefined,
      paymentMethod: methodFilter !== "ALL" ? (methodFilter as BackendPaymentMethod) : undefined,
      search: debouncedSearch || undefined,
    }),
    [page, limit, groupFilter, statusFilter, methodFilter, debouncedSearch],
  );

  const paymentsQuery = useQuery({
    queryKey: queryKeys.payments.list(queryParams),
    queryFn: ({ signal }) => paymentsService.list(queryParams, signal),
    placeholderData: keepPreviousData,
  });

  const detailQuery = useQuery({
    queryKey: queryKeys.payments.detail(detailPaymentId ?? ""),
    queryFn: () => paymentsService.getById(detailPaymentId!),
    enabled: Boolean(detailPaymentId),
  });

  const reverseMutation = useMutation({
    mutationFn: () => {
      if (!reversing) throw new Error(t("adminOps.payments.noPayment"));
      if (reverseReason.trim().length < 3) {
        throw new Error(t("adminOps.payments.reasonRequired"));
      }
      return paymentsService.reverse(reversing.id, reverseReason.trim(), reverseIdempotencyKey);
    },
    onSuccess: (res) => {
      toast.success(t("adminOps.payments.reversed", { code: res.payment.paymentCode }));
      setReversing(null);
      setReverseReason("");
      setReverseIdempotencyKey("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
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

  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    groupFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    methodFilter !== "ALL";

  const resetFilters = () => {
    setSearchInput("");
    setGroupFilter("ALL");
    setStatusFilter("ALL");
    setMethodFilter("ALL");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<SafePayment, unknown>[]>(
    () => [
      {
        accessorKey: "paymentCode",
        enableSorting: false,
        meta: { label: t("adminOps.payments.paymentCode") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.payments.paymentCode")} />
        ),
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
        enableSorting: false,
        meta: { label: t("common.group") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.group")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs">{groupMap.get(row.original.groupId) ?? row.original.groupId}</span>
        ),
      },
      {
        accessorKey: "receivedAmountPaise",
        enableSorting: false,
        meta: { label: t("common.amount") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.amount")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums font-bold">
            {formatPaiseToINR(row.original.receivedAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        enableSorting: false,
        meta: { label: t("common.method") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.method")} />
        ),
        cell: ({ row }) => (
          <div>
            <span className="text-xs">{t(`methods.${row.original.paymentMethod}`)}</span>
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
        enableSorting: false,
        meta: { label: t("common.status") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) => (
          <DataTableRowActions
            primary={
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setDetailPaymentId(row.original.id)}>
                  <Eye className="h-3.5 w-3.5" /> {t("common.details")}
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
                    <RotateCcw className="h-3.5 w-3.5" /> {t("pages.reverse")}
                  </Button>
                )}
              </div>
            }
          />
        ),
      },
    ],
    [groupMap, t],
  );

  return (
    <AdminShell
      title={t("nav.paymentHistory")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.paymentHistory") },
      ]}
    >
      <div className="space-y-4">
        <Card>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              data={payments}
              getRowId={(p) => p.id}
              manualSorting
              pagination={buildServerPagination(
                meta,
                page,
                limit,
                setPage,
                (nextLimit) => {
                  setLimit(nextLimit);
                  setPage(1);
                },
                [10, 20, 50],
              )}
              isLoading={paymentsQuery.isLoading}
              isFetching={paymentsQuery.isFetching}
              isError={paymentsQuery.isError}
              error={paymentsQuery.error}
              onRetry={() => void paymentsQuery.refetch()}
              emptyIcon={History}
              emptyTitle={t("adminOps.payments.emptyTitle")}
              emptyDescription={t("adminOps.payments.emptyDescription")}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={resetFilters}
              renderToolbar={(table) => (
                <div className="px-4 pt-4">
                  <DataTableToolbar
                    table={table}
                    searchValue={searchInput}
                    onSearchChange={(val) => {
                      setSearchInput(val);
                      setPage(1);
                    }}
                    searchPlaceholder={t("adminOps.payments.searchPlaceholder")}
                    showColumnVisibility
                    hasActiveFilters={hasActiveFilters}
                    onResetFilters={resetFilters}
                    filters={
                      <>
                        <Select
                          value={groupFilter}
                          aria-label={t("adminOps.payments.allGroups")}
                          onChange={(e) => {
                            setGroupFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-48"
                        >
                          <option value="ALL">{t("adminOps.payments.allGroups")}</option>
                          {(groupsQuery.data?.data ?? []).map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.groupCode} — {g.name}
                            </option>
                          ))}
                        </Select>
                        <Select
                          value={statusFilter}
                          aria-label={t("adminOps.payments.allStatuses")}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-40"
                        >
                          <option value="ALL">{t("adminOps.payments.allStatuses")}</option>
                          <option value="CONFIRMED">{t("status.CONFIRMED")}</option>
                          <option value="REVERSED">{t("status.REVERSED")}</option>
                        </Select>
                        <Select
                          value={methodFilter}
                          aria-label={t("adminOps.payments.allMethods")}
                          onChange={(e) => {
                            setMethodFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-36"
                        >
                          <option value="ALL">{t("adminOps.payments.allMethods")}</option>
                          <option value="CASH">{t("methods.CASH")}</option>
                          <option value="UPI">{t("methods.UPI")}</option>
                          <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
                        </Select>
                      </>
                    }
                    actions={
                      <Link href="/admin/payments/record">
                        <Button size="sm">
                          <Plus className="h-4 w-4" /> {t("adminOps.payments.recordPayment")}
                        </Button>
                      </Link>
                    }
                  />
                </div>
              )}
              mobileCardRender={(p) => (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold">{p.paymentCode}</span>
                      <p className="text-[var(--text-secondary)]">
                        {groupMap.get(p.groupId) ?? p.groupId}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {formatDateDDMMYYYY(p.paymentDate)} • {t(`methods.${p.paymentMethod}`)}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-bold tabular-nums text-sm">
                        {formatPaiseToINR(p.receivedAmountPaise)}
                      </p>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
                    <Button size="sm" variant="outline" onClick={() => setDetailPaymentId(p.id)}>
                      <Eye className="h-3.5 w-3.5" /> {t("common.details")}
                    </Button>
                    {p.status === "CONFIRMED" && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setReversing(p);
                          setReverseReason("");
                          setReverseIdempotencyKey(generateIdempotencyKey("rev"));
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> {t("pages.reverse")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>

      {/* Allocation Detail Modal */}
      <Modal
        open={Boolean(detailPaymentId)}
        onClose={() => setDetailPaymentId(null)}
        title={t("adminOps.payments.modalTitle")}
      >
        {detailQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : detailQuery.isError ? (
          <ErrorState error={detailQuery.error} />
        ) : detailQuery.data ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1">
              <p>
                {t("adminOps.payments.code")}: <strong className="font-mono">{detailQuery.data.paymentCode}</strong> •{" "}
                <StatusBadge status={detailQuery.data.status} />
              </p>
              <p>
                {t("common.amount")}: <strong>{formatPaiseToINR(detailQuery.data.receivedAmountPaise)}</strong> •{" "}
                {t(`methods.${detailQuery.data.paymentMethod}`)} ({formatDateDDMMYYYY(detailQuery.data.paymentDate)})
              </p>
              {detailQuery.data.reversalReason && (
                <p className="text-[#DC2626]">{t("adminOps.payments.reversalReason")}: {detailQuery.data.reversalReason}</p>
              )}
            </div>
            <p className="font-semibold">{t("adminOps.payments.allocations", { count: detailQuery.data.allocations.length })}</p>
            <div className="divide-y divide-[var(--border-soft)] rounded-xl border border-[var(--border-soft)]">
              {detailQuery.data.allocations.map((a) => (
                <div key={a.id} className="px-3 py-2 flex justify-between">
                  <span className="font-mono">{a.obligationId}</span>
                  <span className="font-bold tabular-nums">
                    {formatPaiseToINR(a.allocatedAmountPaise)}
                    {a.isReversed ? ` (${t("status.REVERSED")})` : ""}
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
        title={t("adminOps.payments.reverseTitle")}
        description={t("adminOps.payments.reverseDescription")}
        details={
          reversing
            ? [
                { label: t("adminOps.payments.paymentCode"), value: reversing.paymentCode },
                { label: t("common.amount"), value: formatPaiseToINR(reversing.receivedAmountPaise) },
                { label: t("adminOps.payments.idempotencyKey"), value: reverseIdempotencyKey },
              ]
            : undefined
        }
        confirmVariant="danger"
        confirmLabel={t("adminOps.payments.postReversal")}
        loading={reverseMutation.isPending}
      >
        <div>
          <Label htmlFor="rev-reason" required>
            {t("adminOps.payments.mandatoryReason")}
          </Label>
          <Input
            id="rev-reason"
            required
            placeholder={t("adminOps.payments.reasonPlaceholder")}
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </AdminShell>
  );
}
