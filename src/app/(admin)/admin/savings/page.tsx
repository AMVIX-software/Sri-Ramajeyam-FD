"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { FundChitGroupsTermsPanel } from "@/features/fund-chit/FundChitGroupsTermsPanel";
import { FundChitEnrollmentsCollectionsPanel } from "@/features/fund-chit/FundChitEnrollmentsCollectionsPanel";
import { FundChitFinancingPanel } from "@/features/fund-chit/FundChitFinancingPanel";
import { FundChitMaturityExpensesPanel } from "@/features/fund-chit/FundChitMaturityExpensesPanel";
import { fundChitService } from "@/services/fund-chit.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";

const FUND_TABS = [
  { id: "terms", labelKey: "fundChitAdmin.page.tabs.terms" },
  { id: "collections", labelKey: "fundChitAdmin.page.tabs.collections" },
  { id: "financing", labelKey: "fundChitAdmin.page.tabs.financing" },
  { id: "maturity", labelKey: "fundChitAdmin.page.tabs.maturity" },
] as const;

type FundTab = (typeof FUND_TABS)[number]["id"];

export default function AdminFundChitPage() {
  const { t } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<FundTab>("terms");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedTermId, setSelectedTermId] = useState("");

  const groupsQuery = useQuery({
    queryKey: queryKeys.fundChit.groups({ limit: 50 }),
    queryFn: () => fundChitService.listGroups({ limit: 50 }),
  });

  const groups = useMemo(() => groupsQuery.data?.data ?? [], [groupsQuery.data?.data]);

  useEffect(() => {
    if (!selectedGroupId && groups[0]) {
      setSelectedGroupId(groups[0].id);
      if (groups[0].currentTermId) {
        setSelectedTermId(groups[0].currentTermId);
      }
    }
  }, [groups, selectedGroupId]);

  const handleSelectGroup = (gid: string) => {
    setSelectedGroupId(gid);
    const match = groups.find((g) => g.id === gid);
    setSelectedTermId(match?.currentTermId ?? "");
  };

  return (
    <AdminShell
      title={t("nav.savings")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.savings") },
      ]}
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          {t("fundChitAdmin.page.bannerPrefix")} <strong>{t("status.AMAVASAI")}</strong>,{" "}
          <strong>{t("status.POURNAMI")}</strong> {t("fundChitAdmin.page.bannerAnd")}{" "}
          <strong>{t("status.MONTHLY")}</strong> {t("fundChitAdmin.page.bannerSuffix")}
        </div>

        <div className="flex overflow-x-auto gap-1.5 border-b border-[var(--border-soft)] pb-2">
          {FUND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer transition-colors",
                activeTab === tab.id
                  ? "bg-[#166534] text-white"
                  : "text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800",
              )}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        {groupsQuery.isLoading ? (
          <LoadingState rows={4} />
        ) : groupsQuery.isError ? (
          <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
        ) : (
          <>
            {activeTab === "terms" && (
              <FundChitGroupsTermsPanel
                groups={groups}
                selectedGroupId={selectedGroupId}
                onSelectGroup={handleSelectGroup}
                selectedTermId={selectedTermId}
                onSelectTerm={setSelectedTermId}
              />
            )}
            {activeTab === "collections" && (
              <FundChitEnrollmentsCollectionsPanel termId={selectedTermId} />
            )}
            {activeTab === "financing" && <FundChitFinancingPanel termId={selectedTermId} />}
            {activeTab === "maturity" && (
              <FundChitMaturityExpensesPanel termId={selectedTermId} />
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
