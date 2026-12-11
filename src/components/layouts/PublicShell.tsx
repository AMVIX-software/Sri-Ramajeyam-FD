"use client";

import React from "react";
import Link from "next/link";
import { BrandLogo, DemoBanner, LanguageSwitcher, ThemeSwitcher } from "@/components/common/CommonUi";
import { useAppPreferences } from "@/i18n/I18nContext";

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { t } = useAppPreferences();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] overflow-x-hidden">
      <DemoBanner />
      <header className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <Link href="/" className="min-w-0 focus-visible:outline-none">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <Link
              href="/login"
              className="hidden sm:inline-flex h-9 items-center justify-center rounded-xl bg-[#166534] px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
            >
              {t("public.signIn")}
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[var(--border-soft)] bg-[var(--surface)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-[var(--text-secondary)]">
          <div>
            <p className="font-semibold text-[var(--text-primary)]">
              Sri Ramajeyam • ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு
            </p>
            <p className="mt-1">{t("app.privateNotice")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-[var(--text-primary)]">
              {t("public.privacy")}
            </Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)]">
              {t("public.terms")}
            </Link>
            <Link href="/contact" className="hover:text-[var(--text-primary)]">
              {t("public.contact")}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
