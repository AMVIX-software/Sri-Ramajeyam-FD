"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  AlertCircle,
  Calculator,
  Gavel,
  Layers,
  PiggyBank,
  ShieldAlert,
} from "lucide-react";
import { AdminShell } from "@/components/layouts/AdminShell";
import { ElaScheduleEditor } from "@/components/groups/ElaScheduleEditor";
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
import { groupsService } from "@/services/groups.service";
import { fundChitService } from "@/services/fund-chit.service";
import { getErrorMessage } from "@/services/api-client";
import { useAppPreferences } from "@/i18n/I18nContext";
import { completeGroupCreation } from "@/lib/creation-navigation";
import {
  buildBlankElaRows,
  templateToEditableRows,
  validateElaEditableRows,
  type ElaEditableRow,
} from "@/lib/ela-chit-templates";
import {
  formatDateDDMMYYYY,
  formatPaiseToINR,
  getTodayIstDate,
  rupeesToPaise,
} from "@/lib/format";
import {
  buildUnifiedChitPayload,
  isFundChitForbiddenError,
  type UnifiedChitKind,
} from "@/lib/unified-chit-creation";
import { cn } from "@/lib/utils";
import type {
  CollectionSchedule,
  ElaCollectionFrequency,
  ElaScheduleMode,
  ElaSchedulePreviewView,
  SchedulePreviewView,
} from "@/types/backend";

interface FundCalendarPreviewView {
  collectionSchedule?: string;
  durationCycles?: number;
  expectedEndDate?: string;
  cycles?: Array<{
    cycleNumber: number;
    collectionDate: string;
    normalDueDate: string;
    noPaymentExtendedDueDate: string;
    calendarSource: string;
  }>;
}

export default function CreateGroupPage() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const queryClient = useQueryClient();

  // 1. Chit type selector
  const [chitType, setChitType] = useState<UnifiedChitKind>("REGULAR_CHIT");

  // 2. Shared basic details
  const [groupCode, setGroupCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [fundRestrictionError, setFundRestrictionError] = useState<string | null>(null);

  // 3A. Regular Chit state
  const [regInitialPayout, setRegInitialPayout] = useState("50000");
  const [regBaseContrib, setRegBaseContrib] = useState("2100");
  const [regMonthlyInterest, setRegMonthlyInterest] = useState("300");
  const [regDuration, setRegDuration] = useState("25");
  const [regStartMonth, setRegStartMonth] = useState("2026-12");
  const [regDueDay, setRegDueDay] = useState("5");
  const [regPreview, setRegPreview] = useState<SchedulePreviewView | null>(null);

  // 3B. Fund Chit state
  const [fcSchedule, setFcSchedule] = useState<CollectionSchedule>("AMAVASAI");
  const [fcDurationCycles, setFcDurationCycles] = useState("25");
  const [fcStartDate, setFcStartDate] = useState(getTodayIstDate());
  const [fcMonthlyDay, setFcMonthlyDay] = useState("5");
  const [fcInterestBps, setFcInterestBps] = useState("100");
  const [fcPenaltyRupees, setFcPenaltyRupees] = useState("200");
  const [fcCreateTerm, setFcCreateTerm] = useState(false);
  const [fcPreview, setFcPreview] = useState<FundCalendarPreviewView | null>(null);

  // 3C. Ela Chit state
  const [elaStartMonth, setElaStartMonth] = useState("2026-09");
  const [elaDuration, setElaDuration] = useState("12");
  const [elaFrequency, setElaFrequency] = useState<ElaCollectionFrequency>("MONTHLY");
  const [elaMode, setElaMode] = useState<ElaScheduleMode>("TEMPLATE");
  const [elaTemplateKey, setElaTemplateKey] = useState("PLAN_A_12M_5000");
  const [elaRows, setElaRows] = useState<ElaEditableRow[]>(() =>
    templateToEditableRows("PLAN_A_12M_5000"),
  );
  const [elaErrors, setElaErrors] = useState<string[]>([]);
  const [elaPreview, setElaPreview] = useState<ElaSchedulePreviewView | null>(null);

  const isDirty = useMemo(
    () => Boolean(name.trim() || groupCode.trim() || description.trim()),
    [name, groupCode, description],
  );

  useEffect(() => {
    if (!isDirty || typeof window === "undefined") return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const handleSelectChitType = (nextType: UnifiedChitKind) => {
    if (nextType === chitType) return;
    setChitType(nextType);
    // Clear previous type-specific validation errors, previews, and restriction messages
    setFormErrors([]);
    setElaErrors([]);
    setFundRestrictionError(null);
    setRegPreview(null);
    setFcPreview(null);
    setElaPreview(null);
  };

  // Preview mutations (read-only)
  const regPreviewMutation = useMutation({
    retry: false,
    mutationFn: () => {
      const initialPayoutPaise = rupeesToPaise(regInitialPayout);
      const baseContributionPaise = rupeesToPaise(regBaseContrib);
      const monthlyInterestPaise = rupeesToPaise(regMonthlyInterest);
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
        durationMonths: Number(regDuration),
        startMonth: regStartMonth,
        dueDay: Number(regDueDay),
      });
    },
    onSuccess: (data) => {
      setRegPreview(data);
      toast.success(t("adminOps.groupNew.previewGenerated"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const fcPreviewMutation = useMutation({
    retry: false,
    mutationFn: () =>
      fundChitService.previewCalendar({
        collectionSchedule: fcSchedule,
        startDate: fcStartDate,
        durationCycles: Math.max(1, Number(fcDurationCycles) || 25),
        monthlyCollectionDay:
          fcSchedule === "MONTHLY" ? Math.max(1, Math.min(31, Number(fcMonthlyDay) || 5)) : undefined,
      }),
    onSuccess: (data) => {
      setFcPreview(data as unknown as FundCalendarPreviewView);
      toast.success(t("adminOps.unifiedNew.fund.previewGenerated"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const elaPreviewMutation = useMutation({
    retry: false,
    mutationFn: () => {
      const durationCycles = Number(elaDuration);
      const validation = validateElaEditableRows(elaRows, durationCycles);
      if (!validation.valid) {
        setElaErrors(validation.errors);
        throw new Error(validation.errors[0] ?? t("adminOps.unifiedNew.ela.validationHeading"));
      }
      setElaErrors([]);
      return groupsService.previewElaSchedule({
        durationCycles,
        startMonth: elaStartMonth,
        collectionFrequency: elaFrequency,
        elaCycles: validation.cycles,
      });
    },
    onSuccess: (data) => {
      setElaPreview(data);
      toast.success(t("adminOps.unifiedNew.ela.previewGenerated"));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // Main creation mutation (never retries 403/4xx automatically)
  const createMutation = useMutation({
    retry: false,
    mutationFn: async () => {
      const built = buildUnifiedChitPayload({
        chitType,
        name,
        groupCode,
        description,
        initialPayoutRupees: regInitialPayout,
        baseContributionRupees: regBaseContrib,
        monthlyInterestRupees: regMonthlyInterest,
        regularDurationMonths: regDuration,
        regularStartMonth: regStartMonth,
        regularDueDay: regDueDay,
        fundCollectionSchedule: fcSchedule,
        fundDurationCycles: fcDurationCycles,
        fundStartDate: fcStartDate,
        fundMonthlyCollectionDay: fcMonthlyDay,
        fundSavingsInterestBps: fcInterestBps,
        fundPenaltyRupees: fcPenaltyRupees,
        fundCreateInitialTerm: fcCreateTerm,
        elaStartMonth,
        elaDurationCycles: elaDuration,
        elaFrequency,
        elaScheduleMode: elaMode,
        elaTemplateKey,
        elaRows,
      });

      if (!built.ok) {
        setFormErrors(built.errors);
        if (chitType === "ELA_CHIT") {
          setElaErrors(built.errors);
        }
        throw new Error(built.errors[0] ?? t("common.unableToLoad"));
      }

      setFormErrors([]);
      setElaErrors([]);
      setFundRestrictionError(null);

      if (built.payload.kind === "REGULAR_CHIT") {
        const created = await groupsService.create(built.payload.body);
        return { kind: "REGULAR_CHIT" as const, id: created.id };
      }

      if (built.payload.kind === "ELA_CHIT") {
        const created = await groupsService.create(built.payload.body);
        return { kind: "ELA_CHIT" as const, id: created.id };
      }

      const createdGroup = await fundChitService.createGroup(built.payload.groupBody);
      if (built.payload.termBody) {
        // Creates term in DRAFT status only; never auto-activates
        await fundChitService.createTerm(createdGroup.id, built.payload.termBody);
      }
      return { kind: "FUND_CHIT" as const, id: createdGroup.id };
    },
    onSuccess: (result) => {
      const msg =
        result.kind === "ELA_CHIT"
          ? t("adminOps.unifiedNew.ela.draftSaved")
          : result.kind === "FUND_CHIT"
            ? t("adminOps.unifiedNew.fund.created")
            : t("adminOps.groupNew.created");

      void completeGroupCreation({
        queryClient,
        router,
        onSuccessToast: (m) => toast.success(m),
        message: msg,
        invalidateFundChit: result.kind === "FUND_CHIT",
      });
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      if (chitType === "FUND_CHIT" && isFundChitForbiddenError(err)) {
        setFundRestrictionError(msg);
      }
      toast.error(msg);
    },
  });

  const isPreviewPending =
    regPreviewMutation.isPending || fcPreviewMutation.isPending || elaPreviewMutation.isPending;

  const chitTypeOptions: Array<{
    id: UnifiedChitKind;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "REGULAR_CHIT",
      title: t("adminOps.unifiedNew.types.regularTitle"),
      subtitle: t("adminOps.unifiedNew.types.regularDesc"),
      icon: Layers,
    },
    {
      id: "FUND_CHIT",
      title: t("adminOps.unifiedNew.types.fundTitle"),
      subtitle: t("adminOps.unifiedNew.types.fundDesc"),
      icon: PiggyBank,
    },
    {
      id: "ELA_CHIT",
      title: t("adminOps.unifiedNew.types.elaTitle"),
      subtitle: t("adminOps.unifiedNew.types.elaDesc"),
      icon: Gavel,
    },
  ];

  return (
    <AdminShell title={t("adminOps.unifiedNew.pageTitle")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (createMutation.isPending) return;
          createMutation.mutate();
        }}
        className="space-y-6"
      >
        {/* Section 1: Choose Chit Type */}
        <Card>
          <CardHeader>
            <CardTitle>{t("adminOps.unifiedNew.sections.selectType")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              role="radiogroup"
              aria-label={t("adminOps.unifiedNew.sections.selectType")}
              className="grid gap-3 md:grid-cols-3"
            >
              {chitTypeOptions.map((opt) => {
                const Icon = opt.icon;
                const selected = chitType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectChitType(opt.id)}
                    className={cn(
                      "text-left rounded-2xl border p-4 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]",
                      selected
                        ? "border-[#166534] bg-[#DCFCE7]/50 dark:bg-emerald-950/40 ring-1 ring-[#166534]"
                        : "border-[var(--border-soft)] bg-[var(--surface)] hover:bg-slate-50 dark:hover:bg-slate-800/40",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                          selected
                            ? "bg-[#166534] text-white"
                            : "bg-slate-100 text-[var(--text-secondary)] dark:bg-slate-800",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)]">{opt.title}</p>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                          {opt.subtitle}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            {/* Section 2: Basic Details */}
            <Card>
              <CardHeader>
                <CardTitle>{t("adminOps.unifiedNew.sections.basicDetails")}</CardTitle>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {t("common.currency")}
                </span>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="groupName" required>
                      {t("adminOps.groupNew.groupName")}
                    </Label>
                    <Input
                      id="groupName"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        chitType === "ELA_CHIT"
                          ? t("adminOps.unifiedNew.ela.namePlaceholder")
                          : chitType === "FUND_CHIT"
                            ? t("fundChitAdmin.groupsTerms.groupNamePlaceholder")
                            : t("adminOps.groupNew.groupNamePlaceholder")
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="groupCode">{t("adminOps.groupNew.groupCode")}</Label>
                    <Input
                      id="groupCode"
                      value={groupCode}
                      onChange={(e) => setGroupCode(e.target.value)}
                      placeholder={t("adminOps.groupNew.groupCodePlaceholder")}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="groupDescription">{t("adminOps.groupNew.description")}</Label>
                  <Textarea
                    id="groupDescription"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("adminOps.unifiedNew.descriptionPlaceholder")}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Section 3: Chit-Specific Financial Configuration */}
            <Card>
              <CardHeader>
                <CardTitle>{t("adminOps.unifiedNew.sections.financialConfig")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {chitType === "REGULAR_CHIT" && (
                  <>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-[#14532D] dark:text-emerald-200">
                      {t("adminOps.unifiedNew.regularBanner")}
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
                          value={regInitialPayout}
                          onChange={(e) => {
                            setRegInitialPayout(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="baseContributionRupees" required>
                          {t("adminOps.groupNew.baseContribution")}
                        </Label>
                        <Input
                          id="baseContributionRupees"
                          type="number"
                          step="1"
                          value={regBaseContrib}
                          onChange={(e) => {
                            setRegBaseContrib(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="monthlyInterestRupees" required>
                          {t("adminOps.groupNew.monthlyIncrement")}
                        </Label>
                        <Input
                          id="monthlyInterestRupees"
                          type="number"
                          step="1"
                          value={regMonthlyInterest}
                          onChange={(e) => {
                            setRegMonthlyInterest(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <Label htmlFor="durationMonths" required>
                          {t("adminOps.groupNew.durationMonths")}
                        </Label>
                        <Input
                          id="durationMonths"
                          type="number"
                          min={1}
                          max={120}
                          value={regDuration}
                          onChange={(e) => {
                            setRegDuration(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="startMonth" required>
                          {t("adminOps.groupNew.startMonth")}
                        </Label>
                        <Input
                          id="startMonth"
                          placeholder="2026-12"
                          value={regStartMonth}
                          onChange={(e) => {
                            setRegStartMonth(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="dueDay" required>
                          {t("adminOps.groupNew.dueDay")}
                        </Label>
                        <Input
                          id="dueDay"
                          type="number"
                          min={1}
                          max={28}
                          value={regDueDay}
                          onChange={(e) => {
                            setRegDueDay(e.target.value);
                            setRegPreview(null);
                          }}
                        />
                      </div>
                    </div>
                  </>
                )}

                {chitType === "FUND_CHIT" && (
                  <>
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
                      <div className="space-y-1">
                        <p className="font-semibold">
                          {t("adminOps.unifiedNew.fund.restrictionTitle")}
                        </p>
                        <p>{t("adminOps.unifiedNew.fund.restrictionInfo")}</p>
                        <Link
                          href="/admin/savings"
                          className="inline-block font-semibold underline text-[#166534] dark:text-emerald-300"
                        >
                          {t("adminOps.groups.openFundWorkspace")}
                        </Link>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="fc-schedule" required>
                          {t("fundChitAdmin.groupsTerms.collectionSchedule")}
                        </Label>
                        <Select
                          id="fc-schedule"
                          value={fcSchedule}
                          onChange={(e) => {
                            setFcSchedule(e.target.value as CollectionSchedule);
                            setFcPreview(null);
                          }}
                        >
                          <option value="AMAVASAI">{t("fundChitAdmin.groupsTerms.optAmavasai")}</option>
                          <option value="POURNAMI">{t("fundChitAdmin.groupsTerms.optPournami")}</option>
                          <option value="MONTHLY">{t("fundChitAdmin.groupsTerms.optMonthly")}</option>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="fc-cycles" required>
                          {t("fundChitAdmin.groupsTerms.durationCycles")}
                        </Label>
                        <Input
                          id="fc-cycles"
                          type="number"
                          min={1}
                          max={120}
                          value={fcDurationCycles}
                          onChange={(e) => {
                            setFcDurationCycles(e.target.value);
                            setFcPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="fc-start-date" required>
                          {t("fundChitAdmin.groupsTerms.startDateIst")}
                        </Label>
                        <Input
                          id="fc-start-date"
                          type="date"
                          value={fcStartDate}
                          onChange={(e) => {
                            setFcStartDate(e.target.value);
                            setFcPreview(null);
                          }}
                        />
                      </div>
                      {fcSchedule === "MONTHLY" && (
                        <div>
                          <Label htmlFor="fc-mday">
                            {t("fundChitAdmin.groupsTerms.monthlyDay")}
                          </Label>
                          <Input
                            id="fc-mday"
                            type="number"
                            min={1}
                            max={31}
                            value={fcMonthlyDay}
                            onChange={(e) => {
                              setFcMonthlyDay(e.target.value);
                              setFcPreview(null);
                            }}
                          />
                        </div>
                      )}
                      <div>
                        <Label htmlFor="fc-bps">
                          {t("fundChitAdmin.groupsTerms.savingsInterestBps")}
                        </Label>
                        <Input
                          id="fc-bps"
                          type="number"
                          min={0}
                          value={fcInterestBps}
                          onChange={(e) => setFcInterestBps(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="fc-penalty">
                          {t("fundChitAdmin.groupsTerms.recurringPenalty")}
                        </Label>
                        <Input
                          id="fc-penalty"
                          type="number"
                          min={0}
                          value={fcPenaltyRupees}
                          onChange={(e) => setFcPenaltyRupees(e.target.value)}
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 accent-[#166534]"
                        checked={fcCreateTerm}
                        onChange={(e) => setFcCreateTerm(e.target.checked)}
                      />
                      <span>{t("adminOps.unifiedNew.fund.createTermCheckbox")}</span>
                    </label>
                  </>
                )}

                {chitType === "ELA_CHIT" && (
                  <>
                    <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs text-blue-900 dark:text-blue-200">
                      {t("adminOps.unifiedNew.ela.draftBoundaryNotice")}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <Label htmlFor="ela-start" required>
                          {t("adminOps.groupNew.startMonth")}
                        </Label>
                        <Input
                          id="ela-start"
                          placeholder="2026-09"
                          value={elaStartMonth}
                          onChange={(e) => {
                            setElaStartMonth(e.target.value);
                            setElaPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="ela-duration" required>
                          {t("adminOps.unifiedNew.ela.durationCycles")}
                        </Label>
                        <Input
                          id="ela-duration"
                          type="number"
                          min={1}
                          max={120}
                          value={elaDuration}
                          onChange={(e) => {
                            const val = e.target.value;
                            setElaDuration(val);
                            const num = Number(val);
                            if (Number.isInteger(num) && num >= 1 && num <= 120) {
                              setElaRows((prev) => buildBlankElaRows(num, prev));
                            }
                            setElaPreview(null);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="ela-frequency" required>
                          {t("adminOps.unifiedNew.ela.frequencyLabel")}
                        </Label>
                        <Select
                          id="ela-frequency"
                          value={elaFrequency}
                          onChange={(e) => {
                            setElaFrequency(e.target.value as ElaCollectionFrequency);
                            setElaPreview(null);
                          }}
                        >
                          <option value="MONTHLY">{t("adminOps.unifiedNew.ela.freqMonthly")}</option>
                          <option value="BIWEEKLY">{t("adminOps.unifiedNew.ela.freqBiweekly")}</option>
                          <option value="WEEKLY">{t("adminOps.unifiedNew.ela.freqWeekly")}</option>
                          <option value="CUSTOM">{t("adminOps.unifiedNew.ela.freqCustom")}</option>
                        </Select>
                      </div>
                    </div>

                    <ElaScheduleEditor
                      rows={elaRows}
                      durationCycles={Number(elaDuration) || 1}
                      scheduleMode={elaMode}
                      selectedTemplateKey={elaTemplateKey}
                      validationErrors={elaErrors}
                      onChangeRows={(next) => {
                        setElaRows(next);
                        setElaErrors([]);
                        setElaPreview(null);
                      }}
                      onChangeMode={setElaMode}
                      onApplyTemplate={(tpl) => {
                        setElaTemplateKey(tpl.key);
                        setElaDuration(String(tpl.durationCycles));
                        setElaStartMonth(tpl.defaultStartMonth);
                        setElaFrequency(tpl.collectionFrequency);
                        setElaRows(tpl.rows);
                        setElaErrors([]);
                        setElaPreview(null);
                      }}
                      onSyncDuration={(count) => {
                        setElaDuration(String(count));
                        setElaPreview(null);
                      }}
                    />
                  </>
                )}

                {formErrors.length > 0 && chitType !== "ELA_CHIT" && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 space-y-1"
                  >
                    {formErrors.map((err, i) => (
                      <p key={`${err}-${i}`} className="flex items-start gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#DC2626]" />
                        <span>{err}</span>
                      </p>
                    ))}
                  </div>
                )}

                {fundRestrictionError && chitType === "FUND_CHIT" && (
                  <div
                    role="alert"
                    data-testid="fund-chit-403-banner"
                    className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40 p-3.5 text-xs text-red-800 dark:text-red-200 space-y-1.5"
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626]" />
                      <span>{t("adminOps.unifiedNew.fund.blockedHeading")}</span>
                    </p>
                    <p>{fundRestrictionError}</p>
                    <p className="text-[11px] opacity-90">
                      {t("adminOps.unifiedNew.fund.blockedGuidance")}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Section 4 & 5: Schedule Preview + Review & Save */}
          <div className="lg:col-span-5 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#166534]" />
                  <span>{t("adminOps.unifiedNew.sections.schedulePreview")}</span>
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPreviewPending}
                  onClick={() => {
                    if (chitType === "REGULAR_CHIT") regPreviewMutation.mutate();
                    else if (chitType === "FUND_CHIT") fcPreviewMutation.mutate();
                    else elaPreviewMutation.mutate();
                  }}
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>
                    {isPreviewPending
                      ? t("adminOps.groupNew.calculating")
                      : t("adminOps.unifiedNew.previewAction")}
                  </span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {chitType === "REGULAR_CHIT" && (
                  !regPreview ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {t("adminOps.groupNew.previewHint")}
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs">
                        <div>
                          <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.beforePayout")}</span>
                          <span className="font-bold text-[#166534] tabular-nums">
                            {t("adminOps.groupNew.perMonth", { amount: formatPaiseToINR(regPreview.baseContributionPaise) })}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.afterPayout")}</span>
                          <span className="font-bold text-[#D97706] tabular-nums">
                            {t("adminOps.groupNew.perMonth", { amount: formatPaiseToINR(regPreview.postPayoutContributionPaise) })}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.firstFinalPayout")}</span>
                          <span className="font-bold tabular-nums">
                            {formatPaiseToINR(regPreview.firstMonthPayoutPaise)} →{" "}
                            {formatPaiseToINR(regPreview.finalMonthPayoutPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">{t("adminOps.groupNew.endMonth")}</span>
                          <span className="font-bold tabular-nums">{regPreview.endMonth}</span>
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
                            {regPreview.schedule.map((row) => (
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
                  )
                )}

                {chitType === "FUND_CHIT" && (
                  !fcPreview ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {t("adminOps.unifiedNew.fund.previewHint")}
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-soft)]">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-[var(--border-soft)]">
                          <tr>
                            <th className="px-3 py-2">{t("fundChitAdmin.groupsTerms.colCycle")}</th>
                            <th className="px-3 py-2">{t("fundChitAdmin.groupsTerms.colCollectionDateIst")}</th>
                            <th className="px-3 py-2">{t("fundChitAdmin.groupsTerms.colNormalDue")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-soft)]">
                          {(fcPreview.cycles ?? []).map((row) => (
                            <tr key={row.cycleNumber}>
                              <td className="px-3 py-1.5 font-medium">#{row.cycleNumber}</td>
                              <td className="px-3 py-1.5 tabular-nums">
                                {formatDateDDMMYYYY(row.collectionDate)}
                              </td>
                              <td className="px-3 py-1.5 tabular-nums">
                                {formatDateDDMMYYYY(row.normalDueDate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}

                {chitType === "ELA_CHIT" && (
                  !elaPreview ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {t("adminOps.unifiedNew.ela.previewHint")}
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-blue-200 bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-900 p-3 text-xs">
                        <div>
                          <span className="text-[var(--text-secondary)] block">
                            {t("adminOps.unifiedNew.ela.contribRange")}
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatPaiseToINR(elaPreview.minContributionPaise)} –{" "}
                            {formatPaiseToINR(elaPreview.maxContributionPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">
                            {t("adminOps.unifiedNew.ela.payoutRange")}
                          </span>
                          <span className="font-bold text-[#166534] tabular-nums">
                            {formatPaiseToINR(elaPreview.minPayoutPaise)} –{" "}
                            {formatPaiseToINR(elaPreview.maxPayoutPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">
                            {t("adminOps.unifiedNew.ela.totalPerMember")}
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatPaiseToINR(elaPreview.totalContributionPerMemberPaise)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)] block">
                            {t("adminOps.groupNew.endMonth")}
                          </span>
                          <span className="font-bold tabular-nums">{elaPreview.endMonth}</span>
                        </div>
                      </div>
                      <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-soft)]">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-[var(--border-soft)]">
                            <tr>
                              <th className="px-3 py-2">{t("adminOps.unifiedNew.ela.colCycle")}</th>
                              <th className="px-3 py-2 text-right">{t("adminOps.unifiedNew.ela.colContribution")}</th>
                              <th className="px-3 py-2 text-right">{t("adminOps.unifiedNew.ela.colPayout")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-soft)]">
                            {elaPreview.cycles.map((row) => (
                              <tr key={row.cycleNumber}>
                                <td className="px-3 py-1.5 font-medium">
                                  C{row.cycleNumber}
                                  {row.monthLabel ? ` (${row.monthLabel})` : ""}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums">
                                  {formatPaiseToINR(row.contributionPaise)}
                                </td>
                                <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-[#166534]">
                                  {formatPaiseToINR(row.scheduledPayoutPaise)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )
                )}
              </CardContent>
            </Card>

            {/* Section 5: Review & Save */}
            <Card>
              <CardHeader>
                <CardTitle>{t("adminOps.unifiedNew.sections.reviewSave")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">{t("adminOps.unifiedNew.reviewType")}</span>
                    <span className="font-semibold">
                      {chitType === "REGULAR_CHIT"
                        ? t("status.FIXED_CHIT")
                        : chitType === "FUND_CHIT"
                          ? t("status.FUND_CHIT")
                          : t("status.ELA_CHIT")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">{t("adminOps.groupNew.groupName")}</span>
                    <span className="font-semibold truncate max-w-[200px]">
                      {name.trim() || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">{t("adminOps.groups.duration")}</span>
                    <span className="font-semibold tabular-nums">
                      {chitType === "REGULAR_CHIT"
                        ? `${regDuration} ${t("common.month")}`
                        : chitType === "FUND_CHIT"
                          ? `${fcDurationCycles} ${t("fundChitAdmin.groupsTerms.colCycle")}`
                          : `${elaDuration} ${t("fundChitAdmin.groupsTerms.colCycle")}`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href="/admin/groups">
                    <Button type="button" variant="outline">
                      {t("common.cancel")}
                    </Button>
                  </Link>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending
                      ? t("adminOps.groupNew.creating")
                      : chitType === "FUND_CHIT"
                        ? t("adminOps.unifiedNew.fund.submitButton")
                        : t("adminOps.groupNew.createDraft")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </AdminShell>
  );
}
