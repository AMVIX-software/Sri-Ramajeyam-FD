import type { ReportEnvelope } from "@/types/api";

// ============================================================================
// Core & Authentication Enums / Types
// ============================================================================

export type BackendUserRole = "ADMIN" | "MEMBER";
export type BackendUserStatus = "ACTIVE" | "INACTIVE";
export type BackendMemberStatus = "ACTIVE" | "INACTIVE";
export type BackendGroupType = "FIXED_CHIT" | "FUND_CHIT" | "ELA_CHIT" | "AMAVASAI_SAVINGS";
export type ElaCollectionFrequency = "MONTHLY" | "BIWEEKLY" | "WEEKLY" | "CUSTOM";
export type ElaScheduleMode = "MANUAL" | "TEMPLATE" | "CSV";
export type BackendGroupStatus = "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type BackendEnrollmentStatus = "ACTIVE" | "CANCELLED" | "COMPLETED";
export type BackendEnrollmentPayoutStatus = "NOT_RECEIVED" | "RECEIVED";
export type ObligationPaymentStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID";
export type BackendPaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
export type BackendPaymentStatus = "CONFIRMED" | "REVERSED";
export type PayoutRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "AWAITING_FUNDS"
  | "RESERVED"
  | "DISBURSED"
  | "REJECTED"
  | "CANCELLED"
  | "TRANSFERRED_TO_MATURITY";
export type PayoutType = "REGULAR" | "MATURITY";
export type PayoutRecordStatus = "COMPLETED";
export type FundReservationStatus = "ACTIVE" | "RELEASED" | "CONSUMED";
export type FundReservationReferenceType = "PAYOUT_REQUEST" | "MATURITY_SETTLEMENT";
export type MaturityReviewStatus = "PENDING" | "REVIEW_REQUIRED" | "APPROVED" | "ON_HOLD";
export type MaturityDisbursementStatus =
  | "NOT_DISBURSED"
  | "AWAITING_FUNDS"
  | "RESERVED"
  | "DISBURSED";

export interface HealthStatusData {
  service: string;
  status: string;
  environment: string;
  timezone: string;
  currency: string;
  uptimeSeconds: number;
  database: { status: string; readyState: number };
  timestamp: string;
}

export interface SafeUser {
  id: string;
  name: string;
  phoneNumber: string;
  email: string | null;
  role: BackendUserRole;
  status: BackendUserStatus;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthLoginResult {
  accessToken: string;
  expiresIn: number;
  user: SafeUser;
}

export interface AuthRefreshResult {
  accessToken: string;
  expiresIn: number;
}

export interface OtpRequestResult {
  expiresIn: number;
  resendAfter: number;
}

// ============================================================================
// Members
// ============================================================================

export interface SafeMember {
  id: string;
  memberCode: string;
  userId: string | null;
  loginEnabled: boolean;
  name: string;
  phoneNumber: string;
  email: string | null;
  address: string | null;
  nomineeName: string | null;
  nomineeRelationship: string | null;
  nomineePhoneNumber: string | null;
  joinedAt: string;
  status: BackendMemberStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberGroupEnrollmentItem {
  enrollmentId: string;
  enrollmentCode: string;
  enrollmentNumber: number;
  joiningMonthNumber: number;
  status: BackendEnrollmentStatus;
  confirmedPayoutMonth: number | null;
  enrolledAt: string;
}

export interface MemberGroupSummaryItem {
  groupId: string;
  groupCode: string;
  groupName: string;
  groupType: BackendGroupType;
  groupStatus: BackendGroupStatus;
  durationMonths: number;
  baseContributionPaise: number | null;
  monthlyInterestPaise: number | null;
  chitCount: number;
  enrollments: MemberGroupEnrollmentItem[];
}

export interface MemberDetailsView extends SafeMember {
  distinctGroupCount: number;
  totalEnrollments: number;
  groups: MemberGroupSummaryItem[];
}

export interface MemberEnrollmentListItem {
  enrollmentId: string;
  enrollmentCode: string;
  enrollmentNumber: number;
  joiningMonthNumber: number;
  groupId: string;
  groupCode: string;
  groupName: string;
  groupStatus: string;
  groupType: string;
  status: string;
  confirmedPayoutMonth: number | null;
  enrolledAt: string;
}

// ============================================================================
// Regular Chit Groups, Enrollments, Obligations, Collections, Payments
// ============================================================================

export interface PayoutScheduleItem {
  monthNumber: number;
  monthCode: string;
  monthLabel: string;
  dueDate: string;
  baseContributionPaise: number;
  payoutAmountPaise: number;
}

export interface ElaChitCycle {
  cycleNumber: number;
  dueDate?: string | null;
  monthLabel?: string | null;
  contributionPaise: number;
  scheduledPayoutPaise: number;
}

export interface ElaSchedulePreviewView {
  durationCycles: number;
  startMonth: string;
  endMonth: string;
  collectionFrequency: ElaCollectionFrequency;
  totalContributionPerMemberPaise: number;
  minContributionPaise: number;
  maxContributionPaise: number;
  minPayoutPaise: number;
  maxPayoutPaise: number;
  cycles: ElaChitCycle[];
}

export interface SafeGroupSummary {
  id: string;
  groupCode: string;
  name: string;
  description: string | null;
  type: BackendGroupType;
  initialPayoutPaise: number | null;
  baseContributionPaise: number | null;
  monthlyInterestPaise: number | null;
  monthlyPayoutIncrementPaise: number | null;
  postPayoutAdditionalPaise: number | null;
  postPayoutContributionPaise: number | null;
  firstMonthPayoutPaise: number | null;
  finalMonthPayoutPaise: number | null;
  durationMonths: number;
  distinctMemberCount: number;
  totalEnrollments: number;
  startMonth: string;
  endMonth: string;
  dueDay: number;
  currency: string;
  status: BackendGroupStatus;
  calculationVersion: number;
  collectionFrequency?: ElaCollectionFrequency | null;
  scheduleMode?: ElaScheduleMode | null;
  templateKey?: string | null;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GroupDetailsView extends SafeGroupSummary {
  payoutSchedule: PayoutScheduleItem[] | null;
  elaSchedule?: ElaChitCycle[] | null;
}

export interface SchedulePreviewView {
  durationMonths: number;
  startMonth: string;
  endMonth: string;
  dueDay: number;
  initialPayoutPaise: number;
  baseContributionPaise: number;
  monthlyInterestPaise: number;
  monthlyPayoutIncrementPaise: number;
  postPayoutAdditionalPaise: number;
  postPayoutContributionPaise: number;
  firstMonthPayoutPaise: number;
  finalMonthPayoutPaise: number;
  schedule: PayoutScheduleItem[];
}

export interface GroupEnrollmentRow {
  enrollmentId: string;
  enrollmentCode: string;
  enrollmentNumber: number;
  joiningMonthNumber: number;
  status: string;
  confirmedPayoutMonth: number | null;
  enrolledAt: string;
  member: {
    id: string;
    memberCode: string;
    name: string;
    phoneNumber: string;
    status: string;
  };
}

export interface LateEnrollmentInstallmentItem {
  monthNumber: number;
  monthCode: string;
  monthLabel: string;
  dueDate: string;
  amountPaise: number;
  installmentType: "PREVIOUS_INSTALLMENT" | "JOINING_MONTH_INSTALLMENT";
}

export interface LateEnrollmentCalculationResult {
  joiningMonthNumber: number;
  previousInstallmentCount: number;
  chitCount: number;
  baseContributionPaise: number;
  previousMonthDuesPaise: number;
  currentMonthDuePaise: number;
  totalJoiningMonthPayablePaise: number;
  totalPayableAllChitsPaise: number;
  perChitSchedule: LateEnrollmentInstallmentItem[];
}

export interface SafeEnrollment {
  id: string;
  enrollmentCode: string;
  enrollmentNumber: number;
  memberId: string;
  groupId: string;
  enrolledAt: string;
  joiningMonthNumber: number;
  status: BackendEnrollmentStatus;
  payoutStatus: BackendEnrollmentPayoutStatus;
  confirmedPayoutMonth: number | null;
  confirmedPayoutDate: string | null;
  confirmedPayoutAmountPaise: number | null;
  payoutId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnrollmentDetailsView extends SafeEnrollment {
  member: { id: string; memberCode: string; name: string; phoneNumber: string } | null;
  group: {
    id: string;
    groupCode: string;
    name: string;
    type: BackendGroupType;
    status: BackendGroupStatus;
    durationMonths: number;
    startMonth: string;
    dueDay: number;
    baseContributionPaise: number | null;
    monthlyInterestPaise: number | null;
  } | null;
  currentMonthContributionPaise: number | null;
  lateEnrollmentPreview: LateEnrollmentCalculationResult | null;
}

export interface SafeObligation {
  id: string;
  obligationCode: string;
  enrollmentId: string;
  memberId: string;
  groupId: string;
  monthNumber: number;
  obligationMonth: string;
  dueDate: string;
  baseContributionPaise: number;
  additionalContributionPaise: number;
  totalDuePaise: number;
  paidAmountPaise: number;
  outstandingAmountPaise: number;
  paymentStatus: ObligationPaymentStatus;
  isOverdue: boolean;
  calculationVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionItemView extends SafeObligation {
  member: { id: string; memberCode: string; name: string; phoneNumber: string } | null;
  group: { id: string; groupCode: string; name: string } | null;
  enrollment: { id: string; enrollmentCode: string; enrollmentNumber: number } | null;
}

export interface CollectionSummaryView {
  referenceMonthIst: string;
  totalApplicableInstallmentPaise: number;
  totalAllocatedToObligationsPaise: number;
  cashReceivedInPeriodPaise: number;
  totalOutstandingPaise: number;
  totalOverduePaise: number;
  currentMonthObligationPaise: number;
  previousMonthArrearsPaise: number;
  paidObligationCount: number;
  partiallyPaidObligationCount: number;
  unpaidObligationCount: number;
  distinctMemberCount: number;
  enrollmentCount: number;
}

export interface SafePayment {
  id: string;
  paymentCode: string;
  memberId: string;
  groupId: string;
  receivedAmountPaise: number;
  allocatedAmountPaise: number;
  paymentDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  status: BackendPaymentStatus;
  idempotencyKey: string;
  ledgerTransactionId: string;
  reversalLedgerTransactionId: string | null;
  reversalReason: string | null;
  reversedAt: string | null;
  reversedBy: string | null;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafePaymentAllocation {
  id: string;
  paymentId: string;
  obligationId: string;
  enrollmentId: string;
  allocatedAmountPaise: number;
  isReversed: boolean;
  reversedAt: string | null;
}

export interface PaymentDetailsView extends SafePayment {
  allocations: SafePaymentAllocation[];
}

export interface PaymentTransactionResult {
  payment: SafePayment;
  allocations: SafePaymentAllocation[];
  updatedObligations: Array<{
    obligationId: string;
    obligationCode: string;
    enrollmentId: string;
    monthNumber: number;
    obligationMonth: string;
    totalDuePaise: number;
    paidAmountPaise: number;
    outstandingAmountPaise: number;
    paymentStatus: ObligationPaymentStatus;
  }>;
  ledgerTransaction: { id: string; transactionCode: string };
  receipt: { id: string; receiptNumber: string; status: string };
}

// ============================================================================
// Payouts, Fund Reservations, Maturity Settlements & Ledger
// ============================================================================

export interface PayoutRequestView {
  requestId: string;
  requestCode: string;
  member: { id: string; memberCode: string; name: string; phoneNumber: string } | null;
  group: {
    id: string;
    groupCode: string;
    name: string;
    startMonth: string;
    durationMonths: number;
  } | null;
  enrollment: {
    id: string;
    enrollmentCode: string;
    enrollmentNumber: number;
    payoutStatus: string;
    confirmedPayoutMonth: number | null;
  } | null;
  requestedAt: string;
  requestedGroupMonth: number;
  originalQuotedAmountPaise: number;
  currentApplicableGroupMonth: number;
  currentApplicablePayoutPaise: number;
  payoutAmountDifferencePaise: number;
  approvedPayoutAmountPaise: number | null;
  approvedGroupMonth: number | null;
  confirmedApplicableAmountPaise: number | null;
  requiresUpdatedAmountConfirmation: boolean;
  outstandingInstallmentsPaise: number;
  outstandingDuesAtApprovalPaise: number | null;
  duesOverrideApproved: boolean;
  duesOverrideReason: string | null;
  actualGroupCashPaise: number | null;
  totalReservedFundsPaise: number | null;
  ownReservedAmountPaise: number | null;
  availableFundsPaise: number | null;
  usableFundsForRequestPaise: number | null;
  fundingShortfallPaise: number | null;
  status: PayoutRequestStatus;
  priorityRank: number | null;
  priorityReason: string | null;
  waitingDays: number;
  isMatured: boolean;
  requestNotes: string | null;
  fundReservationId: string | null;
  maturitySettlementId: string | null;
  payoutId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutRequestFundAvailabilityView {
  requestId: string;
  requestCode: string;
  currentApplicableGroupMonth: number;
  currentApplicablePayoutPaise: number;
  actualGroupCashPaise: number | null;
  totalReservedFundsPaise: number | null;
  ownReservedAmountPaise: number | null;
  availableFundsPaise: number | null;
  usableFundsForRequestPaise: number | null;
  fundingShortfallPaise: number | null;
  additionalReservationRequiredPaise: number | null;
}

export interface SafePayout {
  id: string;
  payoutCode: string;
  payoutRequestId: string | null;
  maturitySettlementId: string | null;
  enrollmentId: string;
  memberId: string;
  groupId: string;
  payoutType: PayoutType;
  requestedGroupMonth: number | null;
  originalQuotedAmountPaise: number;
  actualDisbursementGroupMonth: number;
  applicablePayoutGroupMonth: number;
  payoutAmountPaise: number;
  disbursementDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  calculationVersion: number;
  status: PayoutRecordStatus;
  fundReservationId: string | null;
  ledgerTransactionId: string;
  receiptId: string;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
}

export interface PayoutDisbursementResult {
  payout: SafePayout;
  ledgerTransaction: { id: string; transactionCode: string };
  receipt: { id: string; receiptNumber: string; receiptType: string };
  adjustedFutureObligationsCount: number;
  nextMonthInstallmentPaise: number | null;
}

export interface SafeFundReservation {
  id: string;
  reservationCode: string;
  groupId: string;
  enrollmentId: string;
  referenceType: FundReservationReferenceType;
  referenceId: string;
  reservedAmountPaise: number;
  status: FundReservationStatus;
  reservedBy: string;
  reservedAt: string;
  lastAdjustedBy: string | null;
  lastAdjustedAt: string | null;
  releasedBy: string | null;
  releasedAt: string | null;
  releaseReason: string | null;
  consumedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MaturitySettlementView {
  id: string;
  settlementCode: string;
  enrollmentId: string;
  memberId: string;
  groupId: string;
  originalPayoutRequestId: string | null;
  maturityDate: string;
  applicablePayoutGroupMonth: number;
  grossEntitlementPaise: number;
  totalContributionDuePaise: number;
  totalContributionPaidPaise: number;
  outstandingDuesAtReviewPaise: number;
  currentOutstandingDuesPaise: number;
  reviewStatus: MaturityReviewStatus;
  disbursementStatus: MaturityDisbursementStatus;
  reviewReason: string | null;
  reviewedAt: string | null;
  fundReservationId: string | null;
  payoutId: string | null;
  ledgerTransactionId: string | null;
  receiptId: string | null;
  ownReservedAmountPaise: number | null;
  availableFundsPaise: number | null;
  fundingShortfallPaise: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface GroupFundBalanceView {
  groupId: string;
  groupCode: string;
  groupName: string;
  currency: string;
  accountingModel: "OPERATIONAL_CASH_CLEARING";
  actualCashBalancePaise: number;
  reservedFundsPaise: number;
  availableFundsPaise: number;
  totalCollectionsPaise: number;
  totalPayoutsDisbursedPaise: number;
  cashInflowsPaise: number;
  cashOutflowsPaise: number;
  externalBorrowingsReceivedPaise: number;
  interGroupBorrowingsReceivedPaise: number;
  interGroupLendingOutflowsPaise: number;
  externalPrincipalRepaidPaise: number;
  interGroupPrincipalRepaidPaise: number;
  externalInterestPaidPaise: number;
  interGroupInterestPaidPaise: number;
  outstandingExternalPrincipalPaise: number;
  outstandingInterGroupPayablePaise: number;
  interGroupPrincipalReceivablePaise: number;
  outstandingInterestPayablePaise: number;
  interGroupInterestReceivablePaise: number;
  outstandingMemberInstallmentsPaise: number;
  asOfTimestamp: string;
}

// ============================================================================
// External Borrowing & Inter-Group Funding (Phase 6)
// ============================================================================

export type FundingSourceType = "INDIVIDUAL" | "ORGANIZATION";
export type FundingSourceStatus = "ACTIVE" | "INACTIVE";
export type BorrowingSourceType = "EXTERNAL" | "INTERNAL_GROUP";
export type BorrowingInterestType = "PERCENTAGE" | "FIXED_AMOUNT";
export type BorrowingAgreementStatus =
  | "PENDING"
  | "APPROVED"
  | "ACTIVE"
  | "PRINCIPAL_REPAID"
  | "CLOSED"
  | "CANCELLED";
export type BorrowingReceiptStatus =
  | "NOT_RECEIVED"
  | "PARTIALLY_RECEIVED"
  | "FULLY_RECEIVED"
  | "DRAWDOWN_CLOSED";
export type BorrowingRepaymentStatus =
  | "NOT_APPLICABLE"
  | "NOT_REPAID"
  | "PARTIALLY_REPAID"
  | "FULLY_REPAID";
export type InterestPaymentStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID";

export interface SafeFundingSource {
  id: string;
  fundingSourceCode: string;
  name: string;
  sourceType: FundingSourceType;
  phoneNumber: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  status: FundingSourceStatus;
  activeBorrowingCount: number;
  outstandingPrincipalPaise: number;
  outstandingInterestPaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface GroupBorrowingSummaryView {
  groupId: string;
  groupCode: string;
  groupName: string;
  totalApprovedBorrowingPaise: number;
  totalActualExternalBorrowingReceivedPaise: number;
  totalActualInterGroupBorrowingReceivedPaise: number;
  remainingApprovedDrawdownPaise: number;
  totalPrincipalRepaidPaise: number;
  outstandingExternalPrincipalPaise: number;
  outstandingInterGroupPrincipalPayablePaise: number;
  interGroupPrincipalReceivablePaise: number;
  totalInterestAccruedPaise: number;
  totalInterestPaidPaise: number;
  outstandingInterestPayablePaise: number;
  overdueInterestPaise: number;
  interGroupInterestReceivablePaise: number;
  actualGroupCashPaise: number;
  reservedFundsPaise: number;
  availableFundsPaise: number;
  activeBorrowingCount: number;
  closedBorrowingCount: number;
}

export interface BorrowingDetailsView {
  id: string;
  borrowingCode: string;
  borrowingGroupId: string;
  termId: string | null;
  sourceType: BorrowingSourceType;
  fundingSourceId: string | null;
  lendingGroupId: string | null;
  approvedPrincipalPaise: number;
  totalReceivedPrincipalPaise: number;
  undrawnApprovedPrincipalPaise: number;
  availableDrawdownPaise: number;
  totalPrincipalRepaidPaise: number;
  outstandingPrincipalPaise: number;
  interestType: BorrowingInterestType;
  interestCalculationMethod: string;
  monthlyInterestRateBps: number | null;
  originalMonthlyInterestPaise: number | null;
  fixedInterestReferencePrincipalPaise: number | null;
  firstMonthInterestPolicy: string;
  interestPeriodType: string;
  interestDueDay: number;
  interestDueDateConvention: string;
  interestRoundingPolicy: string;
  principalRepaymentEffect: string;
  purpose: string | null;
  relatedPayoutRequestIds: string[];
  receiptStatus: BorrowingReceiptStatus;
  repaymentStatus: BorrowingRepaymentStatus;
  agreementStatus: BorrowingAgreementStatus;
  drawdownClosed: boolean;
  drawdownClosedAt: string | null;
  drawdownClosureReason: string | null;
  receiptCount: number;
  repaymentCount: number;
  interestPaymentCount: number;
  currentMonthOpeningPrincipalPaise: number;
  currentMonthInterestDuePaise: number;
  currentMonthInterestDueDate: string;
  totalInterestAccruedPaise: number;
  totalInterestPaidPaise: number;
  totalInterestOutstandingPaise: number;
  totalOverdueInterestPaise: number;
  fundingSourceSummary: {
    id: string;
    fundingSourceCode: string;
    name: string;
    sourceType: string;
    status: string;
  } | null;
  borrowingGroupSummary: { id: string; groupCode: string; name: string } | null;
  lendingGroupSummary: { id: string; groupCode: string; name: string } | null;
  agreedAt: string;
  approvedAt: string | null;
  firstReceivedAt: string | null;
  lastReceivedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  closedAt: string | null;
  closureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeBorrowingReceipt {
  id: string;
  borrowingReceiptCode: string;
  borrowingId: string;
  borrowingGroupId: string;
  sourceType: BorrowingSourceType;
  fundingSourceId: string | null;
  lendingGroupId: string | null;
  receivedAmountPaise: number;
  receivedDate: string;
  receivedPeriod: string;
  interestEffectiveFromPeriod: string;
  totalReceivedBeforePaise: number;
  totalReceivedAfterPaise: number;
  outstandingPrincipalBeforePaise: number;
  outstandingPrincipalAfterPaise: number;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  ledgerTransactionId: string;
  voucherId: string;
  lendingVoucherId: string | null;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
}

export interface SafeInterestObligation {
  id: string;
  interestDueCode: string;
  borrowingId: string;
  borrowingGroupId: string;
  lendingGroupId: string | null;
  sourceType: BorrowingSourceType;
  interestPeriod: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  openingPrincipalPaise: number;
  cumulativeReceiptsAtPeriodStartPaise: number;
  cumulativeRepaymentsAtPeriodStartPaise: number;
  interestType: BorrowingInterestType;
  appliedRateBps: number | null;
  originalMonthlyInterestPaise: number | null;
  fixedInterestReferencePrincipalPaise: number | null;
  rawInterestNumerator: string;
  rawInterestDenominator: string;
  interestRoundingPolicy: string;
  interestDuePaise: number;
  interestPaidPaise: number;
  interestOutstandingPaise: number;
  status: InterestPaymentStatus;
  isOverdue: boolean;
  ledgerTransactionId: string;
  generatedAt: string;
}

export interface SafeInterestPayment {
  id: string;
  interestPaymentCode: string;
  borrowingId: string;
  borrowingGroupId: string;
  lendingGroupId: string | null;
  sourceType: BorrowingSourceType;
  paidAmountPaise: number;
  paymentDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  ledgerTransactionId: string;
  voucherId: string;
  lendingVoucherId: string | null;
  allocations: Array<{
    interestObligationId: string;
    interestPeriod: string;
    allocatedAmountPaise: number;
  }>;
  updatedObligations: SafeInterestObligation[];
  recordedBy: string;
  recordedAt: string;
}

export interface SafePrincipalRepayment {
  id: string;
  repaymentCode: string;
  borrowingId: string;
  borrowingGroupId: string;
  lendingGroupId: string | null;
  sourceType: BorrowingSourceType;
  repaymentAmountPaise: number;
  principalBeforePaise: number;
  principalAfterPaise: number;
  repaymentDate: string;
  repaymentPeriod: string;
  interestEffectFromPeriod: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  ledgerTransactionId: string;
  voucherId: string;
  lendingVoucherId: string | null;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
}

// ============================================================================
// Fund Chit Management (Phase 7)
// ============================================================================

export type CollectionSchedule = "AMAVASAI" | "POURNAMI" | "MONTHLY";
export type FundChitGroupStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";
export type FundChitTermStatus =
  | "DRAFT"
  | "ACTIVE"
  | "MATURED"
  | "SETTLEMENT_IN_PROGRESS"
  | "FINANCIALLY_CLOSED"
  | "CANCELLED";
export type FundChitEnrollmentStatus =
  | "ACTIVE"
  | "MATURED"
  | "SETTLEMENT_PENDING"
  | "SETTLED"
  | "EARLY_EXIT_PENDING"
  | "EARLY_EXITED"
  | "CANCELLED";
export type SavingsObligationPaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "SETTLED_BY_ADJUSTMENT";
export type AllocationMethod = "MANUAL" | "OLDEST_FIRST" | "OLDEST_THEN_ADVANCE";
export type PenaltySourceType = "SAVINGS_INSTALLMENT" | "FUND_INTEREST";
export type PenaltyStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "WAIVED"
  | "SETTLED_BY_ADJUSTMENT";
export type FundRequestStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "PROPOSED"
  | "AWAITING_MEMBER_ACCEPTANCE"
  | "ACCEPTED"
  | "APPROVED"
  | "AWAITING_FUNDS"
  | "PARTIALLY_DISTRIBUTED"
  | "FULLY_DISTRIBUTED"
  | "REJECTED"
  | "CANCELLED";
export type MemberAcceptanceStatus = "NOT_APPLICABLE" | "PENDING" | "ACCEPTED" | "DECLINED";
export type FundInterestType = "PERCENTAGE" | "FIXED_AMOUNT";
export type FundAgreementStatus =
  | "APPROVED"
  | "ACTIVE"
  | "DRAWDOWN_CLOSED"
  | "PRINCIPAL_REPAID"
  | "CLOSED"
  | "CANCELLED";
export type FundDistributionStatus =
  | "NOT_DISTRIBUTED"
  | "PARTIALLY_DISTRIBUTED"
  | "FULLY_DISTRIBUTED"
  | "DRAWDOWN_CLOSED";
export type FundRepaymentStatus =
  | "NOT_APPLICABLE"
  | "NOT_REPAID"
  | "PARTIALLY_REPAID"
  | "FULLY_REPAID";
export type EarlyExitPenaltyType = "FIXED_AMOUNT" | "PERCENTAGE_OF_PAID_SAVINGS";
export type PendingSavingsSettlementMethod =
  | "DEDUCT_UNPAID_SAVINGS"
  | "COLLECT_PENDING_SAVINGS_FIRST";
export type FundChitSettlementStatus =
  | "CALCULATION_PENDING"
  | "REVIEW_REQUIRED"
  | "APPROVED"
  | "AWAITING_FUNDS"
  | "PARTIALLY_SETTLED"
  | "SETTLED"
  | "RECOVERY_PENDING"
  | "ON_HOLD";
export type EarlyExitRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "SETTLED";
export type FundChitExpenseCategory =
  | "OPERATIONAL"
  | "ADMINISTRATIVE"
  | "MEETING"
  | "STATIONERY"
  | "BANK_CHARGES"
  | "LEGAL_COMPLIANCE"
  | "OTHER";
export type FundChitExpenseApprovalStatus = "PENDING" | "APPROVED" | "POSTED" | "REJECTED";

export interface SafeFundChitGroup {
  id: string;
  groupCode: string;
  groupName: string;
  description: string | null;
  groupType: string;
  status: FundChitGroupStatus;
  currentTermId: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundChitTerm {
  id: string;
  termCode: string;
  groupId: string;
  termNumber: number;
  previousTermId: string | null;
  collectionSchedule: CollectionSchedule;
  durationCycles: number;
  startDate: string;
  expectedEndDate: string;
  actualEndDate: string | null;
  monthlyCollectionDay: number | null;
  savingsInterestRateBps: number;
  penaltyAmountPaise: number;
  penaltyConfigVersion: number;
  normalPaymentWindowDays: number;
  extendedPaymentWindowDays: number;
  defaultAllocationMethod: AllocationMethod;
  earlyExitPenaltyType: EarlyExitPenaltyType;
  earlyExitPenaltyValue: number;
  currency: string;
  timezone: string;
  calculationVersion: number;
  status: FundChitTermStatus;
  calendarGenerated: boolean;
  activatedAt: string | null;
  maturedAt: string | null;
  financiallyClosedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TermFundBalanceView {
  groupId: string;
  termId: string;
  actualTermCashBalancePaise: number;
  termReservedFundsPaise: number;
  termAvailableFundsPaise: number;
  groupActualCashBalancePaise: number;
  groupReservedFundsPaise: number;
  groupAvailableFundsPaise: number;
  effectiveAvailableFundsPaise: number;
  termCashInflowsPaise: number;
  termCashOutflowsPaise: number;
  asOfTimestamp: string;
}

export interface SafeFundChitCycle {
  id: string;
  groupId: string;
  termId: string;
  cycleNumber: number;
  collectionDate: string;
  normalDueDate: string;
  noPaymentExtendedDueDate: string;
  calendarSource: string;
  calendarVersion: number;
  isManuallyAdjusted: boolean;
  originalCollectionDate: string | null;
  isContinuationCycle: boolean;
  status: "SCHEDULED" | "COMPLETED" | "CORRECTED";
  correctionCount: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundChitEnrollment {
  id: string;
  enrollmentCode: string;
  memberId: string;
  groupId: string;
  termId: string;
  enrollmentNumber: number;
  savingsAmountPaise: number;
  enrolledAt: string;
  joiningCycleNumber: number;
  effectiveFromCycleNumber: number;
  savingsInterestRateBps: number;
  totalScheduledSavingsPaise: number;
  status: FundChitEnrollmentStatus;
  lateJoiningReviewStatus: string;
  maturitySettlementId: string | null;
  earlyExitSettlementId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundChitObligation {
  id: string;
  obligationCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  cycleId: string;
  cycleNumber: number;
  scheduledAmountPaise: number;
  paidAmountPaise: number;
  settlementAdjustmentPaise: number;
  outstandingAmountPaise: number;
  savingsInterestRateBps: number;
  collectionDate: string;
  normalDueDate: string;
  firstPartialPaymentDate: string | null;
  noPaymentExtendedDueDate: string;
  partialPaymentExtendedDueDate: string | null;
  effectivePaymentDeadline: string;
  penaltyStartDate: string;
  paymentStatus: SavingsObligationPaymentStatus;
  isOverdue: boolean;
  latePaymentReviewStatus: string;
  latePaymentReviewDecision: string | null;
  isLateJoiningObligation: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundChitPayment {
  id: string;
  paymentCode: string;
  groupId: string;
  termId: string;
  memberId: string;
  enrollmentId: string;
  receivedAmountPaise: number;
  paymentDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  allocationMethod: AllocationMethod;
  notes: string | null;
  status: string;
  ledgerTransactionId: string;
  receiptId: string;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
  allocations?: Array<{
    obligationId: string;
    cycleNumber: number;
    allocatedAmountPaise: number;
    isAdvanceAllocation: boolean;
  }>;
}

export interface SafeFundChitPenalty {
  id: string;
  penaltyCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  sourceType: PenaltySourceType;
  sourceObligationId: string;
  assessmentCycleNumber: number;
  assessmentDate: string;
  outstandingSourceAmountPaise: number;
  configuredPenaltyAmountPaise: number;
  assessedPenaltyAmountPaise: number;
  paidPenaltyAmountPaise: number;
  waivedPenaltyAmountPaise: number;
  settlementOffsetAmountPaise: number;
  outstandingPenaltyAmountPaise: number;
  configurationVersion: number;
  status: PenaltyStatus;
  ledgerTransactionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundRequest {
  id: string;
  requestCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  requestedAmountPaise: number;
  requestedPurpose: string | null;
  requestedAt: string;
  proposedAmountPaise: number | null;
  proposedInterestType: FundInterestType | null;
  proposedInterestRateBps: number | null;
  proposedFixedInterestPaise: number | null;
  proposedTermsVersion: number | null;
  proposedAt: string | null;
  proposalNotes: string | null;
  memberAcceptanceStatus: MemberAcceptanceStatus;
  acceptedTermsVersion: number | null;
  acceptedAt: string | null;
  acceptanceEvidence: string | null;
  declineReason: string | null;
  pendingSavingsAtReviewPaise: number | null;
  duesOverrideReason: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  status: FundRequestStatus;
  fundAgreementId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundAgreement {
  id: string;
  agreementCode: string;
  fundRequestId: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  approvedPrincipalPaise: number;
  totalDistributedPrincipalPaise: number;
  undistributedPrincipalPaise: number;
  availableDrawdownPaise: number;
  totalPrincipalRepaidPaise: number;
  outstandingPrincipalPaise: number;
  interestType: FundInterestType;
  interestCalculationMethod: string;
  interestRateBps: number | null;
  originalFixedInterestPaise: number | null;
  fixedInterestReferencePrincipalPaise: number | null;
  currentTermsVersion: number;
  distributionStatus: FundDistributionStatus;
  repaymentStatus: FundRepaymentStatus;
  agreementStatus: FundAgreementStatus;
  drawdownClosed: boolean;
  drawdownCloseRequested: boolean;
  approvedAt: string;
  firstDistributedAt: string | null;
  lastDistributedAt: string | null;
  drawdownClosedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundDisbursement {
  id: string;
  distributionCode: string;
  fundAgreementId: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  distributedAmountPaise: number;
  distributionDate: string;
  distributionCycleNumber: number;
  interestEffectiveFromCycleNumber: number;
  principalBeforePaise: number;
  principalAfterPaise: number;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  status: string;
  ledgerTransactionId: string;
  receiptId: string;
  recordedBy: string;
  recordedAt: string;
  createdAt: string;
}

export interface SafeFundInterestDue {
  id: string;
  interestDueCode: string;
  fundAgreementId: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  interestCycleNumber: number;
  cycleDate: string;
  openingPrincipalPaise: number;
  eligibleDistributedPrincipalPaise: number;
  eligibleRepaidPrincipalPaise: number;
  roundedInterestPaise: number;
  paidInterestPaise: number;
  settlementAdjustmentPaise: number;
  outstandingInterestPaise: number;
  normalDueDate: string;
  noPaymentExtendedDueDate: string;
  firstPartialPaymentDate: string | null;
  partialPaymentExtendedDueDate: string | null;
  effectivePaymentDeadline: string;
  penaltyStartDate: string;
  termsVersion: number;
  status: SavingsObligationPaymentStatus;
  isOverdue: boolean;
  latePaymentReviewStatus: string;
  ledgerTransactionId: string;
  generatedAt: string;
}

export interface SafeFundPrincipalRepayment {
  id: string;
  repaymentCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  fundAgreementId: string;
  repaymentAmountPaise: number;
  principalBeforePaise: number;
  principalAfterPaise: number;
  repaymentDate: string;
  repaymentCycleNumber: number;
  interestEffectFromCycleNumber: number;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  ledgerTransactionId: string;
  receiptId: string;
  recordedBy: string;
  recordedAt: string;
}

export interface SafeSavingsInterestCalculation {
  id: string;
  calculationCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  calculationType: string;
  calculationDate: string;
  totalTermCycles: number;
  completedCycles: number;
  savingsAmountPaise: number;
  totalScheduledSavingsPaise: number;
  totalPaidSavingsPaise: number;
  outstandingSavingsPaise: number;
  savingsInterestRateBps: number;
  paidPortionCalculatedInterestPaise: number;
  unpaidPortionProposedInterestPaise: number;
  maximumCalculatedInterestPaise: number;
  pendingEligibilityReviews: number;
  installmentBreakdown: Array<{
    cycleNumber: number;
    scheduledAmountPaise: number;
    paidAmountPaise: number;
    outstandingAmountPaise: number;
    eligibleSavingsPaise: number;
    originalEligibilityWeight: number;
    approvedEligibilityWeight: number;
    applicableInterestRateBps: number;
    requiresEligibilityReview: boolean;
    reviewReason: string | null;
  }>;
  sourceDataVersion: number;
  status: string;
  calculatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeBenefitApproval {
  id: string;
  approvalCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  maturityCalculationId: string;
  approvalMethod: "INDIVIDUAL" | "GROUP_PERCENTAGE";
  distributionPercentageBps: number | null;
  maximumCalculatedInterestPaise: number;
  approvedBenefitPaise: number;
  exceedsDistributableProfit: boolean;
  profitShortfallPaise: number;
  fundingPlan: string | null;
  reason: string;
  status: "APPROVED" | "REVISED" | "LOCKED_FOR_SETTLEMENT";
  approvedBy: string;
  approvedAt: string;
  revisedAt: string | null;
  revisionReason: string | null;
}

export interface SafeFundChitSettlement {
  id: string;
  settlementCode: string;
  settlementType: "MATURITY" | "EARLY_EXIT";
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  maturityCalculationId: string | null;
  benefitApprovalId: string | null;
  earlyExitRequestId: string | null;
  scheduledSavingsPaise: number;
  paidSavingsPaise: number;
  outstandingSavingsPaise: number;
  pendingSavingsSettlementMethod: PendingSavingsSettlementMethod | null;
  approvedBenefitPaise: number;
  grossScheduledMaturityPaise: number;
  savingsDeductionPaise: number;
  fundPrincipalDeductionPaise: number;
  fundInterestDeductionPaise: number;
  penaltyDeductionPaise: number;
  earlyExitPenaltyType: EarlyExitPenaltyType | null;
  earlyExitPenaltyPaise: number;
  additionalSettlementInterestPaise: number;
  netMaturityPayablePaise: number;
  totalSettlementPaidPaise: number;
  pendingSettlementPaise: number;
  remainingRecoveryPaise: number;
  offsetsPosted: boolean;
  offsetAllocations: Array<{
    liabilityType: string;
    targetId: string;
    targetCode: string;
    offsetAmountPaise: number;
  }>;
  reviewStatus: string;
  reviewNotes: string | null;
  settlementStatus: FundChitSettlementStatus;
  sourceDataVersion: number;
  approvedAt: string | null;
  settlementStartedAt: string | null;
  settledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeEarlyExitRequest {
  id: string;
  requestCode: string;
  groupId: string;
  termId: string;
  enrollmentId: string;
  memberId: string;
  requestDate: string;
  reason: string;
  completedCyclesAtRequest: number;
  paidSavingsAtRequestPaise: number;
  completedPeriodInterestCapPaise: number;
  approvedEarlyExitInterestPaise: number | null;
  interestEligibilityRationale: string | null;
  appliedPenaltyType: EarlyExitPenaltyType;
  appliedPenaltyValue: number;
  earlyExitPenaltyPaise: number;
  status: EarlyExitRequestStatus;
  settlementId: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeFundChitExpense {
  id: string;
  expenseCode: string;
  groupId: string;
  termId: string;
  expenseCategory: FundChitExpenseCategory;
  description: string;
  expenseAmountPaise: number;
  expenseDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber: string | null;
  approvalStatus: FundChitExpenseApprovalStatus;
  approvedAt: string | null;
  approvalNotes: string | null;
  ledgerTransactionId: string | null;
  receiptId: string | null;
  postedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Receipts, Audit Logs & Phase 8 Dashboards / Reports / Reconciliation
// ============================================================================

export type ReceiptLanguage = "en" | "ta";
export type ReceiptPaperSize = "A4" | "A5";
export type ReceiptTheme = "color" | "monochrome";
export type ReportExportFormat = "pdf" | "xlsx" | "csv";
export type ReportGroupTypeFilter = "ALL" | "FIXED_CHIT" | "FUND_CHIT";
export type DateRangePreset =
  | "TODAY"
  | "CURRENT_CALENDAR_MONTH"
  | "PREVIOUS_CALENDAR_MONTH"
  | "CURRENT_FINANCIAL_YEAR"
  | "PREVIOUS_FINANCIAL_YEAR"
  | "CUSTOM"
  | "ALL_TIME";
export type TrendGranularity = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CYCLE";
export type ReconciliationSeverity = "INFO" | "WARNING" | "ERROR" | "CRITICAL";

export interface SafeReceipt {
  id: string;
  receiptNumber: string;
  receiptType: string;
  status: string;
  paymentId: string | null;
  payoutId: string | null;
  borrowingId: string | null;
  borrowingTransactionId: string | null;
  fundChitTransactionId: string | null;
  memberId: string | null;
  groupId: string;
  amountPaise: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string | null;
  memberCode: string;
  memberName: string;
  groupCode: string;
  groupName: string;
  allocationSnapshot?: Array<Record<string, unknown>>;
  payoutSnapshot?: Record<string, unknown> | null;
  voucherSnapshot?: Record<string, unknown> | null;
  issuedAt: string;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeAuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorUserId: string;
  actorRole: string | null;
  groupId: string | null;
  termId: string | null;
  enrollmentId: string | null;
  reason: string | null;
  requestId: string | null;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminOperationalSummary {
  totalRegisteredMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  membersWithLoginAccess: number;
  totalDistinctEnrolledMembers: number;
  totalRegularChitGroups: number;
  activeRegularChitGroups: number;
  totalFundChitGroups: number;
  activeFundChitTerms: number;
  maturedTerms: number;
  financiallyClosedTerms: number;
  totalEnrollments: number;
  activeEnrollments: number;
  enrollmentBreakdown: {
    regularChitTotal: number;
    regularChitActive: number;
    fundChitTotal: number;
    fundChitActive: number;
  };
  pendingPayoutRequests: number;
  pendingFundRequests: number;
  pendingMaturitySettlements: number;
  pendingFinancialReviews: number;
}

export interface AdminFinancialSummary {
  accountingBasis: string;
  period: {
    preset: string;
    fromDate: string | null;
    toDate: string | null;
    asOfDate: string;
    financialYear: string | null;
  };
  actualTotalCashBalancePaise: number;
  reservedFundsPaise: number;
  availableCashBalancePaise: number;
  openingCashBalancePaise: number;
  closingCashBalancePaise: number;
  todaysActualCollectionsPaise: number;
  currentMonthActualCollectionsPaise: number;
  cashInflows: {
    regularChitCollectionsPaise: number;
    fundChitSavingsCollectionsPaise: number;
    fundInterestCollectionsPaise: number;
    principalRepaymentsReceivedPaise: number;
    penaltyCollectionsPaise: number;
    externalBorrowingReceiptsPaise: number;
    totalCashInflowsPaise: number;
    eliminatedInterGroupTransferVolumePaise: number;
  };
  cashOutflows: {
    regularChitPayoutsPaise: number;
    fundDistributionsPaise: number;
    externalPrincipalRepaymentsPaise: number;
    externalInterestPaymentsPaise: number;
    groupExpensesPaise: number;
    maturitySettlementPaymentsPaise: number;
    totalCashOutflowsPaise: number;
  };
  outstandingPositionsAsOfCutoff: {
    outstandingMemberDuesPaise: number;
    outstandingMemberFundPrincipalPaise: number;
    outstandingExternalBorrowingPrincipalPaise: number;
    outstandingBorrowingInterestPaise: number;
    pendingMaturityLiabilitiesPaise: number;
  };
  profitAndLossSummary: {
    basis: string;
    recognizedInterestIncomePaise: number;
    recognizedPenaltyIncomePaise: number;
    borrowingInterestExpensePaise: number;
    groupExpensesPaise: number;
    recognizedMemberBenefitsPaise: number;
    profitOrLossPaise: number;
  };
}

export interface CollectionTrendPoint {
  periodKey: string;
  label: string;
  cycleNumber?: number;
  collectionDate?: string;
  startDate?: string;
  endDate?: string;
  expectedCollectionsPaise: number;
  actualCollectionsPaise: number;
  outstandingCollectionsPaise: number;
}

export interface CashFlowTrendPoint {
  periodKey: string;
  label: string;
  startDate: string;
  endDate: string;
  openingCashPaise: number;
  cashInflowsPaise: number;
  cashOutflowsPaise: number;
  closingCashPaise: number;
}

export interface IncomeExpenseTrendPoint {
  periodKey: string;
  label: string;
  startDate: string;
  endDate: string;
  recognizedInterestIncomePaise: number;
  penaltyIncomePaise: number;
  borrowingInterestExpensePaise: number;
  groupExpensesPaise: number;
  memberBenefitExpensePaise: number;
  netProfitOrLossPaise: number;
}

export interface AdminActionItemsSummary {
  counts: {
    collectionsDueToday: number;
    overdueSavingsInstallments: number;
    overdueRegularChitContributions: number;
    overdueFundInterest: number;
    overdueBorrowingInterest: number;
    upcomingCollectionDates: number;
    pendingPayoutApprovals: number;
    approvedPayoutsAwaitingFunds: number;
    pendingFundRequestAcceptance: number;
    approvedFundsAwaitingDistribution: number;
    pendingPenaltyReviews: number;
    pendingSavingsInterestReviews: number;
    pendingMaturityBenefitApprovals: number;
    pendingMaturitySettlements: number;
    pendingEarlyExitRequests: number;
    groupsApproachingMaturity: number;
    financialReconciliationDiscrepancies: number;
  };
  totalActionCount: number;
}

export interface AdminActionItemRow {
  category: string;
  entityId: string;
  referenceCode: string;
  dueDate: string;
  amountPaise: number;
}

export interface MemberDashboardSummary {
  memberProfile: SafeMember;
  totalEnrollments: number;
  activeRegularChitEnrollments: number;
  activeFundChitEnrollments: number;
  completedEnrollments: number;
  totalActualSavingsAndContributionsPaidPaise: number;
  totalOutstandingInstallmentsPaise: number;
  totalAdvanceSavingsPaise: number;
  totalPendingPenaltiesPaise: number;
  regularChitPayoutStatus: {
    receivedCount: number;
    notReceivedCount: number;
    pendingRequestsCount: number;
  };
  regularChitPayoutReceivedPaise: number;
  fundAgreementsCount: number;
  fundPrincipalOutstandingPaise: number;
  fundInterestOutstandingPaise: number;
  principalRepaidPaise: number;
  estimatedEligibleSavingsInterestPaise: number;
  estimatedBenefitDisclaimer: string;
  approvedMaturityBenefitPaise: number;
  pendingMaturitySettlementPaise: number;
  upcomingPaymentsCount: number;
  recentTransactionsCount: number;
  recentReceiptsCount: number;
  recentReceipts: SafeReceipt[];
  asOfDate: string;
}

export interface MemberActivePayoutRequestSummary {
  requestId: string;
  requestCode: string;
  status: PayoutRequestStatus;
  requestedGroupMonth: number;
  quotedPayoutAmountPaise: number;
  currentApplicablePayoutPaise: number;
}

export interface MemberMaturitySettlementSummary {
  settlementCode: string;
  grossEntitlementPaise: number;
  reviewStatus: MaturityReviewStatus;
  disbursementStatus: MaturityDisbursementStatus;
  receiptId: string | null;
}

export interface MemberEnrollmentSummaryRow {
  enrollmentId: string;
  enrollmentCode: string;
  enrollmentNumber?: number;
  joiningMonthNumber?: number;
  groupId: string;
  groupCode: string | null;
  groupName: string;
  groupStatus?: string;
  groupType: string;
  termInfo: {
    termId: string;
    termCode: string;
    termNumber?: number;
    collectionSchedule: string;
    status: string;
  } | null;
  startMonth?: string | null;
  endMonth?: string | null;
  startDate: string | null;
  expectedMaturityDate: string | null;
  totalDuration: number;
  completedCyclesOrMonths: number;
  remainingCyclesOrMonths: number;
  fixedContributionOrSavingsPaise: number;
  monthlyInterestPaise?: number;
  currentMonthNumber?: number | null;
  currentMonthContributionPaise?: number;
  currentMonthDuePaise?: number;
  currentMonthPaidPaise?: number;
  currentMonthOutstandingPaise?: number;
  previousMonthsOutstandingPaise?: number;
  scheduledAmountDueToDatePaise: number;
  actualAmountPaidToDatePaise: number;
  outstandingAmountDuePaise: number;
  advancePaymentsPaise: number;
  nextCollectionDate: string | null;
  nextDueAmountPaise: number;
  applicablePenaltyPaise: number;
  payoutStatus?: BackendEnrollmentPayoutStatus | string;
  confirmedPayoutMonth?: number | null;
  confirmedPayoutDate?: string | null;
  confirmedPayoutAmountPaise?: number | null;
  payoutId?: string | null;
  payoutCode?: string | null;
  payoutReceiptId?: string | null;
  currentApplicablePayoutPaise?: number | null;
  canRequestPayout?: boolean;
  activePayoutRequest?: MemberActivePayoutRequestSummary | null;
  payoutOrFundStatus: string;
  maturityStatus: string;
  maturitySettlement?: MemberMaturitySettlementSummary | null;
  enrollmentStatus: string;
}

export interface MemberGroupAggregation {
  groupId: string;
  groupCode: string | null;
  groupName: string;
  groupType: BackendGroupType | string;
  groupStatus: string;
  termInfo: {
    termId: string;
    termCode: string;
    termNumber?: number;
    collectionSchedule: string;
    status: string;
  } | null;
  startDate: string | null;
  expectedMaturityDate: string | null;
  durationMonths: number;
  completedCyclesOrMonths: number;
  totalEnrollments: number;
  activeEnrollments: number;
  monthlyBaseContributionPaise: number;
  currentMonthContributionPaise: number;
  currentMonthDuePaise: number;
  currentMonthPaidPaise: number;
  currentMonthOutstandingPaise: number;
  previousMonthsOutstandingPaise: number;
  scheduledAmountDueToDatePaise: number;
  actualAmountPaidToDatePaise: number;
  totalOutstandingPaise: number;
  advancePaymentsPaise: number;
  applicablePenaltyPaise: number;
  payoutSummary: {
    receivedCount: number;
    notReceivedCount: number;
    activeRequestCount: number;
  };
  enrollments: MemberEnrollmentSummaryRow[];
}

export interface MemberEnrollmentsDashboardSummary {
  totalEnrollments: number;
  distinctGroupCount?: number;
  regularChitCount: number;
  fundChitCount: number;
  groups?: MemberGroupAggregation[];
}

export interface MemberUpcomingPaymentRow {
  category: string;
  referenceCode: string;
  groupId: string;
  enrollmentId: string;
  dueDate: string;
  outstandingAmountPaise: number;
  isOverdue: boolean;
}

export interface MemberRecentTransactionRow {
  date: string;
  category: string;
  code: string;
  amountPaise: number;
  direction: "INFLOW" | "OUTFLOW";
  status: string;
  paymentMethod: string;
  groupId: string;
  receiptNumber: string | null;
}

export interface ReconciliationFinding {
  checkType: string;
  severity: ReconciliationSeverity;
  entityType: string;
  entityId: string;
  groupId: string | null;
  termId: string | null;
  expectedAmountPaise: number;
  actualAmountPaise: number;
  differencePaise: number;
  description: string;
  relatedTransactionReferences: string[];
  recommendedInvestigationAction: string;
}

export interface ReconciliationSummary {
  isHealthy: boolean;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  discrepancyCount: number;
  criticalDiscrepancies: number;
  errorDiscrepancies: number;
  warningDiscrepancies: number;
  infoDiscrepancies: number;
  generatedAt: string;
  cutoffDate: string;
}

export interface MemberSearchItem {
  id: string;
  memberCode: string;
  name: string;
  phoneNumber: string;
  status: BackendMemberStatus;
  existingGroupEnrollmentCount: number;
}

export interface MemberSearchPage {
  items: MemberSearchItem[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface BulkEnrollmentMemberItemPayload {
  memberId: string;
  chitCount: number;
  joiningMonthNumber: number;
  enrolledAt?: string;
}

export interface BulkCreateEnrollmentPayload {
  members: BulkEnrollmentMemberItemPayload[];
}

export interface BulkCreatedEnrollmentRef {
  memberId: string;
  enrollmentId: string;
  enrollmentCode: string;
  enrollmentNumber: number;
  joiningMonthNumber: number;
}

export interface BulkEnrollmentResult {
  groupId: string;
  groupName: string;
  membersProcessed: number;
  enrollmentsCreated: number;
  obligationsCreated: number;
  createdEnrollments: BulkCreatedEnrollmentRef[];
}

export interface AdminDashboardGroupOption {
  id: string;
  groupCode: string;
  name: string;
  type: BackendGroupType;
  status: BackendGroupStatus;
}

export interface AdminDashboardRecentTxRow {
  id: string;
  transactionCode: string;
  transactionType: string;
  effectiveDate: string;
  postedAt: string;
  referenceType: string;
  referenceId: string;
  groupId: string | null;
  groupCode: string | null;
  groupName: string | null;
  termId: string | null;
  totalAmountPaise: number;
  isReversal: boolean;
}

export interface AdminDashboardOverview {
  version: number;
  generatedAt: string;
  asOfDate: string;
  filters: Record<string, unknown>;
  groupOptions: AdminDashboardGroupOption[];
  operationalSummary: ReportEnvelope<AdminOperationalSummary, AdminOperationalSummary>;
  financialSummary: ReportEnvelope<AdminFinancialSummary, AdminFinancialSummary>;
  collectionTrends: ReportEnvelope<Record<string, unknown>, CollectionTrendPoint>;
  cashFlowTrends: ReportEnvelope<Record<string, unknown>, CashFlowTrendPoint>;
  incomeExpenseTrends: ReportEnvelope<Record<string, unknown>, IncomeExpenseTrendPoint>;
  actionItems: ReportEnvelope<AdminActionItemsSummary, AdminActionItemRow>;
  recentTransactions: ReportEnvelope<Record<string, unknown>, AdminDashboardRecentTxRow>;
}

export interface MemberDashboardOverview {
  version: number;
  generatedAt: string;
  asOfDate: string;
  summary: ReportEnvelope<MemberDashboardSummary, MemberDashboardSummary>;
  upcomingPayments: ReportEnvelope<Record<string, unknown>, MemberUpcomingPaymentRow>;
  recentTransactions: ReportEnvelope<Record<string, unknown>, MemberRecentTransactionRow>;
}

export type AnyReportEnvelope = ReportEnvelope<Record<string, unknown>, Record<string, unknown>>;
