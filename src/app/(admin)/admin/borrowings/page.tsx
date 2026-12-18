"use client";

import React, { Suspense, useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "@/lib/toast";
import { Landmark, Plus, ArrowLeftRight, DollarSign, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader, DataTablePagination } from "@/components/tables";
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
import {
  borrowingInterestService,
  borrowingsService,
  fundingSourcesService,
  interGroupFundingService,
} from "@/services/borrowings.service";
import { groupsService } from "@/services/groups.service";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import {
  formatBpsToPercent,
  formatDateDDMMYYYY,
  formatPaiseToINR,
  generateIdempotencyKey,
  getTodayIstDate,
  rupeesToPaise,
  triggerBlobDownload,
} from "@/lib/format";
import { buildServerPagination } from "@/lib/table-utils";
import { useAppPreferences } from "@/i18n/I18nContext";
import type {
  BackendPaymentMethod,
  BorrowingDetailsView,
  BorrowingInterestType,
  FundingSourceType,
  SafeFundingSource,
  SafeInterestObligation,
} from "@/types/backend";

const BORROWING_TABS = ["agreements", "sources", "interest", "intergroup"] as const;
type BorrowingTab = (typeof BORROWING_TABS)[number];

function AdminBorrowingsContent() {
  const { t, hasKey } = useAppPreferences();
  const queryClient = useQueryClient();
  const { activeTab: tab, setActiveTab: setTab } = useUrlTabs<BorrowingTab>({
    allowedTabs: BORROWING_TABS,
    defaultTab: "agreements",
  });
  const [agreementsPage, setAgreementsPage] = useState(1);
  const [agreementsLimit, setAgreementsLimit] = useState(20);
  const [sourcesPage, setSourcesPage] = useState(1);
  const [sourcesLimit, setSourcesLimit] = useState(20);
  const [interestPage, setInterestPage] = useState(1);
  const [interestLimit, setInterestLimit] = useState(20);
  const [interGroupPage, setInterGroupPage] = useState(1);
  const [interGroupLimit, setInterGroupLimit] = useState(20);

  // Funding Source Create
  const [fsOpen, setFsOpen] = useState(false);
  const [fsName, setFsName] = useState("");
  const [fsType, setFsType] = useState<FundingSourceType>("INDIVIDUAL");
  const [fsPhone, setFsPhone] = useState("");

  // Create Borrowing
  const [borOpen, setBorOpen] = useState(false);
  const [borGroupId, setBorGroupId] = useState("");
  const [borSourceId, setBorSourceId] = useState("");
  const [borAmount, setBorAmount] = useState("100000");
  const [borIntType, setBorIntType] = useState<BorrowingInterestType>("PERCENTAGE");
  const [borRateBps, setBorRateBps] = useState("150");
  const [borFixedInt, setBorFixedInt] = useState("1500");
  const [borPurpose, setBorPurpose] = useState("");

  // Drawdown Receipt
  const [receiptTarget, setReceiptTarget] = useState<BorrowingDetailsView | null>(null);
  const [recAmt, setRecAmt] = useState("");
  const [recDate, setRecDate] = useState(getTodayIstDate());
  const [recMethod, setRecMethod] = useState<BackendPaymentMethod>("BANK_TRANSFER");
  const [recRef, setRecRef] = useState("");
  const [recKey, setRecKey] = useState("");

  // Repay Principal
  const [repayTarget, setRepayTarget] = useState<BorrowingDetailsView | null>(null);
  const [repayAmt, setRepayAmt] = useState("");
  const [repayDate, setRepayDate] = useState(getTodayIstDate());
  const [repayMethod, setRepayMethod] = useState<BackendPaymentMethod>("BANK_TRANSFER");
  const [repayRef, setRepayRef] = useState("");
  const [repayKey, setRepayKey] = useState("");

  // Pay Interest Modal
  const [payIntBorrowing, setPayIntBorrowing] = useState<BorrowingDetailsView | null>(null);
  const [payIntDueId, setPayIntDueId] = useState("");
  const [payIntAmt, setPayIntAmt] = useState("");
  const [payIntDate, setPayIntDate] = useState(getTodayIstDate());
  const [payIntKey, setPayIntKey] = useState("");

  // Inter-Group Create
  const [igOpen, setIgOpen] = useState(false);
  const [igBorrowingGroup, setIgBorrowingGroup] = useState("");
  const [igLendingGroup, setIgLendingGroup] = useState("");
  const [igAmount, setIgAmount] = useState("50000");

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const sourcesQuery = useQuery({
    queryKey: queryKeys.fundingSources.list({ page: sourcesPage, limit: sourcesLimit }),
    queryFn: () => fundingSourcesService.list({ page: sourcesPage, limit: sourcesLimit }),
    placeholderData: keepPreviousData,
  });

  const borrowingsQuery = useQuery({
    queryKey: queryKeys.borrowings.list({ page: agreementsPage, limit: agreementsLimit }),
    queryFn: () => borrowingsService.list({ page: agreementsPage, limit: agreementsLimit }),
    placeholderData: keepPreviousData,
  });

  const interestQuery = useQuery({
    queryKey: queryKeys.borrowingInterest.list({ page: interestPage, limit: interestLimit }),
    queryFn: () => borrowingInterestService.list({ page: interestPage, limit: interestLimit }),
    enabled: tab === "interest",
    placeholderData: keepPreviousData,
  });

  const interGroupQuery = useQuery({
    queryKey: queryKeys.interGroupFunding.list({ page: interGroupPage, limit: interGroupLimit }),
    queryFn: () => interGroupFundingService.list({ page: interGroupPage, limit: interGroupLimit }),
    enabled: tab === "intergroup",
    retry: false,
    placeholderData: keepPreviousData,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.borrowings.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.fundingSources.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.borrowingInterest.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.interGroupFunding.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
  };

  const createFsMutation = useMutation({
    mutationFn: () =>
      fundingSourcesService.create({
        name: fsName.trim(),
        sourceType: fsType,
        phoneNumber: fsPhone.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(t("adminFinance.borrowings.sourceAdded", { code: created.fundingSourceCode }));
      setFsOpen(false);
      setFsName("");
      setFsPhone("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createBorMutation = useMutation({
    mutationFn: () => {
      const principalPaise = rupeesToPaise(borAmount);
      if (!principalPaise || principalPaise <= 0) throw new Error(t("adminFinance.borrowings.errInvalidPrincipal"));
      return borrowingsService.create({
        borrowingGroupId: borGroupId,
        sourceType: "EXTERNAL",
        fundingSourceId: borSourceId,
        approvedPrincipalPaise: principalPaise,
        interestType: borIntType,
        monthlyInterestRateBps: borIntType === "PERCENTAGE" ? Number(borRateBps) : undefined,
        originalMonthlyInterestPaise:
          borIntType === "FIXED_AMOUNT" ? (rupeesToPaise(borFixedInt) ?? 0) : undefined,
        purpose: borPurpose.trim() || undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(t("adminFinance.borrowings.agreementCreated", { code: created.borrowingCode }));
      setBorOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveBorMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.approve(id, "Approved by admin"),
    onSuccess: () => {
      toast.success(t("adminFinance.borrowings.approved"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const closeDrawdownMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.closeDrawdown(id, "Remaining drawdown closed"),
    onSuccess: () => {
      toast.success(t("adminFinance.borrowings.drawdownClosed"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const closeAgreementMutation = useMutation({
    mutationFn: (id: string) => borrowingsService.closeAgreement(id, "Full settlement complete"),
    onSuccess: () => {
      toast.success(t("adminFinance.borrowings.agreementClosed"));
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const receiptMutation = useMutation({
    mutationFn: () => {
      if (!receiptTarget) throw new Error(t("adminFinance.borrowings.errNoBorrowing"));
      const amtPaise = rupeesToPaise(recAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error(t("adminFinance.borrowings.errDrawdownAmount"));
      return borrowingsService.recordReceipt(
        receiptTarget.id,
        {
          receivedAmountPaise: amtPaise,
          receivedDate: recDate,
          paymentMethod: recMethod,
          referenceNumber: recRef.trim() || undefined,
        },
        recKey,
      );
    },
    onSuccess: (res) => {
      toast.success(t("adminFinance.borrowings.receiptRecorded", { code: res.borrowingReceiptCode }));
      setReceiptTarget(null);
      setRecKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const repayMutation = useMutation({
    mutationFn: () => {
      if (!repayTarget) throw new Error(t("adminFinance.borrowings.errNoBorrowing"));
      const amtPaise = rupeesToPaise(repayAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error(t("adminFinance.borrowings.errRepaymentAmount"));
      return borrowingsService.repayPrincipal(
        repayTarget.id,
        {
          repaymentAmountPaise: amtPaise,
          repaymentDate: repayDate,
          paymentMethod: repayMethod,
          referenceNumber: repayRef.trim() || undefined,
        },
        repayKey,
      );
    },
    onSuccess: (res) => {
      toast.success(t("adminFinance.borrowings.repaymentPosted", { code: res.repaymentCode }));
      setRepayTarget(null);
      setRepayKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const generateInterestMutation = useMutation({
    mutationFn: () => borrowingInterestService.generate({}, generateIdempotencyKey("bint")),
    onSuccess: (res) => {
      toast.success(
        t("adminFinance.borrowings.interestGenerated", { count: String(res.generatedCount), period: res.targetPeriod }),
      );
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const payInterestMutation = useMutation({
    mutationFn: () => {
      if (!payIntBorrowing || !payIntDueId) throw new Error(t("adminFinance.borrowings.errSelectDue"));
      const amtPaise = rupeesToPaise(payIntAmt);
      if (!amtPaise || amtPaise <= 0) throw new Error(t("adminFinance.borrowings.errInterestAmount"));
      return borrowingsService.payInterest(
        payIntBorrowing.id,
        {
          paidAmountPaise: amtPaise,
          paymentDate: payIntDate,
          paymentMethod: "BANK_TRANSFER",
          allocations: [{ interestObligationId: payIntDueId, allocatedAmountPaise: amtPaise }],
        },
        payIntKey,
      );
    },
    onSuccess: (res) => {
      toast.success(t("adminFinance.borrowings.interestPaid", { code: res.interestPaymentCode }));
      setPayIntBorrowing(null);
      setPayIntKey("");
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createIgMutation = useMutation({
    mutationFn: () => {
      const principalPaise = rupeesToPaise(igAmount);
      if (!principalPaise || principalPaise <= 0) throw new Error(t("adminFinance.borrowings.errPositiveAmount"));
      return interGroupFundingService.create({
        borrowingGroupId: igBorrowingGroup,
        lendingGroupId: igLendingGroup,
        approvedPrincipalPaise: principalPaise,
        interestType: "PERCENTAGE",
        monthlyInterestRateBps: 100,
      });
    },
    onSuccess: () => {
      toast.success(t("adminFinance.borrowings.interGroupCreated"));
      setIgOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const exportBorrowingReport = async () => {
    try {
      const file = await reportsService.exportReport("borrowings", "xlsx");
      triggerBlobDownload(file.blob, file.filename);
      toast.success(t("adminFinance.borrowings.exported"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const sourceColumns = useMemo<ColumnDef<SafeFundingSource, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.colCodeName")} />
        ),
        cell: ({ row }) => (
          <div>
            <span className="font-mono text-xs text-[#166534] block">
              {row.original.fundingSourceCode}
            </span>
            <span className="font-semibold">{row.original.name}</span>
          </div>
        ),
      },
      {
        accessorKey: "sourceType",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.colType")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs">
            {hasKey(`adminFinance.borrowings.sourceTypes.${row.original.sourceType}`)
              ? t(`adminFinance.borrowings.sourceTypes.${row.original.sourceType}`)
              : row.original.sourceType}
          </span>
        ),
      },
      {
        id: "contact",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.colContact")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs">{row.original.phoneNumber ?? row.original.email ?? "—"}</span>
        ),
      },
      {
        accessorKey: "outstandingPrincipalPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.outstandingPrincipalShort")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-bold tabular-nums">
            {formatPaiseToINR(row.original.outstandingPrincipalPaise)}
          </span>
        ),
      },
      {
        accessorKey: "outstandingInterestPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.colOutstandingInterest")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums text-[#D97706]">
            {formatPaiseToINR(row.original.outstandingInterestPaise)}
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

  const interestColumns = useMemo<ColumnDef<SafeInterestObligation, unknown>[]>(
    () => [
      {
        accessorKey: "interestDueCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.colCodePeriod")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono">
            {row.original.interestDueCode} ({row.original.interestPeriod})
          </span>
        ),
      },
      {
        accessorKey: "dueDate",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.colDueDate")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatDateDDMMYYYY(row.original.dueDate)}</span>
        ),
      },
      {
        accessorKey: "openingPrincipalPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.colOpeningPrincipal")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPaiseToINR(row.original.openingPrincipalPaise)}
          </span>
        ),
      },
      {
        accessorKey: "interestDuePaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.colInterestDue")}
          />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatPaiseToINR(row.original.interestDuePaise)}</span>
        ),
      },
      {
        accessorKey: "interestOutstandingPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.colOutstanding")}
          />
        ),
        cell: ({ row }) => (
          <span className="font-bold tabular-nums text-[#DC2626]">
            {formatPaiseToINR(row.original.interestOutstandingPaise)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => (
          <StatusBadge status={row.original.isOverdue ? "OVERDUE" : row.original.status} />
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) => {
          const io = row.original;
          if (io.interestOutstandingPaise <= 0) return null;
          return (
            <div className="text-right">
              <Button
                size="sm"
                onClick={() => {
                  const bor = (borrowingsQuery.data?.data ?? []).find(
                    (x) => x.id === io.borrowingId,
                  );
                  if (!bor) return;
                  setPayIntBorrowing(bor);
                  setPayIntDueId(io.id);
                  setPayIntAmt(String(io.interestOutstandingPaise / 100));
                  setPayIntDate(getTodayIstDate());
                  setPayIntKey(generateIdempotencyKey("intpay"));
                }}
              >
                {t("adminFinance.borrowings.payInterest")}
              </Button>
            </div>
          );
        },
      },
    ],
    [borrowingsQuery.data?.data, t],
  );

  const interGroupColumns = useMemo<ColumnDef<BorrowingDetailsView, unknown>[]>(
    () => [
      {
        accessorKey: "borrowingCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.agreement")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-[#166534]">
            {row.original.borrowingCode}
          </span>
        ),
      },
      {
        id: "lender",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminFinance.borrowings.lenderLabel")} />
        ),
        cell: ({ row }) => (
          <span>{row.original.lendingGroupSummary?.name ?? row.original.lendingGroupId ?? "—"}</span>
        ),
      },
      {
        id: "borrower",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("adminFinance.borrowings.borrowerLabel")}
          />
        ),
        cell: ({ row }) => (
          <span>{row.original.borrowingGroupSummary?.name ?? row.original.borrowingGroupId}</span>
        ),
      },
      {
        accessorKey: "approvedPrincipalPaise",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.amount")} />
        ),
        cell: ({ row }) => (
          <span className="font-bold tabular-nums">
            {formatPaiseToINR(row.original.totalReceivedPrincipalPaise)} /{" "}
            {formatPaiseToINR(row.original.approvedPrincipalPaise)}
          </span>
        ),
      },
      {
        accessorKey: "agreementStatus",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.agreementStatus} />,
      },
    ],
    [t],
  );

  return (
    <AdminShell
      title={t("adminFinance.borrowings.pageTitle")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("adminFinance.borrowings.breadcrumb") },
      ]}
    >
      <div className="space-y-5">
        <Tabs value={tab} onValueChange={(nextTab) => setTab(nextTab as BorrowingTab)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList ariaLabel={t("nav.borrowings")} className="flex-1 min-w-0">
              <TabsTrigger value="agreements">
                {t("adminFinance.borrowings.tabAgreements")}
              </TabsTrigger>
              <TabsTrigger value="sources">
                {t("adminFinance.borrowings.tabSources")}
              </TabsTrigger>
              <TabsTrigger value="interest">
                {t("adminFinance.borrowings.tabInterest")}
              </TabsTrigger>
              <TabsTrigger value="intergroup">
                {t("adminFinance.borrowings.tabInterGroup")}
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void exportBorrowingReport()}>
                {t("adminFinance.borrowings.exportExcel")}
              </Button>
              {tab === "sources" ? (
                <Button size="sm" onClick={() => setFsOpen(true)}>
                  <Plus className="h-4 w-4" /> {t("adminFinance.borrowings.addSource")}
                </Button>
              ) : tab === "intergroup" ? (
                <Button size="sm" onClick={() => setIgOpen(true)}>
                  <Plus className="h-4 w-4" /> {t("adminFinance.borrowings.newTransfer")}
                </Button>
              ) : tab === "interest" ? (
                <Button
                  size="sm"
                  disabled={generateInterestMutation.isPending}
                  onClick={() => generateInterestMutation.mutate()}
                >
                  {t("adminFinance.borrowings.generateInterest")}
                </Button>
              ) : (
                <Button size="sm" onClick={() => setBorOpen(true)}>
                  <Plus className="h-4 w-4" /> {t("adminFinance.borrowings.newAgreement")}
                </Button>
              )}
            </div>
          </div>

          <TabsContent value={tab} className="space-y-4">

        {/* Agreements Tab */}
        {tab === "agreements" && (
          <>
            {borrowingsQuery.isError ? (
              <ErrorState error={borrowingsQuery.error} />
            ) : borrowingsQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : (borrowingsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title={t("adminFinance.borrowings.emptyTitle")}
                description={t("adminFinance.borrowings.emptyDesc")}
                icon={Landmark}
              />
            ) : (
              <div className="space-y-3">
                {(borrowingsQuery.data?.data ?? []).map((b) => (
                  <Card key={b.id}>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-xs text-[#166534]">
                              {b.borrowingCode}
                            </span>
                            <StatusBadge status={b.agreementStatus} />
                            <StatusBadge status={b.receiptStatus} />
                            <StatusBadge status={b.repaymentStatus} />
                          </div>
                          <p className="text-sm font-semibold mt-1">
                            {b.borrowingGroupSummary?.groupCode ?? b.borrowingGroupId} ←{" "}
                            {b.fundingSourceSummary?.name ??
                              b.lendingGroupSummary?.name ??
                              b.sourceType}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {b.interestType === "PERCENTAGE"
                              ? t("adminFinance.borrowings.interestPct", { rate: formatBpsToPercent(b.monthlyInterestRateBps) })
                              : t("adminFinance.borrowings.interestFixed", { amount: formatPaiseToINR(b.originalMonthlyInterestPaise) })}{" "}
                            • {t("adminFinance.borrowings.interestFooter")}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[var(--bg-canvas)] rounded-xl p-2.5 border border-[var(--border-soft)]">
                          <div>
                            <span className="text-[var(--text-secondary)] block">{t("adminFinance.borrowings.approvedLabel")}</span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(b.approvedPrincipalPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">{t("adminFinance.borrowings.receivedCash")}</span>
                            <strong className="tabular-nums text-[#166534]">
                              {formatPaiseToINR(b.totalReceivedPrincipalPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">{t("adminFinance.borrowings.undrawn")}</span>
                            <strong className="tabular-nums">
                              {formatPaiseToINR(b.availableDrawdownPaise)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-secondary)] block">{t("adminFinance.borrowings.outstandingPrincipalShort")}</span>
                            <strong className="tabular-nums text-[#DC2626]">
                              {formatPaiseToINR(b.outstandingPrincipalPaise)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-soft)]">
                        {b.agreementStatus === "PENDING" && (
                          <Button size="sm" onClick={() => approveBorMutation.mutate(b.id)}>
                            {t("adminFinance.borrowings.approveFacility")}
                          </Button>
                        )}
                        {(b.agreementStatus === "APPROVED" || b.agreementStatus === "ACTIVE") &&
                          b.availableDrawdownPaise > 0 &&
                          !b.drawdownClosed && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setReceiptTarget(b);
                                setRecAmt(String(b.availableDrawdownPaise / 100));
                                setRecDate(getTodayIstDate());
                                setRecMethod("BANK_TRANSFER");
                                setRecRef("");
                                setRecKey(generateIdempotencyKey("borrec"));
                              }}
                            >
                              <DollarSign className="h-3.5 w-3.5" /> {t("adminFinance.borrowings.recordReceipt")}
                            </Button>
                          )}
                        {b.availableDrawdownPaise > 0 && !b.drawdownClosed && b.agreementStatus !== "PENDING" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => closeDrawdownMutation.mutate(b.id)}
                          >
                            {t("adminFinance.borrowings.closeDrawdown")}
                          </Button>
                        )}
                        {b.outstandingPrincipalPaise > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRepayTarget(b);
                              setRepayAmt(String(b.outstandingPrincipalPaise / 100));
                              setRepayDate(getTodayIstDate());
                              setRepayMethod("BANK_TRANSFER");
                              setRepayRef("");
                              setRepayKey(generateIdempotencyKey("borrep"));
                            }}
                          >
                            {t("adminFinance.borrowings.repayPrincipal")}
                          </Button>
                        )}
                        {b.outstandingPrincipalPaise === 0 &&
                          b.totalInterestOutstandingPaise === 0 &&
                          b.drawdownClosed &&
                          b.agreementStatus !== "CLOSED" && (
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() => closeAgreementMutation.mutate(b.id)}
                            >
                              {t("adminFinance.borrowings.closeAgreement")}
                            </Button>
                          )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {borrowingsQuery.data?.meta && (
                  <Card>
                    <DataTablePagination
                      page={borrowingsQuery.data.meta.page}
                      limit={borrowingsQuery.data.meta.limit}
                      total={borrowingsQuery.data.meta.total}
                      totalPages={borrowingsQuery.data.meta.totalPages}
                      onPageChange={setAgreementsPage}
                      onPageSizeChange={(nextLimit) => {
                        setAgreementsLimit(nextLimit);
                        setAgreementsPage(1);
                      }}
                      disabled={borrowingsQuery.isFetching}
                    />
                  </Card>
                )}
              </div>
            )}
          </>
        )}

        {/* Funding Sources Tab */}
        {tab === "sources" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminFinance.borrowings.sourcesTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={sourceColumns}
                data={sourcesQuery.data?.data ?? []}
                getRowId={(fs) => fs.id}
                manualSorting
                pagination={buildServerPagination(
                  sourcesQuery.data?.meta,
                  sourcesPage,
                  sourcesLimit,
                  setSourcesPage,
                  (nextLimit) => {
                    setSourcesLimit(nextLimit);
                    setSourcesPage(1);
                  },
                )}
                isLoading={sourcesQuery.isLoading}
                isFetching={sourcesQuery.isFetching}
                isError={sourcesQuery.isError}
                error={sourcesQuery.error}
                onRetry={() => void sourcesQuery.refetch()}
                emptyTitle={t("adminFinance.borrowings.noSources")}
                mobileCardRender={(fs) => (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[#166534]">{fs.fundingSourceCode}</span>
                        <p className="font-semibold text-sm">{fs.name}</p>
                        <p className="text-[var(--text-secondary)]">
                          {fs.phoneNumber ?? fs.email ?? "—"}
                        </p>
                      </div>
                      <StatusBadge status={fs.status} />
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-[var(--border-soft)] tabular-nums">
                      <span>{formatPaiseToINR(fs.outstandingPrincipalPaise)}</span>
                      <span className="text-[#D97706]">{formatPaiseToINR(fs.outstandingInterestPaise)}</span>
                    </div>
                  </div>
                )}
              />
            </CardContent>
          </Card>
        )}

        {/* Interest Dues Tab */}
        {tab === "interest" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("adminFinance.borrowings.interestTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={interestColumns}
                data={interestQuery.data?.data ?? []}
                getRowId={(io) => io.id}
                manualSorting
                pagination={buildServerPagination(
                  interestQuery.data?.meta,
                  interestPage,
                  interestLimit,
                  setInterestPage,
                  (nextLimit) => {
                    setInterestLimit(nextLimit);
                    setInterestPage(1);
                  },
                )}
                isLoading={interestQuery.isLoading}
                isFetching={interestQuery.isFetching}
                isError={interestQuery.isError}
                error={interestQuery.error}
                onRetry={() => void interestQuery.refetch()}
                emptyTitle={t("adminFinance.borrowings.noInterest")}
                mobileCardRender={(io) => (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold">
                          {io.interestDueCode} ({io.interestPeriod})
                        </span>
                        <p className="text-[var(--text-secondary)] tabular-nums">
                          {formatDateDDMMYYYY(io.dueDate)} • {formatPaiseToINR(io.interestDuePaise)}
                        </p>
                      </div>
                      <StatusBadge status={io.isOverdue ? "OVERDUE" : io.status} />
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-soft)]">
                      <strong className="tabular-nums text-[#DC2626]">
                        {formatPaiseToINR(io.interestOutstandingPaise)}
                      </strong>
                      {io.interestOutstandingPaise > 0 && (
                        <Button
                          size="sm"
                          onClick={() => {
                            const bor = (borrowingsQuery.data?.data ?? []).find(
                              (x) => x.id === io.borrowingId,
                            );
                            if (!bor) return;
                            setPayIntBorrowing(bor);
                            setPayIntDueId(io.id);
                            setPayIntAmt(String(io.interestOutstandingPaise / 100));
                            setPayIntDate(getTodayIstDate());
                            setPayIntKey(generateIdempotencyKey("intpay"));
                          }}
                        >
                          {t("adminFinance.borrowings.payInterest")}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              />
            </CardContent>
          </Card>
        )}

        {/* Inter-Group Funding Tab */}
        {tab === "intergroup" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-[#166534]" />
                <span>{t("adminFinance.borrowings.interGroupTitle")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {interGroupQuery.isError ? (
                <div className="p-4">
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{t("adminFinance.borrowings.interGroupRestricted")}</p>
                      <p className="mt-0.5">{getErrorMessage(interGroupQuery.error)}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <DataTable
                  columns={interGroupColumns}
                  data={interGroupQuery.data?.data ?? []}
                  getRowId={(ig) => ig.id}
                  manualSorting
                  pagination={buildServerPagination(
                    interGroupQuery.data?.meta,
                    interGroupPage,
                    interGroupLimit,
                    setInterGroupPage,
                    (nextLimit) => {
                      setInterGroupLimit(nextLimit);
                      setInterGroupPage(1);
                    },
                  )}
                  isLoading={interGroupQuery.isLoading}
                  isFetching={interGroupQuery.isFetching}
                  emptyTitle={t("adminFinance.borrowings.noInterGroup")}
                />
              )}
            </CardContent>
          </Card>
        )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Funding Source Modal */}
      <Modal open={fsOpen} onClose={() => setFsOpen(false)} title={t("adminFinance.borrowings.modalSourceTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFsMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="fs-name" required>
              {t("adminFinance.borrowings.lenderName")}
            </Label>
            <Input id="fs-name" required value={fsName} onChange={(e) => setFsName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="fs-type" required>
              {t("adminFinance.borrowings.sourceType")}
            </Label>
            <Select
              id="fs-type"
              value={fsType}
              onChange={(e) => setFsType(e.target.value as FundingSourceType)}
            >
              <option value="INDIVIDUAL">{t("adminFinance.borrowings.sourceTypes.INDIVIDUAL")}</option>
              <option value="ORGANIZATION">{t("adminFinance.borrowings.sourceTypes.ORGANIZATION")}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="fs-phone">{t("adminFinance.borrowings.contactPhone")}</Label>
            <Input id="fs-phone" value={fsPhone} onChange={(e) => setFsPhone(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setFsOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createFsMutation.isPending}>
              {t("adminFinance.borrowings.createSource")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Borrowing Modal */}
      <Modal open={borOpen} onClose={() => setBorOpen(false)} title={t("adminFinance.borrowings.modalAgreementTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBorMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="b-grp" required>
              {t("adminFinance.borrowings.borrowingGroup")}
            </Label>
            <Select id="b-grp" required value={borGroupId} onChange={(e) => setBorGroupId(e.target.value)}>
              <option value="">{t("adminFinance.borrowings.selectGroup")}</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="b-src" required>
              {t("adminFinance.borrowings.fundingSource")}
            </Label>
            <Select id="b-src" required value={borSourceId} onChange={(e) => setBorSourceId(e.target.value)}>
              <option value="">{t("adminFinance.borrowings.selectSource")}</option>
              {(sourcesQuery.data?.data ?? []).map((fs) => (
                <option key={fs.id} value={fs.id}>
                  {fs.fundingSourceCode} — {fs.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-amt" required>
                {t("adminFinance.borrowings.approvedPrincipal")}
              </Label>
              <Input
                id="b-amt"
                type="number"
                required
                value={borAmount}
                onChange={(e) => setBorAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-itype" required>
                {t("adminFinance.borrowings.interestType")}
              </Label>
              <Select
                id="b-itype"
                value={borIntType}
                onChange={(e) => setBorIntType(e.target.value as BorrowingInterestType)}
              >
                <option value="PERCENTAGE">{t("adminFinance.borrowings.interestTypePct")}</option>
                <option value="FIXED_AMOUNT">{t("adminFinance.borrowings.interestTypeFixed")}</option>
              </Select>
            </div>
          </div>
          {borIntType === "PERCENTAGE" ? (
            <div>
              <Label htmlFor="b-bps" required>
                {t("adminFinance.borrowings.rateBps")}
              </Label>
              <Input
                id="b-bps"
                type="number"
                required
                value={borRateBps}
                onChange={(e) => setBorRateBps(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="b-fix" required>
                {t("adminFinance.borrowings.fixedInterestRef")}
              </Label>
              <Input
                id="b-fix"
                type="number"
                required
                value={borFixedInt}
                onChange={(e) => setBorFixedInt(e.target.value)}
              />
            </div>
          )}
          <div>
            <Label htmlFor="b-purp">{t("adminFinance.borrowings.purpose")}</Label>
            <Input id="b-purp" value={borPurpose} onChange={(e) => setBorPurpose(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setBorOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createBorMutation.isPending}>
              {t("adminFinance.borrowings.createAgreement")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Confirm */}
      <ConfirmDialog
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        onConfirm={() => receiptMutation.mutate()}
        title={t("adminFinance.borrowings.receiptDialogTitle")}
        description={t("adminFinance.borrowings.receiptDialogDesc")}
        details={
          receiptTarget
            ? [
                { label: t("adminFinance.borrowings.agreement"), value: receiptTarget.borrowingCode },
                { label: t("adminFinance.borrowings.availableUndrawn"), value: formatPaiseToINR(receiptTarget.availableDrawdownPaise) },
                { label: t("adminFinance.common.idempotencyKey"), value: recKey },
              ]
            : undefined
        }
        confirmLabel={t("adminFinance.borrowings.recordReceiptConfirm")}
        loading={receiptMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rec-b-amt" required>
              {t("adminFinance.borrowings.receivedAmount")}
            </Label>
            <Input id="rec-b-amt" type="number" value={recAmt} onChange={(e) => setRecAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rec-b-date" required>
              {t("adminFinance.borrowings.receiptDate")}
            </Label>
            <Input id="rec-b-date" type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="rec-b-ref">{t("adminFinance.common.referenceNumber")}</Label>
          <Input id="rec-b-ref" value={recRef} onChange={(e) => setRecRef(e.target.value)} />
        </div>
      </ConfirmDialog>

      {/* Repay Principal Confirm */}
      <ConfirmDialog
        open={Boolean(repayTarget)}
        onClose={() => setRepayTarget(null)}
        onConfirm={() => repayMutation.mutate()}
        title={t("adminFinance.borrowings.repayDialogTitle")}
        details={
          repayTarget
            ? [
                { label: t("adminFinance.borrowings.agreement"), value: repayTarget.borrowingCode },
                { label: t("adminFinance.borrowings.outstandingPrincipal"), value: formatPaiseToINR(repayTarget.outstandingPrincipalPaise) },
                { label: t("adminFinance.common.idempotencyKey"), value: repayKey },
              ]
            : undefined
        }
        confirmLabel={t("adminFinance.borrowings.repayConfirm")}
        loading={repayMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rep-b-amt" required>
              {t("adminFinance.borrowings.repaymentAmount")}
            </Label>
            <Input id="rep-b-amt" type="number" value={repayAmt} onChange={(e) => setRepayAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rep-b-date" required>
              {t("adminFinance.borrowings.repaymentDate")}
            </Label>
            <Input id="rep-b-date" type="date" value={repayDate} onChange={(e) => setRepayDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      {/* Pay Borrowing Interest Confirm */}
      <ConfirmDialog
        open={Boolean(payIntBorrowing)}
        onClose={() => setPayIntBorrowing(null)}
        onConfirm={() => payInterestMutation.mutate()}
        title={t("adminFinance.borrowings.payIntDialogTitle")}
        details={
          payIntBorrowing
            ? [
                { label: t("adminFinance.borrowings.agreement"), value: payIntBorrowing.borrowingCode },
                { label: t("adminFinance.borrowings.interestDueId"), value: payIntDueId },
                { label: t("adminFinance.common.idempotencyKey"), value: payIntKey },
              ]
            : undefined
        }
        confirmLabel={t("adminFinance.borrowings.payIntConfirm")}
        loading={payInterestMutation.isPending}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="pint-amt" required>
              {t("adminFinance.borrowings.paidInterest")}
            </Label>
            <Input id="pint-amt" type="number" value={payIntAmt} onChange={(e) => setPayIntAmt(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="pint-date" required>
              {t("adminFinance.borrowings.paymentDate")}
            </Label>
            <Input id="pint-date" type="date" value={payIntDate} onChange={(e) => setPayIntDate(e.target.value)} />
          </div>
        </div>
      </ConfirmDialog>

      {/* Inter-Group Funding Modal */}
      <Modal open={igOpen} onClose={() => setIgOpen(false)} title={t("adminFinance.borrowings.modalTransferTitle")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createIgMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <Label htmlFor="ig-lend" required>
              {t("adminFinance.borrowings.lendingGroup")}
            </Label>
            <Select id="ig-lend" required value={igLendingGroup} onChange={(e) => setIgLendingGroup(e.target.value)}>
              <option value="">{t("adminFinance.borrowings.selectLendingGroup")}</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ig-bor" required>
              {t("adminFinance.borrowings.borrowingGroup")}
            </Label>
            <Select id="ig-bor" required value={igBorrowingGroup} onChange={(e) => setIgBorrowingGroup(e.target.value)}>
              <option value="">{t("adminFinance.borrowings.selectBorrowingGroup")}</option>
              {(groupsQuery.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ig-amt" required>
              {t("adminFinance.borrowings.transferPrincipal")}
            </Label>
            <Input id="ig-amt" type="number" required value={igAmount} onChange={(e) => setIgAmount(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setIgOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createIgMutation.isPending}>
              {t("adminFinance.borrowings.submitTransfer")}
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}

export default function AdminBorrowingsPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="">
          <LoadingState rows={4} />
        </AdminShell>
      }
    >
      <AdminBorrowingsContent />
    </Suspense>
  );
}
