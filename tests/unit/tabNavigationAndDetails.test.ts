import enMessages from "@/messages/en.json";
import taMessages from "@/messages/ta.json";
import { buildTabUrl, resolveActiveTab } from "@/lib/url-tabs";
import {
  filterAndSortGroupEnrollments,
  getScheduleRowIncrementPaise,
  paginateItems,
  resolveScheduleMonthStatus,
  summarizeGroupPayouts,
  type EnrollmentObligationTotal,
} from "@/lib/group-detail-tabs";
import type {
  GroupEnrollmentRow,
  PayoutRequestView,
  PayoutScheduleItem,
  SafeFundReservation,
  SafePayout,
} from "@/types/backend";

const makeEnrollment = (
  idx: number,
  memberId: string,
  name: string,
  code: string,
  joiningMonthNumber: number,
  confirmedPayoutMonth: number | null = null,
  status = "ACTIVE",
): GroupEnrollmentRow => ({
  enrollmentId: `enr-${idx}`,
  enrollmentCode: `GRP-E${String(idx).padStart(2, "0")}`,
  enrollmentNumber: idx,
  joiningMonthNumber,
  status,
  confirmedPayoutMonth,
  enrolledAt: "2026-01-01T00:00:00.000Z",
  member: {
    id: memberId,
    memberCode: code,
    name,
    phoneNumber: "+919876543210",
    status: "ACTIVE",
  },
});

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe("URL-synced tab resolution & link building", () => {
  const regularGroupTabs = ["enrollments", "payouts", "schedule"] as const;

  it("defaults to enrollments when tab param is missing or invalid", () => {
    expect(resolveActiveTab(null, regularGroupTabs, "enrollments")).toBe("enrollments");
    expect(resolveActiveTab(undefined, regularGroupTabs, "enrollments")).toBe("enrollments");
    expect(resolveActiveTab("", regularGroupTabs, "enrollments")).toBe("enrollments");
    expect(resolveActiveTab("nonexistent", regularGroupTabs, "enrollments")).toBe("enrollments");
  });

  it("resolves valid direct tab values accurately", () => {
    expect(resolveActiveTab("enrollments", regularGroupTabs, "enrollments")).toBe("enrollments");
    expect(resolveActiveTab("payouts", regularGroupTabs, "enrollments")).toBe("payouts");
    expect(resolveActiveTab("schedule", regularGroupTabs, "enrollments")).toBe("schedule");
  });

  it("builds tab URLs while preserving unrelated search/filter query parameters", () => {
    const url = buildTabUrl(
      "/admin/groups/grp-123",
      "filter=ACTIVE&status=DRAFT&tab=enrollments",
      "payouts",
    );
    expect(url).toBe("/admin/groups/grp-123?filter=ACTIVE&status=DRAFT&tab=payouts");

    const scheduleUrl = buildTabUrl("/admin/groups/grp-123", new URLSearchParams(""), "schedule");
    expect(scheduleUrl).toBe("/admin/groups/grp-123?tab=schedule");
  });
});

describe("Group Enrollments tab filtering, sorting & pagination", () => {
  const enrollments: GroupEnrollmentRow[] = [
    makeEnrollment(1, "m1", "Mangal", "MEM-0001", 1, 2),
    makeEnrollment(2, "m1", "Mangal", "MEM-0001", 1, null),
    makeEnrollment(3, "m2", "Prabhu", "MEM-0002", 1, null),
    makeEnrollment(4, "m3", "Karan", "MEM-0003", 3, null, "CANCELLED"),
    makeEnrollment(5, "m3", "Karan", "MEM-0003", 3, null),
    makeEnrollment(6, "m3", "Karan", "MEM-0003", 3, null),
  ];

  const oblTotals = new Map<string, EnrollmentObligationTotal>([
    ["enr-1", { duePaise: 450000, paidPaise: 450000, outstandingPaise: 0 }],
    ["enr-2", { duePaise: 420000, paidPaise: 210000, outstandingPaise: 210000 }],
    ["enr-5", { duePaise: 630000, paidPaise: 0, outstandingPaise: 630000 }],
  ]);

  it("keeps all independent multi-chit enrollments distinct and filters by name/code/status/payout", () => {
    const mangalChits = filterAndSortGroupEnrollments(enrollments, {
      search: "MEM-0001",
      statusFilter: "ALL",
      payoutFilter: "ALL",
      sortBy: "code_asc",
      obligationTotalsMap: oblTotals,
    });
    expect(mangalChits.map((e) => e.enrollmentId)).toEqual(["enr-1", "enr-2"]);

    const disbursedOnly = filterAndSortGroupEnrollments(enrollments, {
      search: "",
      statusFilter: "ACTIVE",
      payoutFilter: "DISBURSED",
      sortBy: "code_asc",
      obligationTotalsMap: oblTotals,
    });
    expect(disbursedOnly.map((e) => e.enrollmentId)).toEqual(["enr-1"]);

    const byDuesDesc = filterAndSortGroupEnrollments(enrollments, {
      search: "",
      statusFilter: "ALL",
      payoutFilter: "ALL",
      sortBy: "dues_desc",
      obligationTotalsMap: oblTotals,
    });
    expect(byDuesDesc[0]?.enrollmentId).toBe("enr-5");
    expect(byDuesDesc[1]?.enrollmentId).toBe("enr-2");
  });

  it("paginates slices safely for Load More", () => {
    const page1 = paginateItems(enrollments, 4);
    expect(page1.visibleItems).toHaveLength(4);
    expect(page1.hasMore).toBe(true);
    expect(page1.remainingCount).toBe(2);

    const page2 = paginateItems(enrollments, 8);
    expect(page2.visibleItems).toHaveLength(6);
    expect(page2.hasMore).toBe(false);
    expect(page2.remainingCount).toBe(0);
  });
});

describe("Group Payouts summary separation (approved/reserved vs disbursed)", () => {
  it("never treats approved or reserved funds as disbursed payouts", () => {
    const requests = [
      { requestId: "r1", status: "PENDING" },
      { requestId: "r2", status: "APPROVED" },
      { requestId: "r3", status: "AWAITING_FUNDS" },
      { requestId: "r4", status: "RESERVED" },
      { requestId: "r5", status: "DISBURSED" },
    ] as unknown as PayoutRequestView[];

    const reservations = [
      { id: "res1", status: "ACTIVE", reservedAmountPaise: 5090000 },
      { id: "res2", status: "CONSUMED", reservedAmountPaise: 5000000 },
    ] as unknown as SafeFundReservation[];

    const payouts = [
      { id: "p1", status: "COMPLETED", payoutAmountPaise: 5000000 },
      { id: "p2", status: "CANCELLED", payoutAmountPaise: 5030000 },
    ] as unknown as SafePayout[];

    const summary = summarizeGroupPayouts(requests, payouts, reservations);
    expect(summary.pendingRequests).toHaveLength(1);
    expect(summary.approvedRequests).toHaveLength(1);
    expect(summary.awaitingFundsRequests).toHaveLength(1);
    expect(summary.reservedRequests).toHaveLength(1);
    expect(summary.activeReservations).toHaveLength(1);
    expect(summary.totalActiveReservedPaise).toBe(5090000);
    expect(summary.disbursedPayouts).toHaveLength(1);
    expect(summary.totalDisbursedPaise).toBe(5000000);
  });
});

describe("Payout Schedule increments & month status helpers", () => {
  const schedule: PayoutScheduleItem[] = Array.from({ length: 25 }, (_, i) => {
    const m = i + 1;
    const year = 2026 + Math.floor((m - 1) / 12);
    const month = ((m - 1) % 12) + 1;
    return {
      monthNumber: m,
      monthCode: `${year}-${String(month).padStart(2, "0")}`,
      monthLabel: `M${m}`,
      dueDate: `${year}-${String(month).padStart(2, "0")}-05`,
      baseContributionPaise: 210000,
      payoutAmountPaise: 5000000 + i * 30000,
    };
  });

  it("preserves verified Regular Chit schedule amounts & increments", () => {
    expect(schedule[0]?.payoutAmountPaise).toBe(5000000); // M1 = ₹50,000
    expect(schedule[3]?.payoutAmountPaise).toBe(5090000); // M4 = ₹50,900
    expect(schedule[7]?.payoutAmountPaise).toBe(5210000); // M8 = ₹52,100
    expect(schedule[24]?.payoutAmountPaise).toBe(5720000); // M25 = ₹57,200

    expect(getScheduleRowIncrementPaise(schedule, 0)).toBe(0);
    expect(getScheduleRowIncrementPaise(schedule, 3)).toBe(30000);
    expect(getScheduleRowIncrementPaise(schedule, 24)).toBe(30000);
  });

  it("resolves PAST, CURRENT, UPCOMING, and DRAFT schedule statuses accurately", () => {
    expect(resolveScheduleMonthStatus("2026-04-05", "DRAFT", "2026-04-10")).toBe("DRAFT");
    expect(resolveScheduleMonthStatus("2026-03-05", "ACTIVE", "2026-04-10")).toBe("PAST");
    expect(resolveScheduleMonthStatus("2026-04-05", "ACTIVE", "2026-04-10")).toBe("CURRENT");
    expect(resolveScheduleMonthStatus("2026-05-05", "ACTIVE", "2026-04-10")).toBe("UPCOMING");
  });
});

describe("English & Tamil tab translations parity", () => {
  it("keeps full key parity between en.json and ta.json and uses approved Tamil tab terms", () => {
    const enKeys = collectLeafKeys(enMessages as unknown as Record<string, unknown>);
    const taKeys = collectLeafKeys(taMessages as unknown as Record<string, unknown>);
    expect(enKeys).toEqual(taKeys);

    expect(taMessages.adminOps.groupDetail.tabs.enrolledMembers).toBe("சேர்ந்த உறுப்பினர்கள்");
    expect(taMessages.adminOps.groupDetail.tabs.groupPayouts).toBe("குழு பணவழங்கல்கள்");
    expect(taMessages.adminOps.groupDetail.tabs.payoutSchedule).toBe("பணவழங்கல் அட்டவணை");
    expect(taMessages.adminOps.groupDetail.tabs.overview).toBe("மேலோட்டம்");
    expect(taMessages.memberPages.groupDetail.tabs.overview).toBe("மேலோட்டம்");
    expect(taMessages.memberPages.groupDetail.tabs.payments).toBe("கட்டணங்கள்");
  });
});
