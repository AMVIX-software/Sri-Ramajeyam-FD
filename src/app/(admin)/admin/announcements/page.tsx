"use client";

import React from "react";
import { Megaphone, Info } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { EmptyState } from "@/components/common/CommonUi";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function AdminAnnouncementsPage() {
  const { t } = useAppPreferences();

  return (
    <AdminShell
      title={t("nav.announcements")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.announcements") },
      ]}
    >
      <div className="space-y-4">
        <Card className="border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900">
          <CardContent className="p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Backend Module Pending:</strong> Broadcast announcement CRUD and WhatsApp broadcast endpoints are outside Phases 1–8 (`chit-fund-BD` does not expose `/announcements` or live notification dispatch endpoints yet). Local mock announcement creation has been removed to prevent fabricated server persistence.
            </div>
          </CardContent>
        </Card>

        <EmptyState
          title="Group Announcements Not Yet Connected on Backend"
          description="Use the Audit Trail, Statements, or Dashboard Action Items for operational tracking until the messaging/announcement backend service is authorized in a subsequent phase."
          icon={Megaphone}
        />
      </div>
    </AdminShell>
  );
}
