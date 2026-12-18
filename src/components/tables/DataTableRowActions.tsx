"use client";

import React, { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

export interface DataTableRowActionItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  hidden?: boolean;
  variant?: "default" | "danger";
}

export interface DataTableRowActionsProps {
  /** Primary buttons rendered directly inline. */
  primary?: React.ReactNode;
  /** Optional overflow actions rendered in an accessible menu. */
  items?: DataTableRowActionItem[];
  align?: "left" | "right";
  menuLabel?: string;
}

export function DataTableRowActions({
  primary,
  items = [],
  align = "right",
  menuLabel,
}: DataTableRowActionsProps) {
  const { t } = useAppPreferences();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visibleItems = items.filter((item) => !item.hidden);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap",
        align === "right" && "justify-end",
      )}
    >
      {primary}
      {visibleItems.length > 0 && (
        <div className="relative" ref={containerRef}>
          <Button
            size="icon"
            variant="ghost"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={menuLabel ?? t("table.rowActions")}
            onClick={() => setOpen((prev) => !prev)}
            className="h-8 w-8"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
          {open && (
            <div
              role="menu"
              aria-label={menuLabel ?? t("table.rowActions")}
              className="absolute right-0 mt-1 z-30 min-w-[170px] rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-1 shadow-lg text-xs"
            >
              {visibleItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  className={cn(
                    "w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                    item.variant === "danger"
                      ? "text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
                      : "text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800/60",
                  )}
                >
                  {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
