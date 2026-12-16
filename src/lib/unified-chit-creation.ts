import { rupeesToPaise } from "@/lib/format";
import {
  validateElaEditableRows,
  type ElaCycleInputPayload,
  type ElaEditableRow,
} from "@/lib/ela-chit-templates";
import { NormalizedApiError } from "@/types/api";
import type {
  CollectionSchedule,
  ElaCollectionFrequency,
  ElaScheduleMode,
} from "@/types/backend";

export type UnifiedChitKind = "REGULAR_CHIT" | "FUND_CHIT" | "ELA_CHIT";

export interface RegularChitSubmissionPayload {
  kind: "REGULAR_CHIT";
  body: {
    groupCode?: string;
    name: string;
    description?: string;
    type: "FIXED_CHIT";
    initialPayoutPaise: number;
    baseContributionPaise: number;
    monthlyInterestPaise: number;
    durationMonths: number;
    startMonth: string;
    dueDay: number;
  };
}

export interface FundChitSubmissionPayload {
  kind: "FUND_CHIT";
  groupBody: {
    groupName: string;
    groupCode?: string;
    description?: string;
  };
  termBody?: {
    collectionSchedule: CollectionSchedule;
    durationCycles: number;
    startDate: string;
    monthlyCollectionDay?: number;
    savingsInterestRateBps: number;
    penaltyAmountPaise: number;
  };
}

export interface ElaChitSubmissionPayload {
  kind: "ELA_CHIT";
  body: {
    groupCode?: string;
    name: string;
    description?: string;
    type: "ELA_CHIT";
    durationMonths: number;
    startMonth: string;
    dueDay: number;
    collectionFrequency: ElaCollectionFrequency;
    scheduleMode: ElaScheduleMode;
    templateKey?: string;
    elaCycles: ElaCycleInputPayload[];
  };
}

export type UnifiedChitSubmissionPayload =
  | RegularChitSubmissionPayload
  | FundChitSubmissionPayload
  | ElaChitSubmissionPayload;

export interface BuildUnifiedPayloadInput {
  chitType: UnifiedChitKind;
  name: string;
  groupCode: string;
  description: string;
  // Regular Chit fields
  initialPayoutRupees: string | number;
  baseContributionRupees: string | number;
  monthlyInterestRupees: string | number;
  regularDurationMonths: string | number;
  regularStartMonth: string;
  regularDueDay: string | number;
  // Fund Chit fields
  fundCollectionSchedule: CollectionSchedule;
  fundDurationCycles: string | number;
  fundStartDate: string;
  fundMonthlyCollectionDay: string | number;
  fundSavingsInterestBps: string | number;
  fundPenaltyRupees: string | number;
  fundCreateInitialTerm: boolean;
  // Ela Chit fields
  elaStartMonth: string;
  elaDurationCycles: string | number;
  elaFrequency: ElaCollectionFrequency;
  elaScheduleMode: ElaScheduleMode;
  elaTemplateKey: string;
  elaRows: ElaEditableRow[];
}

export function isFundChitForbiddenError(error: unknown): boolean {
  if (error instanceof NormalizedApiError) {
    return error.isForbidden || error.statusCode === 403;
  }
  if (error && typeof error === "object" && "statusCode" in error) {
    return (error as { statusCode?: number }).statusCode === 403;
  }
  return false;
}

export function buildUnifiedChitPayload(
  input: BuildUnifiedPayloadInput,
): { ok: true; payload: UnifiedChitSubmissionPayload } | { ok: false; errors: string[] } {
  const trimmedName = input.name.trim();
  const trimmedCode = input.groupCode.trim();
  const trimmedDesc = input.description.trim();
  const errors: string[] = [];

  if (trimmedName.length < 2 || trimmedName.length > 120) {
    errors.push("Group name must be between 2 and 120 characters.");
  }
  if (trimmedCode && !/^[A-Za-z0-9-]{2,30}$/.test(trimmedCode)) {
    errors.push("Group code must be 2–30 characters (letters, numbers, hyphens only).");
  }

  if (input.chitType === "REGULAR_CHIT") {
    const initialPayoutPaise = rupeesToPaise(input.initialPayoutRupees);
    const baseContributionPaise = rupeesToPaise(input.baseContributionRupees);
    const monthlyInterestPaise = rupeesToPaise(input.monthlyInterestRupees);
    const durationMonths = Number(input.regularDurationMonths);
    const dueDay = Number(input.regularDueDay);

    if (initialPayoutPaise === null || initialPayoutPaise < 100) {
      errors.push("Initial payout must be at least ₹1.");
    }
    if (baseContributionPaise === null || baseContributionPaise < 100) {
      errors.push("Base contribution must be at least ₹1.");
    }
    if (monthlyInterestPaise === null || monthlyInterestPaise < 0) {
      errors.push("Monthly increment cannot be negative.");
    }
    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 120) {
      errors.push("Duration must be between 1 and 120 months.");
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.regularStartMonth.trim())) {
      errors.push("Start month must use YYYY-MM format.");
    }
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      errors.push("Due day must be an integer between 1 and 28.");
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    return {
      ok: true,
      payload: {
        kind: "REGULAR_CHIT",
        body: {
          groupCode: trimmedCode || undefined,
          name: trimmedName,
          description: trimmedDesc || undefined,
          type: "FIXED_CHIT",
          initialPayoutPaise: initialPayoutPaise!,
          baseContributionPaise: baseContributionPaise!,
          monthlyInterestPaise: monthlyInterestPaise!,
          durationMonths,
          startMonth: input.regularStartMonth.trim(),
          dueDay,
        },
      },
    };
  }

  if (input.chitType === "FUND_CHIT") {
    const durationCycles = Number(input.fundDurationCycles);
    const monthlyCollectionDay = Number(input.fundMonthlyCollectionDay);
    const savingsInterestRateBps = Number(input.fundSavingsInterestBps);
    const penaltyPaise = rupeesToPaise(input.fundPenaltyRupees);

    if (input.fundCreateInitialTerm) {
      if (!Number.isInteger(durationCycles) || durationCycles < 1 || durationCycles > 120) {
        errors.push("Duration cycles must be an integer between 1 and 120.");
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fundStartDate.trim())) {
        errors.push("Start date must use YYYY-MM-DD format.");
      }
      if (
        input.fundCollectionSchedule === "MONTHLY" &&
        (!Number.isInteger(monthlyCollectionDay) ||
          monthlyCollectionDay < 1 ||
          monthlyCollectionDay > 31)
      ) {
        errors.push("Monthly collection day must be between 1 and 31.");
      }
      if (!Number.isInteger(savingsInterestRateBps) || savingsInterestRateBps < 0) {
        errors.push("Savings interest rate (bps) cannot be negative.");
      }
      if (penaltyPaise === null || penaltyPaise < 0) {
        errors.push("Recurring penalty amount cannot be negative.");
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    return {
      ok: true,
      payload: {
        kind: "FUND_CHIT",
        groupBody: {
          groupName: trimmedName,
          groupCode: trimmedCode || undefined,
          description: trimmedDesc || undefined,
        },
        termBody: input.fundCreateInitialTerm
          ? {
              collectionSchedule: input.fundCollectionSchedule,
              durationCycles,
              startDate: input.fundStartDate.trim(),
              monthlyCollectionDay:
                input.fundCollectionSchedule === "MONTHLY" ? monthlyCollectionDay : undefined,
              savingsInterestRateBps,
              penaltyAmountPaise: penaltyPaise!,
            }
          : undefined,
      },
    };
  }

  // ELA_CHIT
  const elaDuration = Number(input.elaDurationCycles);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.elaStartMonth.trim())) {
    errors.push("Start month must use YYYY-MM format.");
  }
  const elaValidation = validateElaEditableRows(input.elaRows, elaDuration);
  if (!elaValidation.valid) {
    errors.push(...elaValidation.errors);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    payload: {
      kind: "ELA_CHIT",
      body: {
        groupCode: trimmedCode || undefined,
        name: trimmedName,
        description: trimmedDesc || undefined,
        type: "ELA_CHIT",
        durationMonths: elaDuration,
        startMonth: input.elaStartMonth.trim(),
        dueDay: 5,
        collectionFrequency: input.elaFrequency,
        scheduleMode: input.elaScheduleMode,
        templateKey: input.elaTemplateKey || undefined,
        elaCycles: elaValidation.cycles,
      },
    },
  };
}
