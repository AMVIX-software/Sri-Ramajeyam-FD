import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queries/query-keys";
import { formatPaiseToINR } from "@/lib/format";
import type { ApiPaginatedResponse } from "@/types/api";
import type {
  BackendGroupStatus,
  BackendGroupType,
  FundChitTermStatus,
  GroupDetailsView,
  SafeGroupSummary,
} from "@/types/backend";

export type TranslatorFn = (
  key: string,
  params?: Record<string, string | number | null | undefined>,
) => string;

export function canActivateGroup(
  status: BackendGroupStatus,
  type?: BackendGroupType,
): boolean {
  if (type === "ELA_CHIT") return false;
  return status === "DRAFT";
}

export function isActivationRestrictedGroup(type: BackendGroupType): boolean {
  return type === "ELA_CHIT";
}

export function canEditGroup(status: BackendGroupStatus): boolean {
  return status === "DRAFT";
}

export function canActivateFundChitTerm(status: FundChitTermStatus): boolean {
  return status === "DRAFT";
}

export function buildGroupActivationDetails(
  group: SafeGroupSummary,
  t: TranslatorFn,
): Array<{ label: string; value: string }> {
  return [
    { label: t("common.group"), value: `${group.groupCode} — ${group.name}` },
    {
      label: t("adminOps.groups.initialPayout"),
      value: formatPaiseToINR(group.initialPayoutPaise ?? 0),
    },
    {
      label: t("adminOps.groups.baseContribution"),
      value: formatPaiseToINR(group.baseContributionPaise ?? 0),
    },
    {
      label: t("adminOps.groups.monthlyIncrement"),
      value: formatPaiseToINR(group.monthlyInterestPaise ?? 0),
    },
    {
      label: t("adminOps.groups.duration"),
      value: t("adminOps.groups.durationValue", {
        months: group.durationMonths,
        start: group.startMonth,
        end: group.endMonth,
      }),
    },
    {
      label: t("adminOps.groups.dueDay"),
      value: t("adminOps.groups.dueDayValue", { day: group.dueDay }),
    },
    {
      label: t("adminOps.groupDetail.currentEnrollments"),
      value: t("adminOps.groups.participationValue", {
        members: group.distinctMemberCount,
        chits: group.totalEnrollments,
      }),
    },
  ];
}

/**
 * Updates cached group list entries from the authoritative activation response
 * and invalidates related group, dashboard, and member queries.
 */
export function syncActivatedGroupInQueries(
  queryClient: Pick<QueryClient, "setQueriesData" | "invalidateQueries">,
  activated: GroupDetailsView,
): void {
  queryClient.setQueriesData<ApiPaginatedResponse<SafeGroupSummary>>(
    { queryKey: ["groups", "list"] },
    (existing) => {
      if (!existing?.data) return existing;
      return {
        ...existing,
        data: existing.data.map((item) =>
          item.id === activated.id
            ? {
                ...item,
                status: activated.status,
                activatedAt: activated.activatedAt,
                updatedAt: activated.updatedAt,
              }
            : item,
        ),
      };
    },
  );
  void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.groups.detail(activated.id) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
}
