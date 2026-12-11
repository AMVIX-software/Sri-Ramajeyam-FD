"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { UserPlus, Search, Download, Users } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminShell } from "@/components/layouts/AdminShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable } from "@/components/tables/DataTable";
import { Button, Card, CardContent, Input, Select } from "@/components/ui/primitives";
import { membersService } from "@/services/members.service";
import { groupsService } from "@/services/groups.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, sanitizeSpreadsheetCell, triggerBlobDownload } from "@/lib/format";
import { toast } from "sonner";
import type { BackendMemberStatus, SafeMember } from "@/types/backend";

function AdminMembersInner() {
  const searchParams = useSearchParams();
  const { t } = useAppPreferences();

  const initialQ = searchParams.get("q") ?? "";
  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQ);
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"name" | "joinedAt" | "memberCode" | "createdAt">(
    "createdAt",
  );
  const [page, setPage] = useState(1);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      setSearchInput(qParam);
      setDebouncedSearch(qParam);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: statusFilter !== "ALL" ? (statusFilter as BackendMemberStatus) : undefined,
    groupId: groupFilter !== "ALL" ? groupFilter : undefined,
    sortBy,
    sortOrder: (sortBy === "name" || sortBy === "memberCode" ? "asc" : "desc") as "asc" | "desc",
  };

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list(queryParams),
    queryFn: () => membersService.list(queryParams),
  });

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({ limit: 100 }),
    queryFn: () => groupsService.list({ limit: 100 }),
  });

  const members = membersQuery.data?.data ?? [];
  const meta = membersQuery.data?.meta;
  const groups = groupsQuery.data?.data ?? [];

  const columns = useMemo<ColumnDef<SafeMember, unknown>[]>(
    () => [
      {
        accessorKey: "memberCode",
        header: () => t("pages.memberId"),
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
        accessorKey: "name",
        header: () => t("pages.fullName"),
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
        header: () => t("pages.mobile"),
        cell: ({ row }) => <span className="tabular-nums font-mono text-xs">{row.original.phoneNumber}</span>,
      },
      {
        accessorKey: "loginEnabled",
        header: () => t("adminCore.members.loginAccess"),
        cell: ({ row }) => (
          <StatusBadge status={row.original.loginEnabled ? "ACTIVE" : "INACTIVE"} />
        ),
      },
      {
        accessorKey: "status",
        header: () => t("common.status"),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: () => t("common.actions"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={`/admin/members/${row.original.id}`}>
            <Button size="sm" variant="outline">
              {t("common.view")}
            </Button>
          </Link>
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
      breadcrumbs={[{ label: t("nav.dashboard"), href: "/admin/dashboard" }, { label: t("nav.members") }]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("adminCore.members.searchPlaceholder")}
                className="pl-9"
              />
            </div>

            <div className="w-full sm:w-48">
              <Select
                value={groupFilter}
                onChange={(e) => {
                  setGroupFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">{t("adminCore.members.allGroups")}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.groupCode} — {g.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="w-full sm:w-36">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">{t("common.all")}</option>
                <option value="ACTIVE">{t("status.ACTIVE")}</option>
                <option value="INACTIVE">{t("status.INACTIVE")}</option>
              </Select>
            </div>

            <div className="w-full sm:w-40">
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              >
                <option value="createdAt">{t("adminCore.members.sort.createdAt")}</option>
                <option value="joinedAt">{t("adminCore.members.sort.joinedAt")}</option>
                <option value="name">{t("adminCore.members.sort.name")}</option>
                <option value="memberCode">{t("adminCore.members.sort.memberCode")}</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={exportCsv} disabled={members.length === 0}>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">{t("common.exportCsv")}</span>
            </Button>
            <Link href="/admin/members/new">
              <Button>
                <UserPlus className="h-4 w-4" />
                <span>{t("pages.addMember")}</span>
              </Button>
            </Link>
          </div>
        </div>

        {membersQuery.isError ? (
          <ErrorState error={membersQuery.error} onRetry={() => void membersQuery.refetch()} />
        ) : membersQuery.isLoading ? (
          <LoadingState rows={6} />
        ) : members.length === 0 ? (
          <EmptyState
            title={t("adminCore.members.emptyTitle")}
            description={t("adminCore.members.emptyDesc")}
            icon={Users}
            action={
              <Link href="/admin/members/new">
                <Button>
                  <UserPlus className="h-4 w-4" /> {t("pages.addMember")}
                </Button>
              </Link>
            }
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <DataTable
                columns={columns}
                data={members}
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
                      <span>{t("adminCore.members.joined")}: {formatDateDDMMYYYY(m.joinedAt)}</span>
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
        )}

        {meta && meta.total > 0 && meta.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              {t("adminCore.members.totalSummary", { total: String(meta.total), page: String(meta.page), pages: String(meta.totalPages) })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t("common.prev")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminMembersPage() {
  const { t } = useAppPreferences();
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-[var(--text-secondary)]">{t("adminCore.members.loading")}</div>
      }
    >
      <AdminMembersInner />
    </Suspense>
  );
}
