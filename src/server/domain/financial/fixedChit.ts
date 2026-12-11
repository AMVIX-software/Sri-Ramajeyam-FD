import type {
  ContributionObligation,
  EnrollmentPayoutStatus,
  PaymentRecord,
  PaymentStatus,
  PayoutRecord,
  PayoutScheduleSlot,
  SavingsGroup,
} from "@/types/domain";

export interface FixedChitConfig {
  initialPayoutAmountPaise: number;
  baseContributionPaise: number;
  monthlyInterestPaise: number;
  durationMonths: number;
  startDate: string; // YYYY-MM-DD
  dueDay: number;
}

export class FixedChitDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FixedChitDomainError";
  }
}

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function parseIsoDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new FixedChitDomainError(`Invalid startDate format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new FixedChitDomainError(`Invalid calendar date "${dateStr}".`);
  }
  return { year, month, day };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function assertSafeNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new FixedChitDomainError(`${label} must be a non-negative integer in paise.`);
  }
}

function assertSafePositiveInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new FixedChitDomainError(`${label} must be a positive integer in paise.`);
  }
}

export function validateFixedChitConfig(config: FixedChitConfig): void {
  assertSafePositiveInteger(config.initialPayoutAmountPaise, "initialPayoutAmountPaise");
  assertSafePositiveInteger(config.baseContributionPaise, "baseContributionPaise");
  assertSafeNonNegativeInteger(config.monthlyInterestPaise, "monthlyInterestPaise");
  if (!Number.isInteger(config.durationMonths) || config.durationMonths < 1 || config.durationMonths > 120) {
    throw new FixedChitDomainError("durationMonths must be an integer between 1 and 120.");
  }
  if (!Number.isInteger(config.dueDay) || config.dueDay < 1 || config.dueDay > 28) {
    throw new FixedChitDomainError("dueDay must be an integer between 1 and 28.");
  }
  parseIsoDateParts(config.startDate);
}

export function assertValidMonthNumber(monthNumber: number, durationMonths: number, label = "monthNumber"): void {
  if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > durationMonths) {
    throw new FixedChitDomainError(`${label} (${monthNumber}) must be between 1 and ${durationMonths}.`);
  }
}

export function toFixedChitConfig(group: Pick<
  SavingsGroup,
  | "initialPayoutAmountPaise"
  | "baseContributionPaise"
  | "monthlyInterestPaise"
  | "durationMonths"
  | "startDate"
  | "dueDayOfMonth"
>): FixedChitConfig {
  return {
    initialPayoutAmountPaise: group.initialPayoutAmountPaise,
    baseContributionPaise: group.baseContributionPaise,
    monthlyInterestPaise: group.monthlyInterestPaise,
    durationMonths: group.durationMonths,
    startDate: group.startDate,
    dueDay: group.dueDayOfMonth,
  };
}

/**
 * Computes the exact due date (YYYY-MM-DD) and period label ("Dec 2026") for a chit month.
 * Month 1 corresponds to the startDate month; Month N corresponds to startMonth + (N - 1) months.
 */
export function getChitMonthScheduleMeta(
  startDate: string,
  monthNumber: number,
  dueDay: number
): { dueDate: string; periodLabel: string } {
  if (!Number.isInteger(monthNumber) || monthNumber < 1) {
    throw new FixedChitDomainError("monthNumber must be a positive integer.");
  }
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
    throw new FixedChitDomainError("dueDay must be an integer between 1 and 28.");
  }
  const { year, month } = parseIsoDateParts(startDate);
  const totalMonths = year * 12 + (month - 1) + (monthNumber - 1);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12; // 0..11
  const monthLabel = MONTH_SHORT_NAMES[targetMonthIndex] ?? "Jan";
  return {
    dueDate: `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(dueDay)}`,
    periodLabel: `${monthLabel} ${targetYear}`,
  };
}

export function calculateChitEndDate(startDate: string, durationMonths: number, dueDay: number): string {
  if (!Number.isInteger(durationMonths) || durationMonths < 1) {
    throw new FixedChitDomainError("durationMonths must be a positive integer.");
  }
  return getChitMonthScheduleMeta(startDate, durationMonths, dueDay).dueDate;
}

/**
 * Fixed Monthly Chit Payout Formula:
 * payoutAmount = initialPayoutAmount + (monthNumber - 1) * monthlyInterestAmount
 */
export function calculatePayoutAmount(config: FixedChitConfig, monthNumber: number): number {
  validateFixedChitConfig(config);
  assertValidMonthNumber(monthNumber, config.durationMonths, "monthNumber");

  const payout = config.initialPayoutAmountPaise + (monthNumber - 1) * config.monthlyInterestPaise;
  if (!Number.isSafeInteger(payout)) {
    throw new FixedChitDomainError("Calculated payout exceeds safe integer range.");
  }
  return payout;
}

/**
 * Fixed Monthly Chit Member Contribution Formula:
 * - Before receiving payout (and during the payout month itself): baseContributionPaise
 * - Strictly from the month following a confirmed payout (contributionMonth > confirmedPayoutMonth):
 *   baseContributionPaise + monthlyInterestPaise
 */
export function calculateMonthlyContribution(
  config: FixedChitConfig,
  contributionMonth: number,
  confirmedPayoutMonth: number | null
): number {
  validateFixedChitConfig(config);
  assertValidMonthNumber(contributionMonth, config.durationMonths, "contributionMonth");
  if (confirmedPayoutMonth !== null) {
    assertValidMonthNumber(confirmedPayoutMonth, config.durationMonths, "confirmedPayoutMonth");
  }

  const hasReceivedPayoutBeforeThisMonth =
    confirmedPayoutMonth !== null && contributionMonth > confirmedPayoutMonth;

  return (
    config.baseContributionPaise +
    (hasReceivedPayoutBeforeThisMonth ? config.monthlyInterestPaise : 0)
  );
}

/**
 * Generates the complete monthly payout schedule dynamically from the group configuration.
 */
export function generateFixedChitPayoutSchedule(config: FixedChitConfig): PayoutScheduleSlot[] {
  validateFixedChitConfig(config);

  return Array.from({ length: config.durationMonths }, (_, index) => {
    const monthNumber = index + 1;
    const { dueDate, periodLabel } = getChitMonthScheduleMeta(
      config.startDate,
      monthNumber,
      config.dueDay
    );
    return {
      monthNumber,
      periodLabel,
      dueDate,
      payoutAmountPaise: calculatePayoutAmount(config, monthNumber),
      label: `Month ${monthNumber}`,
    };
  });
}

export interface MemberScheduleBreakdownRow {
  monthNumber: number;
  periodLabel: string;
  dueDate: string;
  contributionPaise: number;
  isPostPayoutRate: boolean;
}

export interface MemberScheduledSummary {
  prePayoutMonths: number;
  postPayoutMonths: number;
  payoutAmountPaise: number | null;
  contributionBeforePayoutPaise: number;
  contributionAfterPayoutPaise: number;
  totalScheduledPaise: number;
  monthlyBreakdown: MemberScheduleBreakdownRow[];
}

/**
 * Computes a member's complete 25-month scheduled contribution summary given an optional confirmed payout month.
 */
export function calculateMemberScheduledSummary(
  config: FixedChitConfig,
  confirmedPayoutMonth: number | null
): MemberScheduledSummary {
  validateFixedChitConfig(config);
  if (confirmedPayoutMonth !== null) {
    assertValidMonthNumber(confirmedPayoutMonth, config.durationMonths, "confirmedPayoutMonth");
  }

  const monthlyBreakdown: MemberScheduleBreakdownRow[] = [];
  let prePayoutMonths = 0;
  let postPayoutMonths = 0;
  let totalScheduledPaise = 0;

  for (let m = 1; m <= config.durationMonths; m++) {
    const contributionPaise = calculateMonthlyContribution(config, m, confirmedPayoutMonth);
    const isPostPayoutRate = confirmedPayoutMonth !== null && m > confirmedPayoutMonth;
    if (isPostPayoutRate) {
      postPayoutMonths += 1;
    } else {
      prePayoutMonths += 1;
    }
    totalScheduledPaise += contributionPaise;
    const { dueDate, periodLabel } = getChitMonthScheduleMeta(config.startDate, m, config.dueDay);
    monthlyBreakdown.push({
      monthNumber: m,
      periodLabel,
      dueDate,
      contributionPaise,
      isPostPayoutRate,
    });
  }

  return {
    prePayoutMonths,
    postPayoutMonths,
    payoutAmountPaise:
      confirmedPayoutMonth !== null ? calculatePayoutAmount(config, confirmedPayoutMonth) : null,
    contributionBeforePayoutPaise: config.baseContributionPaise,
    contributionAfterPayoutPaise: config.baseContributionPaise + config.monthlyInterestPaise,
    totalScheduledPaise,
    monthlyBreakdown,
  };
}

/**
 * Derives the confirmed payout month strictly from PAID (non-reversed) payout records.
 * Pending, scheduled, approved, or reversed payouts do NOT trigger additional contributions.
 */
export function getConfirmedPayoutMonth(enrollmentPayouts: PayoutRecord[]): number | null {
  const confirmed = enrollmentPayouts.find((p) => p.status === "PAID");
  return confirmed ? confirmed.monthNumber : null;
}

export function deriveEnrollmentPayoutStatus(enrollmentPayouts: PayoutRecord[]): {
  payoutStatus: EnrollmentPayoutStatus;
  confirmedPayoutMonth: number | null;
  confirmedPayoutAmountPaise: number | null;
} {
  const paid = enrollmentPayouts.find((p) => p.status === "PAID");
  if (paid) {
    return {
      payoutStatus: "RECEIVED",
      confirmedPayoutMonth: paid.monthNumber,
      confirmedPayoutAmountPaise: paid.amountPaise,
    };
  }
  const active = enrollmentPayouts.find(
    (p) => p.status === "SCHEDULED" || p.status === "APPROVED" || p.status === "PENDING"
  );
  if (active) {
    return {
      payoutStatus: "SCHEDULED",
      confirmedPayoutMonth: null,
      confirmedPayoutAmountPaise: null,
    };
  }
  const reversed = enrollmentPayouts.find((p) => p.status === "REVERSED");
  if (reversed) {
    return {
      payoutStatus: "REVERSED",
      confirmedPayoutMonth: null,
      confirmedPayoutAmountPaise: null,
    };
  }
  return {
    payoutStatus: "NOT_RECEIVED",
    confirmedPayoutMonth: null,
    confirmedPayoutAmountPaise: null,
  };
}

export function deriveObligationStatus(
  expectedPaise: number,
  verifiedPaidPaise: number,
  dueDate: string,
  reportingCutoffDate: string,
  isCancelled = false
): PaymentStatus {
  if (isCancelled) return "CANCELLED";
  if (verifiedPaidPaise >= expectedPaise) return "PAID";
  if (verifiedPaidPaise > 0) return "PARTIALLY_PAID";
  if (dueDate > reportingCutoffDate) {
    // Compare month granularity: future months beyond current month are UPCOMING; current month on/before due date is PENDING
    return dueDate.slice(0, 7) > reportingCutoffDate.slice(0, 7) ? "UPCOMING" : "PENDING";
  }
  return dueDate < reportingCutoffDate ? "OVERDUE" : "PENDING";
}

export interface EnrollmentFinancialSummary {
  payoutStatus: EnrollmentPayoutStatus;
  payoutReceivedMonth: number | null;
  payoutReceivedAmountPaise: number | null;
  currentMonthlyContributionPaise: number;
  paidToDatePaise: number;
  dueToDatePaise: number;
  outstandingAmountPaise: number;
  totalScheduledContributionPaise: number;
  paymentStatus: PaymentStatus;
}

/**
 * Computes unambiguous financial columns for an enrollment strictly from:
 * - Confirmed payout records (for post-payout +interest month rules)
 * - Generated contribution obligations up to cutoffMonth
 * - Verified, non-reversed payment records allocated to that enrollment
 */
export function calculateEnrollmentFinancialSummary(params: {
  group: SavingsGroup;
  enrollmentId: string;
  obligations: ContributionObligation[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  cutoffMonthNumber?: number;
}): EnrollmentFinancialSummary {
  const { group, enrollmentId, obligations, payments, payouts } = params;
  const cutoffMonth = params.cutoffMonthNumber ?? Math.max(0, group.currentMonthNumber);

  const enrollmentPayouts = payouts.filter((p) => p.enrollmentId === enrollmentId);
  const { payoutStatus, confirmedPayoutMonth, confirmedPayoutAmountPaise } =
    deriveEnrollmentPayoutStatus(enrollmentPayouts);

  const config = toFixedChitConfig(group);
  const effectiveMonth = Math.max(1, Math.min(group.durationMonths, cutoffMonth || 1));

  const currentMonthlyContributionPaise =
    group.type === "FIXED_CHIT"
      ? calculateMonthlyContribution(config, effectiveMonth, confirmedPayoutMonth)
      : group.baseContributionPaise;

  const totalScheduledContributionPaise =
    group.type === "FIXED_CHIT"
      ? calculateMemberScheduledSummary(config, confirmedPayoutMonth).totalScheduledPaise
      : 0;

  const applicableObligations = obligations.filter(
    (o) =>
      o.enrollmentId === enrollmentId &&
      o.status !== "CANCELLED" &&
      o.status !== "UPCOMING" &&
      o.monthNumber <= cutoffMonth
  );

  // Sum verified, non-reversed payments allocated to this enrollment up to cutoffMonth
  const verifiedPaymentsByObligation = new Map<string, number>();
  let paidToDatePaise = 0;
  for (const p of payments) {
    if (
      p.enrollmentId === enrollmentId &&
      p.verificationStatus === "VERIFIED" &&
      p.monthNumber <= cutoffMonth
    ) {
      paidToDatePaise += p.amountPaise;
      verifiedPaymentsByObligation.set(
        p.obligationId,
        (verifiedPaymentsByObligation.get(p.obligationId) ?? 0) + p.amountPaise
      );
    }
  }

  let dueToDatePaise = 0;
  let outstandingAmountPaise = 0;
  let hasOverdue = false;
  let hasPartial = false;
  let hasPending = false;

  for (const obl of applicableObligations) {
    dueToDatePaise += obl.totalExpectedPaise;
    const paidForObl = verifiedPaymentsByObligation.get(obl.id) ?? obl.paidAmountPaise;
    const remaining = Math.max(0, obl.totalExpectedPaise - paidForObl);
    outstandingAmountPaise += remaining;

    if (obl.status === "OVERDUE" && remaining > 0) hasOverdue = true;
    else if (paidForObl > 0 && remaining > 0) hasPartial = true;
    else if (remaining > 0) hasPending = true;
  }

  let paymentStatus: PaymentStatus = "PAID";
  if (applicableObligations.length === 0) {
    paymentStatus = "UPCOMING";
  } else if (hasOverdue) {
    paymentStatus = "OVERDUE";
  } else if (hasPartial || (paidToDatePaise > 0 && outstandingAmountPaise > 0)) {
    paymentStatus = "PARTIALLY_PAID";
  } else if (hasPending || outstandingAmountPaise > 0) {
    paymentStatus = "PENDING";
  }

  return {
    payoutStatus,
    payoutReceivedMonth: confirmedPayoutMonth,
    payoutReceivedAmountPaise: confirmedPayoutAmountPaise,
    currentMonthlyContributionPaise,
    paidToDatePaise,
    dueToDatePaise,
    outstandingAmountPaise,
    totalScheduledContributionPaise,
    paymentStatus,
  };
}
