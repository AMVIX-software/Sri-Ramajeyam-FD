/**
 * Pure URL tab resolution and query-string serialization helpers.
 * Kept framework-agnostic so routing rules can be tested deterministically.
 */

export function resolveActiveTab<T extends string>(
  rawValue: string | null | undefined,
  allowedTabs: readonly T[],
  defaultTab: T,
): T {
  if (!rawValue) {
    return defaultTab;
  }
  const normalized = rawValue.trim() as T;
  return allowedTabs.includes(normalized) ? normalized : defaultTab;
}

export function buildTabUrl(
  pathname: string,
  currentSearch: URLSearchParams | string,
  nextTab: string,
  paramName = "tab",
): string {
  const params =
    typeof currentSearch === "string"
      ? new URLSearchParams(currentSearch)
      : new URLSearchParams(currentSearch.toString());

  params.set(paramName, nextTab);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
