"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { PublicShell } from "@/components/layouts/PublicShell";
import { useAppPreferences } from "@/i18n/I18nContext";

export default function UnauthorizedPage() {
  const { t } = useAppPreferences();
  return (
    <PublicShell>
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#DC2626]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold">{t("shared.public.unauthorized.title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {t("shared.public.unauthorized.desc")}
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#14532D]"
          >
            {t("shared.public.unauthorized.back")}
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
