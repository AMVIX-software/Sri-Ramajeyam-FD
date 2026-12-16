"use client";

import React, { useState } from "react";
import { AlertCircle, ClipboardPaste, FileSpreadsheet, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { useAppPreferences } from "@/i18n/I18nContext";
import {
  buildBlankElaRows,
  ELA_REFERENCE_TEMPLATES,
  parseElaScheduleText,
  templateToEditableRows,
  type ElaEditableRow,
} from "@/lib/ela-chit-templates";
import type { ElaCollectionFrequency, ElaScheduleMode } from "@/types/backend";

export function ElaScheduleEditor({
  rows,
  durationCycles,
  scheduleMode,
  selectedTemplateKey,
  validationErrors,
  onChangeRows,
  onChangeMode,
  onApplyTemplate,
  onSyncDuration,
}: {
  rows: ElaEditableRow[];
  durationCycles: number;
  scheduleMode: ElaScheduleMode;
  selectedTemplateKey: string;
  validationErrors: string[];
  onChangeRows: (next: ElaEditableRow[]) => void;
  onChangeMode: (mode: ElaScheduleMode) => void;
  onApplyTemplate: (template: {
    key: string;
    durationCycles: number;
    defaultStartMonth: string;
    collectionFrequency: ElaCollectionFrequency;
    rows: ElaEditableRow[];
  }) => void;
  onSyncDuration: (count: number) => void;
}) {
  const { locale, t } = useAppPreferences();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const handleSelectTemplate = (key: string) => {
    const tpl = ELA_REFERENCE_TEMPLATES.find((x) => x.key === key);
    if (!tpl) return;
    setImportErrors([]);
    onChangeMode("TEMPLATE");
    onApplyTemplate({
      key: tpl.key,
      durationCycles: tpl.durationCycles,
      defaultStartMonth: tpl.defaultStartMonth,
      collectionFrequency: tpl.collectionFrequency,
      rows: templateToEditableRows(tpl.key),
    });
  };

  const handleRowFieldChange = (
    idx: number,
    field: keyof ElaEditableRow,
    value: string | number,
  ) => {
    const next = rows.map((row, rIdx) =>
      rIdx === idx ? { ...row, [field]: value } : row,
    );
    onChangeRows(next);
  };

  const handleAddCycle = () => {
    if (rows.length >= 120) return;
    const nextCycle = rows.length + 1;
    const nextRows = [
      ...rows,
      {
        cycleNumber: nextCycle,
        monthLabel: "",
        dueDate: "",
        contributionRupees: "",
        scheduledPayoutRupees: "",
      },
    ];
    onChangeRows(nextRows);
    onSyncDuration(nextRows.length);
  };

  const handleRemoveLastCycle = () => {
    if (rows.length <= 1) return;
    const nextRows = rows.slice(0, -1);
    onChangeRows(nextRows);
    onSyncDuration(nextRows.length);
  };

  const handleApplyPastedText = () => {
    const parsed = parseElaScheduleText(pasteText);
    if (parsed.errors.length > 0) {
      setImportErrors(parsed.errors);
      return;
    }
    setImportErrors([]);
    onChangeMode("MANUAL");
    onChangeRows(parsed.rows);
    onSyncDuration(parsed.rows.length);
    setPasteOpen(false);
    setPasteText("");
  };

  const handleCsvUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseElaScheduleText(text);
      if (parsed.errors.length > 0) {
        setImportErrors(parsed.errors);
        return;
      }
      setImportErrors([]);
      onChangeMode("CSV");
      onChangeRows(parsed.rows);
      onSyncDuration(parsed.rows.length);
    } catch {
      setImportErrors([t("adminOps.unifiedNew.ela.csvReadError")]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Schedule Input Mode & Reference Template Bar */}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor="ela-mode">{t("adminOps.unifiedNew.ela.inputModeLabel")}</Label>
          <Select
            id="ela-mode"
            value={scheduleMode}
            onChange={(e) => onChangeMode(e.target.value as ElaScheduleMode)}
          >
            <option value="TEMPLATE">{t("adminOps.unifiedNew.ela.modeTemplate")}</option>
            <option value="MANUAL">{t("adminOps.unifiedNew.ela.modeManual")}</option>
            <option value="CSV">{t("adminOps.unifiedNew.ela.modeCsv")}</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="ela-template">{t("adminOps.unifiedNew.ela.templateLabel")}</Label>
          <Select
            id="ela-template"
            value={selectedTemplateKey}
            onChange={(e) => handleSelectTemplate(e.target.value)}
          >
            <option value="">{t("adminOps.unifiedNew.ela.selectTemplatePlaceholder")}</option>
            {ELA_REFERENCE_TEMPLATES.map((tpl) => (
              <option key={tpl.key} value={tpl.key}>
                {locale === "ta" ? tpl.titleTa : tpl.titleEn}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {selectedTemplateKey && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <Sparkles className="h-4 w-4 shrink-0 mt-0.5 text-[#C9A227]" />
          <div>
            <p className="font-medium">
              {locale === "ta"
                ? ELA_REFERENCE_TEMPLATES.find((x) => x.key === selectedTemplateKey)?.subtitleTa
                : ELA_REFERENCE_TEMPLATES.find((x) => x.key === selectedTemplateKey)?.subtitleEn}
            </p>
            <p className="mt-0.5 text-[11px] opacity-90">
              {t("adminOps.unifiedNew.ela.templateEditableHint")}
            </p>
          </div>
        </div>
      )}

      {/* Action Toolbar: Resize to duration, Add cycle, Paste, CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleAddCycle}>
            <Plus className="h-3.5 w-3.5" /> {t("adminOps.unifiedNew.ela.addCycle")}
          </Button>
          {rows.length > 1 && (
            <Button type="button" size="sm" variant="outline" onClick={handleRemoveLastCycle}>
              <Trash2 className="h-3.5 w-3.5" /> {t("adminOps.unifiedNew.ela.removeLastCycle")}
            </Button>
          )}
          {rows.length !== durationCycles && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onChangeRows(buildBlankElaRows(durationCycles, rows))}
            >
              {t("adminOps.unifiedNew.ela.syncRowsToDuration", { count: durationCycles })}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPasteOpen((o) => !o)}
          >
            <ClipboardPaste className="h-3.5 w-3.5" /> {t("adminOps.unifiedNew.ela.pasteRows")}
          </Button>

          <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{t("adminOps.unifiedNew.ela.uploadCsv")}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              aria-label={t("adminOps.unifiedNew.ela.uploadCsv")}
              onChange={(e) => void handleCsvUpload(e)}
            />
          </label>
        </div>
      </div>

      {pasteOpen && (
        <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <FileSpreadsheet className="h-4 w-4 text-[#166534]" />
            <span>{t("adminOps.unifiedNew.ela.pasteHelp")}</span>
          </div>
          <Textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"1, 5000, 47580, Sep 2026\n2, 4500, 48160, Oct 2026"}
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setPasteOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" size="sm" onClick={handleApplyPastedText}>
              {t("adminOps.unifiedNew.ela.applyPasted")}
            </Button>
          </div>
        </div>
      )}

      {(importErrors.length > 0 || validationErrors.length > 0) && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 space-y-1"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{t("adminOps.unifiedNew.ela.validationHeading")}</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {[...importErrors, ...validationErrors].slice(0, 8).map((err, i) => (
              <li key={`${err}-${i}`}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Editable Per-Cycle Table */}
      <div className="max-h-96 overflow-y-auto rounded-xl border border-[var(--border-soft)]">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--surface)] border-b border-[var(--border-soft)] text-[var(--text-secondary)]">
            <tr>
              <th className="px-3 py-2 w-20">{t("adminOps.unifiedNew.ela.colCycle")}</th>
              <th className="px-3 py-2 min-w-[110px]">{t("adminOps.unifiedNew.ela.colMonthLabel")}</th>
              <th className="px-3 py-2 min-w-[130px]">{t("adminOps.unifiedNew.ela.colDueDateOpt")}</th>
              <th className="px-3 py-2 min-w-[130px]">{t("adminOps.unifiedNew.ela.colContribution")}</th>
              <th className="px-3 py-2 min-w-[140px]">{t("adminOps.unifiedNew.ela.colPayout")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-soft)] bg-[var(--surface)]">
            {rows.map((row, idx) => (
              <tr key={`cycle-row-${idx}`}>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    aria-label={`Cycle ${idx + 1} number`}
                    value={row.cycleNumber}
                    onChange={(e) =>
                      handleRowFieldChange(idx, "cycleNumber", Number(e.target.value) || 0)
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="text"
                    maxLength={40}
                    placeholder={t("adminOps.unifiedNew.ela.monthLabelPlaceholder", {
                      cycle: row.cycleNumber,
                    })}
                    aria-label={`Cycle ${row.cycleNumber} month label`}
                    value={row.monthLabel}
                    onChange={(e) => handleRowFieldChange(idx, "monthLabel", e.target.value)}
                    className="h-8 text-xs"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="date"
                    aria-label={`Cycle ${row.cycleNumber} due date`}
                    value={row.dueDate}
                    onChange={(e) => handleRowFieldChange(idx, "dueDate", e.target.value)}
                    className="h-8 text-xs tabular-nums"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    min={1}
                    step="1"
                    placeholder="5000"
                    aria-label={`Cycle ${row.cycleNumber} contribution`}
                    value={row.contributionRupees}
                    onChange={(e) =>
                      handleRowFieldChange(idx, "contributionRupees", e.target.value)
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    min={1}
                    step="1"
                    placeholder="47580"
                    aria-label={`Cycle ${row.cycleNumber} payout`}
                    value={row.scheduledPayoutRupees}
                    onChange={(e) =>
                      handleRowFieldChange(idx, "scheduledPayoutRupees", e.target.value)
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
