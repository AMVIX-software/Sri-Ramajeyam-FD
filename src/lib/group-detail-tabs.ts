import { getTodayIstDate } from "@/lib/format";
import type {
  BackendGroupStatus,
  GroupEnrollmentRow,
  PayoutRequestView,
  PayoutScheduleItem,
  SafeFundReservation,
  SafePayout,
} from "@/types/backend";

export type EnrollmentSortOption = "code_asc" | "member_asc" | "joining_asc" | "dues_desc";
export type EnrollmentPayoutFilter = "ALL" | "DISBURSED" | "NOT_DISBURSED";

export interface EnrollmentObligationTotal {
  duePaise: number;
  paidPaise: number;
  outstandingPaise: number;
}

export interface FilterGroupEnrollmentsOptions {
  search: string;
  statusFilter: string;
  payoutFilter: EnrollmentPayoutFilter;
  sortBy: EnrollmentSortOption;
  obligationTotalsMap: ReadonlyMap<string, EnrollmentObligationTotal>;
}

export function filterAndSortGroupEnrollments(
  enrollments: readonly GroupEnrollmentRow[],
  options: FilterGroupEnrollmentsOptions,
): GroupEnrollmentRow[] {
  const query = options.search.trim().toLowerCase();

  const filtered = enrollments.filter((enr) => {
    if (options.statusFilter !== "ALL" && enr.status !== options.statusFilter) {
      return false;
    }
    if (options.payoutFilter === "DISBURSED" && !enr.confirmedPayoutMonth) {
      return false;
    }
    if (options.payoutFilter === "NOT_DISBURSED" && enr.confirmedPayoutMonth !== null) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      enr.enrollmentCode.toLowerCase().includes(query) ||
      enr.member.name.toLowerCase().includes(query) ||
      enr.member.memberCode.toLowerCase().includes(query) ||
      enr.member.phoneNumber.toLowerCase().includes(query)
    );
  });

  return [...filtered].sort((a, b) => {
    switch (options.sortBy) {
      case "member_asc": {
        const nameCmp = a.member.name.localeCompare(b.member.name);
        if (nameCmp !== 0) return nameCmp;
        return a.enrollmentNumber - b.enrollmentNumber;
      }
      case "joining_asc": {
        if (a.joiningMonthNumber !== b.joiningMonthNumber) {
          return a.joiningMonthNumber - b.joiningMonthNumber;
        }
        return a.enrollmentNumber - b.enrollmentNumber;
      }
      case "dues_desc": {
        const aDue = options.obligationTotalsMap.get(a.enrollmentId)?.outstandingPaise ?? 0;
        const bDue = options.obligationTotalsMap.get(b.enrollmentId)?.outstandingPaise ?? 0;
        if (aDue !== bDue) return bDue - aDue;
        return a.enrollmentNumber - b.enrollmentNumber;
      }
      case "code_asc":
      default:
        return a.enrollmentNumber - b.enrollmentNumber;
    }
  });
}

export function paginateItems<T>(
  items: readonly T[],
  visibleCount: number,
): { visibleItems: T[]; hasMore: boolean; remainingCount: number } {
  const safeLimit = Math.max(1, visibleCount);
  const visibleItems = items.slice(0, safeLimit);
  const remainingCount = Math.max(0, items.length - visibleItems.length);
  return {
    visibleItems,
    hasMore: remainingCount > 0,
    remainingCount,
  };
}

export interface GroupPayoutSummary {
  pendingRequests: PayoutRequestView[];
  approvedRequests: PayoutRequestView[];
  awaitingFundsRequests: PayoutRequestView[];
  reservedRequests: PayoutRequestView[];
  otherRequests: PayoutRequestView[];
  disbursedPayouts: SafePayout[];
  activeReservations: SafeFundReservation[];
  totalDisbursedPaise: number;
  totalActiveReservedPaise: number;
}

export function summarizeGroupPayouts(
  requests: readonly PayoutRequestView[],
  payouts: readonly SafePayout[],
  reservations: readonly SafeFundReservation[],
): GroupPayoutSummary {
  const pendingRequests: PayoutRequestView[] = [];
  const approvedRequests: PayoutRequestView[] = [];
  const awaitingFundsRequests: PayoutRequestView[] = [];
  const reservedRequests: PayoutRequestView[] = [];
  const otherRequests: PayoutRequestView[] = [];

  for (const req of requests) {
    if (req.status === "PENDING") {
      pendingRequests.push(req);
    } else if (req.status === "APPROVED") {
      approvedRequests.push(req);
    } else if (req.status === "AWAITING_FUNDS") {
      awaitingFundsRequests.push(req);
    } else if (req.status === "RESERVED") {
      reservedRequests.push(req);
    } else {
      otherRequests.push(req);
    }
  }

  const disbursedPayouts = payouts.filter((p) => p.status === "COMPLETED");
  const activeReservations = reservations.filter((r) => r.status === "ACTIVE");

  const totalDisbursedPaise = disbursedPayouts.reduce(
    (sum, p) => sum + p.payoutAmountPaise,
    0,
  );
  const totalActiveReservedPaise = activeReservations.reduce(
    (sum, r) => sum + r.reservedAmountPaise,
    0,
  );

  return {
    pendingRequests,
    approvedRequests,
    awaitingFundsRequests,
    reservedRequests,
    otherRequests,
    disbursedPayouts,
    activeReservations,
    totalDisbursedPaise,
    totalActiveReservedPaise,
  };
}

export type ScheduleMonthStatus = "PAST" | "CURRENT" | "UPCOMING" | "DRAFT";

export function resolveScheduleMonthStatus(
  dueDateIso: string,
  groupStatus: BackendGroupStatus,
  todayIso = getTodayIstDate(),
): ScheduleMonthStatus {
  if (groupStatus === "DRAFT") {
    return "DRAFT";
  }
  const dueYm = dueDateIso.slice(0, 7);
  const todayYm = todayIso.slice(0, 7);
  if (dueYm < todayYm) return "PAST";
  if (dueYm === todayYm) return "CURRENT";
  return "UPCOMING";
}

export function getScheduleRowIncrementPaise(
  schedule: readonly PayoutScheduleItem[],
  index: number,
): number {
  const current = schedule[index];
  const previous = index > 0 ? schedule[index - 1] : undefined;
  if (!current || !previous) {
    return 0;
  }
  return Math.max(0, current.payoutAmountPaise - previous.payoutAmountPaise);
}
