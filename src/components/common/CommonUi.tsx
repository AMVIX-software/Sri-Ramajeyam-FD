"use client";

import React from "react";
import Link from "next/link";
import { Languages, Moon, Sun, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";
import { useAppPreferences } from "@/i18n/I18nContext";
import { Button, Modal, Skeleton } from "@/components/ui/primitives";
import { getErrorMessage } from "@/services/api-client";
import { cn } from "@/lib/utils";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useAppPreferences();
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white shadow-xs ring-2 ring-[#C9A227]/60">
        <span className="text-sm font-bold tracking-tight">SR</span>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-[var(--text-primary)] leading-tight">
            {locale === "ta" ? t("shared.shell.brandNameTa") : t("app.name")}
          </div>
          <div className="truncate text-[11px] font-medium text-[#C9A227]">
            {locale === "ta" ? t("shared.shell.brandTaglineTa") : t("app.tagline")}
          </div>
        </div>
      )}
    </div>
  );
}

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useAppPreferences();
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-0.5",
        className,
      )}
      role="group"
      aria-label={t("shared.shell.languageSwitcher")}
    >
      <span className="hidden sm:inline-flex items-center px-1.5 text-[var(--text-secondary)]">
        <Languages className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={cn(
          "px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer",
          locale === "en"
            ? "bg-[#166534] text-white"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("ta")}
        className={cn(
          "px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer",
          locale === "ta"
            ? "bg-[#166534] text-white"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        )}
      >
        தமிழ்
      </button>
    </div>
  );
}

export function ThemeSwitcher() {
  const { theme, toggleTheme, t } = useAppPreferences();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "light" ? t("shared.shell.switchToDark") : t("shared.shell.switchToLight")}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
    >
      {theme === "light" ? (
        <Moon className="h-4 w-4" />
      ) : (
        <Sun className="h-4 w-4 text-[#C9A227]" />
      )}
    </button>
  );
}

export function DemoBanner() {
  const { t } = useAppPreferences();
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-[#14532D] px-4 py-1.5 text-xs text-emerald-50">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 text-[#C9A227] shrink-0" />
        <span>
          {t("shared.shell.bannerText")}
        </span>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-emerald-200">
        <span>{t("shared.shell.bannerDisabled")}</span>
      </div>
    </div>
  );
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  href,
  tone = "default",
  loading = false,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  tone?: "default" | "success" | "warning" | "danger" | "gold";
  loading?: boolean;
}) {
  const iconTone: Record<string, string> = {
    default: "bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950 dark:text-emerald-300",
    success: "bg-emerald-50 text-[#16A34A] dark:bg-emerald-950 dark:text-emerald-300",
    warning: "bg-amber-50 text-[#D97706] dark:bg-amber-950 dark:text-amber-300",
    danger: "bg-red-50 text-[#DC2626] dark:bg-red-950 dark:text-red-300",
    gold: "bg-amber-50 text-[#C9A227] dark:bg-amber-950 dark:text-amber-300",
  };

  const inner = (
    <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs transition-shadow hover:shadow-sm h-full">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[var(--text-secondary)] truncate">{title}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-28" />
          ) : (
            <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
              {value}
            </p>
          )}
        </div>
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconTone[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {loading ? (
        <Skeleton className="mt-2.5 h-3.5 w-36" />
      ) : (
        <p className="mt-2.5 text-xs text-[var(--text-secondary)] line-clamp-1">{subtitle}</p>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded-2xl"
      >
        {inner}
      </Link>
    );
  }
  return inner;
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--surface)] px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950 dark:text-emerald-300">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-5 space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function ErrorState({
  title,
  error,
  onRetry,
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
}) {
  const { t } = useAppPreferences();
  return (
    <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#DC2626] shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-red-900 dark:text-red-200">{title ?? t("common.unableToLoad")}</h3>
          <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">
            {getErrorMessage(error)}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  details,
  confirmLabel,
  confirmVariant = "primary",
  loading = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger" | "gold";
  loading?: boolean;
  children?: React.ReactNode;
}) {
  const { t } = useAppPreferences();
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      <div className="space-y-4">
        {details && details.length > 0 && (
          <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5 space-y-2 text-xs">
            {details.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-secondary)]">{item.label}</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums text-right">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}
        {children}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-soft)]">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {t("common.cancel")}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} disabled={loading}>
            {loading ? t("common.processing") : (confirmLabel ?? t("common.confirm"))}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
