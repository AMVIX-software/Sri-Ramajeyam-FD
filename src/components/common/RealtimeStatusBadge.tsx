"use client";

import React from "react";
import { Radio, RefreshCw } from "lucide-react";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { RealtimeConnectionState } from "@/lib/realtime-events";
import { cn } from "@/lib/utils";

export function RealtimeStatusBadge({
  state,
  className,
}: {
  state: RealtimeConnectionState;
  className?: string;
}) {
  const { t } = useAppPreferences();

  const label =
    state === "live"
      ? t("dashboard.realtime.live")
      : state === "reconnecting" || state === "connecting"
        ? t("dashboard.realtime.reconnecting")
        : t("dashboard.realtime.polling");

  const isLive = state === "live";
  const isReconnecting = state === "reconnecting" || state === "connecting";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        isLive
          ? "border-emerald-200 bg-emerald-50 text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          : isReconnecting
            ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            : "border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)]",
        className,
      )}
    >
      {isLive ? (
        <Radio className="h-3 w-3 animate-pulse" />
      ) : (
        <RefreshCw className={cn("h-3 w-3", isReconnecting && "animate-spin")} />
      )}
      <span>{label}</span>
    </span>
  );
}
