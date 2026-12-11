"use client";

import React from "react";
import Link from "next/link";
import { KeyRound, LogOut, ShieldCheck, UserCircle } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/providers/auth-provider";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";

export default function AdminProfilePage() {
  const { t, locale, setLocale } = useAppPreferences();
  const { user, logout } = useAuth();

  return (
    <AdminShell
      title={t("nav.profile")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.profile") },
      ]}
    >
      <div className="max-w-xl space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-[#166534]" />
              <span>{t("adminCore.profile.accountTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">{t("adminCore.profile.accountStatus")}</span>
              <StatusBadge status={user?.status ?? "ACTIVE"} />
            </div>
            <div>
              <Label>{t("adminCore.profile.fullName")}</Label>
              <Input value={user?.name ?? ""} readOnly />
            </div>
            <div>
              <Label>{t("adminCore.profile.mobile")}</Label>
              <Input value={user?.phoneNumber ?? ""} readOnly />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>{t("adminCore.profile.role")}</Label>
                <Input value={user?.role ?? "ADMIN"} readOnly />
              </div>
              <div>
                <Label>{t("adminCore.profile.lastLogin")}</Label>
                <Input value={formatDateTimeIST(user?.lastLoginAt)} readOnly />
              </div>
            </div>
            <div>
              <Label>{t("adminCore.profile.language")}</Label>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={locale === "en" ? "primary" : "outline"}
                  onClick={() => setLocale("en")}
                >
                  {t("common.english")}
                </Button>
                <Button
                  size="sm"
                  variant={locale === "ta" ? "primary" : "outline"}
                  onClick={() => setLocale("ta")}
                >
                  {t("common.tamil")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#166534]" />
              <span>{t("adminCore.profile.securityTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href="/change-password">
              <Button variant="outline" size="sm">
                <KeyRound className="h-3.5 w-3.5" /> {t("adminCore.profile.changePassword")}
              </Button>
            </Link>
            <Button variant="danger" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" /> {t("adminCore.profile.signOut")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
