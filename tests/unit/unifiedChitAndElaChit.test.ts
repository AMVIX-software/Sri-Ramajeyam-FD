import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import {
  ELA_REFERENCE_TEMPLATES,
  buildBlankElaRows,
  parseElaScheduleText,
  templateToEditableRows,
  validateElaEditableRows,
} from "@/lib/ela-chit-templates";
import {
  buildUnifiedChitPayload,
  isFundChitForbiddenError,
  type BuildUnifiedPayloadInput,
} from "@/lib/unified-chit-creation";
import { canActivateGroup, isActivationRestrictedGroup } from "@/lib/group-activation";
import { resolveMemberGroups } from "@/lib/member-groups";
import { NormalizedApiError } from "@/types/api";
import type { ReportEnvelope } from "@/types/api";
import type { MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow } from "@/types/backend";

const mockPush = jest.fn();
const mockInvalidateQueries = jest.fn().mockResolvedValue(undefined);
const mockToastError = jest.fn();
const mockToastSuccess = jest.fn();

type CapturedMut = {
  retry?: boolean;
  mutationFn: (...args: unknown[]) => Promise<unknown>;
  onSuccess?: (d: unknown) => void;
  onError?: (e: unknown) => void;
};
let capturedMutations: CapturedMut[] = [];

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/admin/groups/new",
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
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  useMutation: (cfg: CapturedMut) => {
    capturedMutations.push(cfg);
    return { mutate: jest.fn(), isPending: false };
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
    hasKey: () => true,
    t: (path: string, params?: Record<string, string | number | null | undefined>) => {
      const val = path
        .split(".")
        .reduce<unknown>(
          (o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined),
          en,
        );
      if (typeof val !== "string") return path;
      if (!params) return val;
      return val.replace(/\{(\w+)\}/g, (m, k: string) =>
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

jest.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: () => React.createElement("div"),
}));

jest.mock("@/services/groups.service", () => ({
  groupsService: {
    previewSchedule: jest.fn(),
    previewElaSchedule: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock("@/services/fund-chit.service", () => ({
  fundChitService: {
    previewCalendar: jest.fn(),
    createGroup: jest.fn(),
    createTerm: jest.fn(),
  },
}));

import { GroupCardActions } from "@/components/groups/GroupCardActions";
import CreateGroupPage from "@/app/(admin)/admin/groups/new/page";

function baseUnifiedInput(overrides: Partial<BuildUnifiedPayloadInput> = {}): BuildUnifiedPayloadInput {
  return {
    chitType: "REGULAR_CHIT",
    name: "Sri Ramajeyam Test Group",
    groupCode: "SRJ-TEST-01",
    description: "Test group",
    initialPayoutRupees: "50000",
    baseContributionRupees: "2100",
    monthlyInterestRupees: "300",
    regularDurationMonths: "25",
    regularStartMonth: "2026-12",
    regularDueDay: "5",
    fundCollectionSchedule: "AMAVASAI",
    fundDurationCycles: "25",
    fundStartDate: "2026-12-05",
    fundMonthlyCollectionDay: "5",
    fundSavingsInterestBps: "100",
    fundPenaltyRupees: "200",
    fundCreateInitialTerm: false,
    elaStartMonth: "2026-09",
    elaDurationCycles: "12",
    elaFrequency: "MONTHLY",
    elaScheduleMode: "TEMPLATE",
    elaTemplateKey: "PLAN_A_12M_5000",
    elaRows: templateToEditableRows("PLAN_A_12M_5000"),
    ...overrides,
  };
}

describe("Part A, B, C, D — Alignment, Unified Creation, Fund Chit 403 & Ela Chit", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMutations = [];
  });

  describe("Part A — Group Card Button Alignment", () => {
    it("renders responsive 2-col mobile / single-row desktop layout for 3 DRAFT buttons", () => {
      const html = renderToStaticMarkup(
        React.createElement(GroupCardActions, {
          viewHref: "/admin/groups/g1",
          viewLabel: "View Details",
          editHref: "/admin/groups/g1?edit=1",
          editLabel: "Edit",
          showActivate: true,
          activateLabel: "Activate",
          onActivateClick: jest.fn(),
        }),
      );
      expect(html).toContain("grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center");
      expect(html).toContain("col-span-2 w-full sm:col-span-1 sm:w-auto");
      expect(html).toContain("View Details");
      expect(html).toContain("Edit");
      expect(html).toContain("Activate");
    });

    it("aligns cleanly for ACTIVE groups (1 button) and ELA_CHIT DRAFT groups (2 buttons, no Activate)", () => {
      expect(canActivateGroup("DRAFT", "FIXED_CHIT")).toBe(true);
      expect(canActivateGroup("DRAFT", "ELA_CHIT")).toBe(false);
      expect(isActivationRestrictedGroup("ELA_CHIT")).toBe(true);

      const singleHtml = renderToStaticMarkup(
        React.createElement(GroupCardActions, {
          viewHref: "/admin/groups/g2",
          viewLabel: "View Details",
          showActivate: false,
        }),
      );
      expect(singleHtml).toContain("flex items-center");
      expect(singleHtml).not.toContain("Activate");

      const twoHtml = renderToStaticMarkup(
        React.createElement(GroupCardActions, {
          viewHref: "/admin/groups/g3",
          viewLabel: "View Details",
          editHref: "/admin/groups/g3?edit=1",
          editLabel: "Edit",
          showActivate: false,
        }),
      );
      expect(twoHtml).toContain("grid grid-cols-2");
      expect(twoHtml).not.toContain("Activate");
    });
  });

  describe("Part B & C — Unified Creation Form & Fund Chit 403 Safety", () => {
    it("renders unified Create Chit Group page with all 3 bilingual chit type selectors and retry=false", () => {
      const html = renderToStaticMarkup(React.createElement(CreateGroupPage));
      expect(html).toContain("Create Chit Group");
      expect(html).toContain("Regular Chit — வழக்கமான சீட்டு");
      expect(html).toContain("Fund Chit — சேமிப்பு / ஃபண்ட் சீட்டு");
      expect(html).toContain("Ela Chit / Auction Chit — ஏலச் சீட்டு");

      const createMut = capturedMutations[capturedMutations.length - 1]!;
      expect(createMut.retry).toBe(false);

      // Simulate 403 forbidden error on Fund Chit creation: must not redirect or show success toast
      const forbiddenErr = new NormalizedApiError({
        message: "Fund Chit financial operations are disabled pending legal and accounting approval.",
        statusCode: 403,
      });
      expect(isFundChitForbiddenError(forbiddenErr)).toBe(true);
      createMut.onError?.(forbiddenErr);
      expect(mockPush).not.toHaveBeenCalled();
      expect(mockToastSuccess).not.toHaveBeenCalled();
      expect(mockToastError).toHaveBeenCalledWith(
        "Fund Chit financial operations are disabled pending legal and accounting approval.",
      );
    });

    it("isolates type-specific payloads cleanly when switching between Regular, Fund, and Ela Chit", () => {
      const regular = buildUnifiedChitPayload(baseUnifiedInput({ chitType: "REGULAR_CHIT" }));
      expect(regular.ok).toBe(true);
      if (regular.ok && regular.payload.kind === "REGULAR_CHIT") {
        expect(regular.payload.body.type).toBe("FIXED_CHIT");
        expect(regular.payload.body.initialPayoutPaise).toBe(5000000);
        expect(regular.payload.body.baseContributionPaise).toBe(210000);
        expect(regular.payload.body.monthlyInterestPaise).toBe(30000);
        expect("elaCycles" in regular.payload.body).toBe(false);
      }

      const fund = buildUnifiedChitPayload(baseUnifiedInput({ chitType: "FUND_CHIT" }));
      expect(fund.ok).toBe(true);
      if (fund.ok && fund.payload.kind === "FUND_CHIT") {
        expect(fund.payload.groupBody.groupName).toBe("Sri Ramajeyam Test Group");
        expect(fund.payload.termBody).toBeUndefined();
      }

      const ela = buildUnifiedChitPayload(baseUnifiedInput({ chitType: "ELA_CHIT" }));
      expect(ela.ok).toBe(true);
      if (ela.ok && ela.payload.kind === "ELA_CHIT") {
        expect(ela.payload.body.type).toBe("ELA_CHIT");
        expect(ela.payload.body.elaCycles).toHaveLength(12);
        expect("initialPayoutPaise" in ela.payload.body).toBe(false);
      }
    });
  });

  describe("Part D — Ela Chit 5 Reference Templates & Validation", () => {
    it("reproduces exact Plan A (12m ₹5,000) contributions and payouts without rounding", () => {
      const planA = ELA_REFERENCE_TEMPLATES.find((x) => x.key === "PLAN_A_12M_5000")!;
      expect(planA.durationCycles).toBe(12);
      expect(planA.defaultStartMonth).toBe("2026-09");
      expect(planA.rows.map((r) => r.contributionRupees)).toEqual([
        5000, 4500, 4550, 4600, 4650, 4700, 4750, 4800, 4850, 4900, 4950, 5000,
      ]);
      expect(planA.rows.map((r) => r.scheduledPayoutRupees)).toEqual([
        47580, 48160, 48740, 49320, 50400, 51730, 53060, 54390, 55720, 57300, 58880, 60460,
      ]);
    });

    it("reproduces exact Plan B (20c ₹10,000), Plan C (12m ₹10,000), Plan D (12m ₹1,000), Plan E (12m ₹2,500)", () => {
      const planB = ELA_REFERENCE_TEMPLATES.find((x) => x.key === "PLAN_B_20C_10000")!;
      expect(planB.durationCycles).toBe(20);
      expect(planB.rows[0]).toEqual({ cycleNumber: 1, contributionRupees: 10000, scheduledPayoutRupees: 150000 });
      expect(planB.rows[2]).toEqual({ cycleNumber: 3, contributionRupees: 8000, scheduledPayoutRupees: 154000 });
      expect(planB.rows[19]).toEqual({ cycleNumber: 20, contributionRupees: 10000, scheduledPayoutRupees: 198000 });

      const planC = ELA_REFERENCE_TEMPLATES.find((x) => x.key === "PLAN_C_12M_10000")!;
      expect(planC.rows[0]!.scheduledPayoutRupees).toBe(95160);
      expect(planC.rows[11]!.scheduledPayoutRupees).toBe(120920);

      const planD = ELA_REFERENCE_TEMPLATES.find((x) => x.key === "PLAN_D_12M_1000")!;
      expect(planD.rows[0]!.scheduledPayoutRupees).toBe(9520);
      expect(planD.rows[11]!.scheduledPayoutRupees).toBe(12140);

      const planE = ELA_REFERENCE_TEMPLATES.find((x) => x.key === "PLAN_E_12M_2500")!;
      expect(planE.rows[5]!.scheduledPayoutRupees).toBe(25865);
      expect(planE.rows[11]!.scheduledPayoutRupees).toBe(30230);
    });

    it("supports custom cycle counts, editing values, CSV/paste parsing, and rejects invalid rows", () => {
      // Custom 6-cycle schedule
      const customRows = buildBlankElaRows(6).map((r) => ({
        ...r,
        contributionRupees: "3000",
        scheduledPayoutRupees: r.cycleNumber === 2 ? "25000" : "28000",
      }));
      const validCustom = validateElaEditableRows(customRows, 6);
      expect(validCustom.valid).toBe(true);
      expect(validCustom.cycles[1]!.contributionPaise).toBe(300000);
      expect(validCustom.cycles[1]!.scheduledPayoutPaise).toBe(2500000);

      // Reject negative, duplicate, missing, and bad date
      const negativeRes = validateElaEditableRows(
        [{ cycleNumber: 1, monthLabel: "", dueDate: "", contributionRupees: "-500", scheduledPayoutRupees: "5000" }],
        1,
      );
      expect(negativeRes.valid).toBe(false);

      const duplicateRes = validateElaEditableRows(
        [
          { cycleNumber: 1, monthLabel: "", dueDate: "", contributionRupees: "1000", scheduledPayoutRupees: "5000" },
          { cycleNumber: 1, monthLabel: "", dueDate: "", contributionRupees: "1000", scheduledPayoutRupees: "5000" },
        ],
        2,
      );
      expect(duplicateRes.valid).toBe(false);

      const badDateRes = validateElaEditableRows(
        [{ cycleNumber: 1, monthLabel: "", dueDate: "2026-02-30", contributionRupees: "1000", scheduledPayoutRupees: "5000" }],
        1,
      );
      expect(badDateRes.valid).toBe(false);

      // Parse pasted / CSV rows & reject malformed rows
      const parsed = parseElaScheduleText("Cycle,Contribution,Payout,Label\n1,5000,47580,Sep 2026\n2,4500,48160,Oct 2026");
      expect(parsed.errors).toHaveLength(0);
      expect(parsed.rows).toHaveLength(2);
      expect(parsed.rows[0]!.contributionRupees).toBe("5000");

      const malformed = parseElaScheduleText("1,abc,47580");
      expect(malformed.errors.length).toBeGreaterThan(0);
    });

    it("keeps unpublished ELA_CHIT drafts hidden from Member Portal aggregations and provides EN/TA labels", () => {
      const envelope = {
        reportType: "MEMBER_ENROLLMENT_SUMMARIES",
        generatedAt: "2026-12-16T00:00:00Z",
        asOfDate: "2026-12-16",
        timezone: "Asia/Kolkata",
        currency: "INR",
        amountUnit: "PAISE",
        filters: {},
        summary: {
          totalEnrollments: 1,
          regularChitCount: 0,
          fundChitCount: 0,
          groups: [
            {
              groupId: "ela-draft-1",
              groupCode: "GRP-9999",
              groupName: "Draft Ela",
              groupType: "ELA_CHIT",
              groupStatus: "DRAFT",
              termInfo: null,
              startDate: "2026-09-05",
              expectedMaturityDate: "2027-08-05",
              durationMonths: 12,
              completedCyclesOrMonths: 0,
              totalEnrollments: 0,
              activeEnrollments: 0,
              monthlyBaseContributionPaise: 0,
              currentMonthContributionPaise: 0,
              currentMonthDuePaise: 0,
              currentMonthPaidPaise: 0,
              currentMonthOutstandingPaise: 0,
              previousMonthsOutstandingPaise: 0,
              scheduledAmountDueToDatePaise: 0,
              actualAmountPaidToDatePaise: 0,
              totalOutstandingPaise: 0,
              advancePaymentsPaise: 0,
              applicablePenaltyPaise: 0,
              payoutSummary: { receivedCount: 0, notReceivedCount: 0, activeRequestCount: 0 },
              enrollments: [],
            },
          ],
        },
        data: [],
      } as unknown as ReportEnvelope<MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow>;

      expect(resolveMemberGroups(envelope)).toEqual([]);
      expect(en.status.ELA_CHIT).toBe("Ela Chit / Auction Chit");
      expect(ta.status.ELA_CHIT).toBe("ஏலச் சீட்டு");
    });
  });
});
