"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SlidersHorizontal, UserCog } from "lucide-react";
import { toast } from "@/lib/toast";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select } from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { getErrorMessage } from "@/services/api-client";
import { settingsService, type UserPreferences } from "@/services/settings.service";
import type { Locale } from "@/types/domain";

/** Language + in-app notification preferences for the signed-in user (admin or member). */
export function PreferencesCard() {
  const { t, setLocale } = useAppPreferences();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.settings.preferences,
    queryFn: () => settingsService.getPreferences(),
  });

  const mutation = useMutation({
    mutationFn: (
      payload: Partial<Pick<UserPreferences, "language" | "notifyAnnouncements" | "notifyPaymentReminders">>
    ) => settingsService.updatePreferences(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.preferences, data);
      if (data.language) setLocale(data.language);
      toast.success(t("settings.preferencesSaved"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#166534]" />
          <span>{t("settings.preferencesTitle")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {query.isLoading ? (
          <LoadingState rows={2} />
        ) : query.isError ? (
          <ErrorState title={t("common.unableToLoad")} error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <>
            <div className="max-w-xs">
              <Label htmlFor="pref-language">{t("settings.language")}</Label>
              <Select
                id="pref-language"
                value={query.data?.language ?? ""}
                disabled={mutation.isPending}
                onChange={(e) => {
                  const value = e.target.value as Locale;
                  if (value === "en" || value === "ta") mutation.mutate({ language: value });
                }}
              >
                <option value="" disabled>
                  —
                </option>
                <option value="en">{t("common.english")}</option>
                <option value="ta">{t("common.tamil")}</option>
              </Select>
            </div>
            {(
              [
                ["notifyAnnouncements", "settings.notifyAnnouncements"],
                ["notifyPaymentReminders", "settings.notifyPaymentReminders"],
              ] as const
            ).map(([field, labelKey]) => (
              <label key={field} className="flex items-center gap-2.5 text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#166534]"
                  checked={query.data?.[field] ?? true}
                  disabled={mutation.isPending}
                  onChange={(e) => mutation.mutate({ [field]: e.target.checked })}
                />
                {t(labelKey)}
              </label>
            ))}
            <p className="text-[var(--text-secondary)]">{t("settings.financialAlwaysOn")}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Self-service profile (email for everyone; name for admins only). Phone/role are read-only. */
export function AccountProfileCard() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.settings.profile,
    queryFn: () => settingsService.getProfile(),
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (query.data) {
      setName(query.data.name);
      setEmail(query.data.email ?? "");
    }
  }, [query.data]);

  const isAdmin = query.data?.role === "ADMIN";
  const mutation = useMutation({
    mutationFn: () =>
      settingsService.updateProfile({
        ...(isAdmin ? { name: name.trim() } : {}),
        email: email.trim() === "" ? null : email.trim(),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.profile, data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      toast.success(t("settings.profileSaved"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCog className="h-4 w-4 text-[#166534]" />
          <span>{t("settings.accountTitle")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs">
        {query.isLoading ? (
          <LoadingState rows={3} />
        ) : query.isError ? (
          <ErrorState title={t("common.unableToLoad")} error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <div>
              <Label htmlFor="acc-name">{t("settings.name")}</Label>
              <Input
                id="acc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                readOnly={!isAdmin}
                minLength={2}
                maxLength={100}
                required
              />
              {!isAdmin && (
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{t("settings.nameAdminOnly")}</p>
              )}
            </div>
            <div>
              <Label htmlFor="acc-email">{t("settings.email")}</Label>
              <Input
                id="acc-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                placeholder={t("common.optional")}
              />
            </div>
            <div>
              <Label>{t("settings.phone")}</Label>
              <Input value={query.data?.phoneNumber ?? ""} readOnly />
            </div>
            <div>
              <Label>{t("settings.role")}</Label>
              <Input value={query.data?.role ?? ""} readOnly />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" size="sm" disabled={mutation.isPending}>
                {mutation.isPending ? t("common.saving") : t("settings.saveProfile")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
