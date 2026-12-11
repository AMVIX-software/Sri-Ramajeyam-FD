"use client";

import React from "react";
import { Mail, Phone, MapPin, Clock } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function ContactPage() {
  const { t } = useAppPreferences();

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Card>
          <CardContent className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                {t("shared.public.contact.title")}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {t("shared.public.contact.intro")}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Phone className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">{t("shared.public.contact.supportLabel")}</p>
                  <p className="text-sm font-semibold">{t("shared.public.contact.supportValue")}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Mail className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">{t("shared.public.contact.policyLabel")}</p>
                  <p className="text-sm font-semibold">{t("shared.public.contact.policyValue")}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <MapPin className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">{t("shared.public.contact.regionLabel")}</p>
                  <p className="text-sm font-semibold">{t("shared.public.contact.regionValue")}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-soft)] p-4 flex items-start gap-3">
                <Clock className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">{t("shared.public.contact.hoursLabel")}</p>
                  <p className="text-sm font-semibold">{t("shared.public.contact.hoursValue")}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
