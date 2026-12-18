"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Edit3, FileText, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "@/lib/toast";
import { AdminShell } from "@/components/layouts/AdminShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader } from "@/components/tables";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal } from "@/components/ui/primitives";
import { membersService } from "@/services/members.service";
import { collectionsService, paymentsService } from "@/services/collections.service";
import { payoutRequestsService, payoutsService } from "@/services/payouts.service";
import { fundChitService } from "@/services/fund-chit.service";
import { receiptsService } from "@/services/receipts.service";
import { auditService, reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { formatDateDDMMYYYY, formatDateTimeIST, formatPaiseToINR, normalizeIndianPhoneToE164, triggerBlobDownload } from "@/lib/format";
import { useAppPreferences } from "@/i18n/I18nContext";
import type {
  BackendMemberStatus,
  CollectionItemView,
  ReportExportFormat,
  SafePayment,
} from "@/types/backend";

const TABS = [
  { id: "overview", labelKey: "adminCore.memberDetail.tabs.overview" },
  { id: "enrollments", labelKey: "adminCore.memberDetail.tabs.enrollments" },
  { id: "fund-chit", labelKey: "adminCore.memberDetail.tabs.fund_chit" },
  { id: "collections", labelKey: "adminCore.memberDetail.tabs.collections" },
  { id: "payments", labelKey: "adminCore.memberDetail.tabs.payments" },
  { id: "payouts", labelKey: "adminCore.memberDetail.tabs.payouts" },
  { id: "receipts", labelKey: "adminCore.memberDetail.tabs.receipts" },
  { id: "statement", labelKey: "adminCore.memberDetail.tabs.statement" },
  { id: "activity", labelKey: "adminCore.memberDetail.tabs.activity" },
] as const;

type TabId = (typeof TABS)[number]["id"];
const MEMBER_TAB_IDS: readonly TabId[] = TABS.map((t) => t.id);

function AdminMemberDetailsContent() {
  const { t, hasKey } = useAppPreferences();
  const params = useParams<{ id: string }>();
  const memberId = params.id;
  const queryClient = useQueryClient();

  const { activeTab, setActiveTab } = useUrlTabs<TabId>({
    allowedTabs: MEMBER_TAB_IDS,
    defaultTab: "overview",
  });
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");

  const memberQuery = useQuery({
    queryKey: queryKeys.members.detail(memberId),
    queryFn: () => membersService.getById(memberId),
  });

  const collectionsQuery = useQuery({
    queryKey: queryKeys.obligations.byMember(memberId),
    queryFn: () => collectionsService.listByMember(memberId, { limit: 100 }),
    enabled: activeTab === "collections" || activeTab === "overview",
  });

  const fundEnrollmentsQuery = useQuery({
    queryKey: queryKeys.fundChit.enrollments({ memberId, limit: 50 }),
    queryFn: () => fundChitService.listEnrollments({ memberId, limit: 50 }),
    enabled: activeTab === "fund-chit" || activeTab === "overview",
  });

  const fundAgreementsQuery = useQuery({
    queryKey: queryKeys.fundChit.fundAgreements({ memberId, limit: 50 } as Record<string, unknown>),
    queryFn: () => fundChitService.listFundAgreements({ limit: 100 }),
    enabled: activeTab === "fund-chit",
  });

  const paymentsQuery = useQuery({
    queryKey: queryKeys.payments.list({ memberId, limit: 50 }),
    queryFn: () => paymentsService.list({ memberId, limit: 50 }),
    enabled: activeTab === "payments" || activeTab === "overview",
  });

  const payoutsQuery = useQuery({
    queryKey: queryKeys.payouts.list({ memberId, limit: 50 }),
    queryFn: () => payoutsService.list({ memberId, limit: 50 }),
    enabled: activeTab === "payouts",
  });

  const payoutRequestsQuery = useQuery({
    queryKey: queryKeys.payoutRequests.list({ memberId, limit: 50 }),
    queryFn: () => payoutRequestsService.list({ memberId, limit: 50 }),
    enabled: activeTab === "payouts",
  });

  const receiptsQuery = useQuery({
    queryKey: queryKeys.receipts.list({ memberId, limit: 50 }),
    queryFn: () => receiptsService.list({ memberId, limit: 50 }),
    enabled: activeTab === "receipts",
  });

  const statementQuery = useQuery({
    queryKey: queryKeys.statements.view("members", memberId),
    queryFn: () => reportsService.fetchStatement("members", memberId),
    enabled: activeTab === "statement" || activeTab === "overview",
  });

  const auditQuery = useQuery({
    queryKey: queryKeys.auditLogs.list({ limit: 30 }),
    queryFn: () => auditService.list({ limit: 30 }),
    enabled: activeTab === "activity",
  });

  const statusMutation = useMutation({
    mutationFn: (nextStatus: BackendMemberStatus) => membersService.updateStatus(memberId, nextStatus),
    onSuccess: (updated) => {
      toast.success(t("adminCore.memberDetail.toast.statusChanged", { status: t(`status.${updated.status}`) }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      const normalized = normalizeIndianPhoneToE164(editPhone);
      if (!normalized) throw new Error(t("adminCore.memberDetail.errors.invalidMobile"));
      return membersService.update(memberId, {
        name: editName.trim(),
        phoneNumber: normalized,
        email: editEmail.trim() || undefined,
        address: editAddress.trim() || undefined,
        notes: editNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success(t("adminCore.memberDetail.toast.updated"));
      setEditOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const enableLoginMutation = useMutation({
    mutationFn: () => membersService.enableLogin(memberId, loginPassword.trim() || undefined),
    onSuccess: () => {
      toast.success(t("adminCore.memberDetail.toast.loginEnabled"));
      setLoginModalOpen(false);
      setLoginPassword("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disableLoginMutation = useMutation({
    mutationFn: () => membersService.disableLogin(memberId),
    onSuccess: () => {
      toast.success(t("adminCore.memberDetail.toast.loginDisabled"));
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleExportStatement = async (format: ReportExportFormat) => {
    try {
      const file = await reportsService.exportStatement("members", format, memberId);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("adminCore.memberDetail.toast.statementDownloaded", { format: format.toUpperCase() }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const collectionColumns = useMemo<ColumnDef<CollectionItemView, unknown>[]>(
    () => [
      {
        accessorKey: "obligationCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminCore.memberDetail.obligations.codeGroup")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <span className="font-mono">{row.original.obligationCode}</span>
            <span className="block text-[11px] text-[var(--text-secondary)]">
              {row.original.group?.groupCode ?? row.original.groupId} •{" "}
              {row.original.enrollment?.enrollmentCode ?? ""}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "monthNumber",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.month")} />
        ),
        cell: ({ row }) => (
          <span>
            {t("adminCore.memberDetail.monthShort", { number: String(row.original.monthNumber) })} (
            {row.original.obligationMonth})
          </span>
        ),
      },
      {
        accessorKey: "dueDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("pages.dueDate")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.dueDate)}</span>
        ),
      },
      {
        accessorKey: "totalDuePaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminCore.memberDetail.obligations.expected")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatPaiseToINR(row.original.totalDuePaise)}</span>
        ),
      },
      {
        accessorKey: "paidAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminCore.memberDetail.obligations.paid")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatPaiseToINR(row.original.paidAmountPaise)}</span>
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

  const paymentColumns = useMemo<ColumnDef<SafePayment, unknown>[]>(
    () => [
      {
        accessorKey: "paymentCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.memberDetail.payments.code")} />
        ),
        cell: ({ row }) => <span className="font-mono">{row.original.paymentCode}</span>,
      },
      {
        accessorKey: "paymentDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.date")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.paymentDate)}</span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.method")} />
        ),
        cell: ({ row }) => (
          <span>
            {hasKey(`methods.${row.original.paymentMethod}`)
              ? t(`methods.${row.original.paymentMethod}`)
              : row.original.paymentMethod}
          </span>
        ),
      },
      {
        accessorKey: "receivedAmountPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.amount")} />
        ),
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatPaiseToINR(row.original.receivedAmountPaise)}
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
    ],
    [hasKey, t],
  );

  if (memberQuery.isLoading) {
    return (
      <AdminShell title={t("adminCore.memberDetail.title")}>
        <LoadingState rows={6} />
      </AdminShell>
    );
  }

  if (memberQuery.isError || !memberQuery.data) {
    return (
      <AdminShell title={t("adminCore.memberDetail.title")}>
        <ErrorState error={memberQuery.error ?? new Error(t("adminCore.memberDetail.notFound"))} onRetry={() => void memberQuery.refetch()} />
      </AdminShell>
    );
  }

  const member = memberQuery.data;
  const statementRow = statementQuery.data?.data?.[0] as
    | {
        categoryBalances?: Record<string, number>;
      }
    | undefined;
  const balances = statementRow?.categoryBalances ?? {};

  return (
    <AdminShell
      title={`${member.name} (${member.memberCode})`}
      breadcrumbLabel={member.name}
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold">{member.name}</h2>
                <StatusBadge status={member.status} />
                <StatusBadge status={member.loginEnabled ? "ACTIVE" : "INACTIVE"} />
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {t("adminCore.memberDetail.summaryLine", { code: member.memberCode, mobile: member.phoneNumber, joined: formatDateDDMMYYYY(member.joinedAt), groups: String(member.distinctGroupCount), chits: String(member.totalEnrollments) })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditName(member.name);
                  setEditPhone(member.phoneNumber);
                  setEditEmail(member.email ?? "");
                  setEditAddress(member.address ?? "");
                  setEditNotes(member.notes ?? "");
                  setEditOpen(true);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" /> {t("adminCore.memberDetail.editProfile")}
              </Button>
              <Button
                variant={member.status === "ACTIVE" ? "outline" : "primary"}
                size="sm"
                disabled={statusMutation.isPending}
                onClick={() =>
                  statusMutation.mutate(member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")
                }
              >
                {member.status === "ACTIVE" ? t("adminCore.memberDetail.deactivate") : t("adminCore.memberDetail.reactivate")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tab Navigation */}
        <Tabs value={activeTab} onValueChange={(nextTab) => setActiveTab(nextTab as TabId)}>
          <TabsList ariaLabel={t("adminCore.memberDetail.title")}>
            {TABS.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {t(tab.labelKey)}
              </TabsTrigger>
            ))}
          </TabsList>

          {(() => {
            // A failed query must never be presented as ₹0 balances or "no records".
            const failed = [
              collectionsQuery,
              fundEnrollmentsQuery,
              fundAgreementsQuery,
              paymentsQuery,
              payoutsQuery,
              payoutRequestsQuery,
              receiptsQuery,
              statementQuery,
              auditQuery,
            ].find((q) => q.isError);
            return failed ? (
              <ErrorState
                title={t("adminCore.memberDetail.loadFailed")}
                error={failed.error}
                onRetry={() => void failed.refetch()}
              />
            ) : null;
          })()}

          <TabsContent value={activeTab} className="space-y-4">

        {activeTab === "overview" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent>
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminCore.memberDetail.overview.regularPaid")}
                </span>
                <span className="text-xl font-bold tabular-nums text-[#166534]">
                  {formatPaiseToINR(balances.regularChitContributionsPaidPaise ?? 0)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminCore.memberDetail.overview.fundPaid")}
                </span>
                <span className="text-xl font-bold tabular-nums text-[#166534]">
                  {formatPaiseToINR(balances.fundChitSavingsPaidPaise ?? 0)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminCore.memberDetail.overview.outstanding")}
                </span>
                <span className="text-xl font-bold tabular-nums text-[#D97706]">
                  {formatPaiseToINR(
                    (balances.regularChitOutstandingPaise ?? 0) +
                      (balances.fundChitSavingsOutstandingPaise ?? 0) +
                      (balances.penaltiesOutstandingPaise ?? 0),
                  )}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <span className="text-xs text-[var(--text-secondary)] block">
                  {t("adminCore.memberDetail.overview.fundPrincipal")}
                </span>
                <span className="text-xl font-bold tabular-nums">
                  {formatPaiseToINR(balances.fundPrincipalOutstandingPaise ?? 0)}
                </span>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "enrollments" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.enrollments.title", { count: String(member.groups.length) })}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {member.groups.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">{t("adminCore.memberDetail.enrollments.empty")}</p>
              ) : (
                member.groups.map((grp) => (
                  <div
                    key={grp.groupId}
                    className="rounded-xl border border-[var(--border-soft)] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/admin/groups/${grp.groupId}`}
                          className="font-semibold text-sm text-[#166534] hover:underline"
                        >
                          {grp.groupCode} — {grp.groupName}
                        </Link>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {t("adminCore.memberDetail.enrollments.groupLine", { count: String(grp.chitCount), base: formatPaiseToINR(grp.baseContributionPaise ?? 0) })}
                        </p>
                      </div>
                      <StatusBadge status={grp.groupStatus} />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {grp.enrollments.map((e) => (
                        <div
                          key={e.enrollmentId}
                          className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs flex items-center justify-between"
                        >
                          <span>
                            <strong>{e.enrollmentCode}</strong>{" "}
                            {t("adminCore.memberDetail.enrollments.chitLine", { number: String(e.enrollmentNumber), month: String(e.joiningMonthNumber) })}
                          </span>
                          <StatusBadge status={e.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "fund-chit" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.fund.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {fundEnrollmentsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (fundEnrollmentsQuery.data?.data ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  {t("adminCore.memberDetail.fund.empty")}
                </p>
              ) : (
                <div className="space-y-3">
                  {(fundEnrollmentsQuery.data?.data ?? []).map((fe) => (
                    <div
                      key={fe.id}
                      className="rounded-xl border border-[var(--border-soft)] p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold">{fe.enrollmentCode}</p>
                        <p className="text-[var(--text-secondary)]">
                          {t("adminCore.memberDetail.fund.enrollmentLine", { savings: formatPaiseToINR(fe.savingsAmountPaise), scheduled: formatPaiseToINR(fe.totalScheduledSavingsPaise), cycle: String(fe.joiningCycleNumber) })}
                        </p>
                      </div>
                      <StatusBadge status={fe.status} />
                    </div>
                  ))}
                  {(fundAgreementsQuery.data?.data ?? [])
                    .filter((a) => a.memberId === memberId)
                    .map((ag) => (
                      <div
                        key={ag.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/40 dark:bg-amber-950/20 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold">{ag.agreementCode}</p>
                          <p className="text-[var(--text-secondary)]">
                            {t("adminCore.memberDetail.fund.agreementLine", { approved: formatPaiseToINR(ag.approvedPrincipalPaise), distributed: formatPaiseToINR(ag.totalDistributedPrincipalPaise), outstanding: formatPaiseToINR(ag.outstandingPrincipalPaise) })}
                          </p>
                        </div>
                        <StatusBadge status={ag.agreementStatus} />
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "collections" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.obligations.title")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={collectionColumns}
                data={collectionsQuery.data?.data ?? []}
                getRowId={(o) => o.id}
                isLoading={collectionsQuery.isLoading}
                isError={collectionsQuery.isError}
                error={collectionsQuery.error}
                onRetry={() => void collectionsQuery.refetch()}
                emptyTitle={t("adminCore.memberDetail.obligations.empty")}
              />
            </CardContent>
          </Card>
        )}

        {activeTab === "payments" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.payments.title")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={paymentColumns}
                data={paymentsQuery.data?.data ?? []}
                getRowId={(p) => p.id}
                isLoading={paymentsQuery.isLoading}
                isError={paymentsQuery.isError}
                error={paymentsQuery.error}
                onRetry={() => void paymentsQuery.refetch()}
                emptyTitle={t("adminCore.memberDetail.payments.empty")}
              />
            </CardContent>
          </Card>
        )}

        {activeTab === "payouts" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.payouts.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {payoutRequestsQuery.isLoading || payoutsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (
                <>
                  {(payoutRequestsQuery.data?.data ?? []).map((r) => (
                    <div
                      key={r.requestId}
                      className="rounded-xl border border-[var(--border-soft)] p-3 text-xs flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold">{r.requestCode}</span> •{" "}
                        {t("adminCore.memberDetail.payouts.requestLine", { month: String(r.requestedGroupMonth), amount: formatPaiseToINR(r.originalQuotedAmountPaise) })}
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                  {(payoutsQuery.data?.data ?? []).map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-semibold">{p.payoutCode}</span> •{" "}
                        {t("adminCore.memberDetail.payouts.disbursedLine", { month: String(p.applicablePayoutGroupMonth), amount: formatPaiseToINR(p.payoutAmountPaise), date: formatDateDDMMYYYY(p.disbursementDate) })}
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  ))}
                  {(payoutRequestsQuery.data?.data ?? []).length === 0 &&
                    (payoutsQuery.data?.data ?? []).length === 0 && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {t("adminCore.memberDetail.payouts.empty")}
                      </p>
                    )}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "receipts" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.receipts.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {receiptsQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (receiptsQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  title={t("adminCore.memberDetail.receipts.emptyTitle")}
                  description={t("adminCore.memberDetail.receipts.emptyDesc")}
                  icon={FileText}
                />
              ) : (
                (receiptsQuery.data?.data ?? []).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-soft)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#166534]">
                        {r.receiptNumber}
                      </span>{" "}
                      • {hasKey(`adminCore.memberDetail.receiptTypes.${r.receiptType}`) ? t(`adminCore.memberDetail.receiptTypes.${r.receiptType}`) : r.receiptType.replace(/_/g, " ")} • {formatDateDDMMYYYY(r.paymentDate)}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums">{formatPaiseToINR(r.amountPaise)}</span>
                      <StatusBadge status={r.status} />
                      <Link href={`/admin/receipts?id=${r.id}`}>
                        <Button size="sm" variant="outline">
                          {t("adminCore.memberDetail.receipts.viewPdf")}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "statement" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#166534]" />
                  <span>{t("adminCore.memberDetail.login.title")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p>
                  {t("adminCore.memberDetail.login.status")}:{" "}
                  <strong>{member.loginEnabled ? t("adminCore.memberDetail.login.enabled") : t("adminCore.memberDetail.login.disabled")}</strong>
                </p>
                <p className="text-[var(--text-secondary)]">
                  {t("adminCore.memberDetail.login.note")}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {!member.loginEnabled ? (
                    <Button size="sm" onClick={() => setLoginModalOpen(true)}>
                      <KeyRound className="h-3.5 w-3.5" /> {t("adminCore.memberDetail.login.enable")}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={disableLoginMutation.isPending}
                      onClick={() => disableLoginMutation.mutate()}
                    >
                      {t("adminCore.memberDetail.login.disable")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("adminCore.memberDetail.statement.title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-[var(--text-secondary)]">
                  {t("adminCore.memberDetail.statement.desc")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void handleExportStatement("pdf")}>
                    <Download className="h-3.5 w-3.5" /> {t("adminCore.memberDetail.statement.pdf")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleExportStatement("xlsx")}>
                    <Download className="h-3.5 w-3.5" /> {t("adminCore.memberDetail.statement.excel")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleExportStatement("csv")}>
                    <Download className="h-3.5 w-3.5" /> CSV
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "activity" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminCore.memberDetail.activity.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {auditQuery.isLoading ? (
                <LoadingState rows={3} />
              ) : (
                (auditQuery.data?.data ?? [])
                  .filter(
                    (log) =>
                      log.entityId === memberId ||
                      member.groups.some((g) => g.groupId === log.groupId),
                  )
                  .slice(0, 15)
                  .map((log) => (
                    <div key={log.id} className="rounded-xl border border-[var(--border-soft)] p-3">
                      <div className="flex justify-between font-medium">
                        <span>{log.action}</span>
                        <span className="text-[var(--text-secondary)] tabular-nums">
                          {formatDateTimeIST(log.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {log.entityType}: {log.entityId} {log.reason ? `• ${log.reason}` : ""}
                      </p>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={t("adminCore.memberDetail.edit.title")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="m-name" required>
              {t("pages.fullName")}
            </Label>
            <Input id="m-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="m-phone" required>
              {t("pages.mobile")}
            </Label>
            <Input id="m-phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="m-email">{t("adminCore.memberDetail.edit.email")}</Label>
            <Input id="m-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="m-address">{t("adminCore.memberDetail.edit.address")}</Label>
            <Input id="m-address" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="m-notes">{t("common.notes")}</Label>
            <Input id="m-notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? t("common.saving") : t("adminCore.memberDetail.edit.save")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Enable Login Modal */}
      <Modal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        title={t("adminCore.memberDetail.enableModal.title")}
        description={t("adminCore.memberDetail.enableModal.desc")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enableLoginMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="enable-login-pass">{t("adminCore.memberDetail.enableModal.passwordLabel")}</Label>
            <Input
              id="enable-login-pass"
              type="password"
              placeholder={t("adminCore.memberDetail.enableModal.passwordPlaceholder")}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setLoginModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={enableLoginMutation.isPending}>
              {enableLoginMutation.isPending ? t("adminCore.memberDetail.enableModal.enabling") : t("adminCore.memberDetail.enableModal.submit")}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}

export default function AdminMemberDetailsPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="">
          <LoadingState rows={5} />
        </AdminShell>
      }
    >
      <AdminMemberDetailsContent />
    </Suspense>
  );
}
