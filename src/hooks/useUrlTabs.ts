"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { buildTabUrl, resolveActiveTab } from "@/lib/url-tabs";

export interface UseUrlTabsOptions<T extends string> {
  allowedTabs: readonly T[];
  defaultTab: T;
  paramName?: string;
}

export interface UseUrlTabsResult<T extends string> {
  activeTab: T;
  setActiveTab: (nextTab: T) => void;
  getTabHref: (tab: T) => string;
}

/**
 * Synchronizes active tab state with URL query parameters without router loops.
 * Supports browser Back/Forward history navigation, page refresh persistence,
 * fallback for invalid tab values, and preservation of unrelated query params.
 */
export function useUrlTabs<T extends string>({
  allowedTabs,
  defaultTab,
  paramName = "tab",
}: UseUrlTabsOptions<T>): UseUrlTabsResult<T> {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawParam = searchParams.get(paramName);
  const activeTab = useMemo(
    () => resolveActiveTab(rawParam, allowedTabs, defaultTab),
    [rawParam, allowedTabs, defaultTab],
  );

  const getTabHref = useCallback(
    (tab: T) => buildTabUrl(pathname, searchParams.toString(), tab, paramName),
    [pathname, searchParams, paramName],
  );

  const setActiveTab = useCallback(
    (nextTab: T) => {
      if (!allowedTabs.includes(nextTab)) {
        return;
      }
      if (nextTab === activeTab && rawParam === nextTab) {
        return;
      }
      const nextUrl = buildTabUrl(pathname, searchParams.toString(), nextTab, paramName);
      router.push(nextUrl, { scroll: false });
    },
    [allowedTabs, activeTab, rawParam, pathname, searchParams, paramName, router],
  );

  return {
    activeTab,
    setActiveTab,
    getTabHref,
  };
}
