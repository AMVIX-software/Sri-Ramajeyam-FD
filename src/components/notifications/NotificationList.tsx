"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/services/api-client";
import { notificationsService, type AppNotification } from "@/services/notifications.service";
import { safeActionUrl, useNotificationText } from "@/components/notifications/useNotificationText";

const PAGE_SIZE = 20;

export function NotificationList() {
  const { t } = useAppPreferences();
  const text = useNotificationText();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const query = useQuery({
    queryKey: queryKeys.notifications.list({ page, limit: PAGE_SIZE, unreadOnly }),
    queryFn: () => notificationsService.listMine({ page, limit: PAGE_SIZE, unreadOnly }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: invalidate,
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const markAll = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () => {
      toast.success(t("notifications.markAllDone"));
      void invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const items = query.data?.data ?? [];
  const meta = query.data?.meta;
  const totalPages = Math.max(1, meta?.totalPages ?? 1);

  const open = (n: AppNotification) => {
    if (!n.isRead) markRead.mutate(n.id);
    const href = safeActionUrl(n.actionUrl);
    if (href) router.push(href);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#166534]" />
          <span>{t("notifications.title")}</span>
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-soft)] p-0.5 text-xs" role="group">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                onClick={() => {
                  setUnreadOnly(value);
                  setPage(1);
                }}
                aria-pressed={unreadOnly === value}
                className={cn(
                  "rounded-lg px-3 py-1.5",
                  unreadOnly === value
                    ? "bg-[#166534] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {value ? t("notifications.filterUnread") : t("notifications.filterAll")}
              </button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
            <CheckCheck className="h-3.5 w-3.5" /> {t("notifications.markAllRead")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {query.isError ? (
          <ErrorState
            title={t("notifications.errorTitle")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : query.isLoading ? (
          <LoadingState rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title={unreadOnly ? t("notifications.emptyUnreadTitle") : t("notifications.emptyTitle")}
            description={
              unreadOnly ? t("notifications.emptyUnreadDescription") : t("notifications.emptyDescription")
            }
            icon={Bell}
          />
        ) : (
          <ul className="divide-y divide-[var(--border-soft)] rounded-xl border border-[var(--border-soft)]">
            {items.map((n) => {
              const { title, message } = text(n);
              const href = safeActionUrl(n.actionUrl);
              return (
                <li
                  key={n.id}
                  className={cn(
                    "flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-xs",
                    !n.isRead && "bg-emerald-50/60 dark:bg-emerald-950/20"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {!n.isRead && (
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#166534]" aria-hidden />
                      )}
                      {title}
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)] whitespace-pre-line">{message}</p>
                    <p className="mt-1 text-[10px] text-[var(--text-secondary)]">
                      {t(`notifications.categories.${n.category}`)} • {formatDateTimeIST(n.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {!n.isRead && (
                      <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n.id)}>
                        {t("notifications.markRead")}
                      </Button>
                    )}
                    {href && (
                      <Button size="sm" variant="outline" onClick={() => open(n)}>
                        {t("notifications.open")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{t("common.pageOf", { page, total: totalPages })}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {t("common.prev")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
