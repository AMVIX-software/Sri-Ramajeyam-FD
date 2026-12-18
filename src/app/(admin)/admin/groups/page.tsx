"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Layers, Users, PiggyBank, AlertCircle, ShieldAlert } from "lucide-react";
import { toast } from "@/lib/toast";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { GroupCardActions } from "@/components/groups/GroupCardActions";
import { Button, Card, CardContent, Input, Select } from "@/components/ui/primitives";
import { groupsService } from "@/services/groups.service";
import { fundChitService } from "@/services/fund-chit.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatPaiseToINR } from "@/lib/format";
import {
  buildGroupActivationDetails,
  canActivateGroup,
  canEditGroup,
  isActivationRestrictedGroup,
  syncActivatedGroupInQueries,
} from "@/lib/group-activation";
import type { BackendGroupStatus, BackendGroupType, SafeGroupSummary } from "@/types/backend";

export default function AdminGroupsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [activateTarget, setActivateTarget] = useState<SafeGroupSummary | null>(null);
  const [activationError, setActivationError] = useState<string | null>(null);

  const showCanonicalGroups = typeFilter !== "FUND_CHIT";
  const showFundGroups = typeFilter === "ALL" || typeFilter === "FUND_CHIT";

  const canonicalTypeQuery: BackendGroupType | undefined =
    typeFilter === "FIXED_CHIT" || typeFilter === "ELA_CHIT"
      ? (typeFilter as BackendGroupType)
      : undefined;

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({
      limit: 50,
      type: canonicalTypeQuery,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      search: search.trim() || undefined,
    }),
    queryFn: () =>
      groupsService.list({
        limit: 50,
        type: canonicalTypeQuery,
        status: statusFilter !== "ALL" ? (statusFilter as BackendGroupStatus) : undefined,
        search: search.trim() || undefined,
      }),
    enabled: showCanonicalGroups,
  });

  const fundGroupsQuery = useQuery({
    queryKey: queryKeys.fundChit.groups({
      limit: 50,
      search: search.trim() || undefined,
    }),
    queryFn: () =>
      fundChitService.listGroups({
        limit: 50,
        search: search.trim() || undefined,
      }),
    enabled: showFundGroups,
  });

  const groups = (groupsQuery.data?.data ?? []).filter((g) => {
    if (typeFilter === "ALL") {
      // Fund Chit groups are rendered in their dedicated section below to avoid duplicates
      return g.type !== "FUND_CHIT" && g.type !== "AMAVASAI_SAVINGS";
    }
    return g.type === typeFilter;
  });
  const fundGroups = (fundGroupsQuery.data?.data ?? []).filter((fg) => {
    if (statusFilter === "ALL") return true;
    return fg.status === statusFilter;
  });

  const activateMutation = useMutation({
    mutationFn: (groupId: string) => groupsService.activate(groupId),
    onSuccess: (activated) => {
      toast.success(t("adminOps.groupDetail.activated"));
      setActivateTarget(null);
      setActivationError(null);
      syncActivatedGroupInQueries(queryClient, activated);
    },
    onError: (err) => {
      const message = getErrorMessage(err);
      setActivationError(message);
      toast.error(message);
    },
  });

  return (
    <AdminShell title={t("nav.groups")}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("adminOps.groups.searchPlaceholder")}
              className="w-full sm:w-60"
            />
            <div className="w-full sm:w-44">
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label={t("adminOps.groups.filterByType")}
              >
                <option value="ALL">{t("adminOps.groups.allTypes")}</option>
                <option value="FIXED_CHIT">{t("status.FIXED_CHIT")}</option>
                <option value="FUND_CHIT">{t("status.FUND_CHIT")}</option>
                <option value="ELA_CHIT">{t("status.ELA_CHIT")}</option>
              </Select>
            </div>
            <div className="w-full sm:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={t("adminOps.groups.filterByStatus")}
              >
                <option value="ALL">
                  {t("common.all")} {t("common.status")}
                </option>
                <option value="DRAFT">{t("status.DRAFT")}</option>
                <option value="ACTIVE">{t("status.ACTIVE")}</option>
                <option value="COMPLETED">{t("status.COMPLETED")}</option>
                <option value="CANCELLED">{t("status.CANCELLED")}</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/savings">
              <Button variant="outline">
                <PiggyBank className="h-4 w-4" /> {t("adminOps.groups.manageFundChit")}
              </Button>
            </Link>
            <Link href="/admin/groups/new">
              <Button>
                <Plus className="h-4 w-4" />
                <span>{t("adminOps.unifiedNew.pageTitle")}</span>
              </Button>
            </Link>
          </div>
        </div>

        {showCanonicalGroups && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            {typeFilter === "ELA_CHIT"
              ? t("adminOps.groups.elaHeading", { count: groups.length })
              : typeFilter === "FIXED_CHIT"
                ? t("adminOps.groups.regularHeading", { count: groups.length })
                : t("adminOps.groups.chitGroupsHeading", { count: groups.length })}
          </h2>

          {groupsQuery.isError ? (
            <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
          ) : groupsQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : groups.length === 0 ? (
            <EmptyState
              title={t("adminOps.groups.emptyTitle")}
              description={t("adminOps.groups.emptyDescription")}
              icon={Layers}
              action={
                <Link href="/admin/groups/new">
                  <Button>
                    <Plus className="h-4 w-4" /> {t("adminOps.unifiedNew.pageTitle")}
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => {
                const isEla = g.type === "ELA_CHIT";
                return (
                <Card key={g.id} className="flex flex-col justify-between">
                  <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {g.groupCode}
                        </span>
                        <h3 className="text-base font-bold text-[var(--text-primary)] mt-0.5 truncate">
                          {g.name}
                        </h3>
                      </div>
                      <StatusBadge status={g.status} />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={g.type} />
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium">
                        v{g.calculationVersion}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs">
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groups.duration")}</span>
                        <span className="font-semibold tabular-nums">
                          {t("adminOps.groups.durationValue", { months: g.durationMonths, start: g.startMonth, end: g.endMonth })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          {isEla ? t("adminOps.groups.schedulePolicy") : t("adminOps.groups.participation")}
                        </span>
                        <span className="font-semibold tabular-nums flex items-center gap-1">
                          {isEla ? (
                            <span>{g.collectionFrequency ?? "MONTHLY"}</span>
                          ) : (
                            <>
                              <Users className="h-3.5 w-3.5 text-[#166534]" />
                              {t("adminOps.groups.participationValue", { members: g.distinctMemberCount, chits: g.totalEnrollments })}
                            </>
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groups.contribution")}</span>
                        <span className="font-semibold tabular-nums">
                          {isEla
                            ? formatPaiseToINR(g.baseContributionPaise ?? 0)
                            : `${formatPaiseToINR(g.baseContributionPaise ?? 0)} → ${formatPaiseToINR(g.postPayoutContributionPaise ?? 0)}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groups.payoutRange")}</span>
                        <span className="font-semibold tabular-nums">
                          {formatPaiseToINR(g.firstMonthPayoutPaise ?? g.initialPayoutPaise ?? 0)} →{" "}
                          {formatPaiseToINR(g.finalMonthPayoutPaise ?? g.initialPayoutPaise ?? 0)}
                        </span>
                      </div>
                    </div>

                    {isActivationRestrictedGroup(g.type) && (
                      <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#D97706]" />
                        <span>{t("adminOps.groups.elaDraftOnlyNotice")}</span>
                      </div>
                    )}

                    {g.description && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {g.description}
                      </p>
                    )}
                    </div>

                    <GroupCardActions
                      viewHref={`/admin/groups/${g.id}`}
                      viewLabel={t("adminOps.groups.viewDetails")}
                      editHref={canEditGroup(g.status) ? `/admin/groups/${g.id}?edit=1` : undefined}
                      editLabel={canEditGroup(g.status) ? t("adminOps.groups.editShort") : undefined}
                      editAriaLabel={t("adminOps.groups.editGroup")}
                      showActivate={canActivateGroup(g.status, g.type)}
                      activateLabel={t("adminOps.groups.activateShort")}
                      activateAriaLabel={t("adminOps.groups.activateGroup")}
                      activateDisabled={activateMutation.isPending}
                      onActivateClick={() => {
                        setActivationError(null);
                        setActivateTarget(g);
                      }}
                    />
                  </CardContent>
                </Card>
                );
              })}
            </div>
          )}
        </section>
        )}

        {/* Permanent Fund Chit Groups Reference */}
        {showFundGroups && (fundGroups.length > 0 || typeFilter === "FUND_CHIT") && (
          <section className="space-y-3 pt-2 border-t border-[var(--border-soft)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                {t("adminOps.groups.fundHeading", { count: fundGroups.length })}
              </h2>
              <Link href="/admin/savings" className="text-xs font-medium text-[#166534] hover:underline">
                {t("adminOps.groups.openFundWorkspace")}
              </Link>
            </div>
            {fundGroupsQuery.isError ? (
              <ErrorState error={fundGroupsQuery.error} onRetry={() => void fundGroupsQuery.refetch()} />
            ) : fundGroupsQuery.isLoading ? (
              <LoadingState rows={2} />
            ) : fundGroups.length === 0 ? (
              <EmptyState
                title={t("fundChitAdmin.groupsTerms.noGroups")}
                description={t("adminOps.groups.fundEmptyDescription")}
                icon={PiggyBank}
              />
            ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {fundGroups.map((fg) => (
                <Card key={fg.id} className="flex flex-col justify-between">
                  <CardContent className="flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {fg.groupCode}
                        </span>
                        <h3 className="text-base font-bold truncate">{fg.groupName}</h3>
                      </div>
                      <StatusBadge status={fg.status} />
                    </div>
                    <StatusBadge status="FUND_CHIT" />
                    {fg.description && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {fg.description}
                      </p>
                    )}
                    </div>
                    <div className="pt-2.5 border-t border-[var(--border-soft)]">
                      <Link href="/admin/savings" className="block">
                        <Button variant="outline" size="sm" className="w-full justify-center">
                          {t("adminOps.groups.manageTermsCycles")}
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            )}
          </section>
        )}
        {/* Activate DRAFT Group Confirmation */}
        <ConfirmDialog
          open={Boolean(activateTarget)}
          onClose={() => {
            if (activateMutation.isPending) return;
            setActivateTarget(null);
            setActivationError(null);
          }}
          onConfirm={() => {
            if (!activateTarget || activateMutation.isPending) return;
            setActivationError(null);
            activateMutation.mutate(activateTarget.id);
          }}
          title={t("adminOps.groupDetail.activateTitle")}
          description={t("adminOps.groupDetail.activateDescription")}
          details={activateTarget ? buildGroupActivationDetails(activateTarget, t) : undefined}
          confirmLabel={t("adminOps.groups.activateGroup")}
          loading={activateMutation.isPending}
        >
          {activationError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" />
              <span>{activationError}</span>
            </div>
          )}
        </ConfirmDialog>
      </div>
    </AdminShell>
  );
}
