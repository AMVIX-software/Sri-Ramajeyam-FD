"use client";

import React from "react";
import { Inbox, Search } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export interface DataTableEmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  action?: React.ReactNode;
}

export function DataTableEmptyState({
  title,
  description,
  icon,
  hasActiveFilters = false,
  onResetFilters,
  action,
}: DataTableEmptyStateProps) {
  const { t } = useAppPreferences();
  const Icon = icon ?? (hasActiveFilters ? Search : Inbox);

  const resolvedTitle =
    title ?? (hasActiveFilters ? t("table.noFilteredTitle") : t("table.noResultsTitle"));
  const resolvedDesc =
    description ?? (hasActiveFilters ? t("table.noFilteredDesc") : t("table.noResultsDesc"));

  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950 dark:text-emerald-300">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</h3>
      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">{resolvedDesc}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {hasActiveFilters && onResetFilters && (
          <Button size="sm" variant="outline" onClick={onResetFilters}>
            {t("common.resetFilters")}
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}
