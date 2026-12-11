"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Lock, Phone, ShieldCheck, Info } from "lucide-react";
import { toast } from "sonner";
import { PublicShell } from "@/components/layouts/PublicShell";
import { Button, Card, CardContent, Input, Label } from "@/components/ui/primitives";
import { loginSchema, otpRequestSchema, verifyOtpSchema } from "@/lib/validators/schemas";
import { normalizeIndianPhoneToE164 } from "@/lib/format";
import { getErrorMessage } from "@/services/api-client";
import { useAuth } from "@/providers/auth-provider";
import { useAppPreferences } from "@/i18n/I18nContext";
import { cn } from "@/lib/utils";
import type { z } from "zod";

type AdminLoginValues = z.infer<typeof loginSchema>;
type MemberOtpRequestValues = z.infer<typeof otpRequestSchema>;
type MemberOtpVerifyValues = z.infer<typeof verifyOtpSchema>;

function isSafeInternalPath(path: string | null): path is string {
  if (!path) return false;
  return path.startsWith("/") && !path.startsWith("//");
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useAppPreferences();
  const { status, user, loginWithPassword, requestOtp, verifyOtp } = useAuth();

  const [mode, setMode] = useState<"ADMIN" | "MEMBER_OTP">("ADMIN");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [otpRequested, setOtpRequested] = useState(false);
  const [otpPhone, setOtpPhone] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const expiredParam = searchParams.get("expired") === "1";
  const nextPath = searchParams.get("next");

  useEffect(() => {
    if (status === "authenticated" && user) {
      if (isSafeInternalPath(nextPath)) {
        if (user.role === "ADMIN" && nextPath.startsWith("/admin")) {
          router.replace(nextPath);
          return;
        }
        if (user.role === "MEMBER" && nextPath.startsWith("/member")) {
          router.replace(nextPath);
          return;
        }
      }
      router.replace(user.role === "MEMBER" ? "/member/dashboard" : "/admin/dashboard");
    }
  }, [status, user, router, nextPath]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const adminForm = useForm<AdminLoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { mobile: "", password: "" },
  });

  const otpReqForm = useForm<MemberOtpRequestValues>({
    resolver: zodResolver(otpRequestSchema),
    defaultValues: { mobile: "" },
  });

  const otpVerifyForm = useForm<MemberOtpVerifyValues>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { mobile: "", otp: "" },
  });

  const onAdminSubmit = async (values: AdminLoginValues) => {
    setFormError(null);
    const e164 = normalizeIndianPhoneToE164(values.mobile);
    if (!e164) {
      setFormError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setSubmitting(true);
    try {
      const signedUser = await loginWithPassword(e164, values.password);
      toast.success(`Signed in as ${signedUser.name}`);
      router.replace(signedUser.role === "MEMBER" ? "/member/dashboard" : "/admin/dashboard");
    } catch (err) {
      const msg = getErrorMessage(err, "Unable to sign in. Verify your credentials.");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onRequestOtpSubmit = async (values: MemberOtpRequestValues) => {
    setFormError(null);
    const e164 = normalizeIndianPhoneToE164(values.mobile);
    if (!e164) {
      setFormError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestOtp(e164);
      setOtpPhone(e164);
      otpVerifyForm.setValue("mobile", e164);
      otpVerifyForm.setValue("otp", "");
      setOtpRequested(true);
      setResendCooldown(res.resendAfter || 60);
      toast.success("If the member account is active, a development OTP has been issued.");
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to request OTP.");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onVerifyOtpSubmit = async (values: MemberOtpVerifyValues) => {
    setFormError(null);
    const e164 = normalizeIndianPhoneToE164(values.mobile || otpPhone);
    if (!e164) {
      setFormError("Enter a valid mobile number.");
      return;
    }
    setSubmitting(true);
    try {
      const signedUser = await verifyOtp(e164, values.otp.trim());
      toast.success(`Signed in as ${signedUser.name}`);
      router.replace(signedUser.role === "MEMBER" ? "/member/dashboard" : "/admin/dashboard");
    } catch (err) {
      const msg = getErrorMessage(err, "Invalid or expired OTP.");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-md px-4 py-12">
        <Card>
          <CardContent className="space-y-6">
            <div className="text-center space-y-1.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534]">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-bold text-[var(--text-primary)]">{t("public.signIn")}</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {locale === "ta"
                  ? "பதிவு செய்யப்பட்ட கைபேசி எண் மூலம் உள்நுழையவும்"
                  : "Sign in with your authorized Sri Ramajeyam account"}
              </p>
            </div>

            {expiredParam && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                Your session expired or was signed out. Please authenticate again.
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800 px-3 py-2 text-xs text-[#DC2626]"
              >
                {formError}
              </div>
            )}

            {/* Auth Method Switcher */}
            <div className="grid grid-cols-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode("ADMIN");
                  setFormError(null);
                }}
                className={cn(
                  "rounded-lg py-2 transition-colors cursor-pointer",
                  mode === "ADMIN"
                    ? "bg-[#166534] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                )}
              >
                {locale === "ta" ? "கடவுச்சொல் உள்நுழைவு" : "Password Login"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("MEMBER_OTP");
                  setFormError(null);
                }}
                className={cn(
                  "rounded-lg py-2 transition-colors cursor-pointer",
                  mode === "MEMBER_OTP"
                    ? "bg-[#166534] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                )}
              >
                {locale === "ta" ? "உறுப்பினர் OTP" : "Member OTP"}
              </button>
            </div>

            {mode === "ADMIN" ? (
              <form onSubmit={adminForm.handleSubmit(onAdminSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="mobile" required>
                    {locale === "ta" ? "கைபேசி எண்" : "Mobile Number"}
                  </Label>
                  <div className="relative">
                    <Phone className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="mobile"
                      type="tel"
                      inputMode="tel"
                      placeholder="9876543210 or +919876543210"
                      className="pl-9 tabular-nums"
                      {...adminForm.register("mobile")}
                    />
                  </div>
                  {adminForm.formState.errors.mobile && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {adminForm.formState.errors.mobile.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="password" required>
                    {locale === "ta" ? "கடவுச்சொல்" : "Password"}
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••••••"
                      className="pr-10"
                      {...adminForm.register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {adminForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {adminForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                  {submitting ? t("common.loading") : t("public.signIn")}
                </Button>
              </form>
            ) : !otpRequested ? (
              <form onSubmit={otpReqForm.handleSubmit(onRequestOtpSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="otp-mobile" required>
                    {locale === "ta" ? "உறுப்பினர் கைபேசி எண்" : "Registered Member Mobile"}
                  </Label>
                  <div className="relative">
                    <Phone className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="otp-mobile"
                      type="tel"
                      inputMode="tel"
                      placeholder="9876543210"
                      className="pl-9 tabular-nums"
                      {...otpReqForm.register("mobile")}
                    />
                  </div>
                  {otpReqForm.formState.errors.mobile && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {otpReqForm.formState.errors.mobile.message}
                    </p>
                  )}
                </div>

                {process.env.NODE_ENV !== "production" && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <Info className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Development OTP Mode: WhatsApp delivery is disabled. OTP codes are issued via the backend mock OTP provider for authorized members with login access enabled.
                    </span>
                  </div>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                  {submitting ? t("common.loading") : "Request 6-Digit OTP"}
                </Button>
              </form>
            ) : (
              <form onSubmit={otpVerifyForm.handleSubmit(onVerifyOtpSubmit)} className="space-y-4">
                <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs flex items-center justify-between">
                  <span>
                    Mobile: <strong className="font-mono">{otpPhone}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpRequested(false);
                      setFormError(null);
                    }}
                    className="text-[#166534] font-medium hover:underline cursor-pointer"
                  >
                    Change number
                  </button>
                </div>

                <div>
                  <Label htmlFor="otp-code" required>
                    6-Digit OTP
                  </Label>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      className="pl-9 font-mono tracking-widest"
                      {...otpVerifyForm.register("otp")}
                    />
                  </div>
                  {otpVerifyForm.formState.errors.otp && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {otpVerifyForm.formState.errors.otp.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                  {submitting ? t("common.loading") : "Verify OTP & Sign In"}
                </Button>

                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>Check backend dev console logs for OTP</span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => void onRequestOtpSubmit({ mobile: otpPhone })}
                    className="font-medium text-[#166534] disabled:opacity-50 hover:underline cursor-pointer"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] border-t border-[var(--border-soft)] pt-3">
              <ShieldCheck className="h-4 w-4 text-[#166534] shrink-0 mt-0.5" />
              <span>
                Invitation-only access. Sessions use short-lived memory tokens and HttpOnly refresh cookies. Public registration and live WhatsApp delivery are disabled.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-[var(--text-secondary)]">
          Loading sign-in portal...
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
