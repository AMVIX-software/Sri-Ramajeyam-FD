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
import type { z } from "zod";

type MemberFormValues = z.input<typeof memberFormSchema>;

export default function AddMemberPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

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
      if (!phone) throw new Error("Invalid member mobile number");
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
      toast.success(`Member ${created.memberCode} (${created.name}) created successfully.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      router.push(`/admin/members/${created.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, "Failed to create member.")),
  });

  return (
    <AdminShell
      title="Add Member"
      breadcrumbs={[
        { label: "Dashboard", href: "/admin/dashboard" },
        { label: "Members", href: "/admin/members" },
        { label: "Add Member" },
      ]}
    >
      <div className="max-w-2xl">
        <Card>
          <CardContent>
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200">
              Privacy Note: Do not enter Aadhaar, PAN, or government identity numbers. Financial membership and portal login access remain cleanly separated.
            </div>
            <form
              onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name" required>
                    Full Name
                  </Label>
                  <Input id="name" placeholder="e.g. Balasubramanian R" {...register("name")} />
                  {errors.name && <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>}
                </div>
                <div>
                  <Label htmlFor="phoneNumber" required>
                    Mobile Number (10 digits)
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
                  <Label htmlFor="email">Email Address (Optional)</Label>
                  <Input id="email" type="email" {...register("email")} />
                  {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
                </div>
                <div>
                  <Label htmlFor="joinedAt" required>
                    Joining Date
                  </Label>
                  <Input id="joinedAt" type="date" {...register("joinedAt")} />
                  {errors.joinedAt && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.joinedAt.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="address">Address (Optional)</Label>
                <Input id="address" {...register("address")} />
                {errors.address && (
                  <p className="mt-1 text-xs text-[#DC2626]">{errors.address.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3 pt-2 border-t border-[var(--border-soft)]">
                <div>
                  <Label htmlFor="nomineeName">Nominee Name (Optional)</Label>
                  <Input id="nomineeName" {...register("nomineeName")} />
                </div>
                <div>
                  <Label htmlFor="nomineeRelationship">Relationship (Optional)</Label>
                  <Input id="nomineeRelationship" placeholder="Spouse / Son / Daughter" {...register("nomineeRelationship")} />
                </div>
                <div>
                  <Label htmlFor="nomineePhoneNumber">Nominee Mobile (Optional)</Label>
                  <Input id="nomineePhoneNumber" inputMode="tel" {...register("nomineePhoneNumber")} />
                  {errors.nomineePhoneNumber && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {errors.nomineePhoneNumber.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="notes">Notes (Optional)</Label>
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
                  <span>Enable member portal login access for this member</span>
                </label>

                {enableLogin && (
                  <div>
                    <Label htmlFor="password">Optional Password (12–72 chars, leave blank for OTP login)</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Optional password (otherwise member uses OTP)"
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
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Creating..." : "Create Member"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
