"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Settings, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
import { AccountProfileCard, PreferencesCard } from "@/components/settings/AccountSettingsCards";
import { OrganizationSettingsCard } from "@/components/settings/OrganizationSettingsCard";
import { Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui/primitives";
import { appEnv } from "@/config/env";
import { authService } from "@/services/auth.service";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";

export default function AdminSettingsPage() {
  const { t } = useAppPreferences();

  const healthQuery = useQuery({
    queryKey: queryKeys.health,
    queryFn: () => authService.checkHealth(),
  });

  return (
    <AdminShell
      title={t("nav.settings")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.settings") },
      ]}
    >
      <div className="max-w-3xl space-y-5">
        <OrganizationSettingsCard />
        <AccountProfileCard />
        <PreferencesCard />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#166534]" />
              <span>{t("settings.runtimeTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {healthQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : healthQuery.isError ? (
              <ErrorState error={healthQuery.error} onRetry={() => void healthQuery.refetch()} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <Label>{t("settings.serviceStatus")}</Label>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={healthQuery.data?.status === "ok" ? "HEALTHY" : "ERROR"} />
                    <span className="font-mono text-[var(--text-secondary)]">
                      {t("settings.database", { status: healthQuery.data?.database?.status ?? "unknown" })}
                    </span>
                  </div>
                </div>
                <div>
                  <Label>{t("settings.apiUrl")}</Label>
                  <Input value={appEnv.apiBaseUrl} readOnly />
                </div>
                <div>
                  <Label>{t("settings.lastHealthCheck")}</Label>
                  <Input value={formatDateTimeIST(healthQuery.data?.timestamp)} readOnly />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#166534]" />
              <span>{t("settings.complianceTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 flex justify-between gap-3">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{t("settings.whatsappTitle")}</p>
                <p className="text-[var(--text-secondary)]">{t("settings.whatsappDescription")}</p>
              </div>
              <StatusBadge status="INACTIVE" />
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-900 p-3 flex justify-between gap-3">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{t("settings.gatewayTitle")}</p>
                <p className="text-[var(--text-secondary)]">{t("settings.gatewayDescription")}</p>
              </div>
              <StatusBadge status="INACTIVE" />
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
