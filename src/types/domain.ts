export type Locale = "en" | "ta";

export type ThemeMode = "light" | "dark";

export type UserRole = "ADMIN" | "MEMBER";

export type PermissionCode =
  | "groups:read"
  | "groups:write"
  | "groups:activate"
  | "members:read"
  | "members:write"
  | "collections:read"
  | "payments:record"
  | "payments:verify"
  | "payments:reverse"
  | "payouts:manage"
  | "payouts:approve"
  | "payouts:confirm"
  | "savings:manage"
  | "receipts:read"
  | "reports:export"
  | "announcements:manage"
  | "users:manage"
  | "audit:read"
  | "settings:manage";

export type GroupType = "FIXED_CHIT" | "AMAVASAI_SAVINGS";

export type GroupStatus =
  | "DRAFT"
  | "UPCOMING"
  | "ACTIVE"
  | "COMPLETED"
  | "ARCHIVED";

export type MemberStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export type PaymentStatus =
  | "UPCOMING"
  | "PENDING"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "OTHER";

export type VerificationStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "REVERSED";

export type PayoutStatus =
  | "SCHEDULED"
  | "PENDING"
  | "APPROVED"
  | "PAID"
  | "REVERSED";

export type EnrollmentPayoutStatus =
  | "NOT_RECEIVED"
  | "SCHEDULED"
  | "RECEIVED"
  | "REVERSED";

export type NotificationType =
  | "UPCOMING_REMINDER"
  | "OVERDUE_REMINDER"
  | "PAYMENT_RECORDED"
  | "PAYMENT_VERIFIED"
  | "PAYOUT_SCHEDULED"
  | "PAYOUT_COMPLETED"
  | "GROUP_ANNOUNCEMENT"
  | "GROUP_COMPLETION"
  | "SECURITY_ALERT";

export interface DemoUser {
  id: string;
  mobile: string;
  fullName: string;
  fullNameTa?: string;
  role: UserRole;
  memberId?: string;
  permissions: PermissionCode[];
  preferredLang: Locale;
  mustChangePassword: boolean;
  status: "ACTIVE" | "LOCKED" | "DISABLED";
  lastLoginAt: string;
}

export interface PayoutScheduleSlot {
  monthNumber: number;
  periodLabel: string;
  dueDate: string;
  payoutAmountPaise: number;
  label: string;
}

export interface AmavasaiMonthSchedule {
  monthNumber: number;
  periodLabel: string;
  amavasaiDate: string; // ISO YYYY-MM-DD
}

export interface SavingsGroup {
  id: string;
  groupCode: string;
  name: string;
  nameTa: string;
  type: GroupType;
  status: GroupStatus;
  startDate: string;
  endDate: string;
  durationMonths: number;
  currentMonthNumber: number;
  capacity: number;
  enrolledCount: number;
  initialPayoutAmountPaise: number;
  baseContributionPaise: number;
  monthlyInterestPaise: number;
  /** Maintained for backward compatibility with post-payout increment checks; equals monthlyInterestPaise */
  postPayoutIncrementPaise: number;
  dueDayOfMonth: number;
  allowMultipleSlots: boolean;
  scheduleApproved: boolean;
  payoutSchedule: PayoutScheduleSlot[];
  amavasaiSchedule: AmavasaiMonthSchedule[];
  ruleVersion: number;
  notes: string;
}

export interface Member {
  id: string;
  memberCode: string;
  fullName: string;
  mobile: string;
  altMobile?: string;
  email?: string;
  address?: string;
  joiningDate: string;
  status: MemberStatus;
  preferredLang: Locale;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupEnrollment {
  id: string;
  groupId: string;
  memberId: string;
  slotNumber: number;
  status: "ACTIVE" | "COMPLETED" | "EXITED";
  payoutReceived: boolean;
  payoutMonth: number | null;
  enrolledAt: string;
}

export interface ContributionObligation {
  id: string;
  groupId: string;
  enrollmentId: string;
  memberId: string;
  monthNumber: number;
  periodLabel: string;
  dueDate: string;
  baseAmountPaise: number;
  additionalAmountPaise: number;
  totalExpectedPaise: number;
  paidAmountPaise: number;
  status: PaymentStatus;
}

export interface PaymentRecord {
  id: string;
  paymentCode: string;
  receiptNumber: string;
  groupId: string;
  memberId: string;
  enrollmentId: string;
  obligationId: string;
  monthNumber: number;
  paymentDate: string;
  amountPaise: number;
  method: PaymentMethod;
  transactionRef?: string;
  notes?: string;
  recordedBy: string;
  verifiedBy?: string;
  verificationStatus: VerificationStatus;
  reversalReason?: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  payoutCode: string;
  receiptNumber?: string;
  groupId: string;
  enrollmentId: string;
  memberId: string;
  monthNumber: number;
  amountPaise: number;
  status: PayoutStatus;
  scheduledDate: string;
  payoutDate?: string;
  method?: PaymentMethod;
  transactionRef?: string;
  notes?: string;
  approvedBy?: string;
  confirmedBy?: string;
  reversalReason?: string;
}

export interface SavingsTransaction {
  id: string;
  receiptNumber: string;
  groupId: string;
  enrollmentId: string;
  memberId: string;
  monthNumber: number;
  amavasaiDate: string;
  amountPaise: number;
  method: PaymentMethod;
  transactionRef?: string;
  notes?: string;
  verificationStatus: VerificationStatus;
  recordedBy: string;
  createdAt: string;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  receiptType: "CONTRIBUTION" | "PAYOUT" | "SAVINGS";
  sourceId: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  groupId: string;
  groupName: string;
  groupNameTa: string;
  periodLabel: string;
  paymentDate: string;
  amountPaise: number;
  outstandingAfterPaise: number;
  method: PaymentMethod;
  transactionRef?: string;
  recordedBy: string;
  generatedAt: string;
  status: "ACTIVE" | "CANCELLED";
}

export interface Announcement {
  id: string;
  groupId: string | "ALL";
  title: string;
  titleTa: string;
  body: string;
  bodyTa: string;
  publishedAt: string;
  publishedBy: string;
  pinned: boolean;
}

export interface AppNotification {
  id: string;
  memberId: string | "ADMIN";
  type: NotificationType;
  title: string;
  titleTa: string;
  message: string;
  messageTa: string;
  createdAt: string;
  isRead: boolean;
  actionHref?: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  previousValue?: string;
  updatedValue?: string;
  reason?: string;
  timestamp: string;
}

export interface AppSettings {
  organizationName: string;
  organizationNameTa: string;
  tagline: string;
  defaultDueDay: number;
  timezone: "Asia/Kolkata";
  currency: "INR";
  whatsappEnabled: boolean;
  whatsappProvider: "disabled" | "mock" | "meta";
  internalAdvancesEnabled: boolean;
  demoMode: boolean;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
}
