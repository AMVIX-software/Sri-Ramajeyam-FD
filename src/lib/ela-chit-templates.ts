import { rupeesToPaise } from "@/lib/format";
import type { ElaChitCycle, ElaCollectionFrequency } from "@/types/backend";

export const ELA_MAX_RUPEES = 10_000_000; // ₹1,00,00,000 (1 crore)
export const ELA_MAX_PAISE = ELA_MAX_RUPEES * 100;
export const ELA_MIN_PAISE = 100; // ₹1

export interface ElaEditableRow {
  cycleNumber: number;
  monthLabel: string;
  dueDate: string;
  contributionRupees: string;
  scheduledPayoutRupees: string;
}

export interface ElaReferenceTemplate {
  key: string;
  titleEn: string;
  titleTa: string;
  subtitleEn: string;
  subtitleTa: string;
  defaultStartMonth: string;
  durationCycles: number;
  collectionFrequency: ElaCollectionFrequency;
  rows: ReadonlyArray<{
    cycleNumber: number;
    monthLabel?: string;
    contributionRupees: number;
    scheduledPayoutRupees: number;
  }>;
}

export const ELA_REFERENCE_TEMPLATES: readonly ElaReferenceTemplate[] = [
  {
    key: "PLAN_A_12M_5000",
    titleEn: "Reference Plan A — 12-Month ₹5,000",
    titleTa: "மாதிரி திட்டம் A — 12 மாத ₹5,000",
    subtitleEn: "Starts Sep 2026 • Contribution ₹4,500–₹5,000 • Payout ₹47,580–₹60,460",
    subtitleTa: "தொடக்கம் செப் 2026 • தவணை ₹4,500–₹5,000 • தொகை ₹47,580–₹60,460",
    defaultStartMonth: "2026-09",
    durationCycles: 12,
    collectionFrequency: "MONTHLY",
    rows: [
      { cycleNumber: 1, monthLabel: "Sep 2026", contributionRupees: 5000, scheduledPayoutRupees: 47580 },
      { cycleNumber: 2, monthLabel: "Oct 2026", contributionRupees: 4500, scheduledPayoutRupees: 48160 },
      { cycleNumber: 3, monthLabel: "Nov 2026", contributionRupees: 4550, scheduledPayoutRupees: 48740 },
      { cycleNumber: 4, monthLabel: "Dec 2026", contributionRupees: 4600, scheduledPayoutRupees: 49320 },
      { cycleNumber: 5, monthLabel: "Jan 2027", contributionRupees: 4650, scheduledPayoutRupees: 50400 },
      { cycleNumber: 6, monthLabel: "Feb 2027", contributionRupees: 4700, scheduledPayoutRupees: 51730 },
      { cycleNumber: 7, monthLabel: "Mar 2027", contributionRupees: 4750, scheduledPayoutRupees: 53060 },
      { cycleNumber: 8, monthLabel: "Apr 2027", contributionRupees: 4800, scheduledPayoutRupees: 54390 },
      { cycleNumber: 9, monthLabel: "May 2027", contributionRupees: 4850, scheduledPayoutRupees: 55720 },
      { cycleNumber: 10, monthLabel: "Jun 2027", contributionRupees: 4900, scheduledPayoutRupees: 57300 },
      { cycleNumber: 11, monthLabel: "Jul 2027", contributionRupees: 4950, scheduledPayoutRupees: 58880 },
      { cycleNumber: 12, monthLabel: "Aug 2027", contributionRupees: 5000, scheduledPayoutRupees: 60460 },
    ],
  },
  {
    key: "PLAN_B_20C_10000",
    titleEn: "Reference Plan B — 20-Cycle ₹10,000",
    titleTa: "மாதிரி திட்டம் B — 20 சுற்று ₹10,000",
    subtitleEn: "20 cycles • Contribution ₹8,000–₹10,000 • Payout ₹1,50,000–₹1,98,000",
    subtitleTa: "20 சுற்றுகள் • தவணை ₹8,000–₹10,000 • தொகை ₹1,50,000–₹1,98,000",
    defaultStartMonth: "2026-11",
    durationCycles: 20,
    collectionFrequency: "MONTHLY",
    rows: [
      { cycleNumber: 1, contributionRupees: 10000, scheduledPayoutRupees: 150000 },
      { cycleNumber: 2, contributionRupees: 10000, scheduledPayoutRupees: 152000 },
      { cycleNumber: 3, contributionRupees: 8000, scheduledPayoutRupees: 154000 },
      { cycleNumber: 4, contributionRupees: 8160, scheduledPayoutRupees: 156000 },
      { cycleNumber: 5, contributionRupees: 8320, scheduledPayoutRupees: 158000 },
      { cycleNumber: 6, contributionRupees: 8480, scheduledPayoutRupees: 160000 },
      { cycleNumber: 7, contributionRupees: 8640, scheduledPayoutRupees: 162000 },
      { cycleNumber: 8, contributionRupees: 8800, scheduledPayoutRupees: 164000 },
      { cycleNumber: 9, contributionRupees: 8960, scheduledPayoutRupees: 166000 },
      { cycleNumber: 10, contributionRupees: 9080, scheduledPayoutRupees: 169200 },
      { cycleNumber: 11, contributionRupees: 9200, scheduledPayoutRupees: 171600 },
      { cycleNumber: 12, contributionRupees: 9320, scheduledPayoutRupees: 174000 },
      { cycleNumber: 13, contributionRupees: 9440, scheduledPayoutRupees: 176800 },
      { cycleNumber: 14, contributionRupees: 9560, scheduledPayoutRupees: 179200 },
      { cycleNumber: 15, contributionRupees: 9640, scheduledPayoutRupees: 182400 },
      { cycleNumber: 16, contributionRupees: 9760, scheduledPayoutRupees: 185200 },
      { cycleNumber: 17, contributionRupees: 9840, scheduledPayoutRupees: 188400 },
      { cycleNumber: 18, contributionRupees: 9920, scheduledPayoutRupees: 191600 },
      { cycleNumber: 19, contributionRupees: 10000, scheduledPayoutRupees: 194800 },
      { cycleNumber: 20, contributionRupees: 10000, scheduledPayoutRupees: 198000 },
    ],
  },
  {
    key: "PLAN_C_12M_10000",
    titleEn: "Reference Plan C — 12-Month ₹10,000",
    titleTa: "மாதிரி திட்டம் C — 12 மாத ₹10,000",
    subtitleEn: "Starts Nov 2026 • Contribution ₹9,000–₹10,000 • Payout ₹95,160–₹1,20,920",
    subtitleTa: "தொடக்கம் நவ 2026 • தவணை ₹9,000–₹10,000 • தொகை ₹95,160–₹1,20,920",
    defaultStartMonth: "2026-11",
    durationCycles: 12,
    collectionFrequency: "MONTHLY",
    rows: [
      { cycleNumber: 1, monthLabel: "Nov 2026", contributionRupees: 10000, scheduledPayoutRupees: 95160 },
      { cycleNumber: 2, monthLabel: "Dec 2026", contributionRupees: 9000, scheduledPayoutRupees: 96320 },
      { cycleNumber: 3, monthLabel: "Jan 2027", contributionRupees: 9100, scheduledPayoutRupees: 97480 },
      { cycleNumber: 4, monthLabel: "Feb 2027", contributionRupees: 9200, scheduledPayoutRupees: 98640 },
      { cycleNumber: 5, monthLabel: "Mar 2027", contributionRupees: 9300, scheduledPayoutRupees: 100800 },
      { cycleNumber: 6, monthLabel: "Apr 2027", contributionRupees: 9400, scheduledPayoutRupees: 103480 },
      { cycleNumber: 7, monthLabel: "May 2027", contributionRupees: 9500, scheduledPayoutRupees: 106120 },
      { cycleNumber: 8, monthLabel: "Jun 2027", contributionRupees: 9600, scheduledPayoutRupees: 108780 },
      { cycleNumber: 9, monthLabel: "Jul 2027", contributionRupees: 9700, scheduledPayoutRupees: 111440 },
      { cycleNumber: 10, monthLabel: "Aug 2027", contributionRupees: 9800, scheduledPayoutRupees: 114600 },
      { cycleNumber: 11, monthLabel: "Sep 2027", contributionRupees: 9900, scheduledPayoutRupees: 117760 },
      { cycleNumber: 12, monthLabel: "Oct 2027", contributionRupees: 10000, scheduledPayoutRupees: 120920 },
    ],
  },
  {
    key: "PLAN_D_12M_1000",
    titleEn: "Reference Plan D — 12-Month ₹1,000",
    titleTa: "மாதிரி திட்டம் D — 12 மாத ₹1,000",
    subtitleEn: "Starts Nov 2026 • Contribution ₹900–₹1,000 • Payout ₹9,520–₹12,140",
    subtitleTa: "தொடக்கம் நவ 2026 • தவணை ₹900–₹1,000 • தொகை ₹9,520–₹12,140",
    defaultStartMonth: "2026-11",
    durationCycles: 12,
    collectionFrequency: "MONTHLY",
    rows: [
      { cycleNumber: 1, monthLabel: "Nov 2026", contributionRupees: 1000, scheduledPayoutRupees: 9520 },
      { cycleNumber: 2, monthLabel: "Dec 2026", contributionRupees: 900, scheduledPayoutRupees: 9640 },
      { cycleNumber: 3, monthLabel: "Jan 2027", contributionRupees: 910, scheduledPayoutRupees: 9760 },
      { cycleNumber: 4, monthLabel: "Feb 2027", contributionRupees: 920, scheduledPayoutRupees: 9880 },
      { cycleNumber: 5, monthLabel: "Mar 2027", contributionRupees: 930, scheduledPayoutRupees: 10100 },
      { cycleNumber: 6, monthLabel: "Apr 2027", contributionRupees: 940, scheduledPayoutRupees: 10370 },
      { cycleNumber: 7, monthLabel: "May 2027", contributionRupees: 950, scheduledPayoutRupees: 10640 },
      { cycleNumber: 8, monthLabel: "Jun 2027", contributionRupees: 960, scheduledPayoutRupees: 10910 },
      { cycleNumber: 9, monthLabel: "Jul 2027", contributionRupees: 970, scheduledPayoutRupees: 11180 },
      { cycleNumber: 10, monthLabel: "Aug 2027", contributionRupees: 980, scheduledPayoutRupees: 11500 },
      { cycleNumber: 11, monthLabel: "Sep 2027", contributionRupees: 990, scheduledPayoutRupees: 11820 },
      { cycleNumber: 12, monthLabel: "Oct 2027", contributionRupees: 1000, scheduledPayoutRupees: 12140 },
    ],
  },
  {
    key: "PLAN_E_12M_2500",
    titleEn: "Reference Plan E — 12-Month ₹2,500",
    titleTa: "மாதிரி திட்டம் E — 12 மாத ₹2,500",
    subtitleEn: "Starts Nov 2026 • Contribution ₹2,250–₹2,500 • Payout ₹23,790–₹30,230",
    subtitleTa: "தொடக்கம் நவ 2026 • தவணை ₹2,250–₹2,500 • தொகை ₹23,790–₹30,230",
    defaultStartMonth: "2026-11",
    durationCycles: 12,
    collectionFrequency: "MONTHLY",
    rows: [
      { cycleNumber: 1, monthLabel: "Nov 2026", contributionRupees: 2500, scheduledPayoutRupees: 23790 },
      { cycleNumber: 2, monthLabel: "Dec 2026", contributionRupees: 2250, scheduledPayoutRupees: 24080 },
      { cycleNumber: 3, monthLabel: "Jan 2027", contributionRupees: 2275, scheduledPayoutRupees: 24370 },
      { cycleNumber: 4, monthLabel: "Feb 2027", contributionRupees: 2300, scheduledPayoutRupees: 24660 },
      { cycleNumber: 5, monthLabel: "Mar 2027", contributionRupees: 2325, scheduledPayoutRupees: 25200 },
      { cycleNumber: 6, monthLabel: "Apr 2027", contributionRupees: 2350, scheduledPayoutRupees: 25865 },
      { cycleNumber: 7, monthLabel: "May 2027", contributionRupees: 2375, scheduledPayoutRupees: 26530 },
      { cycleNumber: 8, monthLabel: "Jun 2027", contributionRupees: 2400, scheduledPayoutRupees: 27195 },
      { cycleNumber: 9, monthLabel: "Jul 2027", contributionRupees: 2425, scheduledPayoutRupees: 27860 },
      { cycleNumber: 10, monthLabel: "Aug 2027", contributionRupees: 2450, scheduledPayoutRupees: 28650 },
      { cycleNumber: 11, monthLabel: "Sep 2027", contributionRupees: 2475, scheduledPayoutRupees: 29440 },
      { cycleNumber: 12, monthLabel: "Oct 2027", contributionRupees: 2500, scheduledPayoutRupees: 30230 },
    ],
  },
] as const;

export function templateToEditableRows(templateKey: string): ElaEditableRow[] {
  const found = ELA_REFERENCE_TEMPLATES.find((tpl) => tpl.key === templateKey);
  if (!found) return [];
  return found.rows.map((r) => ({
    cycleNumber: r.cycleNumber,
    monthLabel: r.monthLabel ?? "",
    dueDate: "",
    contributionRupees: String(r.contributionRupees),
    scheduledPayoutRupees: String(r.scheduledPayoutRupees),
  }));
}

export function buildBlankElaRows(count: number, existing: ElaEditableRow[] = []): ElaEditableRow[] {
  const safeCount = Math.max(1, Math.min(120, Math.floor(count) || 1));
  const byNum = new Map(existing.map((r) => [r.cycleNumber, r]));
  const rows: ElaEditableRow[] = [];
  for (let i = 1; i <= safeCount; i += 1) {
    const prev = byNum.get(i);
    rows.push(
      prev ?? {
        cycleNumber: i,
        monthLabel: "",
        dueDate: "",
        contributionRupees: "",
        scheduledPayoutRupees: "",
      },
    );
  }
  return rows;
}

export function isValidIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
}

export interface ElaCycleInputPayload {
  cycleNumber: number;
  dueDate?: string;
  monthLabel?: string;
  contributionPaise: number;
  scheduledPayoutPaise: number;
}

export interface ElaScheduleValidationResult {
  valid: boolean;
  errors: string[];
  cycles: ElaCycleInputPayload[];
}

export function validateElaEditableRows(
  rows: ElaEditableRow[],
  expectedDurationCycles: number,
): ElaScheduleValidationResult {
  const errors: string[] = [];
  const cycles: ElaCycleInputPayload[] = [];

  if (!Number.isInteger(expectedDurationCycles) || expectedDurationCycles < 1 || expectedDurationCycles > 120) {
    errors.push("Duration cycles must be an integer between 1 and 120.");
    return { valid: false, errors, cycles };
  }

  if (rows.length !== expectedDurationCycles) {
    errors.push(
      `Schedule row count (${rows.length}) must match duration (${expectedDurationCycles} cycles).`,
    );
  }

  const seen = new Set<number>();

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]!;
    const expectedCycle = i + 1;

    if (!Number.isInteger(row.cycleNumber) || row.cycleNumber < 1 || row.cycleNumber > expectedDurationCycles) {
      errors.push(`Row ${i + 1}: invalid cycle number (${row.cycleNumber}).`);
      continue;
    }

    if (seen.has(row.cycleNumber)) {
      errors.push(`Duplicate cycle number: Cycle ${row.cycleNumber}.`);
      continue;
    }
    seen.add(row.cycleNumber);

    if (row.cycleNumber !== expectedCycle) {
      errors.push(
        `Incorrect cycle ordering at row ${i + 1}: expected Cycle ${expectedCycle}, got Cycle ${row.cycleNumber}.`,
      );
    }

    const contribStr = row.contributionRupees.trim();
    const payoutStr = row.scheduledPayoutRupees.trim();

    if (!contribStr) {
      errors.push(`Cycle ${row.cycleNumber}: contribution amount is required.`);
    }
    if (!payoutStr) {
      errors.push(`Cycle ${row.cycleNumber}: scheduled payout amount is required.`);
    }

    const contributionPaise = contribStr ? rupeesToPaise(contribStr) : null;
    const scheduledPayoutPaise = payoutStr ? rupeesToPaise(payoutStr) : null;

    if (contribStr && contributionPaise === null) {
      errors.push(`Cycle ${row.cycleNumber}: invalid contribution amount "${contribStr}".`);
    } else if (contributionPaise !== null && (contributionPaise < ELA_MIN_PAISE || contributionPaise > ELA_MAX_PAISE)) {
      errors.push(
        `Cycle ${row.cycleNumber}: contribution must be between ₹1 and ₹${ELA_MAX_RUPEES.toLocaleString("en-IN")}.`,
      );
    }

    if (payoutStr && scheduledPayoutPaise === null) {
      errors.push(`Cycle ${row.cycleNumber}: invalid payout amount "${payoutStr}".`);
    } else if (
      scheduledPayoutPaise !== null &&
      (scheduledPayoutPaise < ELA_MIN_PAISE || scheduledPayoutPaise > ELA_MAX_PAISE)
    ) {
      errors.push(
        `Cycle ${row.cycleNumber}: payout must be between ₹1 and ₹${ELA_MAX_RUPEES.toLocaleString("en-IN")}.`,
      );
    }

    const dueDateTrimmed = row.dueDate.trim();
    if (dueDateTrimmed && !isValidIsoCalendarDate(dueDateTrimmed)) {
      errors.push(`Cycle ${row.cycleNumber}: due date "${dueDateTrimmed}" must be YYYY-MM-DD.`);
    }

    if (contributionPaise !== null && scheduledPayoutPaise !== null) {
      cycles.push({
        cycleNumber: row.cycleNumber,
        monthLabel: row.monthLabel.trim() || undefined,
        dueDate: dueDateTrimmed || undefined,
        contributionPaise,
        scheduledPayoutPaise,
      });
    }
  }

  for (let expected = 1; expected <= expectedDurationCycles; expected += 1) {
    if (!seen.has(expected)) {
      errors.push(`Missing Cycle ${expected} in schedule.`);
    }
  }

  return {
    valid: errors.length === 0 && cycles.length === expectedDurationCycles,
    errors,
    cycles,
  };
}

/**
 * Parses pasted or CSV rows of format:
 *   cycle, contribution, payout [, monthLabel [, dueDate]]
 * OR without cycle number when rows are sequential:
 *   contribution, payout
 * Supports comma, tab, or pipe delimiters; ignores header row if present.
 */
export function parseElaScheduleText(rawText: string): {
  rows: ElaEditableRow[];
  errors: string[];
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ["Input is empty. Provide at least one cycle row."] };
  }

  const rows: ElaEditableRow[] = [];
  const errors: string[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx]!;
    // Split on tab, pipe, or comma (while respecting simple quoted CSV cells)
    const cells = line.includes("\t")
      ? line.split("\t")
      : line.includes("|")
        ? line.split("|")
        : line.split(",");
    const cleaned = cells.map((c) => c.trim().replace(/^"|"$/g, ""));

    // Skip header row if first cell contains letters like "cycle" or "month"
    if (idx === 0 && /[a-zA-Z]/.test(cleaned[0] ?? "") && /cycle|contrib|payout/i.test(line)) {
      continue;
    }

    if (cleaned.length < 2 || cleaned.length > 5) {
      errors.push(`Line ${idx + 1}: malformed row ("${line}"). Expected 2 to 5 columns.`);
      continue;
    }

    // Detect whether col 0 is cycleNumber or contribution
    let cycleNumber: number;
    let contributionRaw: string;
    let payoutRaw: string;
    let monthLabel = "";
    let dueDate = "";

    if (cleaned.length === 2) {
      cycleNumber = rows.length + 1;
      contributionRaw = cleaned[0] ?? "";
      payoutRaw = cleaned[1] ?? "";
    } else {
      const parsedCycle = Number(cleaned[0]);
      if (!Number.isInteger(parsedCycle) || parsedCycle < 1) {
        errors.push(`Line ${idx + 1}: invalid cycle number "${cleaned[0]}".`);
        continue;
      }
      cycleNumber = parsedCycle;
      contributionRaw = cleaned[1] ?? "";
      payoutRaw = cleaned[2] ?? "";
      monthLabel = cleaned[3] ?? "";
      dueDate = cleaned[4] ?? "";
    }

    const contribClean = contributionRaw.replace(/[₹,\s]/g, "");
    const payoutClean = payoutRaw.replace(/[₹,\s]/g, "");

    if (rupeesToPaise(contribClean) === null) {
      errors.push(`Line ${idx + 1}: invalid contribution "${contributionRaw}".`);
      continue;
    }
    if (rupeesToPaise(payoutClean) === null) {
      errors.push(`Line ${idx + 1}: invalid payout "${payoutRaw}".`);
      continue;
    }
    if (dueDate && !isValidIsoCalendarDate(dueDate)) {
      errors.push(`Line ${idx + 1}: invalid due date "${dueDate}". Expected YYYY-MM-DD.`);
      continue;
    }

    rows.push({
      cycleNumber,
      monthLabel,
      dueDate,
      contributionRupees: contribClean,
      scheduledPayoutRupees: payoutClean,
    });
  }

  if (rows.length === 0 && errors.length === 0) {
    errors.push("No valid schedule rows found in input.");
  }

  return { rows, errors };
}

export function elaCyclesToEditableRows(cycles: ElaChitCycle[]): ElaEditableRow[] {
  return cycles.map((c) => ({
    cycleNumber: c.cycleNumber,
    monthLabel: c.monthLabel ?? "",
    dueDate: c.dueDate ?? "",
    contributionRupees: String(c.contributionPaise / 100),
    scheduledPayoutRupees: String(c.scheduledPayoutPaise / 100),
  }));
}
