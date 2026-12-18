"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { UserPlus, Users } from "lucide-react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { AdminShell } from "@/components/layouts/AdminShell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, DataTableColumnHeader, DataTableToolbar } from "@/components/tables";
import { Button, Card, CardContent, Select } from "@/components/ui/primitives";
import { membersService } from "@/services/members.service";
import { groupsService } from "@/services/groups.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, sanitizeSpreadsheetCell, triggerBlobDownload } from "@/lib/format";
import { buildServerPagination, resolveServerSort } from "@/lib/table-utils";
import { toast } from "@/lib/toast";
import type { BackendMemberStatus, SafeMember } from "@/types/backend";

const MEMBER_SORT_FIELDS = ["memberCode", "name", "joinedAt", "createdAt"] as const;

function AdminMembersInner() {
  const searchParams = useSearchParams();
  const { t } = useAppPreferences();

  const initialQ = searchParams.get("q") ?? "";
  const [searchInput, setSearchInput] = useState(initialQ);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      setSearchInput(qParam);
      setPage(1);
    }
  }, [searchParams]);

  const { sortBy, sortOrder } = resolveServerSort(sorting, MEMBER_SORT_FIELDS, "createdAt", "desc");

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      status: statusFilter !== "ALL" ? (statusFilter as BackendMemberStatus) : undefined,
      groupId: groupFilter !== "ALL" ? groupFilter : undefined,
      sortBy,
      sortOrder,
    }),
    [page, limit, debouncedSearch, statusFilter, groupFilter, sortBy, sortOrder],
  );

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list(queryParams),
    queryFn: ({ signal }) => membersService.list(queryParams, signal),
    placeholderData: keepPreviousData,
  });

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const members = membersQuery.data?.data ?? [];
  const meta = membersQuery.data?.meta;
  const groups = groupsQuery.data?.data ?? [];
  const hasActiveFilters =
    Boolean(searchInput.trim()) || groupFilter !== "ALL" || statusFilter !== "ALL";

  const resetFilters = () => {
    setSearchInput("");
    setGroupFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<SafeMember, unknown>[]>(
    () => [
      {
        id: "memberCode",
        accessorKey: "memberCode",
        enableSorting: true,
        meta: { label: t("pages.memberId") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("pages.memberId")} />
        ),
        cell: ({ row }) => (
          <Link
            href={`/admin/members/${row.original.id}`}
            className="font-mono text-xs font-semibold text-[#166534] hover:underline"
          >
            {row.original.memberCode}
          </Link>
        ),
      },
      {
        id: "name",
        accessorKey: "name",
        enableSorting: true,
        meta: { label: t("pages.fullName") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("pages.fullName")} />
        ),
        cell: ({ row }) => (
          <div>
            <Link
              href={`/admin/members/${row.original.id}`}
              className="font-semibold hover:text-[#166534]"
            >
              {row.original.name}
            </Link>
            <span className="block text-[11px] text-[var(--text-secondary)]">
              {t("pages.joiningDate")}: {formatDateDDMMYYYY(row.original.joinedAt)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "phoneNumber",
        enableSorting: false,
        meta: { label: t("pages.mobile") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("pages.mobile")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums font-mono text-xs">{row.original.phoneNumber}</span>
        ),
      },
      {
        accessorKey: "loginEnabled",
        enableSorting: false,
        meta: { label: t("adminCore.members.loginAccess") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.members.loginAccess")} />
        ),
        cell: ({ row }) => (
          <StatusBadge status={row.original.loginEnabled ? "ACTIVE" : "INACTIVE"} />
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
          <div className="text-right">
            <Link href={`/admin/members/${row.original.id}`}>
              <Button size="sm" variant="outline">
                {t("common.view")}
              </Button>
            </Link>
          </div>
        ),
      },
    ],
    [t],
  );

  const exportCsv = () => {
    const header = [
      t("adminCore.members.csv.memberCode"),
      t("adminCore.members.csv.name"),
      t("adminCore.members.csv.mobile"),
      t("adminCore.members.loginAccess"),
      t("common.status"),
      t("adminCore.members.csv.joinedDate"),
    ];
    const csvRows = [
      header.map((c) => sanitizeSpreadsheetCell(c)).join(","),
      ...members.map((m) =>
        [
          m.memberCode,
          m.name,
          m.phoneNumber,
          m.loginEnabled ? "ENABLED" : "DISABLED",
          m.status,
          formatDateDDMMYYYY(m.joinedAt),
        ]
          .map((c) => sanitizeSpreadsheetCell(c))
          .join(","),
      ),
    ];
    triggerBlobDownload(
      new Blob([`\uFEFF${csvRows.join("\n")}`], { type: "text/csv;charset=utf-8;" }),
      "members-directory.csv",
    );
    toast.success(t("adminCore.members.csv.exported"));
  };

  return (
    <AdminShell
      title={t("nav.members")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.members") },
      ]}
    >
      <div className="space-y-4">
        <Card>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              data={members}
              getRowId={(m) => m.id}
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
              isLoading={membersQuery.isLoading}
              isFetching={membersQuery.isFetching}
              isError={membersQuery.isError}
              error={membersQuery.error}
              onRetry={() => void membersQuery.refetch()}
              emptyIcon={Users}
              emptyTitle={t("adminCore.members.emptyTitle")}
              emptyDescription={t("adminCore.members.emptyDesc")}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={resetFilters}
              emptyAction={
                <Link href="/admin/members/new">
                  <Button size="sm">
                    <UserPlus className="h-4 w-4" /> {t("pages.addMember")}
                  </Button>
                </Link>
              }
              renderToolbar={(table) => (
                <div className="px-4 pt-4">
                  <DataTableToolbar
                    table={table}
                    searchValue={searchInput}
                    onSearchChange={(val) => {
                      setSearchInput(val);
                      setPage(1);
                    }}
                    searchPlaceholder={t("adminCore.members.searchPlaceholder")}
                    showColumnVisibility
                    onExport={exportCsv}
                    exportLabel={t("common.exportCsv")}
                    exportDisabled={members.length === 0}
                    hasActiveFilters={hasActiveFilters}
                    onResetFilters={resetFilters}
                    filters={
                      <>
                        <Select
                          value={groupFilter}
                          aria-label={t("adminCore.members.allGroups")}
                          onChange={(e) => {
                            setGroupFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-48"
                        >
                          <option value="ALL">{t("adminCore.members.allGroups")}</option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.groupCode} — {g.name}
                            </option>
                          ))}
                        </Select>

                        <Select
                          value={statusFilter}
                          aria-label={t("common.status")}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-full sm:w-36"
                        >
                          <option value="ALL">{t("common.all")}</option>
                          <option value="ACTIVE">{t("status.ACTIVE")}</option>
                          <option value="INACTIVE">{t("status.INACTIVE")}</option>
                        </Select>

                        <Select
                          value={sortBy}
                          aria-label={t("adminCore.members.sort.createdAt")}
                          onChange={(e) => {
                            const field = e.target.value as typeof sortBy;
                            setSorting([
                              { id: field, desc: field === "createdAt" || field === "joinedAt" },
                            ]);
                            setPage(1);
                          }}
                          className="w-full sm:w-40"
                        >
                          <option value="createdAt">{t("adminCore.members.sort.createdAt")}</option>
                          <option value="joinedAt">{t("adminCore.members.sort.joinedAt")}</option>
                          <option value="name">{t("adminCore.members.sort.name")}</option>
                          <option value="memberCode">{t("adminCore.members.sort.memberCode")}</option>
                        </Select>
                      </>
                    }
                    actions={
                      <Link href="/admin/members/new">
                        <Button size="sm">
                          <UserPlus className="h-4 w-4" />
                          <span>{t("pages.addMember")}</span>
                        </Button>
                      </Link>
                    }
                  />
                </div>
              )}
              mobileCardRender={(m) => (
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono text-[var(--text-secondary)]">
                        {m.memberCode}
                      </span>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                        {m.phoneNumber}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)] text-xs">
                    <span>
                      {t("adminCore.members.joined")}: {formatDateDDMMYYYY(m.joinedAt)}
                    </span>
                    <Link href={`/admin/members/${m.id}`}>
                      <Button size="sm" variant="outline">
                        {t("common.view")}
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}

export default function AdminMembersPage() {
  const { t } = useAppPreferences();
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-[var(--text-secondary)]">
          {t("adminCore.members.loading")}
        </div>
      }
    >
      <AdminMembersInner />
    </Suspense>
  );
}
