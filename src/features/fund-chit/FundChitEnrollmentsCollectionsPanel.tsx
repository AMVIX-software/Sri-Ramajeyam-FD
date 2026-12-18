"use client";

import React, { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "@/lib/toast";
import { Plus, IndianRupee, Ban } from "lucide-react";
import { ConfirmDialog } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
import { buildServerPagination } from "@/lib/table-utils";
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
  SafeFundChitObligation,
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

  const [enrPage, setEnrPage] = useState(1);
  const [enrLimit, setEnrLimit] = useState(20);
  const [oblPage, setOblPage] = useState(1);
  const [oblLimit, setOblLimit] = useState(20);
  const [penPage, setPenPage] = useState(1);
  const [penLimit, setPenLimit] = useState(20);

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.enrollments({ termId, page: enrPage, limit: enrLimit }),
    queryFn: () => fundChitService.listEnrollments({ termId, page: enrPage, limit: enrLimit }),
    enabled: Boolean(termId),
    placeholderData: keepPreviousData,
  });

  const obligationsQuery = useQuery({
    queryKey: queryKeys.fundChit.obligations({ termId, page: oblPage, limit: oblLimit }),
    queryFn: () => fundChitService.listObligations({ termId, page: oblPage, limit: oblLimit }),
    enabled: Boolean(termId),
    placeholderData: keepPreviousData,
  });

  const penaltiesQuery = useQuery({
    queryKey: queryKeys.fundChit.penalties({ termId, page: penPage, limit: penLimit }),
    queryFn: () => fundChitService.listPenalties({ termId, page: penPage, limit: penLimit }),
    enabled: Boolean(termId),
    placeholderData: keepPreviousData,
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100, status: "ACTIVE" }),
    queryFn: () => membersService.list({ limit: 100, status: "ACTIVE" }),
    enabled: enrollOpen || (enrollmentsQuery.data?.data?.length ?? 0) > 0,
  });

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of membersQuery.data?.data ?? []) {
      map.set(m.id, `${m.name} (${m.memberCode})`);
    }
    return map;
  }, [membersQuery.data]);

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

  const enrollmentColumns = useMemo<ColumnDef<SafeFundChitEnrollment, unknown>[]>(
    () => [
      {
        accessorKey: "enrollmentCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colEnrollmentMember")}
          />
        ),
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div>
              <span className="font-mono font-semibold text-[#166534]">{e.enrollmentCode}</span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                {memberNameMap.get(e.memberId) ?? e.memberId} •{" "}
                {t("fundChitAdmin.enrollments.joinCycle", { cycle: e.joiningCycleNumber })}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "savingsAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colFixedSavings")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatPaiseToINR(row.original.savingsAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "totalScheduledSavingsPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colTotalScheduled")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPaiseToINR(row.original.totalScheduledSavingsPaise)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => (
          <span className="block text-right">
            {t("fundChitAdmin.enrollments.colCollectSavings")}
          </span>
        ),
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div className="text-right">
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
            </div>
          );
        },
      },
    ],
    [memberNameMap, t],
  );

  const obligationColumns = useMemo<ColumnDef<SafeFundChitObligation, unknown>[]>(
    () => [
      {
        accessorKey: "obligationCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("fundChitAdmin.enrollments.colCodeCycle")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono">
            {row.original.obligationCode} (C{row.original.cycleNumber})
          </span>
        ),
      },
      {
        accessorKey: "collectionDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colCollectionDate")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.collectionDate)}</span>
        ),
      },
      {
        accessorKey: "effectivePaymentDeadline",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colEffectiveDeadline")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatDateDDMMYYYY(row.original.effectivePaymentDeadline)}
          </span>
        ),
      },
      {
        accessorKey: "paidAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colPaidScheduled")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPaiseToINR(row.original.paidAmountPaise)} /{" "}
            {formatPaiseToINR(row.original.scheduledAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "paymentStatus",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.isOverdue ? "OVERDUE" : row.original.paymentStatus}
          />
        ),
      },
    ],
    [t],
  );

  const penaltyColumns = useMemo<ColumnDef<SafeFundChitPenalty, unknown>[]>(
    () => [
      {
        accessorKey: "penaltyCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colPenaltySource")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-mono">
            {row.original.penaltyCode} ({row.original.sourceType})
          </span>
        ),
      },
      {
        accessorKey: "assessmentCycleNumber",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("fundChitAdmin.enrollments.colCycle")} />
        ),
        cell: ({ row }) => (
          <span>
            {t("fundChitAdmin.enrollments.cycleN", {
              cycle: row.original.assessmentCycleNumber,
            })}
          </span>
        ),
      },
      {
        accessorKey: "assessedPenaltyAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("fundChitAdmin.enrollments.colAssessed")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPaiseToINR(row.original.assessedPenaltyAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "outstandingPenaltyAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.enrollments.colOutstanding")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-bold tabular-nums text-[#DC2626]">
            {formatPaiseToINR(row.original.outstandingPenaltyAmountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => (
          <span className="block text-right">{t("fundChitAdmin.enrollments.colAction")}</span>
        ),
        cell: ({ row }) => {
          const p = row.original;
          if (p.outstandingPenaltyAmountPaise <= 0) return null;
          return (
            <div className="text-right">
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
            </div>
          );
        },
      },
    ],
    [t],
  );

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
          <CardTitle>
            {t("fundChitAdmin.enrollments.termEnrollments", {
              count: enrollmentsQuery.data?.meta?.total ?? enrollments.length,
            })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            columns={enrollmentColumns}
            data={enrollments}
            getRowId={(e) => e.id}
            manualSorting
            pagination={buildServerPagination(
              enrollmentsQuery.data?.meta,
              enrPage,
              enrLimit,
              setEnrPage,
              (nextLimit) => {
                setEnrLimit(nextLimit);
                setEnrPage(1);
              },
            )}
            isLoading={enrollmentsQuery.isLoading}
            isFetching={enrollmentsQuery.isFetching}
            isError={enrollmentsQuery.isError}
            error={enrollmentsQuery.error}
            onRetry={() => void enrollmentsQuery.refetch()}
            emptyTitle={t("fundChitAdmin.enrollments.noEnrollments")}
            mobileCardRender={(e) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#166534]">{e.enrollmentCode}</span>
                    <p className="text-[var(--text-secondary)]">
                      {memberNameMap.get(e.memberId) ?? e.memberId} •{" "}
                      {t("fundChitAdmin.enrollments.joinCycle", { cycle: e.joiningCycleNumber })}
                    </p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
                  <span className="font-semibold tabular-nums">
                    {formatPaiseToINR(e.savingsAmountPaise)}
                  </span>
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
                </div>
              </div>
            )}
          />
        </CardContent>
      </Card>

      {/* Savings Obligations with Payment Deadlines */}
      <Card>
        <CardHeader>
          <CardTitle>
            {t("fundChitAdmin.enrollments.obligationsTitle", {
              count: obligationsQuery.data?.meta?.total ?? obligations.length,
            })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            columns={obligationColumns}
            data={obligations}
            getRowId={(o) => o.id}
            manualSorting
            pagination={buildServerPagination(
              obligationsQuery.data?.meta,
              oblPage,
              oblLimit,
              setOblPage,
              (nextLimit) => {
                setOblLimit(nextLimit);
                setOblPage(1);
              },
            )}
            isLoading={obligationsQuery.isLoading}
            isFetching={obligationsQuery.isFetching}
            isError={obligationsQuery.isError}
            error={obligationsQuery.error}
            onRetry={() => void obligationsQuery.refetch()}
            emptyTitle={t("fundChitAdmin.enrollments.noObligations")}
          />
        </CardContent>
      </Card>

      {/* Penalties */}
      {(penalties.length > 0 || (penaltiesQuery.data?.meta?.total ?? 0) > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>
              {t("fundChitAdmin.enrollments.penaltiesTitle", {
                count: penaltiesQuery.data?.meta?.total ?? penalties.length,
              })}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              columns={penaltyColumns}
              data={penalties}
              getRowId={(p) => p.id}
              manualSorting
              pagination={buildServerPagination(
                penaltiesQuery.data?.meta,
                penPage,
                penLimit,
                setPenPage,
                (nextLimit) => {
                  setPenLimit(nextLimit);
                  setPenPage(1);
                },
              )}
              isLoading={penaltiesQuery.isLoading}
              isFetching={penaltiesQuery.isFetching}
              isError={penaltiesQuery.isError}
              error={penaltiesQuery.error}
              onRetry={() => void penaltiesQuery.refetch()}
            />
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
