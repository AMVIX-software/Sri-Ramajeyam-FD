"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { toast } from "@/lib/toast";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Button, Card, CardContent, Input, Label } from "@/components/ui/primitives";
import { AuthGate, useAuth } from "@/providers/auth-provider";
import { authService } from "@/services/auth.service";
import { getErrorMessage } from "@/services/api-client";
import { changePasswordSchema } from "@/lib/validators/schemas";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { z } from "zod";

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const router = useRouter();
  const { t } = useAppPreferences();
  const { user, logout } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const tv = (msg?: string) => {
    const map: Record<string, string> = {
      "Current password is required": "currentRequired",
      "New password must be at least 12 characters": "min12",
      "New password cannot exceed 72 characters": "max72",
      "Must include at least one uppercase letter": "upper",
      "Must include at least one number": "number",
      "Please confirm your new password": "confirmRequired",
      "Passwords do not match": "mismatch",
    };
    return msg && map[msg] ? t(`memberPages.password.v.${map[msg]}`) : msg;
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setSubmitting(true);
    try {
      await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(t("memberPages.password.authUpdated"));
      await logout();
      router.replace("/login");
    } catch (err) {
      toast.error(getErrorMessage(err, t("memberPages.password.authFallbackError")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthGate>
      <PublicShell>
        <div className="mx-auto max-w-md px-4 py-12">
          <Card>
            <CardContent className="space-y-5">
              <div className="text-center space-y-1.5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#D97706]">
                  <KeyRound className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold">{t("memberPages.password.authHeading")}</h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t("memberPages.password.authIntro", { name: user?.name ?? "" })}
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="currentPassword" required>
                    {t("memberPages.password.current")}
                  </Label>
                  <Input id="currentPassword" type="password" {...register("currentPassword")} />
                  {errors.currentPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">{tv(errors.currentPassword.message)}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="newPassword" required>
                    {t("memberPages.password.authNewLabel")}
                  </Label>
                  <Input id="newPassword" type="password" {...register("newPassword")} />
                  {errors.newPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">{tv(errors.newPassword.message)}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="confirmPassword" required>
                    {t("memberPages.password.confirm")}
                  </Label>
                  <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">{tv(errors.confirmPassword.message)}</p>
                  )}
                </div>
                <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                  {submitting ? t("memberPages.password.updating") : t("memberPages.password.authUpdate")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </PublicShell>
    </AuthGate>
  );
}
