import { format, parseISO, isValid } from "date-fns";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrExactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise to INR currency string (e.g. 210000 -> "₹2,100").
 */
export function formatPaiseToINR(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "₹0";
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  return inrFormatter.format(safePaise / 100);
}

/**
 * Formats integer paise to INR currency string with 2 decimal places when exact precision is preferred.
 */
export function formatPaiseToExactINR(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "₹0.00";
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  return inrExactFormatter.format(safePaise / 100);
}

/**
 * Parses a decimal rupee input (string or number) safely into integer paise without floating-point drift.
 * Returns null when invalid or exceeding 2 decimal places.
 */
export function rupeesToPaise(input: string | number): number | null {
  const raw = typeof input === "number" ? String(input) : input.trim().replace(/,/g, "");
  if (!raw) return null;
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const sign = match[1] === "-" ? -1 : 1;
  const whole = Number.parseInt(match[2]!, 10);
  const fracStr = (match[3] ?? "").padEnd(2, "0");
  const frac = Number.parseInt(fracStr || "0", 10);
  const result = sign * (whole * 100 + frac);
  return Number.isSafeInteger(result) ? result : null;
}

export function formatBpsToPercent(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) return "—";
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`;
}

/**
 * Formats an ISO date or YYYY-MM-DD string to DD/MM/YYYY without shifting YYYY-MM-DD dates by timezone.
 */
export function formatDateDDMMYYYY(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "—";
  if (dateInput instanceof Date) {
    return isValid(dateInput) ? format(dateInput, "dd/MM/yyyy") : "—";
  }
  const trimmed = dateInput.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
  }
  const parsed = parseISO(trimmed);
  if (!isValid(parsed)) return trimmed;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

export function formatDateTimeIST(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "—";
  const parsed = dateInput instanceof Date ? dateInput : parseISO(dateInput);
  if (!isValid(parsed)) return String(dateInput);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(parsed);
}

export function getTodayIstDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * Normalizes an Indian mobile input to 10-digit or E.164 +91XXXXXXXXXX representation.
 */
export function normalizeIndianPhoneToE164(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "").trim();
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned;
  if (/^91[6-9]\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned.slice(1)}`;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

/**
 * Masks sensitive mobile numbers where appropriate while keeping last 4 digits readable.
 */
export function maskMobile(mobile: string): string {
  if (mobile.length < 4) return mobile;
  return `••••••${mobile.slice(-4)}`;
}

/**
 * Prevents spreadsheet formula injection (CWE-1236) on CSV/Excel exports.
 */
export function sanitizeSpreadsheetCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  const needsEscape = /^[=+\-@\t\r]/.test(str);
  const safe = needsEscape ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function extractFilenameFromDisposition(
  headerValue: string | null | undefined,
  fallback: string,
): string {
  if (!headerValue) return fallback;
  const starMatch = /filename\*=UTF-8''([^;]+)/i.exec(headerValue);
  if (starMatch?.[1]) {
    try {
      return decodeURIComponent(starMatch[1].replace(/["']/g, ""));
    } catch {
      return starMatch[1];
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(headerValue);
  if (plainMatch?.[1]) {
    return plainMatch[1].replace(/[\\/\r\n]/g, "_");
  }
  return fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateIdempotencyKey(prefix = "sr"): string {
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${uuid}`.slice(0, 120);
}
