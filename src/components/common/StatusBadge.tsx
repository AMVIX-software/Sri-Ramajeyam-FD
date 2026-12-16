"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  Archive,
  Ban,
  CalendarClock,
  Sparkles,
  RotateCcw,
  Gavel,
} from "lucide-react";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "gold";

const toneStyles: Record<StatusTone, string> = {
  success:
    "bg-emerald-50 text-[#166534] border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  warning:
    "bg-amber-50 text-[#B45309] border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  danger:
    "bg-red-50 text-[#DC2626] border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
  info: "bg-blue-50 text-[#2563EB] border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
  neutral:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  gold: "bg-amber-50/80 text-[#854d0e] border-[#C9A227]/40 dark:bg-amber-950/40 dark:text-amber-200",
};

const statusConfig: Record<
  string,
  { tone: StatusTone; Icon: React.ComponentType<{ className?: string }> }
> = {
  PAID: { tone: "success", Icon: CheckCircle2 },
  CONFIRMED: { tone: "success", Icon: CheckCircle2 },
  DISBURSED: { tone: "success", Icon: CheckCircle2 },
  SETTLED: { tone: "success", Icon: CheckCircle2 },
  FULLY_RECEIVED: { tone: "success", Icon: CheckCircle2 },
  FULLY_DISTRIBUTED: { tone: "success", Icon: CheckCircle2 },
  FULLY_REPAID: { tone: "success", Icon: CheckCircle2 },
  PRINCIPAL_REPAID: { tone: "success", Icon: CheckCircle2 },
  RECEIVED: { tone: "success", Icon: CheckCircle2 },
  VERIFIED: { tone: "success", Icon: CheckCircle2 },
  ACTIVE: { tone: "success", Icon: CheckCircle2 },
  ACCEPTED: { tone: "success", Icon: CheckCircle2 },
  POSTED: { tone: "success", Icon: CheckCircle2 },
  HEALTHY: { tone: "success", Icon: CheckCircle2 },

  NOT_RECEIVED: { tone: "neutral", Icon: Clock },
  NOT_DISTRIBUTED: { tone: "neutral", Icon: Clock },
  NOT_DISBURSED: { tone: "neutral", Icon: Clock },
  NOT_REPAID: { tone: "neutral", Icon: Clock },
  NOT_APPLICABLE: { tone: "neutral", Icon: Clock },
  UNPAID: { tone: "warning", Icon: Clock },

  APPROVED: { tone: "info", Icon: Sparkles },
  RESERVED: { tone: "info", Icon: Sparkles },
  SCHEDULED: { tone: "info", Icon: CalendarClock },
  UPCOMING: { tone: "info", Icon: CalendarClock },
  PROPOSED: { tone: "info", Icon: Sparkles },
  INFO: { tone: "info", Icon: Sparkles },

  PARTIALLY_PAID: { tone: "warning", Icon: Clock },
  PARTIALLY_RECEIVED: { tone: "warning", Icon: Clock },
  PARTIALLY_DISTRIBUTED: { tone: "warning", Icon: Clock },
  PARTIALLY_REPAID: { tone: "warning", Icon: Clock },
  PARTIALLY_SETTLED: { tone: "warning", Icon: Clock },
  AWAITING_FUNDS: { tone: "warning", Icon: Clock },
  AWAITING_MEMBER_ACCEPTANCE: { tone: "warning", Icon: Clock },
  REVIEW_REQUIRED: { tone: "warning", Icon: AlertCircle },
  PENDING: { tone: "warning", Icon: Clock },
  PENDING_VERIFICATION: { tone: "warning", Icon: Clock },
  CALCULATION_PENDING: { tone: "warning", Icon: Clock },
  SETTLEMENT_PENDING: { tone: "warning", Icon: Clock },
  SETTLEMENT_IN_PROGRESS: { tone: "warning", Icon: Clock },
  EARLY_EXIT_PENDING: { tone: "warning", Icon: Clock },
  RECOVERY_PENDING: { tone: "danger", Icon: AlertCircle },
  ON_HOLD: { tone: "warning", Icon: AlertCircle },
  WARNING: { tone: "warning", Icon: AlertCircle },

  OVERDUE: { tone: "danger", Icon: AlertCircle },
  ERROR: { tone: "danger", Icon: AlertCircle },
  CRITICAL: { tone: "danger", Icon: AlertCircle },
  REVERSED: { tone: "danger", Icon: RotateCcw },
  REJECTED: { tone: "danger", Icon: Ban },
  DECLINED: { tone: "danger", Icon: Ban },
  CANCELLED: { tone: "neutral", Icon: Ban },
  DRAFT: { tone: "neutral", Icon: FileEdit },
  COMPLETED: { tone: "gold", Icon: CheckCircle2 },
  MATURED: { tone: "gold", Icon: CheckCircle2 },
  FINANCIALLY_CLOSED: { tone: "neutral", Icon: Archive },
  CLOSED: { tone: "neutral", Icon: Archive },
  DRAWDOWN_CLOSED: { tone: "neutral", Icon: Archive },
  WAIVED: { tone: "neutral", Icon: Ban },
  SETTLED_BY_ADJUSTMENT: { tone: "gold", Icon: CheckCircle2 },
  TRANSFERRED_TO_MATURITY: { tone: "info", Icon: Sparkles },
  EARLY_EXITED: { tone: "neutral", Icon: Archive },
  ARCHIVED: { tone: "neutral", Icon: Archive },
  PUBLISHED: { tone: "success", Icon: CheckCircle2 },
  INACTIVE: { tone: "neutral", Icon: Ban },
  SUSPENDED: { tone: "danger", Icon: AlertCircle },

  FIXED_CHIT: { tone: "success", Icon: CheckCircle2 },
  FUND_CHIT: { tone: "gold", Icon: Sparkles },
  ELA_CHIT: { tone: "info", Icon: Gavel },
  AMAVASAI: { tone: "gold", Icon: Sparkles },
  POURNAMI: { tone: "gold", Icon: Sparkles },
  MONTHLY: { tone: "info", Icon: CalendarClock },
  AMAVASAI_SAVINGS: { tone: "gold", Icon: Sparkles },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const { t } = useAppPreferences();
  const cfg = statusConfig[status] ?? { tone: "neutral" as StatusTone, Icon: Clock };
  const Icon = cfg.Icon;
  const label = t(`status.${status}`);
  const displayLabel = label === `status.${status}` ? status.replace(/_/g, " ") : label;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        toneStyles[cfg.tone],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{displayLabel}</span>
    </span>
  );
}
