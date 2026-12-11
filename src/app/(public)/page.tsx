"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Users, FileText, Lock, ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function LandingPage() {
  const { locale, t } = useAppPreferences();

  return (
    <PublicShell>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/40 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-1 text-xs font-semibold text-[#854d0e] dark:text-amber-200">
              <Lock className="h-3.5 w-3.5 text-[#C9A227]" />
              <span>{t("public.inviteOnlyTitle")}</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                {t("app.name")}
              </h1>
              <p className="text-lg sm:text-2xl font-semibold text-[#166534] dark:text-emerald-400">
                {t("app.tamilName")}
              </p>
              <p className="text-sm font-medium text-[#C9A227]">
                {locale === "ta" ? t("app.taglineTa") : t("app.tagline")}
              </p>
            </div>

            <p className="max-w-2xl text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {t("public.inviteOnlyDesc")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/login"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#166534] px-6 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
              >
                <span>{t("public.signIn")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                {t("public.contact")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-emerald-200/80 dark:border-emerald-900">
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-soft)] pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#166534] dark:text-emerald-400">
                    {t("shared.public.landing.portalTitle")}
                  </span>
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
                    EN / தமிழ்
                  </span>
                </div>
                <ul className="space-y-3 text-sm">
                  {[
                    t("shared.public.landing.feature1"),
                    t("shared.public.landing.feature2"),
                    t("shared.public.landing.feature3"),
                    t("shared.public.landing.feature4"),
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[var(--text-primary)]">
                      <CheckCircle2 className="h-4 w-4 text-[#166534] dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span className="text-xs sm:text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Principles Row — strictly non-financial overview */}
        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: t("shared.public.landing.card1Title"),
              desc: t("shared.public.landing.card1Desc"),
            },
            {
              icon: Users,
              title: t("shared.public.landing.card2Title"),
              desc: t("shared.public.landing.card2Desc"),
            },
            {
              icon: FileText,
              title: t("shared.public.landing.card3Title"),
              desc: t("shared.public.landing.card3Desc"),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.title}>
                <CardContent className="space-y-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950 dark:text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">{card.title}</h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{card.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
