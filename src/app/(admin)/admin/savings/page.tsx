"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FundChitGroupsTermsPanel } from "@/features/fund-chit/FundChitGroupsTermsPanel";
import { FundChitEnrollmentsCollectionsPanel } from "@/features/fund-chit/FundChitEnrollmentsCollectionsPanel";
import { FundChitFinancingPanel } from "@/features/fund-chit/FundChitFinancingPanel";
import { FundChitMaturityExpensesPanel } from "@/features/fund-chit/FundChitMaturityExpensesPanel";
import { fundChitService } from "@/services/fund-chit.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useUrlTabs } from "@/hooks/useUrlTabs";
import { useAppPreferences } from "@/i18n/I18nContext";

const FUND_TABS = [
  { id: "terms", labelKey: "fundChitAdmin.page.tabs.terms" },
  { id: "collections", labelKey: "fundChitAdmin.page.tabs.collections" },
  { id: "financing", labelKey: "fundChitAdmin.page.tabs.financing" },
  { id: "maturity", labelKey: "fundChitAdmin.page.tabs.maturity" },
] as const;

type FundTab = (typeof FUND_TABS)[number]["id"];
const FUND_TAB_IDS: readonly FundTab[] = FUND_TABS.map((tab) => tab.id);

function AdminFundChitContent() {
  const { t } = useAppPreferences();
  const { activeTab, setActiveTab } = useUrlTabs<FundTab>({
    allowedTabs: FUND_TAB_IDS,
    defaultTab: "terms",
  });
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

        <Tabs value={activeTab} onValueChange={(nextTab) => setActiveTab(nextTab as FundTab)}>
          <TabsList ariaLabel={t("nav.savings")}>
            {FUND_TABS.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {t(tab.labelKey)}
              </TabsTrigger>
            ))}
          </TabsList>

          {groupsQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : groupsQuery.isError ? (
            <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
          ) : (
            <TabsContent value={activeTab}>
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
            </TabsContent>
          )}
        </Tabs>
      </div>
    </AdminShell>
  );
}

export default function AdminFundChitPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="">
          <LoadingState rows={4} />
        </AdminShell>
      }
    >
      <AdminFundChitContent />
    </Suspense>
  );
}
