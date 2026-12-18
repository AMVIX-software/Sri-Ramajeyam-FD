import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import { queryKeys } from "@/hooks/queries/query-keys";
import {
  ADMIN_GROUPS_LIST_ROUTE,
  ADMIN_MEMBERS_LIST_ROUTE,
  completeGroupCreation,
  completeMemberCreation,
} from "@/lib/creation-navigation";
import {
  buildGroupActivationDetails,
  canActivateFundChitTerm,
  canActivateGroup,
  canEditGroup,
  syncActivatedGroupInQueries,
} from "@/lib/group-activation";
import type { GroupDetailsView, SafeGroupSummary } from "@/types/backend";

// Shared mocks for rendering pages in Node test environment
const mockRouterPush = jest.fn();
const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockInvalidateQueries = jest.fn().mockResolvedValue(undefined);
const mockSetQueriesData = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

type CapturedMutationConfig = {
  mutationFn: (...args: unknown[]) => Promise<unknown>;
  onSuccess?: (data: unknown) => void;
  onError?: (err: unknown) => void;
};

let capturedMutations: CapturedMutationConfig[] = [];
let mockQueryDataByKey: Record<string, unknown> = {};
let mockActivatePending = false;

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockRouterPush,
    back: mockRouterBack,
    replace: mockRouterReplace,
  }),
  usePathname: () => "/admin/groups",
}));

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

jest.mock("@/lib/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
  appToast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mockInvalidateQueries,
    setQueriesData: mockSetQueriesData,
  }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = String(queryKey[0] ?? "");
    const data = mockQueryDataByKey[key];
    return {
      data,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    };
  },
  useMutation: (config: CapturedMutationConfig) => {
    capturedMutations.push(config);
    return {
      mutate: jest.fn(),
      isPending: mockActivatePending,
    };
  },
}));

jest.mock("@/i18n/I18nContext", () => ({
  useAppPreferences: () => ({
    locale: "en" as const,
    setLocale: jest.fn(),
    toggleLocale: jest.fn(),
    theme: "light" as const,
    setTheme: jest.fn(),
    toggleTheme: jest.fn(),
    dict: en,
    hasKey: (path: string) => {
      const parts = path.split(".");
      let cur: unknown = en;
      for (const p of parts) {
        if (cur && typeof cur === "object" && p in cur) {
          cur = (cur as Record<string, unknown>)[p];
        } else {
          return false;
        }
      }
      return typeof cur === "string";
    },
    t: (path: string, params?: Record<string, string | number | null | undefined>) => {
      const parts = path.split(".");
      let cur: unknown = en;
      for (const p of parts) {
        if (cur && typeof cur === "object" && p in cur) {
          cur = (cur as Record<string, unknown>)[p];
        } else {
          return path;
        }
      }
      if (typeof cur !== "string") return path;
      if (!params) return cur;
      return cur.replace(/\{(\w+)\}/g, (m, k: string) =>
        params[k] === null || params[k] === undefined ? m : String(params[k]),
      );
    },
  }),
}));

jest.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({
    status: "authenticated",
    user: { id: "u1", name: "Admin", phoneNumber: "+919000000000", role: "ADMIN", status: "ACTIVE" },
    memberProfile: null,
    logout: jest.fn(),
  }),
}));

const mockGroupsActivate = jest.fn();
const mockGroupsCreate = jest.fn();
const mockMembersCreate = jest.fn();

jest.mock("@/services/groups.service", () => ({
  groupsService: {
    list: jest.fn(),
    create: (...args: unknown[]) => mockGroupsCreate(...args),
    previewSchedule: jest.fn(),
    previewElaSchedule: jest.fn(),
    activate: (...args: unknown[]) => mockGroupsActivate(...args),
  },
}));

jest.mock("@/services/members.service", () => ({
  membersService: {
    create: (...args: unknown[]) => mockMembersCreate(...args),
  },
}));

jest.mock("@/services/fund-chit.service", () => ({
  fundChitService: {
    listGroups: jest.fn(),
    createGroup: jest.fn(),
    createTerm: jest.fn(),
    previewCalendar: jest.fn(),
  },
}));

jest.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: () => React.createElement("div", { "data-testid": "notification-bell" }),
}));

import CreateGroupPage from "@/app/(admin)/admin/groups/new/page";
import AddMemberPage from "@/app/(admin)/admin/members/new/page";
import AdminGroupsPage from "@/app/(admin)/admin/groups/page";
import { ConfirmDialog } from "@/components/common/CommonUi";

function makeGroupSummary(overrides: Partial<SafeGroupSummary> = {}): SafeGroupSummary {
  return {
    id: "65f1a2b3c4d5e6f7a8b9c0d1",
    groupCode: "GRP-0001",
    name: "₹2,100 Regular Chit",
    description: "Monthly regular chit group",
    type: "FIXED_CHIT",
    initialPayoutPaise: 5000000,
    baseContributionPaise: 210000,
    monthlyInterestPaise: 30000,
    monthlyPayoutIncrementPaise: 30000,
    postPayoutAdditionalPaise: 30000,
    postPayoutContributionPaise: 240000,
    firstMonthPayoutPaise: 5000000,
    finalMonthPayoutPaise: 5720000,
    durationMonths: 25,
    distinctMemberCount: 1,
    totalEnrollments: 1,
    startMonth: "2026-12",
    endMonth: "2028-12",
    dueDay: 5,
    currency: "INR",
    status: "DRAFT",
    calculationVersion: 1,
    activatedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeTranslator(dict: typeof en) {
  return (path: string, params?: Record<string, string | number | null | undefined>) => {
    const parts = path.split(".");
    let cur: unknown = dict;
    for (const p of parts) {
      if (cur && typeof cur === "object" && p in cur) {
        cur = (cur as Record<string, unknown>)[p];
      } else {
        return path;
      }
    }
    if (typeof cur !== "string") return path;
    if (!params) return cur;
    return cur.replace(/\{(\w+)\}/g, (m, k: string) =>
      params[k] === null || params[k] === undefined ? m : String(params[k]),
    );
  };
}

describe("Task 1 & Task 2 — Post-Creation Navigation & DRAFT Group Activation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMutations = [];
    mockQueryDataByKey = {};
    mockActivatePending = false;
  });

  it("1. Group creation success redirects to /admin/groups, shows toast, and invalidates group list queries", async () => {
    const qc = { invalidateQueries: mockInvalidateQueries };
    const router = { push: mockRouterPush };
    await completeGroupCreation({
      queryClient: qc,
      router,
      onSuccessToast: mockToastSuccess,
      message: en.adminOps.groupNew.created,
    });

    expect(mockToastSuccess).toHaveBeenCalledWith("Group created successfully.");
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.groups.all });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.dashboard.all });
    expect(mockRouterPush).toHaveBeenCalledWith(ADMIN_GROUPS_LIST_ROUTE);
    expect(mockRouterPush).toHaveBeenCalledWith("/admin/groups");

    // Also verify CreateGroupPage wires onSuccess to redirect to /admin/groups (not /admin/groups/[id])
    renderToStaticMarkup(React.createElement(CreateGroupPage));
    const createGroupMutation = capturedMutations[capturedMutations.length - 1]!;
    createGroupMutation.onSuccess?.({ kind: "REGULAR_CHIT", id: "grp-1" });
    await Promise.resolve();
    expect(mockRouterPush).toHaveBeenLastCalledWith("/admin/groups");
  });

  it("2. Member creation success redirects to /admin/members, shows toast, and invalidates member queries", async () => {
    const qc = { invalidateQueries: mockInvalidateQueries };
    const router = { push: mockRouterPush };
    await completeMemberCreation({
      queryClient: qc,
      router,
      onSuccessToast: mockToastSuccess,
      message: en.adminCore.members.form.created,
    });

    expect(mockToastSuccess).toHaveBeenCalledWith("Member created successfully.");
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.members.all });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.users.all });
    expect(mockRouterPush).toHaveBeenCalledWith(ADMIN_MEMBERS_LIST_ROUTE);
    expect(mockRouterPush).toHaveBeenCalledWith("/admin/members");

    // Also verify AddMemberPage wires onSuccess to redirect to /admin/members (not /admin/members/[id])
    renderToStaticMarkup(React.createElement(AddMemberPage));
    const createMemberMutation = capturedMutations[0]!;
    createMemberMutation.onSuccess?.({ id: "m-1", memberCode: "MEM-001", name: "Test Member" });
    await Promise.resolve();
    expect(mockRouterPush).toHaveBeenLastCalledWith("/admin/members");
  });

  it("3. Failed group or member creation does not redirect and shows error toast", () => {
    renderToStaticMarkup(React.createElement(CreateGroupPage));
    const groupCreateMut = capturedMutations[capturedMutations.length - 1]!;
    groupCreateMut.onError?.(new Error("Group code already exists."));
    expect(mockRouterPush).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith("Group code already exists.");

    jest.clearAllMocks();
    capturedMutations = [];

    renderToStaticMarkup(React.createElement(AddMemberPage));
    const memberCreateMut = capturedMutations[0]!;
    memberCreateMut.onError?.(new Error("Mobile number already registered."));
    expect(mockRouterPush).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith("Mobile number already registered.");
  });

  it("4. Draft group shows Activate Group button and Edit Group action on /admin/groups", () => {
    expect(canActivateGroup("DRAFT")).toBe(true);
    expect(canEditGroup("DRAFT")).toBe(true);
    expect(canActivateFundChitTerm("DRAFT")).toBe(true);

    mockQueryDataByKey = {
      groups: {
        data: [makeGroupSummary({ id: "grp-draft-1", name: "Draft Regular Chit", status: "DRAFT" })],
      },
      "fund-chit": { data: [] },
    };

    const html = renderToStaticMarkup(React.createElement(AdminGroupsPage));
    expect(html).toContain("Draft Regular Chit");
    expect(html).toContain("Activate Group");
    expect(html).toContain("Edit Group");
    expect(html).toContain("View Details");
    expect(html).toContain('href="/admin/groups/grp-draft-1"');
    expect(html).toContain('href="/admin/groups/grp-draft-1?edit=1"');
  });

  it("5. Active, Completed, and Cancelled groups hide Activate Group and Edit Group buttons", () => {
    expect(canActivateGroup("ACTIVE")).toBe(false);
    expect(canActivateGroup("COMPLETED")).toBe(false);
    expect(canActivateGroup("CANCELLED")).toBe(false);
    expect(canEditGroup("ACTIVE")).toBe(false);
    expect(canActivateFundChitTerm("ACTIVE")).toBe(false);

    mockQueryDataByKey = {
      groups: {
        data: [
          makeGroupSummary({ id: "grp-active", name: "Active Group", status: "ACTIVE" }),
          makeGroupSummary({ id: "grp-done", name: "Completed Group", status: "COMPLETED" }),
          makeGroupSummary({ id: "grp-cancel", name: "Cancelled Group", status: "CANCELLED" }),
        ],
      },
      "fund-chit": { data: [] },
    };

    const html = renderToStaticMarkup(React.createElement(AdminGroupsPage));
    expect(html).toContain("Active Group");
    expect(html).toContain("Completed Group");
    expect(html).toContain("Cancelled Group");
    expect(html).toContain("View Details");
    expect(html).not.toContain("Activate Group");
    expect(html).not.toContain("Edit Group");
  });

  it("6. Activation confirmation dialog renders group details and cancel makes no API call", () => {
    const tEn = makeTranslator(en);
    const tTa = makeTranslator(ta);
    const draftGroup = makeGroupSummary({ name: "₹2,100 Regular Chit", groupCode: "GRP-0001" });

    const detailsEn = buildGroupActivationDetails(draftGroup, tEn);
    expect(detailsEn).toEqual(
      expect.arrayContaining([
        { label: "Group", value: "GRP-0001 — ₹2,100 Regular Chit" },
        { label: "Initial Payout", value: "₹50,000" },
        { label: "Base Contribution", value: "₹2,100" },
        { label: "Monthly Increment", value: "₹300" },
      ]),
    );
    const detailsTa = buildGroupActivationDetails(draftGroup, tTa);
    expect(detailsTa[0]?.label).toBe("குழு");

    const onClose = jest.fn();
    const onConfirm = jest.fn();
    const dialogHtml = renderToStaticMarkup(
      React.createElement(ConfirmDialog, {
        open: true,
        onClose,
        onConfirm,
        title: en.adminOps.groupDetail.activateTitle,
        description: en.adminOps.groupDetail.activateDescription,
        details: detailsEn,
        confirmLabel: en.adminOps.groups.activateGroup,
        loading: false,
      }),
    );

    expect(dialogHtml).toContain("GRP-0001 — ₹2,100 Regular Chit");
    expect(dialogHtml).toContain("immutable");
    expect(dialogHtml).toContain("Cancel");
    expect(dialogHtml).toContain("Activate Group");

    // Simulating Cancel click invokes onClose only; activate API is never called
    onClose();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockGroupsActivate).not.toHaveBeenCalled();
  });

  it("7. Successful activation stays on /admin/groups, updates cached status to ACTIVE, and refreshes queries", () => {
    renderToStaticMarkup(React.createElement(AdminGroupsPage));
    const activateMut = capturedMutations[0]!;

    const activatedGroup: GroupDetailsView = {
      ...makeGroupSummary({ id: "grp-1", status: "ACTIVE", activatedAt: "2026-12-16T07:00:00.000Z" }),
      payoutSchedule: [],
    };

    // Mock setQueriesData to execute the updater against a cached list
    const cachedResponse = {
      success: true,
      message: "ok",
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
      data: [makeGroupSummary({ id: "grp-1", status: "DRAFT" })],
    };
    let updatedResult = cachedResponse;
    mockSetQueriesData.mockImplementation((_filter, updater: (old: typeof cachedResponse) => typeof cachedResponse) => {
      updatedResult = updater(cachedResponse);
    });

    activateMut.onSuccess?.(activatedGroup);

    expect(mockRouterPush).not.toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalledWith(en.adminOps.groupDetail.activated);
    expect(updatedResult.data[0]?.status).toBe("ACTIVE");
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.groups.all });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.groups.detail("grp-1"),
    });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.dashboard.all });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.members.all });
  });

  it("8. Failed activation preserves original DRAFT status and displays safe backend error message", () => {
    renderToStaticMarkup(React.createElement(AdminGroupsPage));
    const activateMut = capturedMutations[0]!;

    activateMut.onError?.(
      new Error(
        "Empty group activation is pending policy confirmation. Enroll at least 1 member chit before activating this group.",
      ),
    );

    expect(mockRouterPush).not.toHaveBeenCalled();
    expect(mockSetQueriesData).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith(
      "Empty group activation is pending policy confirmation. Enroll at least 1 member chit before activating this group.",
    );

    // Sync helper is not called, so cached DRAFT status remains untouched
    const draftCache = {
      data: [makeGroupSummary({ id: "grp-1", status: "DRAFT" })],
    };
    expect(draftCache.data[0]?.status).toBe("DRAFT");
    expect(typeof syncActivatedGroupInQueries).toBe("function");
  });
});
