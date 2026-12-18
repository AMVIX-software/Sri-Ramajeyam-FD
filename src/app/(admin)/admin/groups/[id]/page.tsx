"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import { CalendarDays, CheckCircle2, Download, Edit3, HandCoins, Lock, ShieldAlert, Users } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ElaScheduleEditor } from "@/components/groups/ElaScheduleEditor";
import { BulkEnrollmentModal } from "@/components/groups/BulkEnrollmentModal";
import { GroupEnrollmentsTab } from "@/components/groups/GroupEnrollmentsTab";
import { GroupPayoutsTab } from "@/components/groups/GroupPayoutsTab";
import { GroupScheduleTab } from "@/components/groups/GroupScheduleTab";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
import type { ColumnDef } from "@tanstack/react-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { enrollmentsService, groupsService } from "@/services/groups.service";
import { collectionsService, obligationsService, paymentsService } from "@/services/collections.service";
import { payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { resolveActiveTab } from "@/lib/url-tabs";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  elaCyclesToEditableRows,
  validateElaEditableRows,
  type ElaEditableRow,
} from "@/lib/ela-chit-templates";
import { formatDateDDMMYYYY, formatPaiseToINR, rupeesToPaise, triggerBlobDownload } from "@/lib/format";
import { canActivateGroup } from "@/lib/group-activation";
import type {
  ElaChitCycle,
  ElaCollectionFrequency,
  ElaScheduleMode,
  GroupEnrollmentRow,
} from "@/types/backend";

const ALL_GROUP_TABS = ["enrollments", "payouts", "schedule", "overview"] as const;
const REGULAR_GROUP_TABS = ["enrollments", "payouts", "schedule"] as const;
const ELA_GROUP_TABS = ["overview", "schedule"] as const;

function AdminGroupDetailsContent() {
  const { t } = useAppPreferences();
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { setActiveTab } = useUrlTabs({
    allowedTabs: ALL_GROUP_TABS,
    defaultTab: "enrollments",
  });

  const [activateConfirmOpen, setActivateConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editInitialPayout, setEditInitialPayout] = useState("");
  const [editBaseContrib, setEditBaseContrib] = useState("");
  const [editMonthlyInterest, setEditMonthlyInterest] = useState("");
  const [editDuration, setEditDuration] = useState("25");
  const [editStartMonth, setEditStartMonth] = useState("");
  const [editDueDay, setEditDueDay] = useState("5");
  const [editElaFrequency, setEditElaFrequency] = useState<ElaCollectionFrequency>("MONTHLY");
  const [editElaMode, setEditElaMode] = useState<ElaScheduleMode>("MANUAL");
  const [editElaTemplateKey, setEditElaTemplateKey] = useState("");
  const [editElaRows, setEditElaRows] = useState<ElaEditableRow[]>([]);
  const [editElaErrors, setEditElaErrors] = useState<string[]>([]);

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [inspectEnrollment, setInspectEnrollment] = useState<GroupEnrollmentRow | null>(null);

  const groupQuery = useQuery({
    queryKey: queryKeys.groups.detail(groupId),
    queryFn: () => groupsService.getById(groupId),
  });

  const autoEditHandledRef = useRef(false);
  useEffect(() => {
    const loadedGroup = groupQuery.data;
    if (
      autoEditHandledRef.current ||
      !loadedGroup ||
      loadedGroup.status !== "DRAFT" ||
      typeof window === "undefined"
    ) {
      return;
    }
    const paramsObj = new URLSearchParams(window.location.search);
    if (paramsObj.get("edit") === "1") {
      autoEditHandledRef.current = true;
      setEditName(loadedGroup.name);
      setEditDesc(loadedGroup.description ?? "");
      setEditInitialPayout(String((loadedGroup.initialPayoutPaise ?? 0) / 100));
      setEditBaseContrib(String((loadedGroup.baseContributionPaise ?? 0) / 100));
      setEditMonthlyInterest(String((loadedGroup.monthlyInterestPaise ?? 0) / 100));
      setEditDuration(String(loadedGroup.durationMonths));
      setEditStartMonth(loadedGroup.startMonth);
      setEditDueDay(String(loadedGroup.dueDay));
      setEditElaFrequency(loadedGroup.collectionFrequency ?? "MONTHLY");
      setEditElaMode(loadedGroup.scheduleMode ?? "MANUAL");
      setEditElaTemplateKey(loadedGroup.templateKey ?? "");
      setEditElaRows(elaCyclesToEditableRows(loadedGroup.elaSchedule ?? []));
      setEditElaErrors([]);
      setEditOpen(true);
    }
  }, [groupQuery.data]);

  const isElaType = groupQuery.data?.type === "ELA_CHIT";
  const rawTabParam = searchParams.get("tab");
  const activeRegularTab = resolveActiveTab(rawTabParam, REGULAR_GROUP_TABS, "enrollments");
  const activeElaTab = resolveActiveTab(rawTabParam, ELA_GROUP_TABS, "overview");
  const isRegularLoaded = Boolean(groupQuery.data) && !isElaType;

  const fundBalanceQuery = useQuery({
    queryKey: queryKeys.groups.fundBalance(groupId),
    queryFn: () => groupsService.getFundBalance(groupId),
    enabled: isRegularLoaded,
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.groups.enrollments(groupId),
    queryFn: () => groupsService.listEnrollments(groupId),
    enabled: isRegularLoaded,
  });

  const reservationsQuery = useQuery({
    queryKey: queryKeys.groups.fundReservations(groupId, "ACTIVE"),
    queryFn: () => groupsService.getFundReservations(groupId, "ACTIVE"),
    enabled: isRegularLoaded,
  });

  const groupCollectionsQuery = useQuery({
    queryKey: queryKeys.collections.list({ groupId, limit: 100 }),
    queryFn: () => collectionsService.listByGroup(groupId, { limit: 100 }),
    enabled: isRegularLoaded && activeRegularTab === "enrollments",
  });

  const groupPaymentsQuery = useQuery({
    queryKey: queryKeys.payments.list({ groupId, limit: 50 }),
    queryFn: () => paymentsService.list({ groupId, limit: 50 }),
    enabled: isRegularLoaded && activeRegularTab === "enrollments",
  });

  const canLoadPayouts =
    isRegularLoaded && activeRegularTab === "payouts" && groupQuery.data?.status !== "DRAFT";

  const payoutRequestsQuery = useQuery({
    queryKey: queryKeys.payoutRequests.list({ groupId, limit: 100 }),
    queryFn: () => payoutRequestsService.list({ groupId, limit: 100 }),
    enabled: canLoadPayouts,
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.list({ groupId, limit: 100 }),
    queryFn: () => payoutsService.list({ groupId, limit: 100 }),
    enabled: canLoadPayouts,
  });

  const inspectObligationsQuery = useQuery({
    queryKey: queryKeys.obligations.byEnrollment(inspectEnrollment?.enrollmentId ?? "", { limit: 100 }),
    queryFn: () =>
      obligationsService.listByEnrollment(inspectEnrollment!.enrollmentId, { limit: 100 }),
    enabled: Boolean(inspectEnrollment),
  });

  const invalidateAllGroup = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.enrollments(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.fundBalance(groupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.fundReservations(groupId, "ACTIVE") });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payoutRequests.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payouts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
  };

  const activateMutation = useMutation({
    mutationFn: () => groupsService.activate(groupId),
    onSuccess: () => {
      toast.success(t("adminOps.groupDetail.activated"));
      setActivateConfirmOpen(false);
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateDraftMutation = useMutation({
    mutationFn: () => {
      if (groupQuery.data?.type === "ELA_CHIT") {
        const duration = Number(editDuration);
        const validation = validateElaEditableRows(editElaRows, duration);
        if (!validation.valid) {
          setEditElaErrors(validation.errors);
          throw new Error(validation.errors[0] ?? t("adminOps.unifiedNew.ela.validationHeading"));
        }
        setEditElaErrors([]);
        return groupsService.update(groupId, {
          name: editName.trim(),
          description: editDesc.trim() || undefined,
          durationMonths: duration,
          startMonth: editStartMonth,
          dueDay: Number(editDueDay),
          collectionFrequency: editElaFrequency,
          scheduleMode: editElaMode,
          templateKey: editElaTemplateKey || undefined,
          elaCycles: validation.cycles,
        });
      }

      const initialPayoutPaise = rupeesToPaise(editInitialPayout);
      const baseContributionPaise = rupeesToPaise(editBaseContrib);
      const monthlyInterestPaise = rupeesToPaise(editMonthlyInterest);
      if (
        initialPayoutPaise === null ||
        baseContributionPaise === null ||
        monthlyInterestPaise === null
      ) {
        throw new Error(t("adminOps.groupNew.errPositiveRupee"));
      }
      return groupsService.update(groupId, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        initialPayoutPaise,
        baseContributionPaise,
        monthlyInterestPaise,
        durationMonths: Number(editDuration),
        startMonth: editStartMonth,
        dueDay: Number(editDueDay),
      });
    },
    onSuccess: () => {
      toast.success(t("adminOps.groupDetail.draftUpdated"));
      setEditOpen(false);
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelEnrollmentMutation = useMutation({
    mutationFn: (enrollmentId: string) => enrollmentsService.cancel(enrollmentId),
    onSuccess: () => {
      toast.success(t("adminOps.groupDetail.enrollmentCancelled"));
      invalidateAllGroup();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateObligationsMutation = useMutation({
    mutationFn: () => obligationsService.generate({ groupId }),
    onSuccess: (res) => {
      toast.success(t("adminOps.groupDetail.obligationsChecked", { created: res.createdCount, existing: res.skippedExistingCount }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const exportGroupStatement = async (format: "pdf" | "xlsx" | "csv") => {
    try {
      const file = await reportsService.exportStatement("groups", format, groupId);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("adminOps.groupDetail.statementDownloaded", { format: format.toUpperCase() }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const enrollments = useMemo(() => enrollmentsQuery.data ?? [], [enrollmentsQuery.data]);
  const reservations = useMemo(() => reservationsQuery.data ?? [], [reservationsQuery.data]);
  const groupObligations = useMemo(
    () => groupCollectionsQuery.data?.data ?? [],
    [groupCollectionsQuery.data?.data],
  );
  const groupPayments = groupPaymentsQuery.data?.data ?? [];
  const payoutRequests = payoutRequestsQuery.data?.data ?? [];
  const payouts = payoutsQuery.data?.data ?? [];

  const enrollmentMap = useMemo(() => {
    const map = new Map<string, GroupEnrollmentRow>();
    for (const enr of enrollments) {
      map.set(enr.enrollmentId, enr);
    }
    return map;
  }, [enrollments]);

  const memberChitCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const enr of enrollments) {
      map.set(enr.member.id, (map.get(enr.member.id) ?? 0) + 1);
    }
    return map;
  }, [enrollments]);

  const enrollmentOblTotals = useMemo(() => {
    const map = new Map<
      string,
      { duePaise: number; paidPaise: number; outstandingPaise: number }
    >();
    for (const obl of groupObligations) {
      const cur = map.get(obl.enrollmentId) ?? {
        duePaise: 0,
        paidPaise: 0,
        outstandingPaise: 0,
      };
      cur.duePaise += obl.totalDuePaise;
      cur.paidPaise += obl.paidAmountPaise;
      cur.outstandingPaise += obl.outstandingAmountPaise;
      map.set(obl.enrollmentId, cur);
    }
    return map;
  }, [groupObligations]);

  const elaColumns = useMemo<ColumnDef<ElaChitCycle, unknown>[]>(
    () => [
      {
        accessorKey: "cycleNumber",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.unifiedNew.ela.colCycle")} />
        ),
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {t("adminOps.unifiedNew.ela.cycleLabel", { cycle: row.original.cycleNumber })}
          </span>
        ),
      },
      {
        accessorKey: "monthLabel",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.unifiedNew.ela.colMonthLabel")} />
        ),
        cell: ({ row }) => (
          <span className="text-[var(--text-secondary)]">{row.original.monthLabel ?? "—"}</span>
        ),
      },
      {
        accessorKey: "dueDate",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminOps.unifiedNew.ela.colDueDateOpt")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--text-secondary)]">
            {row.original.dueDate ? formatDateDDMMYYYY(row.original.dueDate) : "—"}
          </span>
        ),
      },
      {
        accessorKey: "contributionPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.unifiedNew.ela.colContribution")}
            align="right"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums">
            {formatPaiseToINR(row.original.contributionPaise)}
          </span>
        ),
      },
      {
        accessorKey: "scheduledPayoutPaise",
        enableSorting: true,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminOps.unifiedNew.ela.colPayout")}
            align="right"
          />
        ),
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums text-[#166534]">
            {formatPaiseToINR(row.original.scheduledPayoutPaise)}
          </span>
        ),
      },
    ],
    [t],
  );

  if (groupQuery.isLoading) {
    return (
      <AdminShell title={t("adminOps.groupDetail.title")}>
        <LoadingState rows={6} />
      </AdminShell>
    );
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <AdminShell title={t("adminOps.groupDetail.title")}>
        <ErrorState error={groupQuery.error ?? new Error(t("adminOps.groupDetail.notFound"))} onRetry={() => void groupQuery.refetch()} />
      </AdminShell>
    );
  }

  const group = groupQuery.data;
  const fb = fundBalanceQuery.data;

  const openEditModal = () => {
    setEditName(group.name);
    setEditDesc(group.description ?? "");
    setEditInitialPayout(String((group.initialPayoutPaise ?? 0) / 100));
    setEditBaseContrib(String((group.baseContributionPaise ?? 0) / 100));
    setEditMonthlyInterest(String((group.monthlyInterestPaise ?? 0) / 100));
    setEditDuration(String(group.durationMonths));
    setEditStartMonth(group.startMonth);
    setEditDueDay(String(group.dueDay));
    setEditElaFrequency(group.collectionFrequency ?? "MONTHLY");
    setEditElaMode(group.scheduleMode ?? "MANUAL");
    setEditElaTemplateKey(group.templateKey ?? "");
    setEditElaRows(elaCyclesToEditableRows(group.elaSchedule ?? []));
    setEditElaErrors([]);
    setEditOpen(true);
  };

  const isElaGroup = group.type === "ELA_CHIT";
  const elaCycles = group.elaSchedule ?? [];

  return (
    <AdminShell
      title={`${group.name} (${group.groupCode})`}
      breadcrumbLabel={group.name}
    >
      <div className="space-y-5">
        {/* Top Action Card */}
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={group.type} />
                <StatusBadge status={group.status} />
                <span className="text-xs text-[var(--text-secondary)]">
                  {t("adminOps.groupDetail.term", { start: group.startMonth, end: group.endMonth, months: group.durationMonths, day: group.dueDay })}
                </span>
              </div>
              {!isElaGroup && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {t("adminOps.groupDetail.distinctMembers")}: <strong>{group.distinctMemberCount}</strong> • {t("adminOps.groupDetail.totalEnrollments")}:{" "}
                  <strong>{group.totalEnrollments}</strong> {t("adminOps.groupDetail.unlimitedPerGroup")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {group.status === "DRAFT" ? (
                <>
                  <Button size="sm" variant="outline" onClick={openEditModal}>
                    <Edit3 className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.editDraftRules")}
                  </Button>
                  {canActivateGroup(group.status, group.type) && (
                    <Button size="sm" onClick={() => setActivateConfirmOpen(true)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.activateGroup")}
                    </Button>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
                  <Lock className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.locked")}
                </span>
              )}
              {!isElaGroup && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={generateObligationsMutation.isPending}
                    onClick={() => generateObligationsMutation.mutate()}
                  >
                    {t("adminOps.groupDetail.generateObligations")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void exportGroupStatement("pdf")}>
                    <Download className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.statementPdf")}
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {isElaGroup ? (
          <Tabs
            value={activeElaTab}
            onValueChange={(nextTab) =>
              setActiveTab(nextTab as (typeof ELA_GROUP_TABS)[number])
            }
          >
            <TabsList ariaLabel={t("adminOps.groupDetail.tabs.elaAriaLabel")}>
              <TabsTrigger value="overview" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
                {t("adminOps.groupDetail.tabs.overview")}
              </TabsTrigger>
              <TabsTrigger
                value="schedule"
                badge={elaCycles.length}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
              >
                {t("adminOps.groupDetail.tabs.payoutSchedule")}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
                <div>
                  <p className="font-semibold">{t("adminOps.groupDetail.elaPolicyTitle")}</p>
                  <p className="mt-0.5">{t("adminOps.groupDetail.elaPolicyDescription")}</p>
                </div>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>{t("adminOps.groupDetail.tabs.overview")}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="rounded-xl border border-[var(--border-soft)] p-3">
                    <span className="text-[var(--text-secondary)] block">{t("common.status")}</span>
                    <div className="mt-1">
                      <StatusBadge status={group.status} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-soft)] p-3">
                    <span className="text-[var(--text-secondary)] block">{t("adminOps.unifiedNew.ela.colCycle")}</span>
                    <span className="font-semibold text-sm tabular-nums mt-1 block">
                      {elaCycles.length}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[var(--border-soft)] p-3">
                    <span className="text-[var(--text-secondary)] block">{t("common.startMonth")}</span>
                    <span className="font-semibold text-sm tabular-nums mt-1 block">
                      {group.startMonth}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[var(--border-soft)] p-3">
                    <span className="text-[var(--text-secondary)] block">{t("adminOps.groupDetail.dueDayLabel")}</span>
                    <span className="font-semibold text-sm tabular-nums mt-1 block">
                      {group.dueDay}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="schedule">
              <Card>
                <CardHeader>
                  <CardTitle>
                    {t("adminOps.groupDetail.elaScheduleHeading", { count: elaCycles.length })}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <DataTable
                    columns={elaColumns}
                    data={elaCycles}
                    getRowId={(c) => String(c.cycleNumber)}
                    manualSorting={false}
                    enableClientPagination={elaCycles.length > 24}
                    initialPageSize={24}
                    emptyTitle={t("adminOps.groupDetail.elaEmptySchedule")}
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        ) : (
          <>
            {/* Financial & Cash Position Cards (Always Visible Above Tabs) */}
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent>
                  <span className="text-xs text-[var(--text-secondary)] block">{t("adminOps.groupDetail.actualCash")}</span>
                  <span className="text-xl font-bold tabular-nums text-[#166534]">
                    {formatPaiseToINR(fb?.actualCashBalancePaise ?? 0)}
                  </span>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <span className="text-xs text-[var(--text-secondary)] block">
                    {t("adminOps.groupDetail.reservedAvailable", { count: reservations.length })}
                  </span>
                  <span className="text-xl font-bold tabular-nums">
                    {formatPaiseToINR(fb?.reservedFundsPaise ?? 0)} /{" "}
                    <span className="text-[#166534]">{formatPaiseToINR(fb?.availableFundsPaise ?? 0)}</span>
                  </span>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <span className="text-xs text-[var(--text-secondary)] block">
                    {t("adminOps.groupDetail.contributionsCollected")}
                  </span>
                  <span className="text-xl font-bold tabular-nums">
                    {formatPaiseToINR(fb?.totalCollectionsPaise ?? 0)}
                  </span>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <span className="text-xs text-[var(--text-secondary)] block">
                    {t("adminOps.groupDetail.outstandingDues")}
                  </span>
                  <span className="text-xl font-bold tabular-nums text-[#D97706]">
                    {formatPaiseToINR(fb?.outstandingMemberInstallmentsPaise ?? 0)}
                  </span>
                </CardContent>
              </Card>
            </div>

            {/* Three URL-Synced Tabs */}
            <Tabs
              value={activeRegularTab}
              onValueChange={(nextTab) =>
                setActiveTab(nextTab as (typeof REGULAR_GROUP_TABS)[number])
              }
            >
              <TabsList ariaLabel={t("adminOps.groupDetail.tabs.regularAriaLabel")}>
                <TabsTrigger
                  value="enrollments"
                  badge={enrollments.length || group.totalEnrollments}
                  icon={<Users className="h-3.5 w-3.5" />}
                >
                  {t("adminOps.groupDetail.tabs.enrolledMembers")}
                </TabsTrigger>
                <TabsTrigger
                  value="payouts"
                  badge={
                    payoutRequests.length > 0 || payouts.length > 0
                      ? payoutRequests.length + payouts.length
                      : undefined
                  }
                  icon={<HandCoins className="h-3.5 w-3.5" />}
                >
                  {t("adminOps.groupDetail.tabs.groupPayouts")}
                </TabsTrigger>
                <TabsTrigger
                  value="schedule"
                  badge={group.payoutSchedule?.length ?? group.durationMonths}
                  icon={<CalendarDays className="h-3.5 w-3.5" />}
                >
                  {t("adminOps.groupDetail.tabs.payoutSchedule")}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="enrollments">
                <GroupEnrollmentsTab
                  groupStatus={group.status}
                  distinctMemberCount={group.distinctMemberCount}
                  totalEnrollmentsCount={enrollments.length || group.totalEnrollments}
                  enrollments={enrollments}
                  isLoading={enrollmentsQuery.isLoading}
                  isFetching={enrollmentsQuery.isFetching || groupCollectionsQuery.isFetching}
                  isError={enrollmentsQuery.isError}
                  error={enrollmentsQuery.error}
                  onRetry={() => void enrollmentsQuery.refetch()}
                  onRefresh={() => {
                    void enrollmentsQuery.refetch();
                    void groupCollectionsQuery.refetch();
                    void groupPaymentsQuery.refetch();
                    void fundBalanceQuery.refetch();
                  }}
                  onOpenBulkEnroll={() => setEnrollOpen(true)}
                  onInspectEnrollment={setInspectEnrollment}
                  onCancelEnrollment={(enrId) => cancelEnrollmentMutation.mutate(enrId)}
                  isCancelling={cancelEnrollmentMutation.isPending}
                  memberChitCounts={memberChitCounts}
                  obligationTotalsMap={enrollmentOblTotals}
                  recentPayments={groupPayments}
                />
              </TabsContent>

              <TabsContent value="payouts">
                <GroupPayoutsTab
                  groupId={groupId}
                  groupStatus={group.status}
                  requests={payoutRequests}
                  payouts={payouts}
                  reservations={reservations}
                  enrollmentMap={enrollmentMap}
                  isLoading={payoutRequestsQuery.isLoading || payoutsQuery.isLoading}
                  isError={payoutRequestsQuery.isError || payoutsQuery.isError}
                  error={payoutRequestsQuery.error ?? payoutsQuery.error}
                  onRetry={() => {
                    void payoutRequestsQuery.refetch();
                    void payoutsQuery.refetch();
                  }}
                />
              </TabsContent>

              <TabsContent value="schedule">
                <GroupScheduleTab
                  groupStatus={group.status}
                  firstMonthPayoutPaise={group.firstMonthPayoutPaise}
                  finalMonthPayoutPaise={group.finalMonthPayoutPaise}
                  schedule={group.payoutSchedule ?? []}
                  onExportPdf={() => void exportGroupStatement("pdf")}
                />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      {/* Enrollment Obligations & Payments Modal */}
      <Modal
        open={Boolean(inspectEnrollment)}
        onClose={() => setInspectEnrollment(null)}
        title={t("adminOps.groupDetail.enrollmentFinanceTitle", {
          code: inspectEnrollment?.enrollmentCode ?? "",
        })}
      >
        {inspectEnrollment && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1">
              <p className="font-semibold">
                {inspectEnrollment.member.name} ({inspectEnrollment.member.memberCode}) •{" "}
                {inspectEnrollment.enrollmentCode} {t("adminOps.groupDetail.slot", { number: inspectEnrollment.enrollmentNumber })}
              </p>
              <p className="text-[var(--text-secondary)]">
                {t("adminOps.groupDetail.payoutStatus")}:{" "}
                <strong>
                  {inspectEnrollment.confirmedPayoutMonth
                    ? t("adminOps.groupDetail.disbursedMonth", { number: inspectEnrollment.confirmedPayoutMonth })
                    : t("adminOps.groupDetail.notReceived")}
                </strong>
              </p>
            </div>

            {inspectObligationsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : inspectObligationsQuery.isError ? (
              <ErrorState error={inspectObligationsQuery.error} />
            ) : (inspectObligationsQuery.data?.data ?? []).length === 0 ? (
              <p className="text-[var(--text-secondary)]">
                {t("adminOps.recordPayment.noObligations")}
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-soft)] rounded-xl border border-[var(--border-soft)]">
                {(inspectObligationsQuery.data?.data ?? []).map((o) => (
                  <div key={o.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">
                        {o.obligationCode} • M{o.monthNumber} ({o.obligationMonth})
                      </span>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {formatDateDDMMYYYY(o.dueDate)}
                        {o.additionalContributionPaise > 0
                          ? ` • +${formatPaiseToINR(o.additionalContributionPaise)}`
                          : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-semibold">
                        {formatPaiseToINR(o.paidAmountPaise)} / {formatPaiseToINR(o.totalDuePaise)}
                      </span>
                      <StatusBadge status={o.isOverdue ? "OVERDUE" : o.paymentStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Activate Confirmation */}
      <ConfirmDialog
        open={activateConfirmOpen}
        onClose={() => setActivateConfirmOpen(false)}
        onConfirm={() => activateMutation.mutate()}
        title={t("adminOps.groupDetail.activateTitle")}
        description={t("adminOps.groupDetail.activateDescription")}
        details={[
          { label: t("common.group"), value: `${group.groupCode} — ${group.name}` },
          { label: t("adminOps.groups.duration"), value: t("adminOps.groupDetail.monthsValue", { months: group.durationMonths }) },
          { label: t("adminOps.groupDetail.currentEnrollments"), value: t("adminOps.groupDetail.chitsValue", { count: group.totalEnrollments }) },
        ]}
        confirmLabel={t("adminOps.groupDetail.activateGroup")}
        loading={activateMutation.isPending}
      />

      {/* Edit Draft Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("adminOps.groupDetail.editTitle")}
        maxWidth={isElaGroup ? "max-w-3xl" : "max-w-lg"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateDraftMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="eg-name" required>
              {t("adminOps.groupNew.groupName")}
            </Label>
            <Input id="eg-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          {isElaGroup ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="eg-dur" required>
                    {t("adminOps.unifiedNew.ela.durationCycles")}
                  </Label>
                  <Input
                    id="eg-dur"
                    type="number"
                    min={1}
                    max={120}
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="eg-start" required>
                    {t("adminOps.groupDetail.startShort")}
                  </Label>
                  <Input
                    id="eg-start"
                    value={editStartMonth}
                    onChange={(e) => setEditStartMonth(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="eg-freq" required>
                    {t("adminOps.unifiedNew.ela.frequencyLabel")}
                  </Label>
                  <Select
                    id="eg-freq"
                    value={editElaFrequency}
                    onChange={(e) => setEditElaFrequency(e.target.value as ElaCollectionFrequency)}
                  >
                    <option value="MONTHLY">{t("adminOps.unifiedNew.ela.freqMonthly")}</option>
                    <option value="BIWEEKLY">{t("adminOps.unifiedNew.ela.freqBiweekly")}</option>
                    <option value="WEEKLY">{t("adminOps.unifiedNew.ela.freqWeekly")}</option>
                    <option value="CUSTOM">{t("adminOps.unifiedNew.ela.freqCustom")}</option>
                  </Select>
                </div>
              </div>
              <ElaScheduleEditor
                rows={editElaRows}
                durationCycles={Number(editDuration) || 1}
                scheduleMode={editElaMode}
                selectedTemplateKey={editElaTemplateKey}
                validationErrors={editElaErrors}
                onChangeRows={(next) => {
                  setEditElaRows(next);
                  setEditElaErrors([]);
                }}
                onChangeMode={setEditElaMode}
                onApplyTemplate={(tpl) => {
                  setEditElaTemplateKey(tpl.key);
                  setEditDuration(String(tpl.durationCycles));
                  setEditStartMonth(tpl.defaultStartMonth);
                  setEditElaFrequency(tpl.collectionFrequency);
                  setEditElaRows(tpl.rows);
                  setEditElaErrors([]);
                }}
                onSyncDuration={(count) => setEditDuration(String(count))}
              />
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="eg-payout" required>
                  {t("adminOps.groupNew.initialPayout")}
                </Label>
                <Input
                  id="eg-payout"
                  type="number"
                  value={editInitialPayout}
                  onChange={(e) => setEditInitialPayout(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="eg-base" required>
                  {t("adminOps.groupDetail.baseContribShort")}
                </Label>
                <Input
                  id="eg-base"
                  type="number"
                  value={editBaseContrib}
                  onChange={(e) => setEditBaseContrib(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="eg-inc" required>
                  {t("adminOps.groupDetail.incrementShort")}
                </Label>
                <Input
                  id="eg-inc"
                  type="number"
                  value={editMonthlyInterest}
                  onChange={(e) => setEditMonthlyInterest(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="eg-dur" required>
                  {t("adminOps.groupNew.durationMonths")}
                </Label>
                <Input
                  id="eg-dur"
                  type="number"
                  value={editDuration}
                  onChange={(e) => setEditDuration(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="eg-start" required>
                  {t("adminOps.groupDetail.startShort")}
                </Label>
                <Input
                  id="eg-start"
                  value={editStartMonth}
                  onChange={(e) => setEditStartMonth(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="eg-due" required>
                  {t("adminOps.groupDetail.dueDay")}
                </Label>
                <Input
                  id="eg-due"
                  type="number"
                  min={1}
                  max={28}
                  value={editDueDay}
                  onChange={(e) => setEditDueDay(e.target.value)}
                  required
                />
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="eg-desc">{t("adminOps.groupDetail.description")}</Label>
            <Input id="eg-desc" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={updateDraftMutation.isPending}>
              {updateDraftMutation.isPending ? t("common.saving") : t("adminOps.groupDetail.saveDraft")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Enroll Members / Add Multiple Chits Modal */}
      <BulkEnrollmentModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        group={group}
      />
    </AdminShell>
  );
}

export default function AdminGroupDetailsPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="">
          <LoadingState rows={6} />
        </AdminShell>
      }
    >
      <AdminGroupDetailsContent />
    </Suspense>
  );
}
