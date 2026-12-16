"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Download, Edit3, Eye, Lock, Plus, ShieldAlert, Users, XCircle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ElaScheduleEditor } from "@/components/groups/ElaScheduleEditor";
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
import { membersService } from "@/services/members.service";
import { collectionsService, obligationsService, paymentsService } from "@/services/collections.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  elaCyclesToEditableRows,
  validateElaEditableRows,
  type ElaEditableRow,
} from "@/lib/ela-chit-templates";
import { formatDateDDMMYYYY, formatPaiseToINR, rupeesToPaise, triggerBlobDownload } from "@/lib/format";
import { canActivateGroup } from "@/lib/group-activation";
import type {
  ElaCollectionFrequency,
  ElaScheduleMode,
  GroupEnrollmentRow,
  LateEnrollmentCalculationResult,
} from "@/types/backend";

export default function AdminGroupDetailsPage() {
  const { t } = useAppPreferences();
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const queryClient = useQueryClient();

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
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [joiningMonthNumber, setJoiningMonthNumber] = useState("1");
  const [latePreview, setLatePreview] = useState<LateEnrollmentCalculationResult | null>(null);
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

  const fundBalanceQuery = useQuery({
    queryKey: queryKeys.groups.fundBalance(groupId),
    queryFn: () => groupsService.getFundBalance(groupId),
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.groups.enrollments(groupId),
    queryFn: () => groupsService.listEnrollments(groupId),
  });

  const reservationsQuery = useQuery({
    queryKey: queryKeys.groups.fundReservations(groupId, "ACTIVE"),
    queryFn: () => groupsService.getFundReservations(groupId, "ACTIVE"),
  });

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ limit: 100, status: "ACTIVE" }),
    queryFn: () => membersService.list({ limit: 100, status: "ACTIVE" }),
    enabled: enrollOpen,
  });

  const groupCollectionsQuery = useQuery({
    queryKey: queryKeys.collections.list({ groupId, limit: 100 }),
    queryFn: () => collectionsService.listByGroup(groupId, { limit: 100 }),
  });

  const groupPaymentsQuery = useQuery({
    queryKey: queryKeys.payments.list({ groupId, limit: 50 }),
    queryFn: () => paymentsService.list({ groupId, limit: 50 }),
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

  const previewLateMutation = useMutation({
    mutationFn: () =>
      enrollmentsService.previewLateJoining({
        groupId,
        joiningMonthNumber: Math.max(1, Number(joiningMonthNumber) || 1),
      }),
    onSuccess: (res) => setLatePreview(res),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createEnrollmentMutation = useMutation({
    mutationFn: () => {
      if (!selectedMemberId) throw new Error(t("adminOps.groupDetail.selectMemberFirst"));
      return enrollmentsService.create({
        memberId: selectedMemberId,
        groupId,
        joiningMonthNumber: Math.max(1, Number(joiningMonthNumber) || 1),
      });
    },
    onSuccess: (created) => {
      toast.success(t("adminOps.groupDetail.enrollmentCreated", { code: created.enrollmentCode }));
      setEnrollOpen(false);
      setLatePreview(null);
      invalidateAllGroup();
      void queryClient.invalidateQueries({ queryKey: queryKeys.obligations.all });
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
  const enrollments = enrollmentsQuery.data ?? [];
  const reservations = reservationsQuery.data ?? [];
  const groupObligations = groupCollectionsQuery.data?.data ?? [];
  const groupPayments = groupPaymentsQuery.data?.data ?? [];

  const memberChitCounts = new Map<string, number>();
  for (const enr of enrollments) {
    memberChitCounts.set(enr.member.id, (memberChitCounts.get(enr.member.id) ?? 0) + 1);
  }

  const enrollmentOblTotals = new Map<
    string,
    { duePaise: number; paidPaise: number; outstandingPaise: number }
  >();
  for (const obl of groupObligations) {
    const cur = enrollmentOblTotals.get(obl.enrollmentId) ?? {
      duePaise: 0,
      paidPaise: 0,
      outstandingPaise: 0,
    };
    cur.duePaise += obl.totalDuePaise;
    cur.paidPaise += obl.paidAmountPaise;
    cur.outstandingPaise += obl.outstandingAmountPaise;
    enrollmentOblTotals.set(obl.enrollmentId, cur);
  }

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
          <>
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
              <div>
                <p className="font-semibold">{t("adminOps.groupDetail.elaPolicyTitle")}</p>
                <p className="mt-0.5">{t("adminOps.groupDetail.elaPolicyDescription")}</p>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>
                  {t("adminOps.groupDetail.elaScheduleHeading", { count: elaCycles.length })}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                {elaCycles.length === 0 ? (
                  <div className="p-5 text-xs text-[var(--text-secondary)]">
                    {t("adminOps.groupDetail.elaEmptySchedule")}
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--bg-canvas)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-2.5">{t("adminOps.unifiedNew.ela.colCycle")}</th>
                        <th className="px-4 py-2.5">{t("adminOps.unifiedNew.ela.colMonthLabel")}</th>
                        <th className="px-4 py-2.5">{t("adminOps.unifiedNew.ela.colDueDateOpt")}</th>
                        <th className="px-4 py-2.5 text-right">{t("adminOps.unifiedNew.ela.colContribution")}</th>
                        <th className="px-4 py-2.5 text-right">{t("adminOps.unifiedNew.ela.colPayout")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-soft)]">
                      {elaCycles.map((c) => (
                        <tr key={c.cycleNumber}>
                          <td className="px-4 py-2 font-semibold tabular-nums">
                            {t("adminOps.unifiedNew.ela.cycleLabel", { cycle: c.cycleNumber })}
                          </td>
                          <td className="px-4 py-2 text-[var(--text-secondary)]">
                            {c.monthLabel ?? "—"}
                          </td>
                          <td className="px-4 py-2 tabular-nums text-[var(--text-secondary)]">
                            {c.dueDate ? formatDateDDMMYYYY(c.dueDate) : "—"}
                          </td>
                          <td className="px-4 py-2 text-right font-semibold tabular-nums">
                            {formatPaiseToINR(c.contributionPaise)}
                          </td>
                          <td className="px-4 py-2 text-right font-semibold tabular-nums text-[#166534]">
                            {formatPaiseToINR(c.scheduledPayoutPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <>

        {/* Financial & Cash Position Cards */}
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

        {/* Enrollments Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#166534]" />
              <span>{t("adminOps.groupDetail.enrollmentsHeading", { count: enrollments.length })}</span>
            </CardTitle>
            <Button
              size="sm"
              disabled={group.status !== "DRAFT" && group.status !== "ACTIVE"}
              onClick={() => {
                setLatePreview(null);
                setEnrollOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> {t("adminOps.groupDetail.enrollAddSlot")}
            </Button>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {enrollments.length === 0 ? (
              <div className="p-6 text-xs text-[var(--text-secondary)]">
                {t("adminOps.groupDetail.noEnrollments")}
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                    <th className="px-5 py-3">{t("adminOps.groupDetail.enrollmentCode")}</th>
                    <th className="px-4 py-3">{t("common.member")}</th>
                    <th className="px-4 py-3">{t("adminOps.groupDetail.joiningMonth")}</th>
                    <th className="px-4 py-3">{t("adminOps.groupDetail.payoutStatus")}</th>
                    <th className="px-4 py-3">{t("adminOps.collections.totalOutstanding")}</th>
                    <th className="px-4 py-3">{t("common.status")}</th>
                    <th className="px-5 py-3 text-right">{t("adminOps.groupDetail.action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {enrollments.map((enr) => {
                    const memberCount = memberChitCounts.get(enr.member.id) ?? 1;
                    const totals = enrollmentOblTotals.get(enr.enrollmentId);
                    return (
                      <tr key={enr.enrollmentId}>
                        <td className="px-5 py-3 font-mono text-xs font-semibold">
                          {enr.enrollmentCode} {t("adminOps.groupDetail.slot", { number: enr.enrollmentNumber })}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/admin/members/${enr.member.id}`}
                              className="font-semibold text-[#166534] hover:underline"
                            >
                              {enr.member.name}
                            </Link>
                            {memberCount > 1 && (
                              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#166534] dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                                {t("adminOps.groupDetail.multiChitMemberBadge", { count: memberCount })}
                              </span>
                            )}
                          </div>
                          <span className="block text-[11px] text-[var(--text-secondary)]">
                            {enr.member.memberCode} • {enr.member.phoneNumber}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">{t("adminOps.groupDetail.monthN", { number: enr.joiningMonthNumber })}</td>
                        <td className="px-4 py-3 text-xs">
                          {enr.confirmedPayoutMonth
                            ? t("adminOps.groupDetail.disbursedMonth", { number: enr.confirmedPayoutMonth })
                            : t("adminOps.groupDetail.notReceived")}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums">
                          {totals
                            ? t("adminOps.groupDetail.duePaidOutstanding", {
                                due: formatPaiseToINR(totals.duePaise),
                                paid: formatPaiseToINR(totals.paidPaise),
                                outstanding: formatPaiseToINR(totals.outstandingPaise),
                              })
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={enr.status} />
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap space-x-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setInspectEnrollment(enr)}
                          >
                            <Eye className="h-3.5 w-3.5" /> {t("adminOps.groupDetail.viewObligations")}
                          </Button>
                          {group.status === "DRAFT" &&
                            enr.status === "ACTIVE" &&
                            !enr.confirmedPayoutMonth && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={cancelEnrollmentMutation.isPending}
                                onClick={() => cancelEnrollmentMutation.mutate(enr.enrollmentId)}
                              >
                                <XCircle className="h-3.5 w-3.5" /> {t("common.cancel")}
                              </Button>
                            )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Group Payment History */}
        <Card>
          <CardHeader>
            <CardTitle>
              {t("adminOps.groupDetail.recentPaymentsForGroup", { count: groupPayments.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {groupPayments.length === 0 ? (
              <p className="text-[var(--text-secondary)]">
                {t("adminOps.groupDetail.noPaymentsForGroup")}
              </p>
            ) : (
              groupPayments.slice(0, 15).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--border-soft)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#166534]">{p.paymentCode}</span>
                    <span className="text-[var(--text-secondary)] ml-2">
                      {formatDateDDMMYYYY(p.paymentDate)} • {p.paymentMethod}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums">{formatPaiseToINR(p.receivedAmountPaise)}</span>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Payout Schedule */}
        {group.payoutSchedule && group.payoutSchedule.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>
                {t("adminOps.groupDetail.scheduleTitle", { first: formatPaiseToINR(group.firstMonthPayoutPaise), final: formatPaiseToINR(group.finalMonthPayoutPaise) })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-2.5">{t("common.month")}</th>
                    <th className="px-4 py-2.5">{t("adminOps.groupDetail.dueDate")}</th>
                    <th className="px-4 py-2.5">{t("adminOps.groupDetail.baseContribution")}</th>
                    <th className="px-4 py-2.5 text-right">{t("adminOps.groupDetail.applicablePayout")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {group.payoutSchedule.map((row) => (
                    <tr key={row.monthNumber}>
                      <td className="px-4 py-2 font-medium">
                        M{row.monthNumber} ({row.monthLabel})
                      </td>
                      <td className="px-4 py-2 tabular-nums">{formatDateDDMMYYYY(row.dueDate)}</td>
                      <td className="px-4 py-2 tabular-nums">
                        {formatPaiseToINR(row.baseContributionPaise)}
                      </td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums text-[#166534]">
                        {formatPaiseToINR(row.payoutAmountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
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

      {/* Enroll Member / Late-Joining Modal */}
      <Modal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        title={t("adminOps.groupDetail.enrollTitle")}
        description={t("adminOps.groupDetail.enrollDescription")}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="enr-member" required>
              {t("adminOps.groupDetail.selectMember")}
            </Label>
            <Select
              id="enr-member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
            >
              <option value="">{t("adminOps.groupDetail.chooseMember")}</option>
              {(membersQuery.data?.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.memberCode})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="enr-month" required>
              {t("adminOps.groupDetail.joiningMonthLabel", { max: group.durationMonths })}
            </Label>
            <Input
              id="enr-month"
              type="number"
              min={1}
              max={group.durationMonths}
              value={joiningMonthNumber}
              onChange={(e) => {
                setJoiningMonthNumber(e.target.value);
                setLatePreview(null);
              }}
            />
          </div>

          {Number(joiningMonthNumber) > 1 && (
            <div className="space-y-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={previewLateMutation.isPending}
                onClick={() => previewLateMutation.mutate()}
              >
                {t("adminOps.groupDetail.previewLate")}
              </Button>
              {latePreview && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1">
                  <p>
                    {t("adminOps.groupDetail.previousDue", { count: latePreview.previousInstallmentCount })}:{" "}
                    <strong>{formatPaiseToINR(latePreview.previousMonthDuesPaise)}</strong>
                  </p>
                  <p>
                    {t("adminOps.groupDetail.joiningDue")}:{" "}
                    <strong>{formatPaiseToINR(latePreview.currentMonthDuePaise)}</strong>
                  </p>
                  <p>
                    {t("adminOps.groupDetail.totalPayable")}:{" "}
                    <strong>{formatPaiseToINR(latePreview.totalJoiningMonthPayablePaise)}</strong>
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEnrollOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={createEnrollmentMutation.isPending || !selectedMemberId}
              onClick={() => createEnrollmentMutation.mutate()}
            >
              {createEnrollmentMutation.isPending ? t("adminOps.groupDetail.enrolling") : t("adminOps.groupDetail.confirmEnrollment")}
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
