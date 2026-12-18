"use client";

import React, { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CalendarDays, Download } from "lucide-react";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { getScheduleRowIncrementPaise, resolveScheduleMonthStatus } from "@/lib/group-detail-tabs";
import { formatDateDDMMYYYY, formatPaiseToINR } from "@/lib/format";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";
import type { BackendGroupStatus, PayoutScheduleItem } from "@/types/backend";

export interface GroupScheduleTabProps {
  groupStatus: BackendGroupStatus;
  firstMonthPayoutPaise: number | null;
  finalMonthPayoutPaise: number | null;
  schedule: PayoutScheduleItem[];
  onExportPdf: () => void;
}

export function GroupScheduleTab({
  groupStatus,
  firstMonthPayoutPaise,
  finalMonthPayoutPaise,
  schedule,
  onExportPdf,
}: GroupScheduleTabProps) {
  const { t } = useAppPreferences();

  const statusBadgeClass = (status: ReturnType<typeof resolveScheduleMonthStatus>) => {
    if (status === "CURRENT") {
      return "bg-[#166534] text-white";
    }
    if (status === "PAST") {
      return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
    }
    if (status === "DRAFT") {
      return "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200";
    }
    return "bg-emerald-50 text-[#166534] dark:bg-emerald-950/50 dark:text-emerald-300";
  };

  const incrementByMonth = useMemo(() => {
    const map = new Map<number, number>();
    schedule.forEach((row, index) => {
      map.set(row.monthNumber, getScheduleRowIncrementPaise(schedule, index));
    });
    return map;
  }, [schedule]);

  const columns = useMemo<ColumnDef<PayoutScheduleItem, unknown>[]>(
    () => [
      {
        accessorKey: "monthNumber",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.tabs.monthNumber")} />
        ),
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {t("adminOps.groupDetail.monthN", { number: row.original.monthNumber })}
          </span>
        ),
      },
      {
        accessorKey: "monthLabel",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.month")} />
        ),
        cell: ({ row }) => <span>{row.original.monthLabel}</span>,
      },
      {
        accessorKey: "dueDate",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.dueDate")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.dueDate)}</span>
        ),
      },
      {
        accessorKey: "baseContributionPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.baseContribution")}
            align="right"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatPaiseToINR(row.original.baseContributionPaise)}
          </span>
        ),
      },
      {
        id: "increment",
        accessorFn: (row) => incrementByMonth.get(row.monthNumber) ?? 0,
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.tabs.monthlyIncrement")}
            align="right"
          />
        ),
        cell: ({ row }) => {
          const incrementPaise = incrementByMonth.get(row.original.monthNumber) ?? 0;
          return (
            <span className="block text-right tabular-nums text-[var(--text-secondary)]">
              {incrementPaise > 0 ? `+${formatPaiseToINR(incrementPaise)}` : "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "payoutAmountPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.groupDetail.tabs.scheduledPayout")}
            align="right"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums text-[#166534]">
            {formatPaiseToINR(row.original.payoutAmountPaise)}
          </span>
        ),
      },
      {
        id: "monthStatus",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.groupDetail.tabs.monthStatus")} />
        ),
        cell: ({ row }) => {
          const monthStatus = resolveScheduleMonthStatus(row.original.dueDate, groupStatus);
          return (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                statusBadgeClass(monthStatus),
              )}
            >
              {t(`adminOps.groupDetail.tabs.scheduleStatus.${monthStatus}`)}
            </span>
          );
        },
      },
    ],
    [groupStatus, incrementByMonth, t],
  );

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#166534]" />
            <span>
              {t("adminOps.groupDetail.scheduleTitle", {
                first: formatPaiseToINR(firstMonthPayoutPaise),
                final: formatPaiseToINR(finalMonthPayoutPaise),
              })}
            </span>
          </CardTitle>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {t("adminOps.groupDetail.tabs.scheduleDisclaimer")}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onExportPdf}>
          <Download className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.statementPdf")}
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        <DataTable
          columns={columns}
          data={schedule}
          getRowId={(row) => String(row.monthNumber)}
          manualSorting={false}
          enableClientPagination={schedule.length > 24}
          initialPageSize={24}
          pageSizeOptions={[12, 24, 50]}
          emptyIcon={CalendarDays}
          emptyTitle={t("adminOps.groupDetail.tabs.emptySchedule")}
          emptyDescription={t("adminOps.groupDetail.tabs.emptyScheduleDesc")}
          getRowClassName={(row) =>
            resolveScheduleMonthStatus(row.dueDate, groupStatus) === "CURRENT"
              ? "bg-emerald-50/70 dark:bg-emerald-950/25 font-medium ring-1 ring-inset ring-[#166534]/20"
              : undefined
          }
        />
      </CardContent>
    </Card>
  );
}
