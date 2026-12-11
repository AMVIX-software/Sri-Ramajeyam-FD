"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Button, Card, CardContent, Input, Label } from "@/components/ui/primitives";
import { AuthGate, useAuth } from "@/providers/auth-provider";
import { authService } from "@/services/auth.service";
import { getErrorMessage } from "@/services/api-client";
import { changePasswordSchema } from "@/lib/validators/schemas";
import type { z } from "zod";

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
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
      toast.success("Password updated and active sessions revoked. Please sign in again.");
      await logout();
      router.replace("/login");
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to change password."));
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
                <h1 className="text-xl font-bold">Change Account Password</h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Signed in as <strong>{user?.name}</strong>. Updating your password revokes all active sessions and requires signing in again.
                </p>
              </div>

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
                    New Password (12–72 chars, uppercase + number)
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
                <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                  {submitting ? "Updating..." : "Update Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </PublicShell>
    </AuthGate>
  );
}
