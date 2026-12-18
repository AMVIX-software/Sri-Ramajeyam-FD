"use client";

import React, { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Info, Megaphone, Plus } from "lucide-react";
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
import { AnnouncementFormModal, useAnnouncementText } from "@/components/announcements/AnnouncementForm";
import { Button, Card, CardContent, CardHeader, CardTitle, Modal, Select } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";
import { buildServerPagination } from "@/lib/table-utils";
import { getErrorMessage } from "@/services/api-client";
import {
  announcementsService,
  type Announcement,
  type AnnouncementPayload,
  type AnnouncementStatus,
} from "@/services/announcements.service";

type PendingAction = { kind: "publish" | "archive"; item: Announcement } | null;

export default function AdminAnnouncementsPage() {
  const { t } = useAppPreferences();
  const text = useAnnouncementText();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [status, setStatus] = useState<AnnouncementStatus | "">("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [viewing, setViewing] = useState<Announcement | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);

  const query = useQuery({
    queryKey: queryKeys.announcements.list({ page, limit, status }),
    queryFn: ({ signal }) =>
      announcementsService.list({ page, limit, status: status || undefined }, signal),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.announcements.all });

  const save = useMutation({
    mutationFn: (payload: AnnouncementPayload) =>
      editing ? announcementsService.update(editing.id, payload) : announcementsService.create(payload),
    onSuccess: () => {
      toast.success(editing ? t("announcements.updated") : t("announcements.created"));
      setFormOpen(false);
      setEditing(null);
      void invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const act = useMutation({
    mutationFn: (action: NonNullable<PendingAction>) =>
      action.kind === "publish"
        ? announcementsService.publish(action.item.id)
        : announcementsService.archive(action.item.id),
    onSuccess: (_data, action) => {
      toast.success(action.kind === "publish" ? t("announcements.published") : t("announcements.archived"));
      setPending(null);
      void invalidate();
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const items = query.data?.data ?? [];
  const meta = query.data?.meta;

  const columns = useMemo<ColumnDef<Announcement, unknown>[]>(
    () => [
      {
        accessorKey: "announcementCode",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("announcements.title")} />
        ),
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div>
              <span className="font-mono text-xs text-[#166534] block">{a.announcementCode}</span>
              <span className="font-semibold text-[var(--text-primary)]">{text(a).title}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "audienceType",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.group")} />
        ),
        cell: ({ row }) => {
          const a = row.original;
          return (
            <span className="text-xs text-[var(--text-secondary)]">
              {t(`announcements.audience${a.audienceType}`)}
              {a.audienceType === "SELECTED_GROUPS" &&
                `: ${a.targetGroups.map((g) => g.name).join(", ")}`}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.status")} />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "timestamp",
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t("common.date")} />
        ),
        cell: ({ row }) => {
          const a = row.original;
          return (
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {a.publishedAt
                ? t("announcements.publishedOn", { date: formatDateTimeIST(a.publishedAt) })
                : t("announcements.createdOn", { date: formatDateTimeIST(a.createdAt) })}
            </span>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="block text-right">{t("common.actions")}</span>,
        cell: ({ row }) => {
          const a = row.original;
          return (
            <DataTableRowActions
              primary={
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setViewing(a)}>
                    {t("common.view")}
                  </Button>
                  {a.status === "DRAFT" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(a);
                          setFormOpen(true);
                        }}
                      >
                        {t("common.edit")}
                      </Button>
                      <Button size="sm" onClick={() => setPending({ kind: "publish", item: a })}>
                        {t("common.publish")}
                      </Button>
                    </>
                  )}
                  {a.status !== "ARCHIVED" && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setPending({ kind: "archive", item: a })}
                    >
                      {t("common.archive")}
                    </Button>
                  )}
                </div>
              }
            />
          );
        },
      },
    ],
    [t, text],
  );

  return (
    <AdminShell
      title={t("nav.announcements")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.announcements") },
      ]}
    >
      <div className="space-y-4">
        <Card className="border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900">
          <CardContent className="p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <div>{t("announcements.noDeliveryNote")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#166534]" />
              <span>{t("announcements.title")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              data={items}
              getRowId={(a) => a.id}
              manualSorting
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
              isLoading={query.isLoading}
              isFetching={query.isFetching}
              isError={query.isError}
              error={query.error}
              onRetry={() => void query.refetch()}
              emptyIcon={Megaphone}
              emptyTitle={t("announcements.emptyAdminTitle")}
              emptyDescription={t("announcements.emptyAdminDescription")}
              hasActiveFilters={Boolean(status)}
              onResetFilters={() => {
                setStatus("");
                setPage(1);
              }}
              renderToolbar={() => (
                <div className="px-4 pt-4">
                  <DataTableToolbar
                    hasActiveFilters={Boolean(status)}
                    onResetFilters={() => {
                      setStatus("");
                      setPage(1);
                    }}
                    filters={
                      <Select
                        aria-label={t("announcements.filterStatus")}
                        value={status}
                        onChange={(e) => {
                          setStatus(e.target.value as AnnouncementStatus | "");
                          setPage(1);
                        }}
                        className="w-44"
                      >
                        <option value="">{t("common.all")}</option>
                        <option value="DRAFT">{t("status.DRAFT")}</option>
                        <option value="PUBLISHED">{t("status.PUBLISHED")}</option>
                        <option value="ARCHIVED">{t("status.ARCHIVED")}</option>
                      </Select>
                    }
                    actions={
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditing(null);
                          setFormOpen(true);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" /> {t("announcements.newAnnouncement")}
                      </Button>
                    }
                  />
                </div>
              )}
              mobileCardRender={(a) => (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[#166534]">{a.announcementCode}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="font-semibold text-[var(--text-primary)]">{text(a).title}</p>
                  <p className="text-[var(--text-secondary)]">
                    {t(`announcements.audience${a.audienceType}`)}
                    {a.audienceType === "SELECTED_GROUPS" &&
                      `: ${a.targetGroups.map((g) => g.name).join(", ")}`}
                  </p>
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    {a.publishedAt
                      ? t("announcements.publishedOn", { date: formatDateTimeIST(a.publishedAt) })
                      : t("announcements.createdOn", { date: formatDateTimeIST(a.createdAt) })}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-soft)]">
                    <Button size="sm" variant="ghost" onClick={() => setViewing(a)}>
                      {t("common.view")}
                    </Button>
                    {a.status === "DRAFT" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditing(a);
                            setFormOpen(true);
                          }}
                        >
                          {t("common.edit")}
                        </Button>
                        <Button size="sm" onClick={() => setPending({ kind: "publish", item: a })}>
                          {t("common.publish")}
                        </Button>
                      </>
                    )}
                    {a.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setPending({ kind: "archive", item: a })}
                      >
                        {t("common.archive")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            />
          </CardContent>
        </Card>
      </div>

      {formOpen && (
        <AnnouncementFormModal
          key={editing?.id ?? "new"}
          open={formOpen}
          initial={editing}
          saving={save.isPending}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSubmit={(payload) => save.mutate(payload)}
        />
      )}

      {viewing && (
        <Modal
          open
          onClose={() => setViewing(null)}
          title={text(viewing).title}
          description={viewing.announcementCode}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-3 text-xs">
            <p className="whitespace-pre-wrap break-words text-[var(--text-primary)]">{viewing.message}</p>
            {viewing.messageTa && (
              <p
                lang="ta"
                className="whitespace-pre-wrap break-words border-t border-[var(--border-soft)] pt-3 text-[var(--text-primary)]"
              >
                {viewing.messageTa}
              </p>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={() => pending && act.mutate(pending)}
        loading={act.isPending}
        title={
          pending?.kind === "publish"
            ? t("announcements.publishConfirmTitle")
            : t("announcements.archiveConfirmTitle")
        }
        description={
          pending?.kind === "publish"
            ? t("announcements.publishConfirmDescription")
            : t("announcements.archiveConfirmDescription")
        }
        details={
          pending
            ? [{ label: pending.item.announcementCode, value: text(pending.item).title }]
            : undefined
        }
        confirmLabel={pending?.kind === "publish" ? t("common.publish") : t("common.archive")}
        confirmVariant={pending?.kind === "archive" ? "danger" : "primary"}
      />
    </AdminShell>
  );
}
