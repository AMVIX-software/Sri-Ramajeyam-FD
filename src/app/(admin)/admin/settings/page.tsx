"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Settings, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { StatusBadge } from "@/components/common/StatusBadge";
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#166534]" />
              <span>Backend Runtime & System Configuration</span>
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
                  <Label>Service Status</Label>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={healthQuery.data?.status === "ok" ? "HEALTHY" : "ERROR"} />
                    <span className="font-mono text-[var(--text-secondary)]">
                      DB: {healthQuery.data?.database?.status ?? "unknown"}
                    </span>
                  </div>
                </div>
                <div>
                  <Label>Configured Backend API URL</Label>
                  <Input value={appEnv.apiBaseUrl} readOnly />
                </div>
                <div>
                  <Label>Business Timezone & Currency</Label>
                  <Input
                    value={`${healthQuery.data?.timezone ?? "Asia/Kolkata"} • ${healthQuery.data?.currency ?? "INR"} (paise integers)`}
                    readOnly
                  />
                </div>
                <div>
                  <Label>Last Health Check (IST)</Label>
                  <Input
                    value={formatDateTimeIST(healthQuery.data?.timestamp)}
                    readOnly
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-secondary)]">
              Business branding (`BUSINESS_DISPLAY_NAME`, `BUSINESS_TAMIL_NAME`) and PDF export settings (`REPORT_EXPORT_MAX_ROWS`) are configured server-side in `chit-fund-BD` environment configuration rather than editable in browser storage.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#166534]" />
              <span>Compliance & Feature Guards</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 flex justify-between">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  WhatsApp Live Messaging Integration
                </p>
                <p className="text-[var(--text-secondary)]">
                  Disabled in Phase 9 (`WHATSAPP_ENABLED=false`). Development member login uses mock OTP provider.
                </p>
              </div>
              <StatusBadge status="INACTIVE" />
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-900 p-3 flex justify-between">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  Online Payment Gateway & Automated Banking
                </p>
                <p className="text-[var(--text-secondary)]">
                  Disabled — payment screens record already-cleared external Cash/UPI/Bank transactions only.
                </p>
              </div>
              <StatusBadge status="INACTIVE" />
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
