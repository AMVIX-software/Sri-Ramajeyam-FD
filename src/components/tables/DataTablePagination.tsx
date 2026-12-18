"use client";

import React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button, Select } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export interface DataTablePaginationProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextLimit: number) => void;
  pageSizeOptions?: number[];
  selectedCount?: number;
  disabled?: boolean;
}

const DEFAULT_PAGE_SIZES = [10, 20, 50];

export function DataTablePagination({
  page,
  limit,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  selectedCount = 0,
  disabled = false,
}: DataTablePaginationProps) {
  const { t } = useAppPreferences();
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const from = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const to = total === 0 ? 0 : Math.min(safePage * limit, total);

  if (total === 0 && safeTotalPages <= 1) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] px-4 py-3 text-xs text-[var(--text-secondary)]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          {t("table.showingRange", {
            from: String(from),
            to: String(to),
            total: String(total),
          })}
        </span>
        {selectedCount > 0 && (
          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-medium text-[#166534] dark:bg-emerald-950 dark:text-emerald-300">
            {t("table.selectedCount", { count: selectedCount })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 ml-auto">
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline">{t("table.rowsPerPage")}</span>
            <Select
              aria-label={t("table.rowsPerPage")}
              value={String(limit)}
              disabled={disabled}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 w-[72px] rounded-lg px-2 text-xs"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={String(opt)}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        )}

        <span className="tabular-nums font-medium text-[var(--text-primary)]">
          {t("table.pageOf", { page: String(safePage), total: String(safeTotalPages) })}
        </span>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            className="hidden sm:inline-flex h-8 w-8 p-0"
            disabled={disabled || safePage <= 1}
            onClick={() => onPageChange(1)}
            aria-label={t("table.firstPage")}
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2.5"
            disabled={disabled || safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label={t("table.previousPage")}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("common.prev")}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2.5"
            disabled={disabled || safePage >= safeTotalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label={t("table.nextPage")}
          >
            <span className="hidden sm:inline">{t("common.next")}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="hidden sm:inline-flex h-8 w-8 p-0"
            disabled={disabled || safePage >= safeTotalPages}
            onClick={() => onPageChange(safeTotalPages)}
            aria-label={t("table.lastPage")}
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
