"use client";

import React, { createContext, useCallback, useContext, useId, useRef } from "react";
import { cn } from "@/lib/utils";

interface TabsContextValue {
  baseId: string;
  value: string;
  onValueChange: (nextValue: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error("Tabs components must be rendered inside <Tabs>.");
  }
  return ctx;
}

export function getTabDomIds(baseId: string, value: string) {
  const safe = value.replace(/[^a-zA-Z0-9_-]/g, "-");
  return {
    tabId: `${baseId}-tab-${safe}`,
    panelId: `${baseId}-panel-${safe}`,
  };
}

export interface TabsProps {
  value: string;
  onValueChange: (nextValue: string) => void;
  children: React.ReactNode;
  className?: string;
}

export function Tabs({ value, onValueChange, children, className }: TabsProps) {
  const baseId = useId();
  return (
    <TabsContext.Provider value={{ baseId, value, onValueChange }}>
      <div className={cn("space-y-4 min-w-0", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export interface TabsListProps {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

export function TabsList({ children, ariaLabel, className }: TabsListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const container = listRef.current;
    if (!container) return;

    const triggers = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'),
    );
    if (triggers.length === 0) return;

    const currentIndex = triggers.findIndex((el) => el === document.activeElement);
    if (currentIndex === -1) return;

    let targetIndex: number | null = null;
    if (event.key === "ArrowRight") {
      targetIndex = (currentIndex + 1) % triggers.length;
    } else if (event.key === "ArrowLeft") {
      targetIndex = (currentIndex - 1 + triggers.length) % triggers.length;
    } else if (event.key === "Home") {
      targetIndex = 0;
    } else if (event.key === "End") {
      targetIndex = triggers.length - 1;
    }

    if (targetIndex !== null) {
      const target = triggers[targetIndex];
      if (!target) return;
      event.preventDefault();
      target.focus();
      target.click();
    }
  }, []);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      onKeyDown={handleKeyDown}
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto pb-1.5 border-b border-[var(--border-soft)] scrollbar-thin",
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface TabsTriggerProps {
  value: string;
  children: React.ReactNode;
  badge?: number | string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function TabsTrigger({
  value,
  children,
  badge,
  icon,
  disabled = false,
  className,
}: TabsTriggerProps) {
  const { baseId, value: activeValue, onValueChange } = useTabsContext();
  const isSelected = activeValue === value;
  const { tabId, panelId } = getTabDomIds(baseId, value);

  return (
    <button
      id={tabId}
      type="button"
      role="tab"
      aria-selected={isSelected}
      aria-controls={panelId}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={() => onValueChange(value)}
      className={cn(
        "inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-1",
        isSelected
          ? "bg-[#166534] text-white shadow-sm ring-1 ring-[#D4AF37]/40"
          : "border border-transparent text-[var(--text-secondary)] hover:bg-slate-100 hover:text-[var(--text-primary)] dark:hover:bg-slate-800",
        disabled && "opacity-50 cursor-not-allowed",
        className,
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
      {badge !== undefined ? (
        <span
          className={cn(
            "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums",
            isSelected
              ? "bg-white/20 text-white"
              : "bg-emerald-50 text-[#166534] dark:bg-emerald-950/60 dark:text-emerald-300",
          )}
        >
          {badge}
        </span>
      ) : null}
    </button>
  );
}

export interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
  /** Keep mounted when hidden; defaults to false so inactive tabs avoid unnecessary work. */
  forceMount?: boolean;
}

export function TabsContent({
  value,
  children,
  className,
  forceMount = false,
}: TabsContentProps) {
  const { baseId, value: activeValue } = useTabsContext();
  const isSelected = activeValue === value;
  const { tabId, panelId } = getTabDomIds(baseId, value);

  if (!isSelected && !forceMount) {
    return null;
  }

  return (
    <div
      id={panelId}
      role="tabpanel"
      aria-labelledby={tabId}
      hidden={!isSelected}
      tabIndex={0}
      className={cn("min-w-0 focus-visible:outline-none", !isSelected && "hidden", className)}
    >
      {children}
    </div>
  );
}
