"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "@/lib/toast";
import { MemberShell } from "@/components/layouts/MemberShell";
import { Button, Card, CardContent, Input, Label } from "@/components/ui/primitives";
import { changePasswordSchema } from "@/lib/validators/schemas";
import { authService } from "@/services/auth.service";
import { getErrorMessage } from "@/services/api-client";
import { useAuth } from "@/providers/auth-provider";
import { useAppPreferences } from "@/i18n/I18nContext";
import type { z } from "zod";

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export default function MemberChangePasswordPage() {
  const { t } = useAppPreferences();
  const { logout } = useAuth();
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
      toast.success(t("memberPages.password.updatedSignIn"));
      await logout();
    } catch (err) {
      toast.error(
        getErrorMessage(
          err,
          t("memberPages.password.memberFallbackError"),
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MemberShell title={t("nav.changePassword")}>
      <div className="max-w-md space-y-4">
        <Card>
          <CardContent>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              {t("memberPages.password.memberIntro")}
            </p>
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
                  {t("memberPages.password.new")}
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
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? t("memberPages.password.updating") : t("memberPages.password.saveNew")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </MemberShell>
  );
}
