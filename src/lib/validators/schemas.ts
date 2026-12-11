import { z } from "zod";
import { normalizeIndianPhoneToE164 } from "@/lib/format";

export const indianMobileSchema = z
  .string()
  .trim()
  .refine((val) => normalizeIndianPhoneToE164(val) !== null, {
    message: "Enter a valid 10-digit Indian mobile number (or +91 format)",
  });

export const loginSchema = z.object({
  mobile: indianMobileSchema,
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const otpRequestSchema = z.object({
  mobile: indianMobileSchema,
});

export const verifyOtpSchema = z.object({
  mobile: indianMobileSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit number"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(12, "New password must be at least 12 characters")
      .max(72, "New password cannot exceed 72 characters")
      .regex(/[A-Z]/, "Must include at least one uppercase letter")
      .regex(/[0-9]/, "Must include at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const memberFormSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(100),
  phoneNumber: indianMobileSchema,
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(250).optional(),
  nomineeName: z.string().trim().max(100).optional(),
  nomineeRelationship: z.string().trim().max(60).optional(),
  nomineePhoneNumber: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || normalizeIndianPhoneToE164(val) !== null,
      "Invalid nominee mobile number",
    ),
  joinedAt: z.string().min(1, "Joining date is required"),
  notes: z.string().trim().max(500).optional(),
  enableLogin: z.boolean().default(false),
  password: z
    .string()
    .optional()
    .refine(
      (val) => !val || (val.length >= 12 && val.length <= 72),
      "Password must be 12–72 characters when provided",
    ),
});

export const createRegularGroupSchema = z.object({
  groupCode: z
    .string()
    .trim()
    .max(30)
    .regex(/^[A-Za-z0-9-]*$/, "Alphanumeric and hyphens only")
    .optional()
    .or(z.literal("")),
  name: z.string().trim().min(2, "Group name is required").max(120),
  description: z.string().trim().max(500).optional(),
  initialPayoutRupees: z.coerce.number().min(100, "Minimum ₹100"),
  baseContributionRupees: z.coerce.number().min(10, "Minimum ₹10"),
  monthlyInterestRupees: z.coerce.number().min(0, "Increment cannot be negative"),
  durationMonths: z.coerce.number().int().min(1).max(120),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
  dueDay: z.coerce.number().int().min(1).max(28),
});

export const recordPaymentSchema = z.object({
  obligationId: z.string().min(1, "Select an obligation"),
  amountRupees: z.coerce.number().positive("Amount must be greater than ₹0"),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER"]),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  referenceNumber: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});
