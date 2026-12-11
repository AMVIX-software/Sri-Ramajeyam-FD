"use client";

import React, { Suspense } from "react";
import { MemberShell } from "@/components/layouts/MemberShell";
import { ReceiptWorkspace } from "@/components/receipts/ReceiptWorkspace";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function MemberReceiptsPage() {
  const { t } = useAppPreferences();
  return (
    <MemberShell title={t("nav.receipts")}>
      <Suspense
        fallback={
          <div className="p-6 text-xs text-[var(--text-secondary)]">{t("memberPages.receipts.loading")}</div>
        }
      >
        <ReceiptWorkspace scope="member" />
      </Suspense>
    </MemberShell>
  );
}
