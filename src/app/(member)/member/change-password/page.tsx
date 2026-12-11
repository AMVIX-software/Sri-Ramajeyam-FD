"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
      toast.success("Password updated. Please sign in with your new password.");
      await logout();
    } catch (err) {
      toast.error(
        getErrorMessage(
          err,
          "Unable to change password (OTP-only accounts must ask admin to enable password login).",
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
              Password-enabled accounts can update their password here (12–72 characters, including at least one uppercase letter and one number). Updating revokes all active sessions.
            </p>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="currentPassword" required>
                  Current Password
                </Label>
                <Input id="currentPassword" type="password" {...register("currentPassword")} />
                {errors.currentPassword && (
                  <p className="mt-1 text-xs text-[#DC2626]">{errors.currentPassword.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="newPassword" required>
                  New Password
                </Label>
                <Input id="newPassword" type="password" {...register("newPassword")} />
                {errors.newPassword && (
                  <p className="mt-1 text-xs text-[#DC2626]">{errors.newPassword.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="confirmPassword" required>
                  Confirm New Password
                </Label>
                <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#DC2626]">{errors.confirmPassword.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Updating..." : "Save New Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </MemberShell>
  );
}
