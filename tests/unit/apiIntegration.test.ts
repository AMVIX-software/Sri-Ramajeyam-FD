import {
  rupeesToPaise,
  formatPaiseToINR,
  formatPaiseToExactINR,
  formatBpsToPercent,
  formatDateDDMMYYYY,
  normalizeIndianPhoneToE164,
  maskMobile,
  sanitizeSpreadsheetCell,
  extractFilenameFromDisposition,
  generateIdempotencyKey,
} from "@/lib/format";
import { NormalizedApiError } from "@/types/api";
import { queryKeys } from "@/hooks/queries/query-keys";

describe("Phase 9 Frontend Integration Helpers", () => {
  describe("rupeesToPaise & INR formatting (no float drift)", () => {
    it("converts valid decimal strings and comma-formatted numbers accurately to integer paise", () => {
      expect(rupeesToPaise("2100")).toBe(210000);
      expect(rupeesToPaise("1,07,000")).toBe(10700000);
      expect(rupeesToPaise("19.99")).toBe(1999);
      expect(rupeesToPaise("0.1")).toBe(10);
      expect(rupeesToPaise(4000)).toBe(400000);
    });

    it("rejects invalid inputs and >2 decimal places", () => {
      expect(rupeesToPaise("")).toBeNull();
      expect(rupeesToPaise("10.123")).toBeNull();
      expect(rupeesToPaise("abc")).toBeNull();
    });

    it("formats paise cleanly into en-IN INR currency", () => {
      expect(formatPaiseToINR(10700000)).toBe("₹1,07,000");
      expect(formatPaiseToINR(null)).toBe("₹0");
      expect(formatPaiseToExactINR(210050)).toBe("₹2,100.50");
      expect(formatBpsToPercent(100)).toBe("1%");
      expect(formatBpsToPercent(125)).toBe("1.25%");
    });
  });

  describe("Indian phone normalization & masking", () => {
    it("normalizes 10-digit, 0-prefixed, and +91 formatted mobile numbers to E.164", () => {
      expect(normalizeIndianPhoneToE164("9876543210")).toBe("+919876543210");
      expect(normalizeIndianPhoneToE164("09876543210")).toBe("+919876543210");
      expect(normalizeIndianPhoneToE164("+91 98765-43210")).toBe("+919876543210");
      expect(normalizeIndianPhoneToE164("919876543210")).toBe("+919876543210");
    });

    it("rejects invalid phone numbers and masks displayed numbers", () => {
      expect(normalizeIndianPhoneToE164("1234567890")).toBeNull();
      expect(normalizeIndianPhoneToE164("98765")).toBeNull();
      expect(maskMobile("+919876543210")).toBe("••••••3210");
    });
  });

  describe("IST date formatting", () => {
    it("formats YYYY-MM-DD calendar strings without timezone day shift", () => {
      expect(formatDateDDMMYYYY("2026-04-01")).toBe("01/04/2026");
      expect(formatDateDDMMYYYY("2026-01-17")).toBe("17/01/2026");
    });

    it("formats UTC timestamps in Asia/Kolkata", () => {
      // 2026-03-31T19:00:00Z is 2026-04-01 00:30:00 IST
      expect(formatDateDDMMYYYY("2026-03-31T19:00:00.000Z")).toBe("01/04/2026");
    });
  });

  describe("Spreadsheet injection prevention & download headers", () => {
    it("sanitizes leading formula trigger characters per CWE-1236", () => {
      expect(sanitizeSpreadsheetCell("=SUM(A1:A2)")).toBe("\"'=SUM(A1:A2)\"");
      expect(sanitizeSpreadsheetCell("+1234")).toBe("\"'+1234\"");
      expect(sanitizeSpreadsheetCell("-500")).toBe("\"'-500\"");
      expect(sanitizeSpreadsheetCell("@cmd")).toBe("\"'@cmd\"");
      expect(sanitizeSpreadsheetCell('Normal "Text"')).toBe('"Normal ""Text"""');
    });

    it("parses Content-Disposition filenames safely", () => {
      expect(
        extractFilenameFromDisposition(
          "attachment; filename*=UTF-8''Receipt%20RCP-001.pdf",
          "fallback.pdf",
        ),
      ).toBe("Receipt RCP-001.pdf");
      expect(
        extractFilenameFromDisposition('attachment; filename="cash-book.xlsx"', "fallback.xlsx"),
      ).toBe("cash-book.xlsx");
      expect(
        extractFilenameFromDisposition('attachment; filename="../../evil.csv"', "fallback.csv"),
      ).toBe(".._.._evil.csv");
      expect(extractFilenameFromDisposition(undefined, "default.pdf")).toBe("default.pdf");
    });

    it("generates bounded unique idempotency keys", () => {
      const k1 = generateIdempotencyKey("pay");
      const k2 = generateIdempotencyKey("pay");
      expect(k1.startsWith("pay-")).toBe(true);
      expect(k1.length).toBeLessThanOrEqual(120);
      expect(k1).not.toBe(k2);
    });
  });

  describe("NormalizedApiError & queryKeys", () => {
    it("derives status booleans and extracts field errors cleanly", () => {
      const err = new NormalizedApiError({
        message: "Validation failed",
        statusCode: 400,
        errors: ["amountPaise must be an integer", "groupId is required"],
      });
      expect(err.isUnauthorized).toBe(false);
      expect(err.fieldErrors.amountPaise).toBe("amountPaise must be an integer");
      expect(err.fieldErrors.groupId).toBe("groupId is required");

      const conflict = new NormalizedApiError({
        message: "Duplicate idempotency key",
        statusCode: 409,
      });
      expect(conflict.isConflict).toBe(true);
    });

    it("constructs stable, scoped TanStack Query keys", () => {
      expect(queryKeys.members.list({ page: 1 })).toEqual(["members", "list", { page: 1 }]);
      expect(queryKeys.fundChit.termDetail("t1")).toEqual(["fund-chit", "term", "t1"]);
    });
  });
});
