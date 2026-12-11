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
import { useAppPreferences } from "@/i18n/I18nContext";
import { formatDateDDMMYYYY, formatPaiseToINR, rupeesToPaise } from "@/lib/format";
import type { SchedulePreviewView } from "@/types/backend";
import type { z } from "zod";

type CreateRegularGroupValues = z.infer<typeof createRegularGroupSchema>;

export default function CreateGroupPage() {
  const { t } = useAppPreferences();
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
        throw new Error(t("adminOps.groupNew.errPositiveRupee"));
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
      toast.success(t("adminOps.groupNew.previewGenerated"));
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
        throw new Error(t("adminOps.groupNew.errRupee"));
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
      toast.success(t("adminOps.groupNew.created", { code: created.groupCode }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
      router.push(`/admin/groups/${created.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <AdminShell
      title={t("adminOps.groupNew.title")}
      breadcrumbs={[
        { label: t("nav.dashboard"), href: "/admin/dashboard" },
        { label: t("nav.groups"), href: "/admin/groups" },
        { label: t("adminOps.groupNew.breadcrumb") },
      ]}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            {t("adminOps.groupNew.infoBanner")}
          </span>
          <Link href="/admin/savings" className="font-semibold underline">
            {t("adminOps.groupNew.openFundCreation")}
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle>{t("adminOps.groupNew.configTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="groupCode">{t("adminOps.groupNew.groupCode")}</Label>
                      <Input id="groupCode" placeholder={t("adminOps.groupNew.groupCodePlaceholder")} {...register("groupCode")} />
                      {errors.groupCode && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.groupCode.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="name" required>
                        {t("adminOps.groupNew.groupName")}
                      </Label>
                      <Input
                        id="name"
                        placeholder={t("adminOps.groupNew.groupNamePlaceholder")}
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
                        {t("adminOps.groupNew.initialPayout")}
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
                        {t("adminOps.groupNew.baseContribution")}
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
                        {t("adminOps.groupNew.monthlyIncrement")}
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
                        {t("adminOps.groupNew.durationMonths")}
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
                        {t("adminOps.groupNew.startMonth")}
                      </Label>
                      <Input id="startMonth" placeholder="2026-12" {...register("startMonth")} />
                      {errors.startMonth && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.startMonth.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="dueDay" required>
                        {t("adminOps.groupNew.dueDay")}
                      </Label>
                      <Input id="dueDay" type="number" min={1} max={28} {...register("dueDay")} />
                      {errors.dueDay && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.dueDay.message}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="description">{t("adminOps.groupNew.description")}</Label>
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
                      {previewMutation.isPending ? t("adminOps.groupNew.calculating") : t("adminOps.groupNew.previewButton")}
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? t("adminOps.groupNew.creating") : t("adminOps.groupNew.createDraft")}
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
                  <span>{t("adminOps.groupNew.previewTitle")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!preview ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t("adminOps.groupNew.previewHint")}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs">
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.beforePayout")}</span>
                        <span className="font-bold text-[#166534] tabular-nums">
                          {t("adminOps.groupNew.perMonth", { amount: formatPaiseToINR(preview.baseContributionPaise) })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.afterPayout")}</span>
                        <span className="font-bold text-[#D97706] tabular-nums">
                          {t("adminOps.groupNew.perMonth", { amount: formatPaiseToINR(preview.postPayoutContributionPaise) })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.firstFinalPayout")}</span>
                        <span className="font-bold tabular-nums">
                          {formatPaiseToINR(preview.firstMonthPayoutPaise)} →{" "}
                          {formatPaiseToINR(preview.finalMonthPayoutPaise)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.endMonth")}</span>
                        <span className="font-bold tabular-nums">{preview.endMonth}</span>
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-soft)]">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-[var(--border-soft)]">
                          <tr>
                            <th className="px-3 py-2">{t("common.month")}</th>
                            <th className="px-3 py-2">{t("adminOps.groupNew.dueDate")}</th>
                            <th className="px-3 py-2 text-right">{t("adminOps.groupNew.applicablePayout")}</th>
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
