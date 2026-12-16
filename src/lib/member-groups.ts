import type { ReportEnvelope } from "@/types/api";
import type {
  MemberEnrollmentsDashboardSummary,
  MemberEnrollmentSummaryRow,
  MemberGroupAggregation,
} from "@/types/backend";

/**
 * Resolves unique per-group aggregations from the backend member enrollments envelope.
 * Uses backend-authorized summary.groups as primary source of truth, with an exact
 * integer-paise aggregation fallback over rows if summary.groups is absent.
 */
export function resolveMemberGroups(
  envelope:
    | ReportEnvelope<MemberEnrollmentsDashboardSummary, MemberEnrollmentSummaryRow>
    | undefined,
): MemberGroupAggregation[] {
  if (!envelope) return [];
  if (Array.isArray(envelope.summary?.groups)) {
    return envelope.summary.groups.filter(
      (g) => !(g.groupType === "ELA_CHIT" && g.groupStatus === "DRAFT"),
    );
  }

  const map = new Map<string, MemberGroupAggregation>();
  for (const row of envelope.data ?? []) {
    if (row.groupType === "ELA_CHIT" && row.groupStatus === "DRAFT") {
      continue;
    }
    const key = `${row.groupType}:${row.groupId}`;
    const isActive = row.enrollmentStatus === "ACTIVE";
    let entry = map.get(key);
    if (!entry) {
      entry = {
        groupId: row.groupId,
        groupCode: row.groupCode,
        groupName: row.groupName,
        groupType: row.groupType,
        groupStatus: row.groupStatus ?? "ACTIVE",
        termInfo: row.termInfo,
        startDate: row.startDate,
        expectedMaturityDate: row.expectedMaturityDate,
        durationMonths: row.totalDuration,
        completedCyclesOrMonths: row.completedCyclesOrMonths,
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
        payoutSummary: {
          receivedCount: 0,
          notReceivedCount: 0,
          activeRequestCount: 0,
        },
        enrollments: [],
      };
      map.set(key, entry);
    }

    entry.totalEnrollments += 1;
    if (isActive) {
      entry.activeEnrollments += 1;
      entry.monthlyBaseContributionPaise += row.fixedContributionOrSavingsPaise;
      entry.currentMonthContributionPaise +=
        row.currentMonthContributionPaise ?? row.fixedContributionOrSavingsPaise;
    }
    entry.currentMonthDuePaise += row.currentMonthDuePaise ?? 0;
    entry.currentMonthPaidPaise += row.currentMonthPaidPaise ?? 0;
    entry.currentMonthOutstandingPaise += row.currentMonthOutstandingPaise ?? 0;
    entry.previousMonthsOutstandingPaise += row.previousMonthsOutstandingPaise ?? 0;
    entry.scheduledAmountDueToDatePaise += row.scheduledAmountDueToDatePaise;
    entry.actualAmountPaidToDatePaise += row.actualAmountPaidToDatePaise;
    entry.totalOutstandingPaise += row.outstandingAmountDuePaise;
    entry.advancePaymentsPaise += row.advancePaymentsPaise;
    entry.applicablePenaltyPaise += row.applicablePenaltyPaise;

    if (row.groupType === "FIXED_CHIT") {
      if (row.payoutStatus === "RECEIVED" || row.payoutOrFundStatus === "PAYOUT_RECEIVED") {
        entry.payoutSummary.receivedCount += 1;
      } else {
        entry.payoutSummary.notReceivedCount += 1;
      }
      if (row.activePayoutRequest) {
        entry.payoutSummary.activeRequestCount += 1;
      }
    }

    entry.enrollments.push(row);
  }

  return Array.from(map.values());
}
