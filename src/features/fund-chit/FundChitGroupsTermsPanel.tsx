"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "@/lib/toast";
import { Calendar, CheckCircle2, Plus, RefreshCw } from "lucide-react";
import { ConfirmDialog } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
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
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { canActivateFundChitTerm } from "@/lib/group-activation";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  getTodayIstDate,
  rupeesToPaise,
  triggerBlobDownload,
} from "@/lib/format";
import type {
  CollectionSchedule,
  SafeFundChitCycle,
  SafeFundChitGroup,
  SafeFundChitTerm,
} from "@/types/backend";

export function FundChitGroupsTermsPanel({
  groups,
  selectedGroupId,
  onSelectGroup,
  selectedTermId,
  onSelectTerm,
}: {
  groups: SafeFundChitGroup[];
  selectedGroupId: string;
  onSelectGroup: (id: string) => void;
  selectedTermId: string;
  onSelectTerm: (id: string) => void;
}) {
  const { t, hasKey } = useAppPreferences();
  const queryClient = useQueryClient();
  const statusLabel = (s: string) => (hasKey(`status.${s}`) ? t(`status.${s}`) : s);

  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupCode, setGroupCode] = useState("");
  const [groupDesc, setGroupDesc] = useState("");

  const [newTermOpen, setNewTermOpen] = useState(false);
  const [renewModeTerm, setRenewModeTerm] = useState<SafeFundChitTerm | null>(null);
  const [schedule, setSchedule] = useState<CollectionSchedule>("AMAVASAI");
  const [durationCycles, setDurationCycles] = useState("25");
  const [startDate, setStartDate] = useState(getTodayIstDate());
  const [monthlyDay, setMonthlyDay] = useState("5");
  const [interestBps, setInterestBps] = useState("100");
  const [penaltyRupees, setPenaltyRupees] = useState("200");

  const [correctCycle, setCorrectCycle] = useState<SafeFundChitCycle | null>(null);
  const [correctDate, setCorrectDate] = useState("");
  const [correctReason, setCorrectReason] = useState("");

  const [confirmAction, setConfirmAction] = useState<{
    mode: "activate" | "mature" | "close";
    term: SafeFundChitTerm;
  } | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  const termsQuery = useQuery({
    queryKey: queryKeys.fundChit.terms(selectedGroupId),
    queryFn: () => fundChitService.listTerms(selectedGroupId, { limit: 50 }),
    enabled: Boolean(selectedGroupId),
  });

  const calendarQuery = useQuery({
    queryKey: queryKeys.fundChit.calendar(selectedTermId),
    queryFn: () => fundChitService.getCalendar(selectedTermId),
    enabled: Boolean(selectedTermId),
  });

  const fundBalanceQuery = useQuery({
    queryKey: queryKeys.fundChit.termFundBalance(selectedTermId),
    queryFn: () => fundChitService.getTermFundBalance(selectedTermId),
    enabled: Boolean(selectedTermId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  };

  const createGroupMut = useMutation({
    mutationFn: () =>
      fundChitService.createGroup({
        groupName: groupName.trim(),
        groupCode: groupCode.trim() || undefined,
        description: groupDesc.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(t("fundChitAdmin.groupsTerms.groupCreated", { code: created.groupCode }));
      setNewGroupOpen(false);
      setGroupName("");
      setGroupCode("");
      setGroupDesc("");
      onSelectGroup(created.id);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveTermMut = useMutation({
    mutationFn: () => {
      const penaltyPaise = rupeesToPaise(penaltyRupees) ?? 20000;
      const payload = {
        collectionSchedule: schedule,
        durationCycles: Number(durationCycles) || 25,
        startDate,
        monthlyCollectionDay: schedule === "MONTHLY" ? Number(monthlyDay) || 5 : undefined,
        savingsInterestRateBps: Number(interestBps) || 100,
        penaltyAmountPaise: penaltyPaise,
      };
      if (renewModeTerm) {
        return fundChitService.renewTerm(renewModeTerm.id, {
          ...payload,
          renewalNotes: `Renewed from Term #${renewModeTerm.termNumber}`,
        });
      }
      return fundChitService.createTerm(selectedGroupId, payload);
    },
    onSuccess: (term) => {
      toast.success(t("fundChitAdmin.groupsTerms.termSaved", { code: term.termCode }));
      setNewTermOpen(false);
      setRenewModeTerm(null);
      onSelectTerm(term.id);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateCalMut = useMutation({
    mutationFn: (termId: string) => fundChitService.generateCalendar(termId),
    onSuccess: (cycles) => {
      toast.success(t("fundChitAdmin.groupsTerms.calendarGenerated", { count: cycles.length }));
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const correctCycleMut = useMutation({
    mutationFn: () => {
      if (!correctCycle) throw new Error(t("fundChitAdmin.groupsTerms.errNoCycle"));
      return fundChitService.correctCycleDate(correctCycle.id, {
        newCollectionDate: correctDate,
        reason: correctReason.trim(),
        confirmPostedImpact: true,
      });
    },
    onSuccess: () => {
      toast.success(t("fundChitAdmin.groupsTerms.cycleDateUpdated"));
      setCorrectCycle(null);
      setCorrectReason("");
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const lifecycleMut = useMutation({
    mutationFn: () => {
      if (!confirmAction) throw new Error(t("fundChitAdmin.groupsTerms.errNoAction"));
      if (confirmAction.mode === "activate") {
        return fundChitService.activateTerm(confirmAction.term.id);
      }
      if (confirmAction.mode === "mature") {
        return fundChitService.matureTerm(confirmAction.term.id, "Term completed cycles");
      }
      return fundChitService.closeTerm(confirmAction.term.id, "Financial closure verified");
    },
    onSuccess: (updated) => {
      toast.success(
        t("fundChitAdmin.groupsTerms.termStatusChanged", {
          code: updated.termCode,
          status: statusLabel(updated.status),
        }),
      );
      setConfirmAction(null);
      setLifecycleError(null);
      invalidate();
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      setLifecycleError(msg);
      toast.error(msg);
    },
  });

  const exportTermStatement = async () => {
    if (!selectedTermId) return;
    try {
      const file = await reportsService.exportStatement("terms", "pdf", selectedTermId);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("fundChitAdmin.groupsTerms.statementDownloaded"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const calendarColumns = useMemo<ColumnDef<SafeFundChitCycle, unknown>[]>(
    () => [
      {
        accessorKey: "cycleNumber",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("fundChitAdmin.groupsTerms.colCycle")} />
        ),
        cell: ({ row }) => (
          <span className="font-semibold">
            {t("fundChitAdmin.groupsTerms.cycleN", { cycle: row.original.cycleNumber })}
          </span>
        ),
      },
      {
        accessorKey: "collectionDate",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.groupsTerms.colCollectionDateIst")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatDateDDMMYYYY(row.original.collectionDate)}
            {row.original.isManuallyAdjusted && (
              <span className="ml-1.5 text-[10px] text-[#D97706]">
                {t("fundChitAdmin.groupsTerms.corrected")}
              </span>
            )}
          </span>
        ),
      },
      {
        accessorKey: "normalDueDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.groupsTerms.colNormalDue")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.normalDueDate)}</span>
        ),
      },
      {
        accessorKey: "noPaymentExtendedDueDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fundChitAdmin.groupsTerms.colExtended")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatDateDDMMYYYY(row.original.noPaymentExtendedDueDate)}
          </span>
        ),
      },
      {
        accessorKey: "calendarSource",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("fundChitAdmin.groupsTerms.colSource")} />
        ),
        cell: ({ row }) => (
          <span className="text-[11px] text-[var(--text-secondary)]">
            {row.original.calendarSource}
          </span>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => (
          <span className="block text-right">{t("fundChitAdmin.groupsTerms.colCorrection")}</span>
        ),
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setCorrectCycle(row.original);
                setCorrectDate(row.original.collectionDate);
                setCorrectReason("");
              }}
            >
              {t("fundChitAdmin.groupsTerms.correctDate")}
            </Button>
          </div>
        ),
      },
    ],
    [t],
  );

  const terms = termsQuery.data?.data ?? [];
  const activeTerm = terms.find((x) => x.id === selectedTermId) ?? terms[0] ?? null;
  const cycles = calendarQuery.data ?? [];
  const fb = fundBalanceQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedGroupId}
            onChange={(e) => onSelectGroup(e.target.value)}
            className="w-64"
            aria-label={t("fundChitAdmin.groupsTerms.selectGroupAria")}
          >
            {groups.length === 0 && <option value="">{t("fundChitAdmin.groupsTerms.noGroups")}</option>}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.groupCode} — {g.groupName}
              </option>
            ))}
          </Select>

          <Select
            value={activeTerm?.id ?? ""}
            onChange={(e) => onSelectTerm(e.target.value)}
            className="w-64"
            aria-label={t("fundChitAdmin.groupsTerms.selectTermAria")}
          >
            {terms.length === 0 && <option value="">{t("fundChitAdmin.groupsTerms.noTerms")}</option>}
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.termCode} • T{term.termNumber} ({term.collectionSchedule} • {term.status})
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setNewGroupOpen(true)}>
            <Plus className="h-4 w-4" /> {t("fundChitAdmin.groupsTerms.newGroup")}
          </Button>
          {selectedGroupId && (
            <Button
              size="sm"
              onClick={() => {
                setRenewModeTerm(null);
                setNewTermOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> {t("fundChitAdmin.groupsTerms.createTerm")}
            </Button>
          )}
        </div>
      </div>

      {terms.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {t("fundChitAdmin.groupsTerms.termsListHeading", { count: terms.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-soft)] p-0">
            {terms.map((term) => {
              const isSelected = activeTerm?.id === term.id;
              return (
                <div
                  key={term.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTerm(term.id)}
                        className="font-mono font-semibold text-[#166534] hover:underline cursor-pointer"
                      >
                        {term.termCode}
                      </button>
                      <span className="text-[var(--text-secondary)]">
                        {t("fundChitAdmin.groupsTerms.termNumber", { number: term.termNumber })}
                      </span>
                      <StatusBadge status={term.collectionSchedule} />
                      <StatusBadge status={term.status} />
                      {isSelected && (
                        <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                          {t("common.view")}
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {t("fundChitAdmin.groupsTerms.cyclesLabel")} <strong>{term.durationCycles}</strong> •{" "}
                      {t("fundChitAdmin.groupsTerms.startLabel", {
                        date: formatDateDDMMYYYY(term.startDate),
                      })}{" "}
                      •{" "}
                      {t("fundChitAdmin.groupsTerms.savingsRateLabel", {
                        rate: formatBpsToPercent(term.savingsInterestRateBps),
                      })}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => onSelectTerm(term.id)}>
                      {t("common.view")}
                    </Button>
                    {canActivateFundChitTerm(term.status) && (
                      <Button
                        size="sm"
                        disabled={lifecycleMut.isPending}
                        onClick={() => {
                          setLifecycleError(null);
                          setConfirmAction({ mode: "activate", term });
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                        {t("fundChitAdmin.groupsTerms.activateTerm")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {activeTerm && (
        <>
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#166534]">
                      {activeTerm.termCode}
                    </span>
                    <StatusBadge status={activeTerm.collectionSchedule} />
                    <StatusBadge status={activeTerm.status} />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {t("fundChitAdmin.groupsTerms.cyclesLabel")} <strong>{activeTerm.durationCycles}</strong> •{" "}
                    {t("fundChitAdmin.groupsTerms.startLabel", {
                      date: formatDateDDMMYYYY(activeTerm.startDate),
                    })}{" "}
                    •{" "}
                    {t("fundChitAdmin.groupsTerms.savingsRateLabel", {
                      rate: formatBpsToPercent(activeTerm.savingsInterestRateBps),
                    })}{" "}
                    •{" "}
                    {t("fundChitAdmin.groupsTerms.penaltyLabel", {
                      amount: formatPaiseToINR(activeTerm.penaltyAmountPaise),
                    })}{" "}
                    {t("fundChitAdmin.groupsTerms.windowsLabel", {
                      normal: activeTerm.normalPaymentWindowDays,
                      extended: activeTerm.extendedPaymentWindowDays,
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!activeTerm.calendarGenerated && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={generateCalMut.isPending}
                      onClick={() => generateCalMut.mutate(activeTerm.id)}
                    >
                      <Calendar className="h-3.5 w-3.5" /> {t("fundChitAdmin.groupsTerms.generateCalendar")}
                    </Button>
                  )}
                  {canActivateFundChitTerm(activeTerm.status) && (
                    <Button
                      size="sm"
                      disabled={lifecycleMut.isPending}
                      onClick={() => {
                        setLifecycleError(null);
                        setConfirmAction({ mode: "activate", term: activeTerm });
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> {t("fundChitAdmin.groupsTerms.activateTerm")}
                    </Button>
                  )}
                  {activeTerm.status === "ACTIVE" && (
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => setConfirmAction({ mode: "mature", term: activeTerm })}
                    >
                      {t("fundChitAdmin.groupsTerms.markMatured")}
                    </Button>
                  )}
                  {(activeTerm.status === "MATURED" || activeTerm.status === "SETTLEMENT_IN_PROGRESS") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRenewModeTerm(activeTerm);
                        setSchedule(activeTerm.collectionSchedule);
                        setDurationCycles(String(activeTerm.durationCycles));
                        setNewTermOpen(true);
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> {t("fundChitAdmin.groupsTerms.renewNext")}
                    </Button>
                  )}
                  {activeTerm.status === "SETTLEMENT_IN_PROGRESS" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmAction({ mode: "close", term: activeTerm })}
                    >
                      {t("fundChitAdmin.groupsTerms.financiallyClose")}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => void exportTermStatement()}>
                    {t("fundChitAdmin.groupsTerms.statementPdf")}
                  </Button>
                </div>
              </div>

              {fb && (
                <div className="grid gap-3 sm:grid-cols-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.groupsTerms.actualTermCash")}</span>
                    <strong className="text-sm text-[#166534] tabular-nums">
                      {formatPaiseToINR(fb.actualTermCashBalancePaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.groupsTerms.availableFunds")}</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.effectiveAvailableFundsPaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.groupsTerms.cashInflows")}</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.termCashInflowsPaise)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">{t("fundChitAdmin.groupsTerms.cashOutflows")}</span>
                    <strong className="text-sm tabular-nums">
                      {formatPaiseToINR(fb.termCashOutflowsPaise)}
                    </strong>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Calendar Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                {t("fundChitAdmin.groupsTerms.calendarTitle", {
                  count: cycles.length,
                  schedule: activeTerm.collectionSchedule,
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={calendarColumns}
                data={cycles}
                getRowId={(c) => c.id}
                manualSorting={false}
                enableClientPagination={cycles.length > 25}
                initialPageSize={25}
                pageSizeOptions={[12, 25, 50]}
                isLoading={calendarQuery.isLoading}
                isError={calendarQuery.isError}
                error={calendarQuery.error}
                onRetry={() => void calendarQuery.refetch()}
                emptyTitle={`${t("fundChitAdmin.groupsTerms.calendarEmptyPrefix")} ${t("fundChitAdmin.groupsTerms.generateCalendar")} ${t("fundChitAdmin.groupsTerms.calendarEmptySuffix")}`}
              />
            </CardContent>
          </Card>
        </>
      )}

      {/* New Permanent Group Modal */}
      <Modal
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        title={t("fundChitAdmin.groupsTerms.createGroupTitle")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (createGroupMut.isPending) return;
            createGroupMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fc-gname" required>
              {t("fundChitAdmin.groupsTerms.groupName")}
            </Label>
            <Input
              id="fc-gname"
              required
              placeholder={t("fundChitAdmin.groupsTerms.groupNamePlaceholder")}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fc-gcode">{t("fundChitAdmin.groupsTerms.groupCodeOptional")}</Label>
            <Input
              id="fc-gcode"
              placeholder={t("fundChitAdmin.groupsTerms.autoGenerated")}
              value={groupCode}
              onChange={(e) => setGroupCode(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fc-gdesc">{t("fundChitAdmin.groupsTerms.description")}</Label>
            <Input id="fc-gdesc" value={groupDesc} onChange={(e) => setGroupDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setNewGroupOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createGroupMut.isPending}>
              {t("fundChitAdmin.groupsTerms.createGroupSubmit")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create / Renew Term Modal */}
      <Modal
        open={newTermOpen}
        onClose={() => {
          setNewTermOpen(false);
          setRenewModeTerm(null);
        }}
        title={
          renewModeTerm
            ? t("fundChitAdmin.groupsTerms.renewTitle", { number: renewModeTerm.termNumber })
            : t("fundChitAdmin.groupsTerms.createTermTitle")
        }
        description={t("fundChitAdmin.groupsTerms.termModalDescription")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (saveTermMut.isPending) return;
            saveTermMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="t-sched" required>
                {t("fundChitAdmin.groupsTerms.collectionSchedule")}
              </Label>
              <Select
                id="t-sched"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value as CollectionSchedule)}
              >
                <option value="AMAVASAI">{t("fundChitAdmin.groupsTerms.optAmavasai")}</option>
                <option value="POURNAMI">{t("fundChitAdmin.groupsTerms.optPournami")}</option>
                <option value="MONTHLY">{t("fundChitAdmin.groupsTerms.optMonthly")}</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="t-dur" required>
                {t("fundChitAdmin.groupsTerms.durationCycles")}
              </Label>
              <Input
                id="t-dur"
                type="number"
                required
                min={1}
                max={120}
                value={durationCycles}
                onChange={(e) => setDurationCycles(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="t-start" required>
                {t("fundChitAdmin.groupsTerms.startDateIst")}
              </Label>
              <Input
                id="t-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            {schedule === "MONTHLY" && (
              <div>
                <Label htmlFor="t-mday">{t("fundChitAdmin.groupsTerms.monthlyDay")}</Label>
                <Input
                  id="t-mday"
                  type="number"
                  min={1}
                  max={31}
                  value={monthlyDay}
                  onChange={(e) => setMonthlyDay(e.target.value)}
                />
              </div>
            )}
            <div>
              <Label htmlFor="t-bps" required>
                {t("fundChitAdmin.groupsTerms.savingsInterestBps")}
              </Label>
              <Input
                id="t-bps"
                type="number"
                min={0}
                value={interestBps}
                onChange={(e) => setInterestBps(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="t-pen" required>
                {t("fundChitAdmin.groupsTerms.recurringPenalty")}
              </Label>
              <Input
                id="t-pen"
                type="number"
                min={0}
                value={penaltyRupees}
                onChange={(e) => setPenaltyRupees(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button
              variant="outline"
              onClick={() => {
                setNewTermOpen(false);
                setRenewModeTerm(null);
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={saveTermMut.isPending}>
              {renewModeTerm
                ? t("fundChitAdmin.groupsTerms.createRenewal")
                : t("fundChitAdmin.groupsTerms.createTerm")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Correct Cycle Date Modal */}
      <Modal
        open={Boolean(correctCycle)}
        onClose={() => setCorrectCycle(null)}
        title={t("fundChitAdmin.groupsTerms.correctionTitle", {
          cycle: correctCycle?.cycleNumber ?? "",
        })}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            correctCycleMut.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="cc-date" required>
              {t("fundChitAdmin.groupsTerms.newCollectionDate")}
            </Label>
            <Input
              id="cc-date"
              type="date"
              required
              value={correctDate}
              onChange={(e) => setCorrectDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cc-reason" required>
              {t("fundChitAdmin.groupsTerms.auditReason")}
            </Label>
            <Input
              id="cc-reason"
              required
              minLength={3}
              value={correctReason}
              onChange={(e) => setCorrectReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setCorrectCycle(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={correctCycleMut.isPending}>
              {t("fundChitAdmin.groupsTerms.saveCorrection")}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => {
          if (lifecycleMut.isPending) return;
          setConfirmAction(null);
          setLifecycleError(null);
        }}
        onConfirm={() => {
          if (!confirmAction || lifecycleMut.isPending) return;
          setLifecycleError(null);
          lifecycleMut.mutate();
        }}
        title={
          confirmAction?.mode === "activate"
            ? t("fundChitAdmin.groupsTerms.activateTitle")
            : confirmAction?.mode === "mature"
              ? t("fundChitAdmin.groupsTerms.matureTitle")
              : t("fundChitAdmin.groupsTerms.closeTitle")
        }
        description={
          confirmAction?.mode === "activate"
            ? t("fundChitAdmin.groupsTerms.activateDescription")
            : t("fundChitAdmin.groupsTerms.transitionDescription")
        }
        details={
          confirmAction
            ? [
                {
                  label: t("fundChitAdmin.groupsTerms.termLabel"),
                  value: `${confirmAction.term.termCode} (${t("fundChitAdmin.groupsTerms.termNumber", { number: confirmAction.term.termNumber })})`,
                },
                {
                  label: t("fundChitAdmin.groupsTerms.scheduleLabel"),
                  value: statusLabel(confirmAction.term.collectionSchedule),
                },
                {
                  label: t("fundChitAdmin.groupsTerms.durationCycles"),
                  value: String(confirmAction.term.durationCycles),
                },
                {
                  label: t("fundChitAdmin.groupsTerms.startDateIst"),
                  value: formatDateDDMMYYYY(confirmAction.term.startDate),
                },
              ]
            : undefined
        }
        confirmLabel={
          confirmAction?.mode === "activate"
            ? t("fundChitAdmin.groupsTerms.activateTerm")
            : t("fundChitAdmin.groupsTerms.confirmTransition")
        }
        loading={lifecycleMut.isPending}
      >
        {lifecycleError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300"
          >
            {lifecycleError}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
