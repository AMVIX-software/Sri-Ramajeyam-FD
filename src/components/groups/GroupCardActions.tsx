"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Edit3, Layers } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface GroupCardActionsProps {
  viewHref: string;
  viewLabel: string;
  editHref?: string;
  editLabel?: string;
  editAriaLabel?: string;
  showActivate?: boolean;
  activateLabel?: string;
  activateAriaLabel?: string;
  activateDisabled?: boolean;
  onActivateClick?: () => void;
}

/**
 * Responsive card action footer:
 * - Mobile (<sm): 2-column grid (3rd action spans full width cleanly).
 * - Tablet/Desktop (>=sm): balanced single-row flex alignment when width permits,
 *   wrapping gracefully on ultra-narrow columns without overlap or overflow.
 */
export function GroupCardActions({
  viewHref,
  viewLabel,
  editHref,
  editLabel,
  editAriaLabel,
  showActivate = false,
  activateLabel,
  activateAriaLabel,
  activateDisabled = false,
  onActivateClick,
}: GroupCardActionsProps) {
  const hasEdit = Boolean(editHref && editLabel);
  const actionCount = 1 + (hasEdit ? 1 : 0) + (showActivate ? 1 : 0);

  return (
    <div
      data-testid="group-card-actions"
      className={cn(
        "pt-2.5 border-t border-[var(--border-soft)] gap-2",
        actionCount === 1
          ? "flex items-center"
          : "grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center",
      )}
    >
      <Link
        href={viewHref}
        className={cn(
          "min-w-0",
          actionCount === 1 ? "w-full" : "w-full sm:flex-1",
        )}
      >
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-center whitespace-nowrap px-2.5"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{viewLabel}</span>
        </Button>
      </Link>

      {hasEdit && editHref && editLabel && (
        <Link href={editHref} className="min-w-0 w-full sm:w-auto sm:shrink-0">
          <Button
            variant="outline"
            size="sm"
            aria-label={editAriaLabel ?? editLabel}
            className="w-full sm:w-auto justify-center whitespace-nowrap px-2.5"
          >
            <Edit3 className="h-3.5 w-3.5 shrink-0" />
            <span>{editLabel}</span>
          </Button>
        </Link>
      )}

      {showActivate && activateLabel && onActivateClick && (
        <Button
          size="sm"
          variant="primary"
          disabled={activateDisabled}
          aria-label={activateAriaLabel ?? activateLabel}
          onClick={onActivateClick}
          className="col-span-2 w-full sm:col-span-1 sm:w-auto sm:shrink-0 justify-center whitespace-nowrap px-2.5"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{activateLabel}</span>
        </Button>
      )}
    </div>
  );
}
