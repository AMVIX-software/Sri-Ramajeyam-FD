"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Calculator } from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from "@/components/ui/primitives";
import { createRegularGroupSchema } from "@/lib/validators/schemas";
import { groupsService } from "@/services/groups.service";
import { getErrorMessage } from "@/services/api-client";
import { queryKeys } from "@/hooks/queries/query-keys";
import { formatDateDDMMYYYY, formatPaiseToINR, rupeesToPaise } from "@/lib/format";
import type { SchedulePreviewView } from "@/types/backend";
import type { z } from "zod";

type CreateRegularGroupValues = z.infer<typeof createRegularGroupSchema>;

export default function CreateGroupPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [preview, setPreview] = useState<SchedulePreviewView | null>(null);

  const {
    register,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateRegularGroupValues>({
    resolver: zodResolver(createRegularGroupSchema),
    defaultValues: {
      groupCode: "",
      name: "",
      description: "",
      startMonth: "2026-12",
      durationMonths: 25,
      initialPayoutRupees: 50000,
      baseContributionRupees: 2100,
      monthlyInterestRupees: 300,
      dueDay: 5,
    },
  });

  const previewMutation = useMutation({
    mutationFn: () => {
      const v = getValues();
      const initialPayoutPaise = rupeesToPaise(v.initialPayoutRupees);
      const baseContributionPaise = rupeesToPaise(v.baseContributionRupees);
      const monthlyInterestPaise = rupeesToPaise(v.monthlyInterestRupees);
      if (
        initialPayoutPaise === null ||
        baseContributionPaise === null ||
        monthlyInterestPaise === null
      ) {
        throw new Error("Enter valid positive rupee values.");
      }
      return groupsService.previewSchedule({
        initialPayoutPaise,
        baseContributionPaise,
        monthlyInterestPaise,
        durationMonths: Number(v.durationMonths),
        startMonth: v.startMonth,
        dueDay: Number(v.dueDay),
      });
    },
    onSuccess: (data) => {
      setPreview(data);
      toast.success("Backend payout schedule preview generated.");
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createMutation = useMutation({
    mutationFn: (v: CreateRegularGroupValues) => {
      const initialPayoutPaise = rupeesToPaise(v.initialPayoutRupees);
      const baseContributionPaise = rupeesToPaise(v.baseContributionRupees);
      const monthlyInterestPaise = rupeesToPaise(v.monthlyInterestRupees);
      if (
        initialPayoutPaise === null ||
        baseContributionPaise === null ||
        monthlyInterestPaise === null
      ) {
        throw new Error("Enter valid rupee values.");
      }
      return groupsService.create({
        groupCode: v.groupCode?.trim() || undefined,
        name: v.name.trim(),
        description: v.description?.trim() || undefined,
        type: "FIXED_CHIT",
        initialPayoutPaise,
        baseContributionPaise,
        monthlyInterestPaise,
        durationMonths: Number(v.durationMonths),
        startMonth: v.startMonth,
        dueDay: Number(v.dueDay),
      });
    },
    onSuccess: (created) => {
      toast.success(`Group ${created.groupCode} created in DRAFT status.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      router.push(`/admin/groups/${created.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <AdminShell
      title="Create Regular Chit Group"
      breadcrumbs={[
        { label: "Dashboard", href: "/admin/dashboard" },
        { label: "Groups", href: "/admin/groups" },
        { label: "Create Group" },
      ]}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Duration defines the chit term only — Regular Chit groups support unlimited member enrollments and multiple slots per member. Looking to create a Fund Chit (Amavasai / Pournami / Monthly) group?
          </span>
          <Link href="/admin/savings" className="font-semibold underline">
            Open Fund Chit Creation →
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle>Regular Chit Configuration (DRAFT)</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="groupCode">Group Code (Optional, auto-generated if empty)</Label>
                      <Input id="groupCode" placeholder="e.g. SRJ-CHIT-25M" {...register("groupCode")} />
                      {errors.groupCode && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.groupCode.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="name" required>
                        Group Name
                      </Label>
                      <Input
                        id="name"
                        placeholder="e.g. Sri Ramajeyam Regular Chit"
                        {...register("name")}
                      />
                      {errors.name && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="initialPayoutRupees" required>
                        Initial Payout (₹)
                      </Label>
                      <Input
                        id="initialPayoutRupees"
                        type="number"
                        step="1"
                        {...register("initialPayoutRupees")}
                      />
                      {errors.initialPayoutRupees && (
                        <p className="mt-1 text-xs text-[#DC2626]">
                          {errors.initialPayoutRupees.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="baseContributionRupees" required>
                        Base Contribution (₹)
                      </Label>
                      <Input
                        id="baseContributionRupees"
                        type="number"
                        step="1"
                        {...register("baseContributionRupees")}
                      />
                      {errors.baseContributionRupees && (
                        <p className="mt-1 text-xs text-[#DC2626]">
                          {errors.baseContributionRupees.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="monthlyInterestRupees" required>
                        Monthly Increment / Interest (₹)
                      </Label>
                      <Input
                        id="monthlyInterestRupees"
                        type="number"
                        step="1"
                        {...register("monthlyInterestRupees")}
                      />
                      {errors.monthlyInterestRupees && (
                        <p className="mt-1 text-xs text-[#DC2626]">
                          {errors.monthlyInterestRupees.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="durationMonths" required>
                        Duration (Months)
                      </Label>
                      <Input id="durationMonths" type="number" {...register("durationMonths")} />
                      {errors.durationMonths && (
                        <p className="mt-1 text-xs text-[#DC2626]">
                          {errors.durationMonths.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="startMonth" required>
                        Start Month (YYYY-MM)
                      </Label>
                      <Input id="startMonth" placeholder="2026-12" {...register("startMonth")} />
                      {errors.startMonth && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.startMonth.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="dueDay" required>
                        Due Day (1–28)
                      </Label>
                      <Input id="dueDay" type="number" min={1} max={28} {...register("dueDay")} />
                      {errors.dueDay && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.dueDay.message}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="description">Description / Notes</Label>
                    <Textarea id="description" {...register("description")} />
                  </div>

                  <div className="flex flex-wrap justify-between gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={previewMutation.isPending}
                      onClick={() => previewMutation.mutate()}
                    >
                      <Calculator className="h-4 w-4" />
                      {previewMutation.isPending ? "Calculating..." : "Preview Backend Schedule"}
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? "Creating..." : "Create Draft Group"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#166534]" />
                  <span>Authoritative Schedule Preview</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!preview ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Click <strong>Preview Backend Schedule</strong> to validate payout amounts and contribution rules directly on the backend calculation engine before saving.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs">
                      <div>
                        <span className="text-[var(--text-secondary)] block">Before/During Payout</span>
                        <span className="font-bold text-[#166534] tabular-nums">
                          {formatPaiseToINR(preview.baseContributionPaise)}/mo
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">After Actual Payout</span>
                        <span className="font-bold text-[#D97706] tabular-nums">
                          {formatPaiseToINR(preview.postPayoutContributionPaise)}/mo
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">First → Final Payout</span>
                        <span className="font-bold tabular-nums">
                          {formatPaiseToINR(preview.firstMonthPayoutPaise)} →{" "}
                          {formatPaiseToINR(preview.finalMonthPayoutPaise)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">End Month</span>
                        <span className="font-bold tabular-nums">{preview.endMonth}</span>
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-soft)]">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-[var(--border-soft)]">
                          <tr>
                            <th className="px-3 py-2">Month</th>
                            <th className="px-3 py-2">Due Date</th>
                            <th className="px-3 py-2 text-right">Applicable Payout</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-soft)]">
                          {preview.schedule.map((row) => (
                            <tr key={row.monthNumber}>
                              <td className="px-3 py-1.5 font-medium">
                                M{row.monthNumber} ({row.monthLabel})
                              </td>
                              <td className="px-3 py-1.5 tabular-nums">
                                {formatDateDDMMYYYY(row.dueDate)}
                              </td>
                              <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-[#166534]">
                                {formatPaiseToINR(row.payoutAmountPaise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
