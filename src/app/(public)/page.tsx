"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Users, FileText, Lock, ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Card, CardContent } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function LandingPage() {
  const { locale, t } = useAppPreferences();
  const isTa = locale === "ta";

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
                Sri Ramajeyam
              </h1>
              <p className="text-lg sm:text-2xl font-semibold text-[#166534] dark:text-emerald-400">
                ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு
              </p>
              <p className="text-sm font-medium text-[#C9A227]">
                {isTa ? t("app.taglineTa") : t("app.tagline")}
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
                    {isTa ? "தளத்தின் சிறப்பம்சங்கள்" : "Private Group Portal"}
                  </span>
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
                    EN / தமிழ்
                  </span>
                </div>
                <ul className="space-y-3 text-sm">
                  {[
                    isTa
                      ? "அழைப்பின் மூலம் மட்டுமே உறுப்பினர் கணக்குகள்"
                      : "Invitation-only member accounts (no public sign-up)",
                    isTa
                      ? "மாதாந்திர சீட்டு மற்றும் அமாவாசை சேமிப்புப் பதிவுகள்"
                      : "Structured monthly chit & Amavasai savings ledgers",
                    isTa
                      ? "ரொக்கம், UPI மற்றும் வங்கிப் பரிமாற்ற ரசீதுகள்"
                      : "Verified payment tracking & printable bilingual receipts",
                    isTa
                      ? "முழுமையான தணிக்கை மற்றும் பாதுகாப்பான அணுகல்"
                      : "Strict member data isolation & immutable audit trail",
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
              title: isTa ? "தனியுரிமை பாதுகாப்பு" : "Private & Access-Controlled",
              desc: isTa
                ? "உறுப்பினர்கள் தங்கள் சொந்தப் பதிவுகளை மட்டுமே பார்க்க முடியும்."
                : "Members view only their own contributions, payouts, and receipts.",
            },
            {
              icon: Users,
              title: isTa ? "பல்வேறு குழு ஆதரவு" : "Multi-Group Management",
              desc: isTa
                ? "நிலையான மாதச் சீட்டு மற்றும் அமாவாசை சேமிப்புக் குழுக்களை ஒரே இடத்தில் நிர்வகிக்கலாம்."
                : "Separate configurable rules for fixed monthly chits and Amavasai savings.",
            },
            {
              icon: FileText,
              title: isTa ? "இருமொழி ரசீதுகள்" : "Bilingual Digital Receipts",
              desc: isTa
                ? "தமிழ் மற்றும் ஆங்கிலத்தில் அச்சிடக்கூடிய ரசீதுகள்."
                : "Downloadable A4 & compact payment receipts in English and Tamil.",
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
