import { resolveMemberGroups } from "@/lib/member-groups";
import type { ReportEnvelope } from "@/types/api";
import type { MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow } from "@/types/backend";

function makeEnvelope(
  rows: MemberEnrollmentSummaryRow[],
  groups?: MemberEnrollmentsDashboardSummary["groups"],
): ReportEnvelope<MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow> {
  return {
    reportType: "MEMBER_ENROLLMENT_SUMMARIES",
    generatedAt: "2026-08-10T10:00:00.000Z",
    asOfDate: "2026-08-10",
    timezone: "Asia/Kolkata",
    currency: "INR",
    amountUnit: "PAISE",
    filters: {},
    summary: {
      totalEnrollments: rows.length,
      regularChitCount: rows.filter((r) => r.groupType === "FIXED_CHIT").length,
      fundChitCount: rows.filter((r) => r.groupType === "FUND_CHIT").length,
      ...(groups ? { groups } : {}),
    },
    data: rows,
  };
}

function makeRow(overrides: Partial<MemberEnrollmentSummaryRow>): MemberEnrollmentSummaryRow {
  return {
    enrollmentId: "enr-1",
    enrollmentCode: "ENR-0001",
    enrollmentNumber: 1,
    groupId: "grp-1",
    groupCode: "GRP-0001",
    groupName: "₹2,100 Regular Chit",
    groupStatus: "ACTIVE",
    groupType: "FIXED_CHIT",
    termInfo: null,
    startDate: "2026-01-05",
    expectedMaturityDate: "2028-01-05",
    totalDuration: 25,
    completedCyclesOrMonths: 8,
    remainingCyclesOrMonths: 17,
    fixedContributionOrSavingsPaise: 210000,
    currentMonthContributionPaise: 210000,
    currentMonthDuePaise: 210000,
    currentMonthPaidPaise: 0,
    currentMonthOutstandingPaise: 210000,
    previousMonthsOutstandingPaise: 0,
    scheduledAmountDueToDatePaise: 210000,
    actualAmountPaidToDatePaise: 0,
    outstandingAmountDuePaise: 210000,
    advancePaymentsPaise: 0,
    nextCollectionDate: "2026-08-05",
    nextDueAmountPaise: 210000,
    applicablePenaltyPaise: 0,
    payoutStatus: "NOT_RECEIVED",
    confirmedPayoutMonth: null,
    payoutOrFundStatus: "NOT_RECEIVED",
    maturityStatus: "NOT_MATURED",
    enrollmentStatus: "ACTIVE",
    ...overrides,
  };
}

describe("Member Group Multi-Enrollment Aggregation", () => {
  it("collapses multiple enrollments in the same Regular Chit group into 1 unique card with exact paise totals", () => {
    const rows = [
      makeRow({ enrollmentId: "e1", enrollmentCode: "ENR-0001", enrollmentNumber: 1 }),
      makeRow({ enrollmentId: "e2", enrollmentCode: "ENR-0002", enrollmentNumber: 2 }),
    ];

    const groups = resolveMemberGroups(makeEnvelope(rows));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.totalEnrollments).toBe(2);
    expect(groups[0]!.activeEnrollments).toBe(2);
    expect(groups[0]!.monthlyBaseContributionPaise).toBe(420000);
    expect(groups[0]!.currentMonthDuePaise).toBe(420000);
    expect(groups[0]!.currentMonthPaidPaise).toBe(0);
    expect(groups[0]!.currentMonthOutstandingPaise).toBe(420000);
    expect(groups[0]!.enrollments).toHaveLength(2);
  });

  it("reflects independent post-payout contributions (₹2,400 + ₹2,100 = ₹4,500) and partial payments", () => {
    const rows = [
      makeRow({
        enrollmentId: "e1",
        enrollmentCode: "ENR-0001",
        enrollmentNumber: 1,
        payoutStatus: "RECEIVED",
        confirmedPayoutMonth: 8,
        payoutOrFundStatus: "PAYOUT_RECEIVED",
        currentMonthContributionPaise: 240000,
        currentMonthDuePaise: 240000,
        currentMonthPaidPaise: 120000,
        currentMonthOutstandingPaise: 120000,
        actualAmountPaidToDatePaise: 120000,
        outstandingAmountDuePaise: 120000,
      }),
      makeRow({
        enrollmentId: "e2",
        enrollmentCode: "ENR-0002",
        enrollmentNumber: 2,
        payoutStatus: "NOT_RECEIVED",
        currentMonthContributionPaise: 210000,
        currentMonthDuePaise: 210000,
        currentMonthPaidPaise: 0,
        currentMonthOutstandingPaise: 210000,
        outstandingAmountDuePaise: 210000,
      }),
    ];

    const groups = resolveMemberGroups(makeEnvelope(rows));
    expect(groups).toHaveLength(1);
    const g = groups[0]!;
    expect(g.monthlyBaseContributionPaise).toBe(420000);
    expect(g.currentMonthContributionPaise).toBe(450000);
    expect(g.currentMonthDuePaise).toBe(450000);
    expect(g.currentMonthPaidPaise).toBe(120000);
    expect(g.currentMonthOutstandingPaise).toBe(330000);
    expect(g.payoutSummary).toEqual({
      receivedCount: 1,
      notReceivedCount: 1,
      activeRequestCount: 0,
    });
  });

  it("keeps Regular Chit and Fund Chit groups separate without cross-contamination", () => {
    const rows = [
      makeRow({ groupId: "g-reg", groupType: "FIXED_CHIT" }),
      makeRow({
        enrollmentId: "fc-1",
        enrollmentCode: "FCE-0001",
        groupId: "g-fc",
        groupCode: "FCG-0001",
        groupName: "Amavasai Fund",
        groupType: "FUND_CHIT",
        fixedContributionOrSavingsPaise: 400000,
        currentMonthContributionPaise: 400000,
      }),
    ];
    const groups = resolveMemberGroups(makeEnvelope(rows));
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.groupType)).toEqual(["FIXED_CHIT", "FUND_CHIT"]);
  });
});
