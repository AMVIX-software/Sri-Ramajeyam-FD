"use client";

import React from "react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function TermsPage() {
  const { t } = useAppPreferences();

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Card>
          <CardContent className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {t("public.terms")}
            </h1>
            <p>
              {t("shared.public.terms.intro")}
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>{t("shared.public.terms.manualTitle")}</strong> {t("shared.public.terms.manualBody")}
              </li>
              <li>
                <strong>{t("shared.public.terms.receiptsTitle")}</strong> {t("shared.public.terms.receiptsBody")}
              </li>
              <li>
                <strong>{t("shared.public.terms.payoutTitle")}</strong> {t("shared.public.terms.payoutBody")}
              </li>
              <li>
                <strong>{t("shared.public.terms.accountTitle")}</strong> {t("shared.public.terms.accountBody")}
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
