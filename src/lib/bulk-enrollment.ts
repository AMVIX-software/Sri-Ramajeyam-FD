import type {
  BulkCreateEnrollmentPayload,
  MemberSearchItem,
} from "@/types/backend";

export const BULK_ENROLLMENT_LIMITS = {
  maxMembersPerSubmission: 50,
  maxChitsPerMember: 10,
  maxTotalEnrollmentsPerSubmission: 200,
  searchPageLimit: 20,
  searchDebounceMs: 300,
} as const;

export interface SelectedBulkMember {
  memberId: string;
  memberCode: string;
  name: string;
  phoneNumber: string;
  existingChits: number;
  chitCount: number;
  joiningMonthNumber: number;
}

export interface BulkEnrollmentValidationResult {
  valid: boolean;
  errors: string[];
  totalNewChits: number;
  totalExistingChits: number;
  monthlyBaseContributionPaise: number;
  lateJoinersCount: number;
  lateJoinerPreviousObligationsCount: number;
  lateJoinerPreviousObligationsPaise: number;
  lateJoinerJoiningMonthPaise: number;
}

/**
 * Computes default 1-based group month number for new enrollments based on group startMonth (YYYY-MM).
 */
export function resolveDefaultJoiningMonth(
  groupStatus: string,
  startMonth: string,
  durationMonths: number,
  referenceDate = new Date(),
): number {
  if (groupStatus === "DRAFT" || !/^\d{4}-\d{2}$/.test(startMonth)) {
    return 1;
  }
  const [startYearStr, startMonthStr] = startMonth.split("-");
  const startYear = Number(startYearStr);
  const startMon = Number(startMonthStr);
  if (!Number.isInteger(startYear) || !Number.isInteger(startMon)) {
    return 1;
  }
  // IST offset (+05:30)
  const ist = new Date(referenceDate.getTime() + 330 * 60_000);
  const curYear = ist.getUTCFullYear();
  const curMonth = ist.getUTCMonth() + 1;
  const diff = (curYear - startYear) * 12 + (curMonth - startMon) + 1;
  return Math.min(durationMonths, Math.max(1, diff));
}

export function createSelectedBulkMember(
  member: MemberSearchItem,
  defaultJoiningMonth: number,
): SelectedBulkMember {
  return {
    memberId: member.id,
    memberCode: member.memberCode,
    name: member.name,
    phoneNumber: member.phoneNumber,
    existingChits: member.existingGroupEnrollmentCount ?? 0,
    chitCount: 1,
    joiningMonthNumber: defaultJoiningMonth,
  };
}

export function validateAndSummarizeBulkSelection(
  selections: SelectedBulkMember[],
  groupDurationMonths: number,
  baseContributionPaise: number,
  groupStatus: string,
  limits = BULK_ENROLLMENT_LIMITS,
): BulkEnrollmentValidationResult {
  const errors: string[] = [];
  const seen = new Set<string>();

  let totalNewChits = 0;
  let totalExistingChits = 0;
  let lateJoinersCount = 0;
  let lateJoinerPreviousObligationsCount = 0;
  let lateJoinerPreviousObligationsPaise = 0;
  let lateJoinerJoiningMonthPaise = 0;

  if (selections.length === 0) {
    errors.push("Select at least one active member.");
  }

  if (selections.length > limits.maxMembersPerSubmission) {
    errors.push(
      `At most ${limits.maxMembersPerSubmission} distinct members can be submitted per batch (currently ${selections.length}).`,
    );
  }

  for (const row of selections) {
    if (seen.has(row.memberId)) {
      errors.push(`Duplicate member row detected: ${row.name} (${row.memberCode}).`);
    }
    seen.add(row.memberId);

    if (!Number.isInteger(row.chitCount) || row.chitCount < 1) {
      errors.push(`${row.name}: chit count must be at least 1.`);
    } else if (row.chitCount > limits.maxChitsPerMember) {
      errors.push(
        `${row.name}: chit count (${row.chitCount}) exceeds max ${limits.maxChitsPerMember} per submission.`,
      );
    }

    if (
      !Number.isInteger(row.joiningMonthNumber) ||
      row.joiningMonthNumber < 1 ||
      row.joiningMonthNumber > groupDurationMonths
    ) {
      errors.push(
        `${row.name}: joining month must be between 1 and ${groupDurationMonths}.`,
      );
    }

    const validCount = Math.max(0, Math.trunc(row.chitCount));
    totalNewChits += validCount;
    totalExistingChits += Math.max(0, row.existingChits);

    if (row.joiningMonthNumber > 1 && validCount > 0) {
      lateJoinersCount += 1;
      if (groupStatus === "ACTIVE") {
        const prevMonths = Math.max(0, row.joiningMonthNumber - 1);
        lateJoinerPreviousObligationsCount += prevMonths * validCount;
        lateJoinerPreviousObligationsPaise += prevMonths * validCount * baseContributionPaise;
        lateJoinerJoiningMonthPaise += validCount * baseContributionPaise;
      }
    }
  }

  if (totalNewChits > limits.maxTotalEnrollmentsPerSubmission) {
    errors.push(
      `Total new enrollments (${totalNewChits}) exceeds the batch limit of ${limits.maxTotalEnrollmentsPerSubmission}. Please split into smaller batches.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalNewChits,
    totalExistingChits,
    monthlyBaseContributionPaise: totalNewChits * baseContributionPaise,
    lateJoinersCount,
    lateJoinerPreviousObligationsCount,
    lateJoinerPreviousObligationsPaise,
    lateJoinerJoiningMonthPaise,
  };
}

export function buildBulkEnrollmentPayload(
  selections: SelectedBulkMember[],
): BulkCreateEnrollmentPayload {
  return {
    members: selections.map((s) => ({
      memberId: s.memberId,
      chitCount: s.chitCount,
      joiningMonthNumber: s.joiningMonthNumber,
    })),
  };
}

export function computeBulkPayloadFingerprint(
  groupId: string,
  selections: SelectedBulkMember[],
): string {
  const canonical = selections
    .map((s) => `${s.memberId}:${s.chitCount}:${s.joiningMonthNumber}`)
    .sort()
    .join("|");
  return `${groupId}::${canonical}`;
}
