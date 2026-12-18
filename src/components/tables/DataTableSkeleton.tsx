"use client";

import React from "react";
import { Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface DataTableSkeletonProps {
  columns?: number;
  rows?: number;
  hasMobileCards?: boolean;
}

export function DataTableSkeleton({
  columns = 5,
  rows = 5,
  hasMobileCards = false,
}: DataTableSkeletonProps) {
  return (
    <div aria-busy="true" aria-live="polite" className="w-full">
      {hasMobileCards && (
        <div className="md:hidden divide-y divide-[var(--border-soft)]">
          {Array.from({ length: Math.min(rows, 4) }).map((_, idx) => (
            <div key={idx} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          ))}
        </div>
      )}

      <div className={cn("overflow-x-auto", hasMobileCards && "hidden md:block")}>
        <div className="min-w-full">
          <div className="border-b border-[var(--border-soft)] bg-slate-50/70 dark:bg-slate-900/40 px-4 py-3 flex items-center gap-4">
            {Array.from({ length: columns }).map((_, idx) => (
              <Skeleton key={idx} className="h-3.5 flex-1 max-w-[140px]" />
            ))}
          </div>
          <div className="divide-y divide-[var(--border-soft)]">
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <div key={rowIdx} className="px-4 py-3.5 flex items-center gap-4">
                {Array.from({ length: columns }).map((__, colIdx) => (
                  <Skeleton
                    key={colIdx}
                    className={cn(
                      "h-4 flex-1",
                      colIdx === 0 && "max-w-[120px]",
                      colIdx === columns - 1 && "max-w-[90px] ml-auto",
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
