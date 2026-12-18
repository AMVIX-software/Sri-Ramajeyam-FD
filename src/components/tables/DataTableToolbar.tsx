"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Table as TanStackTable } from "@tanstack/react-table";
import { Download, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

export interface DataTableToolbarProps<TData> {
  table?: TanStackTable<TData>;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  filters?: React.ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  showColumnVisibility?: boolean;
  columnLabels?: Record<string, string>;
  onExport?: () => void;
  exportLabel?: string;
  exportDisabled?: boolean;
  actions?: React.ReactNode;
  className?: string;
}

export function DataTableToolbar<TData>({
  table,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  filters,
  hasActiveFilters = false,
  onResetFilters,
  showColumnVisibility = false,
  columnLabels,
  onExport,
  exportLabel,
  exportDisabled = false,
  actions,
  className,
}: DataTableToolbarProps<TData>) {
  const { t } = useAppPreferences();
  const [columnsOpen, setColumnsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!columnsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setColumnsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setColumnsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [columnsOpen]);

  const hideableColumns =
    showColumnVisibility && table
      ? table.getAllLeafColumns().filter((col) => col.getCanHide())
      : [];

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
        {onSearchChange !== undefined && (
          <div className="relative w-full sm:w-60">
            <Search
              className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden
            />
            <Input
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder ?? t("common.search")}
              aria-label={searchAriaLabel ?? searchPlaceholder ?? t("common.search")}
              className={cn("pl-9", searchValue ? "pr-8" : "")}
            />
            {Boolean(searchValue) && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label={t("table.clearSearch")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {filters}

        {hasActiveFilters && onResetFilters && (
          <Button size="sm" variant="ghost" onClick={onResetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t("common.resetFilters")}</span>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hideableColumns.length > 0 && (
          <div className="relative" ref={menuRef}>
            <Button
              size="sm"
              variant="outline"
              aria-expanded={columnsOpen}
              aria-haspopup="menu"
              aria-label={t("table.toggleColumns")}
              onClick={() => setColumnsOpen((prev) => !prev)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("table.columns")}</span>
            </Button>

            {columnsOpen && (
              <div
                role="menu"
                aria-label={t("table.toggleColumns")}
                className="absolute right-0 mt-1.5 z-30 min-w-[180px] rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-1.5 shadow-lg text-xs"
              >
                {hideableColumns.map((col) => {
                  const label =
                    columnLabels?.[col.id] ??
                    (typeof col.columnDef.meta === "object" &&
                    col.columnDef.meta !== null &&
                    "label" in col.columnDef.meta
                      ? String((col.columnDef.meta as { label?: string }).label)
                      : col.id);
                  return (
                    <label
                      key={col.id}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                        className="h-3.5 w-3.5 accent-[#166534]"
                      />
                      <span className="truncate text-[var(--text-primary)]">{label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {onExport && (
          <Button
            size="sm"
            variant="outline"
            disabled={exportDisabled}
            onClick={onExport}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportLabel ?? t("common.exportCsv")}</span>
          </Button>
        )}

        {actions}
      </div>
    </div>
  );
}
