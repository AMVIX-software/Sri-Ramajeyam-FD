"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { resolveBreadcrumbs } from "@/config/breadcrumbs";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

export function AppBreadcrumb({
  dynamicLabel,
  pathnameOverride,
  className,
}: {
  dynamicLabel?: string | null;
  pathnameOverride?: string;
  className?: string;
}) {
  const runtimePathname = usePathname();
  const pathname = pathnameOverride ?? runtimePathname;
  const { t } = useAppPreferences();
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    setMobileExpanded(false);
  }, [pathname]);

  const items = resolveBreadcrumbs(pathname, t, dynamicLabel);

  if (items.length === 0) {
    return null;
  }

  const hasCollapsedMobileItems = items.length > 2;

  return (
    <Breadcrumb aria-label={t("shared.shell.breadcrumb")} className={className}>
      <BreadcrumbList>
        {items.map((item, idx) => {
          const isFirst = idx === 0;
          const isLast = item.isCurrent;
          const isIntermediate = !isFirst && !isLast;
          const hideOnCollapsedMobile = hasCollapsedMobileItems && isIntermediate && !mobileExpanded;

          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && (
                <BreadcrumbSeparator className={cn(hideOnCollapsedMobile && "hidden sm:inline-flex")} />
              )}

              <BreadcrumbItem className={cn(hideOnCollapsedMobile && "hidden sm:inline-flex")}>
                {item.href && !isLast ? (
                  <BreadcrumbLink href={item.href}>{item.label}</BreadcrumbLink>
                ) : isLast ? (
                  <BreadcrumbPage>{item.label}</BreadcrumbPage>
                ) : (
                  <span className="text-[var(--text-secondary)] whitespace-nowrap">
                    {item.label}
                  </span>
                )}
              </BreadcrumbItem>

              {isFirst && hasCollapsedMobileItems && !mobileExpanded && (
                <React.Fragment>
                  <BreadcrumbSeparator className="sm:hidden" />
                  <BreadcrumbItem className="sm:hidden">
                    <BreadcrumbEllipsis
                      ariaLabel={t("breadcrumbs.expandTrail")}
                      onClick={() => setMobileExpanded(true)}
                    />
                  </BreadcrumbItem>
                </React.Fragment>
              )}
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
