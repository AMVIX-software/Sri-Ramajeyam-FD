"use client";

import React from "react";
import type { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

export interface DataTableColumnHeaderProps<TData, TValue> {
  column: Column<TData, TValue>;
  title: string;
  align?: "left" | "right";
  className?: string;
}

/**
 * Accessible column header supporting TanStack Table manual or client sorting.
 * Only renders sort controls when `column.getCanSort()` is true.
 */
export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  align = "left",
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  const { t } = useAppPreferences();
  const canSort = column.getCanSort();

  if (!canSort) {
    return (
      <span
        className={cn(
          "inline-flex items-center font-medium",
          align === "right" && "justify-end w-full",
          className,
        )}
      >
        {title}
      </span>
    );
  }

  const sorted = column.getIsSorted();
  const sortLabel =
    sorted === "asc"
      ? `${title} (${t("table.sortDesc")})`
      : `${title} (${t("table.sortAsc")})`;

  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      aria-label={sortLabel}
      className={cn(
        "inline-flex items-center gap-1.5 font-medium hover:text-[var(--text-primary)] cursor-pointer rounded-md py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]",
        align === "right" && "ml-auto justify-end",
        sorted && "text-[var(--text-primary)] font-semibold",
        className,
      )}
    >
      <span>{title}</span>
      {sorted === "asc" ? (
        <ArrowUp className="h-3.5 w-3.5 text-[#166534]" aria-hidden />
      ) : sorted === "desc" ? (
        <ArrowDown className="h-3.5 w-3.5 text-[#166534]" aria-hidden />
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-55" aria-hidden />
      )}
    </button>
  );
}
