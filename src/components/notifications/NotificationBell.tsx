"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";
import { cn } from "@/lib/utils";
import { notificationsService, type AppNotification } from "@/services/notifications.service";
import { safeActionUrl, useNotificationText } from "@/components/notifications/useNotificationText";
import { useRealtime } from "@/providers/realtime-provider";

const POLL_MS = 60_000;

export function NotificationBell({ allHref }: { allHref: string }) {
  const { t } = useAppPreferences();
  const text = useNotificationText();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { connectionState } = useRealtime();
  const isLive = connectionState === "live";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use Socket.IO push when live; fall back to conservative 60s polling when disconnected/disabled.
  const countQuery = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: () => notificationsService.unreadCount(),
    refetchInterval: isLive ? false : POLL_MS,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
  });

  const listQuery = useQuery({
    queryKey: queryKeys.notifications.list({ page: 1, limit: 8, source: "bell" }),
    queryFn: () => notificationsService.listMine({ page: 1, limit: 8 }),
    enabled: open,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: invalidate,
  });
  const markAll = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: invalidate,
  });

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = countQuery.data?.unreadCount ?? 0;
  const items = listQuery.data?.data ?? [];

  const openItem = (n: AppNotification) => {
    if (!n.isRead) markRead.mutate(n.id);
    const href = safeActionUrl(n.actionUrl);
    setOpen(false);
    if (href) router.push(href);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("notifications.bellLabel", { count: unread })}
        aria-haspopup="true"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">{t("notifications.title")}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t("notifications.unreadCount", { count: unread })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => markAll.mutate()}
              disabled={unread === 0 || markAll.isPending}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#166534] hover:bg-emerald-50 disabled:opacity-40 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <CheckCheck className="h-3.5 w-3.5" /> {t("notifications.markAllRead")}
            </button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {listQuery.isLoading ? (
              <p className="px-4 py-6 text-center text-xs text-[var(--text-secondary)]">{t("common.loading")}</p>
            ) : listQuery.isError ? (
              <div className="px-4 py-6 text-center text-xs">
                <p className="text-red-700 dark:text-red-300">{t("notifications.errorTitle")}</p>
                <button
                  type="button"
                  className="mt-2 text-[#166534] underline dark:text-emerald-300"
                  onClick={() => void listQuery.refetch()}
                >
                  {t("common.retry")}
                </button>
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
                {t("notifications.emptyTitle")}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-soft)]">
                {items.map((n) => {
                  const { title, message } = text(n);
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={cn(
                          "w-full px-4 py-3 text-left text-xs hover:bg-[var(--bg-canvas)]",
                          !n.isRead && "bg-emerald-50/60 dark:bg-emerald-950/20"
                        )}
                      >
                        <span className="flex items-start gap-2">
                          {!n.isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#166534]" aria-hidden />
                          )}
                          <span className="min-w-0">
                            <span className="block font-semibold text-[var(--text-primary)]">{title}</span>
                            <span className="block text-[var(--text-secondary)] line-clamp-2">{message}</span>
                            <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                              {formatDateTimeIST(n.createdAt)}
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-[var(--border-soft)] px-4 py-2.5 text-center">
            <Link
              href={allHref}
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-[#166534] hover:underline dark:text-emerald-300"
            >
              {t("notifications.viewAll")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
