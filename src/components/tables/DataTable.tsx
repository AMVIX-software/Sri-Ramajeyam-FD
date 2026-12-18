"use client";

import React, { useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type Table as TanStackTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { ErrorState } from "@/components/common/CommonUi";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTableEmptyState } from "@/components/tables/DataTableEmptyState";
import { DataTablePagination } from "@/components/tables/DataTablePagination";
import { DataTableSkeleton } from "@/components/tables/DataTableSkeleton";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

export interface ServerPaginationConfig {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextLimit: number) => void;
  pageSizeOptions?: number[];
}

export interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number) => string;

  /** Server-side / manual pagination configuration. */
  pagination?: ServerPaginationConfig;
  /** Enable client-side pagination when full collection is already loaded (e.g. group schedule/enrollments). */
  enableClientPagination?: boolean;
  initialPageSize?: number;
  pageSizeOptions?: number[];

  /** Sorting mode. Set `manualSorting: true` when backend performs sorting. */
  manualSorting?: boolean;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;

  /** Column visibility state. */
  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: OnChangeFn<VisibilityState>;
  initialColumnVisibility?: VisibilityState;

  /** Optional row selection. */
  enableRowSelection?: boolean | ((row: Row<TData>) => boolean);
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;

  /** Loading / fetching / error / empty states. */
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  skeletonRows?: number;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyMessage?: string;
  emptyIcon?: React.ComponentType<{ className?: string }>;
  emptyAction?: React.ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;

  /** Render prop for toolbar so toolbar receives the TanStack table instance (for column visibility). */
  renderToolbar?: (table: TanStackTable<TData>) => React.ReactNode;

  /** Mobile card renderer for < md screens. */
  mobileCardRender?: (row: TData) => React.ReactNode;
  getRowClassName?: (row: TData) => string | undefined;

  ariaLabel?: string;
  tableClassName?: string;
  containerClassName?: string;
  stickyHeader?: boolean;
}

export function DataTable<TData>({
  columns,
  data,
  getRowId,
  pagination,
  enableClientPagination = false,
  initialPageSize = 20,
  pageSizeOptions = [10, 20, 50],
  manualSorting,
  sorting: controlledSorting,
  onSortingChange: controlledOnSortingChange,
  columnVisibility: controlledVisibility,
  onColumnVisibilityChange: controlledOnVisibilityChange,
  initialColumnVisibility = {},
  enableRowSelection = false,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
  isLoading = false,
  isFetching = false,
  isError = false,
  error,
  onRetry,
  skeletonRows = 5,
  emptyTitle,
  emptyDescription,
  emptyMessage,
  emptyIcon,
  emptyAction,
  hasActiveFilters = false,
  onResetFilters,
  renderToolbar,
  mobileCardRender,
  getRowClassName,
  ariaLabel,
  tableClassName,
  containerClassName,
  stickyHeader = false,
}: DataTableProps<TData>) {
  const { t } = useAppPreferences();

  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const [internalVisibility, setInternalVisibility] =
    useState<VisibilityState>(initialColumnVisibility);
  const [internalRowSelection, setInternalRowSelection] = useState<RowSelectionState>({});
  const [clientPagination, setClientPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  const isServerPaginated = Boolean(pagination);
  const resolvedManualSorting = manualSorting ?? isServerPaginated;
  const sorting = controlledSorting ?? internalSorting;
  const onSortingChange = controlledOnSortingChange ?? setInternalSorting;
  const columnVisibility = controlledVisibility ?? internalVisibility;
  const onColumnVisibilityChange = controlledOnVisibilityChange ?? setInternalVisibility;
  const rowSelection = controlledRowSelection ?? internalRowSelection;
  const onRowSelectionChange = controlledOnRowSelectionChange ?? setInternalRowSelection;

  const tablePaginationState = useMemo<PaginationState | undefined>(() => {
    if (pagination) {
      return {
        pageIndex: Math.max(0, pagination.page - 1),
        pageSize: pagination.limit,
      };
    }
    if (enableClientPagination) {
      return clientPagination;
    }
    return undefined;
  }, [pagination, enableClientPagination, clientPagination]);

  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      ...(tablePaginationState ? { pagination: tablePaginationState } : {}),
    },
    manualPagination: isServerPaginated,
    manualSorting: resolvedManualSorting,
    pageCount: pagination ? Math.max(1, pagination.totalPages) : undefined,
    enableRowSelection,
    onSortingChange,
    onColumnVisibilityChange,
    onRowSelectionChange,
    ...(enableClientPagination && !isServerPaginated
      ? {
          onPaginationChange: setClientPagination,
          getPaginationRowModel: getPaginationRowModel(),
        }
      : {}),
    getCoreRowModel: getCoreRowModel(),
    // Only run client-side sorting when manualSorting is explicitly false (i.e. full dataset loaded).
    ...(!resolvedManualSorting ? { getSortedRowModel: getSortedRowModel() } : {}),
  });

  const toolbarNode = renderToolbar ? renderToolbar(table) : null;
  const rows = table.getRowModel().rows;
  const selectedCount = Object.keys(rowSelection).filter((k) => rowSelection[k]).length;

  const renderBody = () => {
    if (isError) {
      return (
        <div className="p-4">
          <ErrorState
            title={t("table.unableToFetch")}
            error={error}
            onRetry={onRetry}
          />
        </div>
      );
    }

    if (isLoading) {
      return (
        <DataTableSkeleton
          columns={Math.max(columns.length, 4)}
          rows={skeletonRows}
          hasMobileCards={Boolean(mobileCardRender)}
        />
      );
    }

    if (data.length === 0) {
      return (
        <DataTableEmptyState
          title={emptyTitle ?? emptyMessage}
          description={emptyDescription}
          icon={emptyIcon}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={onResetFilters}
          action={emptyAction}
        />
      );
    }

    return (
      <div className={cn("relative transition-opacity", isFetching && "opacity-75")}>
        {isFetching && (
          <div
            aria-live="polite"
            className="h-0.5 w-full bg-[#DCFCE7] dark:bg-emerald-950 overflow-hidden"
          >
            <div className="h-full w-1/3 bg-[#166534] animate-pulse" />
          </div>
        )}

        {mobileCardRender && (
          <div className="md:hidden divide-y divide-[var(--border-soft)]">
            {rows.map((row) => (
              <div
                key={row.id}
                className={cn("p-4", getRowClassName?.(row.original))}
              >
                {mobileCardRender(row.original)}
              </div>
            ))}
          </div>
        )}

        <Table
          aria-label={ariaLabel}
          className={tableClassName}
          containerClassName={cn(containerClassName, mobileCardRender && "hidden md:block")}
        >
          <TableHeader
            className={cn(stickyHeader && "sticky top-0 z-10 bg-[var(--surface)]")}
          >
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() ? "selected" : undefined}
                className={getRowClassName?.(row.original)}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <div className="w-full">
      {toolbarNode && <div className="mb-3">{toolbarNode}</div>}

      {renderBody()}

      {!isLoading && !isError && pagination && pagination.total > 0 && (
        <DataTablePagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
          onPageSizeChange={pagination.onPageSizeChange}
          pageSizeOptions={pagination.pageSizeOptions ?? pageSizeOptions}
          selectedCount={selectedCount}
          disabled={isFetching}
        />
      )}

      {!isLoading && !isError && !pagination && enableClientPagination && data.length > 0 && (
        <DataTablePagination
          page={table.getState().pagination.pageIndex + 1}
          limit={table.getState().pagination.pageSize}
          total={data.length}
          totalPages={table.getPageCount()}
          onPageChange={(nextPage) => table.setPageIndex(nextPage - 1)}
          onPageSizeChange={(nextLimit) => table.setPageSize(nextLimit)}
          pageSizeOptions={pageSizeOptions}
          selectedCount={selectedCount}
        />
      )}
    </div>
  );
}
