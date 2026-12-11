"use client";

import Link from "next/link";
import { PublicShell } from "@/components/layouts/PublicShell";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function NotFoundPage() {
  const { t } = useAppPreferences();
  return (
    <PublicShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <p className="text-5xl font-bold text-[#166534]">404</p>
        <h1 className="text-xl font-bold">{t("shared.public.notFound.title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {t("shared.public.notFound.desc")}
        </p>
        <Link
          href="/"
          className="inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#14532D]"
        >
          {t("shared.public.notFound.back")}
        </Link>
      </div>
    </PublicShell>
  );
}
