"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Layers, Users, PiggyBank, CheckCircle2, Edit3, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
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
  syncActivatedGroupInQueries,
} from "@/lib/group-activation";
import type { BackendGroupStatus, SafeGroupSummary } from "@/types/backend";

export default function AdminGroupsPage() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [activateTarget, setActivateTarget] = useState<SafeGroupSummary | null>(null);
  const [activationError, setActivationError] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: queryKeys.groups.list({
      limit: 50,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      search: search.trim() || undefined,
    }),
    queryFn: () =>
      groupsService.list({
        limit: 50,
        status: statusFilter !== "ALL" ? (statusFilter as BackendGroupStatus) : undefined,
        search: search.trim() || undefined,
      }),
  });

  const fundGroupsQuery = useQuery({
    queryKey: queryKeys.fundChit.groups({ limit: 50 }),
    queryFn: () => fundChitService.listGroups({ limit: 50 }),
  });

  const groups = groupsQuery.data?.data ?? [];
  const fundGroups = fundGroupsQuery.data?.data ?? [];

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
                <span>{t("adminOps.groups.createRegular")}</span>
              </Button>
            </Link>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            {t("adminOps.groups.regularHeading", { count: groups.length })}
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
                    <Plus className="h-4 w-4" /> {t("adminOps.groups.createRegular")}
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => (
                <Card key={g.id} className="flex flex-col justify-between">
                  <CardContent className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {g.groupCode}
                        </span>
                        <h3 className="text-base font-bold text-[var(--text-primary)] mt-0.5">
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
                          {t("adminOps.groups.participation")}
                        </span>
                        <span className="font-semibold tabular-nums flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#166534]" />
                          {t("adminOps.groups.participationValue", { members: g.distinctMemberCount, chits: g.totalEnrollments })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groups.contribution")}</span>
                        <span className="font-semibold tabular-nums">
                          {formatPaiseToINR(g.baseContributionPaise ?? 0)} →{" "}
                          {formatPaiseToINR(g.postPayoutContributionPaise ?? 0)}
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

                    {g.description && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {g.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[var(--border-soft)] flex flex-wrap items-center gap-2">
                      <Link href={`/admin/groups/${g.id}`} className="flex-1 min-w-[120px]">
                        <Button variant="outline" size="sm" className="w-full">
                          <Layers className="h-3.5 w-3.5" />
                          <span>{t("adminOps.groups.viewDetails")}</span>
                        </Button>
                      </Link>
                      {canEditGroup(g.status) && (
                        <Link href={`/admin/groups/${g.id}?edit=1`}>
                          <Button variant="outline" size="sm">
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{t("adminOps.groups.editGroup")}</span>
                          </Button>
                        </Link>
                      )}
                      {canActivateGroup(g.status) && (
                        <Button
                          size="sm"
                          disabled={activateMutation.isPending}
                          onClick={() => {
                            setActivationError(null);
                            setActivateTarget(g);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t("adminOps.groups.activateGroup")}</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Permanent Fund Chit Groups Reference */}
        {fundGroups.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-[var(--border-soft)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                {t("adminOps.groups.fundHeading", { count: fundGroups.length })}
              </h2>
              <Link href="/admin/savings" className="text-xs font-medium text-[#166534] hover:underline">
                {t("adminOps.groups.openFundWorkspace")}
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {fundGroups.map((fg) => (
                <Card key={fg.id}>
                  <CardContent className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {fg.groupCode}
                        </span>
                        <h3 className="text-base font-bold">{fg.groupName}</h3>
                      </div>
                      <StatusBadge status={fg.status} />
                    </div>
                    <StatusBadge status="FUND_CHIT" />
                    {fg.description && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {fg.description}
                      </p>
                    )}
                    <Link href="/admin/savings" className="block pt-2">
                      <Button variant="outline" size="sm" className="w-full">
                        {t("adminOps.groups.manageTermsCycles")}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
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
