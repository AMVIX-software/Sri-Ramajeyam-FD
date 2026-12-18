"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { Plus, IndianRupee, CalendarCheck2 } from "lucide-react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader, DataTableToolbar } from "@/components/tables";
import { Button, Card, CardContent, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { collectionsService, obligationsService, paymentsService } from "@/services/collections.service";
import { groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import { buildServerPagination, resolveServerSort } from "@/lib/table-utils";
import type {
  BackendPaymentMethod,
  CollectionItemView,
  ObligationPaymentStatus,
} from "@/types/backend";

const COLLECTION_SORT_FIELDS = ["dueDate", "monthNumber", "totalDuePaise", "obligationMonth"] as const;

export default function AdminCollectionsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [selectedGroupId, setSelectedGroupId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [overdueOnly, setOverdueOnly] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>("");
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const [sorting, setSorting] = useState<SortingState>([{ id: "dueDate", desc: false }]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [payingObligation, setPayingObligation] = useState<CollectionItemView | null>(null);
  const [amountRupees, setAmountRupees] = useState<string>("");
  const [method, setMethod] = useState<BackendPaymentMethod>("UPI");
  const [paymentDate, setPaymentDate] = useState<string>(getTodayIstDate());
  const [referenceNumber, setReferenceNumber] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>("");

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const { sortBy, sortOrder } = resolveServerSort(
    sorting,
    COLLECTION_SORT_FIELDS,
    "dueDate",
    "asc",
  );

  const collectionParams = useMemo(
    () => ({
      page,
      limit,
      groupId: selectedGroupId !== "ALL" ? selectedGroupId : undefined,
      paymentStatus: statusFilter !== "ALL" ? (statusFilter as ObligationPaymentStatus) : undefined,
      isOverdue: overdueOnly ? true : undefined,
      search: debouncedSearch || undefined,
      sortBy,
      sortOrder,
    }),
    [page, limit, selectedGroupId, statusFilter, overdueOnly, debouncedSearch, sortBy, sortOrder],
  );

  const collectionsQuery = useQuery({
    queryKey: queryKeys.collections.list(collectionParams),
    queryFn: ({ signal }) => collectionsService.list(collectionParams, signal),
    placeholderData: keepPreviousData,
  });

  const summaryQuery = useQuery({
    queryKey: queryKeys.collections.summary({
      groupId: selectedGroupId !== "ALL" ? selectedGroupId : undefined,
    }),
    queryFn: () =>
      collectionsService.getSummary({
        groupId: selectedGroupId !== "ALL" ? selectedGroupId : undefined,
      }),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      obligationsService.generate(selectedGroupId !== "ALL" ? { groupId: selectedGroupId } : {}),
    onSuccess: (res) => {
      toast.success(
        t("adminOps.collections.catchUpChecked", {
          created: res.createdCount,
          existing: res.skippedExistingCount,
        }),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const payMutation = useMutation({
    mutationFn: () => {
      if (!payingObligation) throw new Error(t("adminOps.collections.noObligation"));
      const amountPaise = rupeesToPaise(amountRupees);
      if (!amountPaise || amountPaise <= 0) {
        throw new Error(t("adminOps.collections.invalidAmount"));
      }
      if (amountPaise > payingObligation.outstandingAmountPaise) {
        throw new Error(t("adminOps.collections.exceedsOutstanding"));
      }
      return paymentsService.create(
        {
          memberId: payingObligation.memberId,
          groupId: payingObligation.groupId,
          receivedAmountPaise: amountPaise,
          paymentDate,
          paymentMethod: method,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
          allocations: [{ obligationId: payingObligation.id, allocatedAmountPaise: amountPaise }],
        },
        idempotencyKey,
      );
    },
    onSuccess: (result) => {
      toast.success(
        t("adminOps.collections.paymentRecorded", {
          payment: result.payment.paymentCode,
          receipt: result.receipt.receiptNumber,
        }),
      );
      setConfirmOpen(false);
      setPayingObligation(null);
      setIdempotencyKey("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
    },
    onError: (err) => {
      setConfirmOpen(false);
      toast.error(getErrorMessage(err, t("adminOps.collections.paymentFailed")));
    },
  });

  const openPayModal = (obl: CollectionItemView) => {
    setPayingObligation(obl);
    setAmountRupees(String(obl.outstandingAmountPaise / 100));
    setMethod("UPI");
    setPaymentDate(getTodayIstDate());
    setReferenceNumber("");
    setNotes("");
    // One stable idempotency key per intended financial operation; reused if retried after uncertain error
    setIdempotencyKey(generateIdempotencyKey("pay"));
  };

  const items = collectionsQuery.data?.data ?? [];
  const meta = collectionsQuery.data?.meta;
  const summary = summaryQuery.data;
  const groups = groupsQuery.data?.data ?? [];
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    selectedGroupId !== "ALL" ||
    statusFilter !== "ALL" ||
    overdueOnly;

  const resetFilters = () => {
    setSearchInput("");
    setSelectedGroupId("ALL");
    setStatusFilter("ALL");
    setOverdueOnly(false);
    setPage(1);
  };

  const columns = useMemo<ColumnDef<CollectionItemView, unknown>[]>(
    () => [
      {
        id: "member",
        enableSorting: false,
        accessorFn: (o) => o.member?.name ?? o.memberId,
        meta: { label: t("common.member") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.member")} />
        ),
        cell: ({ row }) => (
          <div>
            <span className="font-semibold block">
              {row.original.member?.name ?? row.original.memberId}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {row.original.member?.memberCode} • {row.original.group?.groupCode} •{" "}
              {row.original.enrollment?.enrollmentCode}
            </span>
          </div>
        ),
      },
      {
        id: "monthNumber",
        accessorKey: "monthNumber",
        enableSorting: true,
        meta: { label: t("common.month") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.month")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            M{row.original.monthNumber} ({row.original.obligationMonth})
          </span>
        ),
      },
      {
        id: "dueDate",
        accessorKey: "dueDate",
        enableSorting: true,
        meta: { label: t("pages.dueDate") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("pages.dueDate")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums text-xs">{formatDateDDMMYYYY(row.original.dueDate)}</span>
        ),
      },
      {
        id: "totalDuePaise",
        accessorKey: "totalDuePaise",
        enableSorting: true,
        meta: { label: t("adminOps.collections.expected") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.collections.expected")} />
        ),
        cell: ({ row }) => (
          <div className="tabular-nums">
            <span className="font-semibold">{formatPaiseToINR(row.original.totalDuePaise)}</span>
            {row.original.additionalContributionPaise > 0 && (
              <span className="block text-[10px] text-[#D97706]">
                {t("adminOps.collections.postPayoutExtra", {
                  amount: formatPaiseToINR(row.original.additionalContributionPaise),
                })}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "paidAmountPaise",
        enableSorting: false,
        meta: { label: t("financial.amountPaid") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("financial.amountPaid")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums text-[#166534] font-medium">
            {formatPaiseToINR(row.original.paidAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "outstandingAmountPaise",
        enableSorting: false,
        meta: { label: t("financial.outstandingAmount") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("financial.outstandingAmount")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums font-bold text-[#DC2626]">
            {formatPaiseToINR(row.original.outstandingAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "paymentStatus",
        enableSorting: false,
        meta: { label: t("common.status") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.isOverdue ? "OVERDUE" : row.original.paymentStatus}
          />
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) =>
          row.original.outstandingAmountPaise > 0 ? (
            <div className="text-right">
              <Button size="sm" onClick={() => openPayModal(row.original)}>
                <IndianRupee className="h-3.5 w-3.5" /> {t("adminOps.collections.record")}
              </Button>
            </div>
          ) : (
            <span className="block text-right text-xs text-[var(--text-secondary)]">
              {t("status.SETTLED")}
            </span>
          ),
      },
    ],
    [t],
  );

  return (
    <AdminShell
      title={t("nav.collections")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.collections") },
      ]}
    >
      <div className="space-y-5">
        {/* Summary Strip */}
        {summary && (
          <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-4">
            <Card>
              <CardContent className="py-3.5">
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminOps.collections.applicableInstallments", {
                    month: summary.referenceMonthIst,
                  })}
                </span>
                <span className="text-lg font-bold tabular-nums">
                  {formatPaiseToINR(summary.totalApplicableInstallmentPaise)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3.5">
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminOps.collections.allocated")}
                </span>
                <span className="text-lg font-bold tabular-nums text-[#166534]">
                  {formatPaiseToINR(summary.totalAllocatedToObligationsPaise)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3.5">
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminOps.collections.totalOutstanding")}
                </span>
                <span className="text-lg font-bold tabular-nums text-[#D97706]">
                  {formatPaiseToINR(summary.totalOutstandingPaise)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3.5">
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminOps.collections.totalOverdue")}
                </span>
                <span className="text-lg font-bold tabular-nums text-[#DC2626]">
                  {formatPaiseToINR(summary.totalOverduePaise)}
                </span>
              </CardContent>
            </Card>
          </div>
        )}

        <Card>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              data={items}
              getRowId={(o) => o.id}
              manualSorting
              sorting={sorting}
              onSortingChange={(updater) => {
                setSorting(updater);
                setPage(1);
              }}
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
              isLoading={collectionsQuery.isLoading}
              isFetching={collectionsQuery.isFetching}
              isError={collectionsQuery.isError}
              error={collectionsQuery.error}
              onRetry={() => void collectionsQuery.refetch()}
              emptyIcon={CalendarCheck2}
              emptyTitle={t("adminOps.collections.emptyTitle")}
              emptyDescription={t("adminOps.collections.emptyDescription")}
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
                    searchPlaceholder={t("adminOps.collections.searchPlaceholder")}
                    showColumnVisibility
                    hasActiveFilters={hasActiveFilters}
                    onResetFilters={resetFilters}
                    filters={
                      <>
                        <Select
                          value={selectedGroupId}
                          aria-label={t("adminOps.collections.allGroups")}
                          onChange={(e) => {
                            setSelectedGroupId(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-52"
                        >
                          <option value="ALL">{t("adminOps.collections.allGroups")}</option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.groupCode} — {g.name}
                            </option>
                          ))}
                        </Select>

                        <Select
                          value={statusFilter}
                          aria-label={t("adminOps.collections.allStatuses")}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-40"
                        >
                          <option value="ALL">{t("adminOps.collections.allStatuses")}</option>
                          <option value="UNPAID">{t("adminOps.collections.unpaid")}</option>
                          <option value="PARTIALLY_PAID">{t("status.PARTIALLY_PAID")}</option>
                          <option value="PAID">{t("status.PAID")}</option>
                        </Select>

                        <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer px-1">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#166534]"
                            checked={overdueOnly}
                            onChange={(e) => {
                              setOverdueOnly(e.target.checked);
                              setPage(1);
                            }}
                          />
                          <span>{t("adminOps.collections.overdueOnly")}</span>
                        </label>
                      </>
                    }
                    actions={
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={generateMutation.isPending}
                          onClick={() => generateMutation.mutate()}
                        >
                          {t("adminOps.collections.generateCatchUp")}
                        </Button>
                        <Link href="/admin/payments/record">
                          <Button size="sm">
                            <Plus className="h-4 w-4" /> {t("adminOps.collections.multiPayment")}
                          </Button>
                        </Link>
                      </>
                    }
                  />
                </div>
              )}
              mobileCardRender={(o) => (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">
                        {o.member?.name ?? o.memberId}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {o.member?.memberCode} • {o.group?.groupCode} • {o.enrollment?.enrollmentCode}
                      </p>
                      <p className="text-[var(--text-secondary)] mt-0.5 tabular-nums">
                        M{o.monthNumber} ({o.obligationMonth}) • {formatDateDDMMYYYY(o.dueDate)}
                      </p>
                    </div>
                    <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
                    <div className="tabular-nums">
                      <span className="text-[var(--text-secondary)]">
                        {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                      </span>
                      {o.outstandingAmountPaise > 0 && (
                        <span className="ml-2 font-bold text-[#DC2626]">
                          ({formatPaiseToINR(o.outstandingAmountPaise)})
                        </span>
                      )}
                    </div>
                    {o.outstandingAmountPaise > 0 ? (
                      <Button size="sm" onClick={() => openPayModal(o)}>
                        <IndianRupee className="h-3.5 w-3.5" /> {t("adminOps.collections.record")}
                      </Button>
                    ) : (
                      <span className="text-[var(--text-secondary)]">{t("status.SETTLED")}</span>
                    )}
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>

      {/* Quick Payment Entry Modal */}
      <Modal
        open={Boolean(payingObligation) && !confirmOpen}
        onClose={() => setPayingObligation(null)}
        title={t("adminOps.collections.modalTitle")}
        description={
          payingObligation
            ? `${payingObligation.member?.name ?? ""} • ${payingObligation.obligationCode} (${t("adminOps.collections.remaining", { amount: formatPaiseToINR(payingObligation.outstandingAmountPaise) })})`
            : undefined
        }
      >
        {payingObligation && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmOpen(true);
            }}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="col-amt" required>
                  {t("adminOps.collections.receivedAmount")}
                </Label>
                <Input
                  id="col-amt"
                  type="number"
                  step="0.01"
                  required
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="col-method" required>
                  {t("adminOps.collections.paymentMethod")}
                </Label>
                <Select
                  id="col-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as BackendPaymentMethod)}
                >
                  <option value="CASH">{t("methods.CASH")}</option>
                  <option value="UPI">{t("methods.UPI")}</option>
                  <option value="BANK_TRANSFER">{t("methods.BANK_TRANSFER")}</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="col-date" required>
                  {t("adminOps.collections.paymentDate")}
                </Label>
                <Input
                  id="col-date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="col-ref">{t("adminOps.collections.referenceNumber")}</Label>
                <Input
                  id="col-ref"
                  placeholder={t("adminOps.collections.refPlaceholder")}
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="col-notes">{t("common.notes")}</Label>
              <Input id="col-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Button variant="outline" onClick={() => setPayingObligation(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">{t("adminOps.collections.reviewConfirm")}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => payMutation.mutate()}
        title={t("adminOps.collections.confirmTitle")}
        description={t("adminOps.collections.confirmDescription")}
        details={
          payingObligation
            ? [
                {
                  label: t("adminOps.collections.memberObligation"),
                  value: `${payingObligation.member?.name ?? payingObligation.memberId} (${payingObligation.obligationCode})`,
                },
                {
                  label: t("common.group"),
                  value: payingObligation.group?.groupCode ?? payingObligation.groupId,
                },
                {
                  label: t("common.amount"),
                  value: formatPaiseToINR(rupeesToPaise(amountRupees) ?? 0),
                },
                {
                  label: t("adminOps.collections.paymentMethod"),
                  value: t("adminOps.collections.methodOnDate", {
                    method: t(`methods.${method}`),
                    date: formatDateDDMMYYYY(paymentDate),
                  }),
                },
                { label: t("adminOps.collections.idempotencyKey"), value: idempotencyKey },
              ]
            : undefined
        }
        confirmLabel={t("adminOps.collections.postPayment")}
        loading={payMutation.isPending}
      />
    </AdminShell>
  );
}
