import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ColumnDef } from "@tanstack/react-table";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import { resolveServerSort, buildServerPagination } from "@/lib/table-utils";
import { buildErrorToastId, sanitizeToastMessage } from "@/lib/toast";
import { getErrorMessage } from "@/services/api-client";
import { NormalizedApiError } from "@/types/api";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableEmptyState,
  DataTablePagination,
  DataTableSkeleton,
  DataTableToolbar,
} from "@/components/tables";
import { GroupEnrollmentsTab } from "@/components/groups/GroupEnrollmentsTab";
import { GroupPayoutsTab } from "@/components/groups/GroupPayoutsTab";
import { GroupScheduleTab } from "@/components/groups/GroupScheduleTab";
import type { GroupEnrollmentRow, PayoutScheduleItem } from "@/types/backend";

let mockLocale: "en" | "ta" = "en";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

jest.mock("@/i18n/I18nContext", () => ({
  useAppPreferences: () => {
    const dict = mockLocale === "ta" ? ta : en;
    return {
      locale: mockLocale,
      setLocale: jest.fn(),
      toggleLocale: jest.fn(),
      theme: "light" as const,
      setTheme: jest.fn(),
      toggleTheme: jest.fn(),
      dict,
      hasKey: (path: string) => {
        const val = path
          .split(".")
          .reduce<unknown>(
            (o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined),
            dict,
          );
        return typeof val === "string";
      },
      t: (path: string, params?: Record<string, string | number | null | undefined>) => {
        const val = path
          .split(".")
          .reduce<unknown>(
            (o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined),
            dict,
          );
        if (typeof val !== "string") return path;
        if (!params) return val;
        return val.replace(/\{(\w+)\}/g, (m, k: string) =>
          params[k] === null || params[k] === undefined ? m : String(params[k]),
        );
      },
    };
  },
}));

describe("Toast message sanitization and deduplication", () => {
  it("strips raw HTML pages and keeps clean text", () => {
    const rawHtml =
      "<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body><h1>Bad Gateway</h1></body></html>";
    expect(sanitizeToastMessage(rawHtml, "Unable to fetch records.")).toBe(
      "502 Bad Gateway Bad Gateway",
    );

    const hugeHtml = `<!DOCTYPE html><html><body>${"x".repeat(400)}</body></html>`;
    expect(sanitizeToastMessage(hugeHtml, "Unable to fetch records.")).toBe(
      "Unable to fetch records.",
    );

    expect(sanitizeToastMessage("Payment recorded successfully.")).toBe(
      "Payment recorded successfully.",
    );
  });

  it("blocks HTML error messages inside getErrorMessage", () => {
    const err = new NormalizedApiError({
      message: "<html><body>500 Internal Server Error</body></html>",
      statusCode: 500,
    });
    expect(getErrorMessage(err, "Unable to fetch records.")).toBe("Unable to fetch records.");
    expect(sanitizeToastMessage(getErrorMessage(err, "Unable to fetch records."))).toBe(
      "Unable to fetch records.",
    );
  });

  it("produces deterministic toastId for identical error messages to prevent duplicate toasts", () => {
    const id1 = buildErrorToastId("Session expired. Please sign in again.");
    const id2 = buildErrorToastId("  session expired. please sign in again. ");
    const id3 = buildErrorToastId("Different error");
    expect(id1).toBe(id2);
    expect(id1).not.toBe(id3);
  });
});

describe("Server sorting & pagination helpers", () => {
  const allowed = ["name", "joinedAt", "memberCode", "createdAt"] as const;

  it("maps valid TanStack sorting state to backend sortBy/sortOrder", () => {
    expect(resolveServerSort([{ id: "name", desc: false }], allowed, "createdAt")).toEqual({
      sortBy: "name",
      sortOrder: "asc",
    });
    expect(resolveServerSort([{ id: "joinedAt", desc: true }], allowed, "createdAt")).toEqual({
      sortBy: "joinedAt",
      sortOrder: "desc",
    });
  });

  it("falls back to default sort when column is unsupported on server", () => {
    expect(resolveServerSort([{ id: "unknownField", desc: false }], allowed, "createdAt", "desc")).toEqual({
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(resolveServerSort([], allowed, "createdAt", "desc")).toEqual({
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("builds ServerPaginationConfig from PaginationMeta", () => {
    const onPageChange = jest.fn();
    const cfg = buildServerPagination(
      { page: 2, limit: 20, total: 55, totalPages: 3 },
      2,
      20,
      onPageChange,
    );
    expect(cfg).toMatchObject({ page: 2, limit: 20, total: 55, totalPages: 3 });
  });
});

describe("Reusable DataTable rendering, states, and EN/TA localization", () => {
  type RowItem = { id: string; code: string; name: string; amountPaise: number };
  const sampleRows: RowItem[] = [
    { id: "r1", code: "MEM-001", name: "Aravind", amountPaise: 250000 },
    { id: "r2", code: "MEM-002", name: "Balu", amountPaise: 500000 },
  ];
  const sampleColumns: ColumnDef<RowItem, unknown>[] = [
    {
      accessorKey: "code",
      enableSorting: true,
      header: ({ column }) =>
        React.createElement(DataTableColumnHeader<RowItem, unknown>, { column, title: "Code" }),
      cell: ({ row }) => row.original.code,
    },
    {
      accessorKey: "name",
      enableSorting: false,
      header: ({ column }) =>
        React.createElement(DataTableColumnHeader<RowItem, unknown>, { column, title: "Name" }),
      cell: ({ row }) => row.original.name,
    },
  ];

  afterEach(() => {
    mockLocale = "en";
  });

  it("renders table rows, pagination, loading skeleton, error retry, and empty state", () => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable<RowItem>, {
        columns: sampleColumns,
        data: sampleRows,
        getRowId: (r) => r.id,
        manualSorting: true,
        pagination: {
          page: 1,
          limit: 10,
          total: 25,
          totalPages: 3,
          onPageChange: jest.fn(),
          onPageSizeChange: jest.fn(),
        },
        renderToolbar: (table) =>
          React.createElement(DataTableToolbar<RowItem>, {
            table,
            searchValue: "MEM",
            onSearchChange: jest.fn(),
            showColumnVisibility: true,
          }),
      }),
    );
    expect(html).toContain("MEM-001");
    expect(html).toContain("Aravind");
    expect(html).toContain("Showing 1–10 of 25");
    expect(html).toContain("Columns");

    const loadingHtml = renderToStaticMarkup(
      React.createElement(DataTable<RowItem>, {
        columns: sampleColumns,
        data: [],
        isLoading: true,
        skeletonRows: 3,
      }),
    );
    expect(loadingHtml).toContain('aria-busy="true"');

    const errorHtml = renderToStaticMarkup(
      React.createElement(DataTable<RowItem>, {
        columns: sampleColumns,
        data: [],
        isError: true,
        error: new Error("Network error"),
        onRetry: jest.fn(),
      }),
    );
    expect(errorHtml).toContain("Unable to fetch records.");
    expect(errorHtml).toContain("Retry");

    const emptyHtml = renderToStaticMarkup(
      React.createElement(DataTable<RowItem>, {
        columns: sampleColumns,
        data: [],
        hasActiveFilters: true,
        onResetFilters: jest.fn(),
      }),
    );
    expect(emptyHtml).toContain("No records match the current filters");
    expect(emptyHtml).toContain("Reset Filters");
  });

  it("renders Tamil labels for table pagination, empty state, and toolbar", () => {
    mockLocale = "ta";
    const html = renderToStaticMarkup(
      React.createElement(
        "div",
        null,
        React.createElement(DataTablePagination, {
          page: 1,
          limit: 10,
          total: 20,
          totalPages: 2,
          onPageChange: jest.fn(),
          onPageSizeChange: jest.fn(),
        }),
        React.createElement(DataTableEmptyState, {
          hasActiveFilters: true,
          onResetFilters: jest.fn(),
        }),
        React.createElement(DataTableSkeleton, { columns: 4, rows: 2 }),
      ),
    );
    expect(html).toContain("பக்கம் 1 / 2");
    expect(html).toContain("வடிகட்டிகளை மீட்டமை");
  });

  it("preserves multiple independent enrollments for the same member and payout actions", () => {
    const enrollments: GroupEnrollmentRow[] = [
      {
        enrollmentId: "enr-1",
        enrollmentCode: "GRP-E01",
        enrollmentNumber: 1,
        joiningMonthNumber: 1,
        status: "ACTIVE",
        confirmedPayoutMonth: 2,
        enrolledAt: "2026-01-01T00:00:00.000Z",
        member: {
          id: "m1",
          memberCode: "MEM-001",
          name: "Karthik",
          phoneNumber: "+919876543210",
          status: "ACTIVE",
        },
      },
      {
        enrollmentId: "enr-2",
        enrollmentCode: "GRP-E02",
        enrollmentNumber: 2,
        joiningMonthNumber: 1,
        status: "ACTIVE",
        confirmedPayoutMonth: null,
        enrolledAt: "2026-01-01T00:00:00.000Z",
        member: {
          id: "m1",
          memberCode: "MEM-001",
          name: "Karthik",
          phoneNumber: "+919876543210",
          status: "ACTIVE",
        },
      },
    ];

    const enrHtml = renderToStaticMarkup(
      React.createElement(GroupEnrollmentsTab, {
        groupStatus: "ACTIVE",
        distinctMemberCount: 1,
        totalEnrollmentsCount: 2,
        enrollments,
        isLoading: false,
        isFetching: false,
        isError: false,
        error: null,
        onRetry: jest.fn(),
        onRefresh: jest.fn(),
        onOpenBulkEnroll: jest.fn(),
        onInspectEnrollment: jest.fn(),
        onCancelEnrollment: jest.fn(),
        isCancelling: false,
        memberChitCounts: new Map([["m1", 2]]),
        obligationTotalsMap: new Map(),
        recentPayments: [],
      }),
    );
    expect(enrHtml).toContain("GRP-E01");
    expect(enrHtml).toContain("GRP-E02");
    expect(enrHtml).toContain("2 Chits");

    const schedule: PayoutScheduleItem[] = [
      {
        monthNumber: 1,
        monthCode: "2026-01",
        monthLabel: "Jan 2026",
        dueDate: "2026-01-05",
        baseContributionPaise: 500000,
        payoutAmountPaise: 10000000,
      },
    ];
    const schHtml = renderToStaticMarkup(
      React.createElement(GroupScheduleTab, {
        groupStatus: "ACTIVE",
        firstMonthPayoutPaise: 10000000,
        finalMonthPayoutPaise: 10000000,
        schedule,
        onExportPdf: jest.fn(),
      }),
    );
    expect(schHtml).toContain("Jan 2026");

    const payoutHtml = renderToStaticMarkup(
      React.createElement(GroupPayoutsTab, {
        groupId: "g1",
        groupStatus: "ACTIVE",
        requests: [],
        payouts: [],
        reservations: [],
        enrollmentMap: new Map(),
        isLoading: false,
        isError: false,
        error: null,
        onRetry: jest.fn(),
      }),
    );
    expect(payoutHtml).toContain("Open Payouts Workflow");
  });
});
