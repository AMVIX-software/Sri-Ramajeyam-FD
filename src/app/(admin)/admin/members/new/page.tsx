"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AdminShell } from "@/components/layouts/AdminShell";
import { Button, Card, CardContent, Input, Label, Textarea } from "@/components/ui/primitives";
import { memberFormSchema } from "@/lib/validators/schemas";
import { membersService } from "@/services/members.service";
import { getErrorMessage } from "@/services/api-client";
import { getTodayIstDate, normalizeIndianPhoneToE164 } from "@/lib/format";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { z } from "zod";

type MemberFormValues = z.input<typeof memberFormSchema>;

export default function AddMemberPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useAppPreferences();

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      joinedAt: getTodayIstDate(),
      enableLogin: false,
    },
  });

  const enableLogin = watch("enableLogin");

  const createMutation = useMutation({
    mutationFn: (values: MemberFormValues) => {
      const phone = normalizeIndianPhoneToE164(values.phoneNumber);
      if (!phone) throw new Error(t("adminCore.members.form.invalidMobile"));
      const nomineePhone = values.nomineePhoneNumber
        ? normalizeIndianPhoneToE164(values.nomineePhoneNumber) ?? undefined
        : undefined;
      return membersService.create({
        name: values.name.trim(),
        phoneNumber: phone,
        email: values.email?.trim() || undefined,
        address: values.address?.trim() || undefined,
        nomineeName: values.nomineeName?.trim() || undefined,
        nomineeRelationship: values.nomineeRelationship?.trim() || undefined,
        nomineePhoneNumber: nomineePhone,
        joinedAt: values.joinedAt,
        notes: values.notes?.trim() || undefined,
        enableLogin: Boolean(values.enableLogin),
        password: values.enableLogin && values.password ? values.password : undefined,
      });
    },
    onSuccess: (created) => {
      toast.success(t("adminCore.members.form.created", { code: created.memberCode, name: created.name }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      router.push(`/admin/members/${created.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, t("adminCore.members.form.createFailed"))),
  });

  return (
    <AdminShell
      title={t("pages.addMember")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.members"), href: "/admin/members" },
        { label: t("pages.addMember") },
      ]}
    >
      <div className="max-w-2xl">
        <Card>
          <CardContent>
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200">
              {t("adminCore.members.form.privacy")}
            </div>
            <form
              onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name" required>
                    {t("pages.fullName")}
                  </Label>
                  <Input id="name" placeholder="e.g. Balasubramanian R" {...register("name")} />
                  {errors.name && <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>}
                </div>
                <div>
                  <Label htmlFor="phoneNumber" required>
                    {t("adminCore.members.form.mobile10")}
                  </Label>
                  <Input
                    id="phoneNumber"
                    inputMode="tel"
                    placeholder="9876543210"
                    {...register("phoneNumber")}
                  />
                  {errors.phoneNumber && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.phoneNumber.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="email">{t("adminCore.members.form.emailOptional")}</Label>
                  <Input id="email" type="email" {...register("email")} />
                  {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
                </div>
                <div>
                  <Label htmlFor="joinedAt" required>
                    {t("pages.joiningDate")}
                  </Label>
                  <Input id="joinedAt" type="date" {...register("joinedAt")} />
                  {errors.joinedAt && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.joinedAt.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="address">{t("adminCore.members.form.addressOptional")}</Label>
                <Input id="address" {...register("address")} />
                {errors.address && (
                  <p className="mt-1 text-xs text-[#DC2626]">{errors.address.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3 pt-2 border-t border-[var(--border-soft)]">
                <div>
                  <Label htmlFor="nomineeName">{t("adminCore.members.form.nomineeNameOptional")}</Label>
                  <Input id="nomineeName" {...register("nomineeName")} />
                </div>
                <div>
                  <Label htmlFor="nomineeRelationship">{t("adminCore.members.form.relationshipOptional")}</Label>
                  <Input id="nomineeRelationship" placeholder={t("adminCore.members.form.relationshipPlaceholder")} {...register("nomineeRelationship")} />
                </div>
                <div>
                  <Label htmlFor="nomineePhoneNumber">{t("adminCore.members.form.nomineeMobileOptional")}</Label>
                  <Input id="nomineePhoneNumber" inputMode="tel" {...register("nomineePhoneNumber")} />
                  {errors.nomineePhoneNumber && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {errors.nomineePhoneNumber.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="notes">{t("adminCore.members.form.notesOptional")}</Label>
                <Textarea id="notes" {...register("notes")} />
                {errors.notes && <p className="mt-1 text-xs text-[#DC2626]">{errors.notes.message}</p>}
              </div>

              <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#166534]"
                    {...register("enableLogin")}
                  />
                  <span>{t("adminCore.members.form.enableLogin")}</span>
                </label>

                {enableLogin && (
                  <div>
                    <Label htmlFor="password">{t("adminCore.members.form.passwordLabel")}</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder={t("adminCore.members.form.passwordPlaceholder")}
                      {...register("password")}
                    />
                    {errors.password && (
                      <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => router.back()}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? t("adminCore.members.form.creating") : t("adminCore.members.form.submit")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
