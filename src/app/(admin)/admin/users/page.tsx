"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, UserPlus, Edit3, Power } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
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
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST, normalizeIndianPhoneToE164 } from "@/lib/format";
import type { BackendUserRole, BackendUserStatus, SafeUser } from "@/types/backend";

export default function AdminUsersPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [editingUser, setEditingUser] = useState<SafeUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const [statusTarget, setStatusTarget] = useState<SafeUser | null>(null);

  const queryParams = {
    page,
    limit: 10,
    search: search.trim() || undefined,
    role: roleFilter !== "ALL" ? (roleFilter as BackendUserRole) : undefined,
    status: statusFilter !== "ALL" ? (statusFilter as BackendUserStatus) : undefined,
  };

  const usersQuery = useQuery({
    queryKey: queryKeys.users.list(queryParams),
    queryFn: () => usersService.list(queryParams),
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
      toast.success(t("adminCore.users.toast.statusChanged", { name: updated.name, status: t(`status.${updated.status}`) }));
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;

  return (
    <AdminShell
      title={t("nav.usersPermissions")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.usersPermissions") },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("adminCore.users.searchPlaceholder")}
              className="w-56"
            />
            <Select
              value={roleFilter}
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
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" /> {t("adminCore.users.createLogin")}
          </Button>
        </div>

        {usersQuery.isError ? (
          <ErrorState error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
        ) : usersQuery.isLoading ? (
          <LoadingState rows={5} />
        ) : users.length === 0 ? (
          <EmptyState
            title={t("adminCore.users.emptyTitle")}
            description={t("adminCore.users.emptyDesc")}
            icon={Shield}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#166534]" />
                <span>{t("adminCore.users.listTitle", { count: String(meta?.total ?? users.length) })}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
                    <th className="px-5 py-3">{t("adminCore.users.cols.user")}</th>
                    <th className="px-4 py-3">{t("adminCore.users.cols.mobile")}</th>
                    <th className="px-4 py-3">{t("adminCore.users.cols.role")}</th>
                    <th className="px-4 py-3">{t("common.status")}</th>
                    <th className="px-4 py-3">{t("adminCore.users.cols.lastLogin")}</th>
                    <th className="px-5 py-3 text-right">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3">
                        <span className="font-semibold block">{u.name}</span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {u.email ?? t("adminCore.users.noEmail")}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-mono text-xs">{u.phoneNumber}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.role === "ADMIN" ? "APPROVED" : "SCHEDULED"} />
                        <span className="sr-only">{t(`adminCore.users.roles.${u.role}`)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {formatDateTimeIST(u.lastLoginAt)}
                      </td>
                      <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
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
                          {u.status === "ACTIVE" ? t("adminCore.users.deactivate") : t("adminCore.users.activate")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {t("common.prev")}
            </Button>
            <span>
              {t("common.pageOf", { page: String(meta.page), total: String(meta.totalPages) })}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        )}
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
        title={statusTarget?.status === "ACTIVE" ? t("adminCore.users.confirm.deactivateTitle") : t("adminCore.users.confirm.activateTitle")}
        description={t("adminCore.users.confirm.desc")}
        details={
          statusTarget
            ? [
                { label: t("adminCore.users.cols.user"), value: statusTarget.name },
                { label: t("adminCore.users.cols.role"), value: t(`adminCore.users.roles.${statusTarget.role}`) },
                {
                  label: t("adminCore.users.confirm.targetStatus"),
                  value: statusTarget.status === "ACTIVE" ? t("status.INACTIVE") : t("status.ACTIVE"),
                },
              ]
            : undefined
        }
        confirmVariant={statusTarget?.status === "ACTIVE" ? "danger" : "primary"}
        confirmLabel={statusTarget?.status === "ACTIVE" ? t("adminCore.users.deactivate") : t("adminCore.users.activate")}
        loading={statusMutation.isPending}
      />
    </AdminShell>
  );
}
