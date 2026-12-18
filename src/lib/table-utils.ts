import type { SortingState } from "@tanstack/react-table";
import type { PaginationMeta } from "@/types/api";
import type { ServerPaginationConfig } from "@/components/tables/DataTable";

/**
 * Maps TanStack Table's SortingState to backend `sortBy` / `sortOrder` query parameters,
 * restricting `sortBy` to fields explicitly supported by the backend endpoint.
 */
export function resolveServerSort<TField extends string>(
  sorting: SortingState,
  allowedFields: readonly TField[],
  defaultSortBy: TField,
  defaultSortOrder: "asc" | "desc" = "desc",
): { sortBy: TField; sortOrder: "asc" | "desc" } {
  const first = sorting[0];
  if (!first) {
    return { sortBy: defaultSortBy, sortOrder: defaultSortOrder };
  }
  const matched = allowedFields.find((f) => f === first.id);
  if (!matched) {
    return { sortBy: defaultSortBy, sortOrder: defaultSortOrder };
  }
  return {
    sortBy: matched,
    sortOrder: first.desc ? "desc" : "asc",
  };
}

/**
 * Builds a DataTable ServerPaginationConfig from an API PaginationMeta response.
 */
export function buildServerPagination(
  meta: PaginationMeta | undefined,
  page: number,
  limit: number,
  onPageChange: (nextPage: number) => void,
  onPageSizeChange?: (nextLimit: number) => void,
  pageSizeOptions?: number[],
): ServerPaginationConfig | undefined {
  if (!meta) return undefined;
  return {
    page: meta.page ?? page,
    limit: meta.limit ?? limit,
    total: meta.total ?? 0,
    totalPages: Math.max(1, meta.totalPages ?? 1),
    onPageChange,
    onPageSizeChange,
    pageSizeOptions,
  };
}
