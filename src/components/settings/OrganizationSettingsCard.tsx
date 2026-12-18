"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { ErrorState, LoadingState } from "@/components/common/CommonUi";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateTimeIST } from "@/lib/format";
import { getErrorMessage } from "@/services/api-client";
import { settingsService, type OrganizationSettingsUpdate } from "@/services/settings.service";

type FormState = Required<{
  [K in keyof OrganizationSettingsUpdate]: string;
}>;

const EMPTY: FormState = {
  organizationNameEn: "",
  organizationNameTa: "",
  contactNumber: "",
  email: "",
  address: "",
  defaultLanguage: "en",
  receiptHeader: "",
  receiptFooter: "",
};

export function OrganizationSettingsCard() {
  const { t } = useAppPreferences();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.settings.organization,
    queryFn: () => settingsService.getOrganization(),
  });
  const [form, setForm] = useState<FormState>(EMPTY);

  useEffect(() => {
    if (!query.data) return;
    const d = query.data;
    setForm({
      organizationNameEn: d.organizationNameEn,
      organizationNameTa: d.organizationNameTa,
      contactNumber: d.contactNumber ?? "",
      email: d.email ?? "",
      address: d.address ?? "",
      defaultLanguage: d.defaultLanguage,
      receiptHeader: d.receiptHeader ?? "",
      receiptFooter: d.receiptFooter ?? "",
    });
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () => {
      const nullable = (v: string) => (v.trim() === "" ? null : v.trim());
      return settingsService.updateOrganization({
        organizationNameEn: form.organizationNameEn.trim(),
        organizationNameTa: form.organizationNameTa.trim(),
        contactNumber: nullable(form.contactNumber),
        email: nullable(form.email),
        address: nullable(form.address),
        defaultLanguage: form.defaultLanguage === "ta" ? "ta" : "en",
        receiptHeader: nullable(form.receiptHeader),
        receiptFooter: nullable(form.receiptFooter),
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.settings.organization, data);
      toast.success(t("settings.organizationSaved"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const field = (key: keyof FormState) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value })),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#166534]" />
          <span>{t("settings.organizationTitle")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <p className="text-[var(--text-secondary)]">{t("settings.organizationDescription")}</p>
        {query.isLoading ? (
          <LoadingState rows={4} />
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
              <Label htmlFor="org-name-en" required>{t("settings.nameEn")}</Label>
              <Input id="org-name-en" {...field("organizationNameEn")} minLength={2} maxLength={150} required />
            </div>
            <div>
              <Label htmlFor="org-name-ta" required>{t("settings.nameTa")}</Label>
              <Input id="org-name-ta" lang="ta" {...field("organizationNameTa")} minLength={2} maxLength={150} required />
            </div>
            <div>
              <Label htmlFor="org-contact">{t("settings.contactNumber")}</Label>
              <Input id="org-contact" type="tel" {...field("contactNumber")} maxLength={20} />
            </div>
            <div>
              <Label htmlFor="org-email">{t("settings.email")}</Label>
              <Input id="org-email" type="email" {...field("email")} maxLength={254} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="org-address">{t("settings.address")}</Label>
              <Textarea id="org-address" rows={2} {...field("address")} maxLength={500} />
            </div>
            <div>
              <Label htmlFor="org-lang">{t("settings.defaultLanguage")}</Label>
              <Select id="org-lang" {...field("defaultLanguage")}>
                <option value="en">{t("common.english")}</option>
                <option value="ta">{t("common.tamil")}</option>
              </Select>
            </div>
            <div>
              <Label>{t("settings.logo")}</Label>
              <p className="pt-2 text-[var(--text-secondary)]">
                {query.data?.logoConfigured ? t("settings.logoConfigured") : t("settings.logoNotConfigured")}
              </p>
            </div>
            <div>
              <Label htmlFor="org-rh">{t("settings.receiptHeader")}</Label>
              <Input id="org-rh" {...field("receiptHeader")} maxLength={200} />
            </div>
            <div>
              <Label htmlFor="org-rf">{t("settings.receiptFooter")}</Label>
              <Input id="org-rf" {...field("receiptFooter")} maxLength={300} />
            </div>
            <div>
              <Label>{t("settings.timezone")}</Label>
              <Input value={query.data?.timezone ?? "Asia/Kolkata"} readOnly />
            </div>
            <div>
              <Label>{t("settings.currency")}</Label>
              <Input value={query.data?.currency ?? "INR"} readOnly />
            </div>
            <div className="sm:col-span-2 space-y-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-[var(--text-secondary)]">
              <p>{t("settings.fixedNote")}</p>
              <p>{t("settings.financialNote")}</p>
              {query.data?.updatedAt && (
                <p>{t("common.updatedAt", { date: formatDateTimeIST(query.data.updatedAt) })}</p>
              )}
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" size="sm" disabled={mutation.isPending}>
                {mutation.isPending ? t("common.saving") : t("settings.saveOrganization")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
