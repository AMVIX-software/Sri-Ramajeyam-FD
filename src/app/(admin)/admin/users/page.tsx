"use client";

import React, { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Shield, UserPlus, Edit3, Power } from "lucide-react";
import { toast } from "@/lib/toast";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableRowActions,
  DataTableToolbar,
} from "@/components/tables";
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
import { usersService } from "@/services/users.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST, normalizeIndianPhoneToE164 } from "@/lib/format";
import { buildServerPagination, resolveServerSort } from "@/lib/table-utils";
import type { BackendUserRole, BackendUserStatus, SafeUser } from "@/types/backend";

const USER_SORT_FIELDS = ["name", "createdAt"] as const;

export default function AdminUsersPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [editingUser, setEditingUser] = useState<SafeUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const [statusTarget, setStatusTarget] = useState<SafeUser | null>(null);

  const { sortBy, sortOrder } = resolveServerSort(sorting, USER_SORT_FIELDS, "createdAt", "desc");

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      role: roleFilter !== "ALL" ? (roleFilter as BackendUserRole) : undefined,
      status: statusFilter !== "ALL" ? (statusFilter as BackendUserStatus) : undefined,
      sortBy,
      sortOrder,
    }),
    [page, limit, debouncedSearch, roleFilter, statusFilter, sortBy, sortOrder],
  );

  const usersQuery = useQuery({
    queryKey: queryKeys.users.list(queryParams),
    queryFn: ({ signal }) => usersService.list(queryParams, signal),
    placeholderData: keepPreviousData,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const e164 = normalizeIndianPhoneToE164(newPhone);
      if (!e164) throw new Error(t("adminCore.users.errors.invalidMobile"));
      if (newPassword && (newPassword.length < 12 || newPassword.length > 72)) {
        throw new Error(t("adminCore.users.errors.passwordLength"));
      }
      return usersService.create({
        name: newName.trim(),
        phoneNumber: e164,
        email: newEmail.trim() || undefined,
        password: newPassword || undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(t("adminCore.users.toast.created", { name: created.name }));
      setCreateOpen(false);
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setNewPassword("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editingUser) throw new Error(t("adminCore.users.errors.noUser"));
      return usersService.update(editingUser.id, {
        name: editName.trim(),
        email: editEmail.trim() || null,
      });
    },
    onSuccess: (updated) => {
      toast.success(t("adminCore.users.toast.updated", { name: updated.name }));
      setEditingUser(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: (target: SafeUser) => {
      const next: BackendUserStatus = target.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      return usersService.updateStatus(target.id, next);
    },
    onSuccess: (updated) => {
      toast.success(
        t("adminCore.users.toast.statusChanged", {
          name: updated.name,
          status: t(`status.${updated.status}`),
        }),
      );
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;
  const hasActiveFilters = Boolean(searchInput.trim()) || roleFilter !== "ALL" || statusFilter !== "ALL";

  const resetFilters = () => {
    setSearchInput("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<SafeUser, unknown>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        enableSorting: true,
        meta: { label: t("adminCore.users.cols.user") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.users.cols.user")} />
        ),
        cell: ({ row }) => (
          <div>
            <span className="font-semibold block">{row.original.name}</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {row.original.email ?? t("adminCore.users.noEmail")}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "phoneNumber",
        enableSorting: false,
        meta: { label: t("adminCore.users.cols.mobile") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.users.cols.mobile")} />
        ),
        cell: ({ row }) => (
          <span className="tabular-nums font-mono text-xs">{row.original.phoneNumber}</span>
        ),
      },
      {
        accessorKey: "role",
        enableSorting: false,
        meta: { label: t("adminCore.users.cols.role") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.users.cols.role")} />
        ),
        cell: ({ row }) => (
          <div>
            <StatusBadge status={row.original.role === "ADMIN" ? "APPROVED" : "SCHEDULED"} />
            <span className="sr-only">{t(`adminCore.users.roles.${row.original.role}`)}</span>
          </div>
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
        id: "createdAt",
        accessorKey: "lastLoginAt",
        enableSorting: true,
        meta: { label: t("adminCore.users.cols.lastLogin") },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("adminCore.users.cols.lastLogin")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTimeIST(row.original.lastLoginAt)}</span>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <DataTableRowActions
              primary={
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingUser(u);
                      setEditName(u.name);
                      setEditEmail(u.email ?? "");
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" /> {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.status === "ACTIVE" ? "outline" : "primary"}
                    onClick={() => setStatusTarget(u)}
                  >
                    <Power className="h-3.5 w-3.5" />{" "}
                    {u.status === "ACTIVE"
                      ? t("adminCore.users.deactivate")
                      : t("adminCore.users.activate")}
                  </Button>
                </div>
              }
            />
          );
        },
      },
    ],
    [t],
  );

  return (
    <AdminShell
      title={t("nav.usersPermissions")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.usersPermissions") },
      ]}
    >
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#166534]" />
              <span>{t("adminCore.users.listTitle", { count: String(meta?.total ?? users.length) })}</span>
            </CardTitle>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <UserPlus className="h-4 w-4" /> {t("adminCore.users.createLogin")}
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              data={users}
              getRowId={(u) => u.id}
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
              isLoading={usersQuery.isLoading}
              isFetching={usersQuery.isFetching}
              isError={usersQuery.isError}
              error={usersQuery.error}
              onRetry={() => void usersQuery.refetch()}
              emptyIcon={Shield}
              emptyTitle={t("adminCore.users.emptyTitle")}
              emptyDescription={t("adminCore.users.emptyDesc")}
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
                    searchPlaceholder={t("adminCore.users.searchPlaceholder")}
                    showColumnVisibility
                    hasActiveFilters={hasActiveFilters}
                    onResetFilters={resetFilters}
                    filters={
                      <>
                        <Select
                          value={roleFilter}
                          aria-label={t("adminCore.users.cols.role")}
                          onChange={(e) => {
                            setRoleFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-36"
                        >
                          <option value="ALL">{t("adminCore.users.allRoles")}</option>
                          <option value="ADMIN">{t("adminCore.users.roles.ADMIN")}</option>
                          <option value="MEMBER">{t("adminCore.users.roles.MEMBER")}</option>
                        </Select>
                        <Select
                          value={statusFilter}
                          aria-label={t("common.status")}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                          }}
                          className="w-36"
                        >
                          <option value="ALL">{t("adminCore.users.allStatuses")}</option>
                          <option value="ACTIVE">{t("status.ACTIVE")}</option>
                          <option value="INACTIVE">{t("status.INACTIVE")}</option>
                        </Select>
                      </>
                    }
                  />
                </div>
              )}
              mobileCardRender={(u) => (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{u.name}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {u.email ?? t("adminCore.users.noEmail")}
                      </p>
                      <p className="text-xs font-mono tabular-nums mt-0.5">{u.phoneNumber}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={u.status} />
                      <StatusBadge status={u.role === "ADMIN" ? "APPROVED" : "SCHEDULED"} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-soft)] text-xs">
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {formatDateTimeIST(u.lastLoginAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingUser(u);
                          setEditName(u.name);
                          setEditEmail(u.email ?? "");
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" /> {t("common.edit")}
                      </Button>
                      <Button
                        size="sm"
                        variant={u.status === "ACTIVE" ? "outline" : "primary"}
                        onClick={() => setStatusTarget(u)}
                      >
                        <Power className="h-3.5 w-3.5" />{" "}
                        {u.status === "ACTIVE"
                          ? t("adminCore.users.deactivate")
                          : t("adminCore.users.activate")}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>

      {/* Create Member User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("adminCore.users.create.title")}
        description={t("adminCore.users.create.desc")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="new-user-name" required>
              {t("pages.fullName")}
            </Label>
            <Input
              id="new-user-name"
              required
              minLength={2}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="new-user-phone" required>
              {t("pages.mobile")}
            </Label>
            <Input
              id="new-user-phone"
              required
              placeholder="9876543210"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="new-user-email">{t("adminCore.users.create.emailOptional")}</Label>
            <Input
              id="new-user-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="new-user-pass">{t("adminCore.users.create.passwordLabel")}</Label>
            <Input
              id="new-user-pass"
              type="password"
              placeholder={t("adminCore.users.create.passwordPlaceholder")}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? t("adminCore.users.create.creating") : t("adminCore.users.create.submit")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={t("adminCore.users.edit.title")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="edit-user-name" required>
              {t("adminCore.users.edit.name")}
            </Label>
            <Input
              id="edit-user-name"
              required
              minLength={2}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="edit-user-email">{t("adminCore.users.edit.email")}</Label>
            <Input
              id="edit-user-email"
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? t("common.saving") : t("adminCore.users.edit.save")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Toggle Status Confirm */}
      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => statusTarget && statusMutation.mutate(statusTarget)}
        title={
          statusTarget?.status === "ACTIVE"
            ? t("adminCore.users.confirm.deactivateTitle")
            : t("adminCore.users.confirm.activateTitle")
        }
        description={t("adminCore.users.confirm.desc")}
        details={
          statusTarget
            ? [
                { label: t("adminCore.users.cols.user"), value: statusTarget.name },
                {
                  label: t("adminCore.users.cols.role"),
                  value: t(`adminCore.users.roles.${statusTarget.role}`),
                },
                {
                  label: t("adminCore.users.confirm.targetStatus"),
                  value: statusTarget.status === "ACTIVE" ? t("status.INACTIVE") : t("status.ACTIVE"),
                },
              ]
            : undefined
        }
        confirmVariant={statusTarget?.status === "ACTIVE" ? "danger" : "primary"}
        confirmLabel={
          statusTarget?.status === "ACTIVE"
            ? t("adminCore.users.deactivate")
            : t("adminCore.users.activate")
        }
        loading={statusMutation.isPending}
      />
    </AdminShell>
  );
}
