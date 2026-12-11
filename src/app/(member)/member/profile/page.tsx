"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, Globe, KeyRound, LogOut, User } from "lucide-react";
import { toast } from "sonner";
import { MemberShell } from "@/components/layouts/MemberShell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { reportsService } from "@/services/reports.service";
import { getErrorMessage } from "@/services/api-client";
import { useAuth } from "@/providers/auth-provider";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, triggerBlobDownload } from "@/lib/format";
import type { ReportExportFormat } from "@/types/backend";

export default function MemberProfilePage() {
  const { t, locale, setLocale } = useAppPreferences();
  const { user, memberProfile, logout } = useAuth();
  const [downloading, setDownloading] = useState(false);

  const exportStatement = async (format: ReportExportFormat) => {
    setDownloading(true);
    try {
      const file = await reportsService.exportStatement("me", format);
      triggerBlobDownload(file.blob, file.filename);
      toast.success(`Personal consolidated statement (${format.toUpperCase()}) downloaded.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <MemberShell title={t("nav.profile")}>
      <div className="max-w-xl space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#166534]" />
              <span>My Member Profile</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-bold text-base">
                {memberProfile?.name ?? user?.name ?? "Member"}
              </span>
              <StatusBadge status={memberProfile?.status ?? user?.status ?? "ACTIVE"} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <div>
                <span className="text-[var(--text-secondary)] block">Member Code</span>
                <span className="font-mono font-semibold">
                  {memberProfile?.memberCode ?? "—"}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Mobile</span>
                <span className="tabular-nums font-medium">
                  {memberProfile?.phoneNumber ?? user?.phoneNumber ?? "—"}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Joined Date</span>
                <span className="tabular-nums">
                  {memberProfile ? formatDateDDMMYYYY(memberProfile.joinedAt) : "—"}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Address</span>
                <span>{memberProfile?.address ?? "—"}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Download Consolidated Member Statement</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" disabled={downloading} onClick={() => void exportStatement("pdf")}>
              <Download className="h-4 w-4" /> Statement PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={downloading}
              onClick={() => void exportStatement("xlsx")}
            >
              <Download className="h-4 w-4" /> Excel (.xlsx)
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={downloading}
              onClick={() => void exportStatement("csv")}
            >
              <Download className="h-4 w-4" /> CSV
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#166534]" />
              <span>Preferences & Security</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2">
              <Button
                variant={locale === "en" ? "primary" : "outline"}
                size="sm"
                onClick={() => setLocale("en")}
              >
                English
              </Button>
              <Button
                variant={locale === "ta" ? "primary" : "outline"}
                size="sm"
                onClick={() => setLocale("ta")}
              >
                தமிழ்
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-soft)]">
              <Link href="/member/change-password">
                <Button variant="outline" size="sm">
                  <KeyRound className="h-3.5 w-3.5" /> {t("nav.changePassword")}
                </Button>
              </Link>
              <Button variant="danger" size="sm" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" /> {t("nav.logout")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </MemberShell>
  );
}
