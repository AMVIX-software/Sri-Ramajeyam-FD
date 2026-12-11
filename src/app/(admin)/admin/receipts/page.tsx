"use client";

import React, { Suspense } from "react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ReceiptWorkspace } from "@/components/receipts/ReceiptWorkspace";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function AdminReceiptsPage() {
  const { t } = useAppPreferences();
  return (
    <AdminShell
      title={t("nav.receipts")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.receipts") },
      ]}
    >
      <Suspense
        fallback={
          <div className="p-6 text-xs text-[var(--text-secondary)]">{t("adminCore.receipts.loading")}</div>
        }
      >
        <ReceiptWorkspace scope="admin" />
      </Suspense>
    </AdminShell>
  );
}
