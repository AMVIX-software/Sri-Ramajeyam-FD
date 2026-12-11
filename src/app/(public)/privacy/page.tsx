"use client";

import React from "react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function PrivacyPage() {
  const { t } = useAppPreferences();

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Card>
          <CardContent className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {t("public.privacy")}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("shared.public.privacy.lastUpdated")}
            </p>
            <p>
              {t("shared.public.privacy.intro")}
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              {t("shared.public.privacy.h1")}
            </h2>
            <p>
              {t("shared.public.privacy.p1")}
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              {t("shared.public.privacy.h2")}
            </h2>
            <p>
              {t("shared.public.privacy.p2")}
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
              {t("shared.public.privacy.h3")}
            </h2>
            <p>
              {t("shared.public.privacy.p3")}
            </p>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
