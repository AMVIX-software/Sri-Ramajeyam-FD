import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  AllocationMethod,
  BackendPaymentMethod,
  CollectionSchedule,
  EarlyExitPenaltyType,
  EarlyExitRequestStatus,
  FundAgreementStatus,
  FundChitExpenseApprovalStatus,
  FundChitExpenseCategory,
  FundChitGroupStatus,
  FundChitSettlementStatus,
  FundChitTermStatus,
  FundInterestType,
  FundRequestStatus,
  PendingSavingsSettlementMethod,
  SafeBenefitApproval,
  SafeEarlyExitRequest,
  SafeFundAgreement,
  SafeFundChitCycle,
  SafeFundChitEnrollment,
  SafeFundChitExpense,
  SafeFundChitGroup,
  SafeFundChitObligation,
  SafeFundChitPayment,
  SafeFundChitPenalty,
  SafeFundChitSettlement,
  SafeFundChitTerm,
  SafeFundDisbursement,
  SafeFundInterestDue,
  SafeFundPrincipalRepayment,
  SafeFundRequest,
  SafeSavingsInterestCalculation,
  SavingsObligationPaymentStatus,
  TermFundBalanceView,
} from "@/types/backend";

export interface CreateFundChitTermPayload {
  collectionSchedule: CollectionSchedule;
  durationCycles?: number;
  startDate: string;
  monthlyCollectionDay?: number;
  savingsInterestRateBps?: number;
  penaltyAmountPaise?: number;
  normalPaymentWindowDays?: number;
  extendedPaymentWindowDays?: number;
  defaultAllocationMethod?: AllocationMethod;
  earlyExitPenaltyType?: EarlyExitPenaltyType;
  earlyExitPenaltyValue?: number;
  manualCalendarDates?: string[];
}

export const fundChitService = {
  // Groups
  async createGroup(payload: {
    groupName: string;
    groupCode?: string;
    description?: string;
  }): Promise<SafeFundChitGroup> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitGroup>>("/fund-chit/groups", payload),
    );
  },

  async listGroups(query?: {
    page?: number;
    limit?: number;
    status?: FundChitGroupStatus;
    search?: string;
  }): Promise<ApiPaginatedResponse<SafeFundChitGroup>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitGroup>>(
      "/fund-chit/groups",
      { params: query },
    );
    return response.data;
  },

  // Terms & Renewal
  async createTerm(
    groupId: string,
    payload: CreateFundChitTermPayload,
  ): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitTerm>>(
        `/fund-chit/groups/${groupId}/terms`,
        payload,
      ),
    );
  },

  async listTerms(
    groupId: string,
    query?: { page?: number; limit?: number; status?: FundChitTermStatus },
  ): Promise<ApiPaginatedResponse<SafeFundChitTerm>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitTerm>>(
      `/fund-chit/groups/${groupId}/terms`,
      { params: query },
    );
    return response.data;
  },

  async getTerm(termId: string): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<SafeFundChitTerm>>(`/fund-chit/terms/${termId}`),
    );
  },

  async activateTerm(termId: string, activationNotes?: string): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitTerm>>(
        `/fund-chit/terms/${termId}/activate`,
        activationNotes ? { activationNotes } : {},
      ),
    );
  },

  async matureTerm(termId: string, reason?: string): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitTerm>>(`/fund-chit/terms/${termId}/mature`, {
        reason,
      }),
    );
  },

  async closeTerm(termId: string, reason?: string): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitTerm>>(`/fund-chit/terms/${termId}/close`, {
        reason,
      }),
    );
  },

  async renewTerm(
    termId: string,
    payload: CreateFundChitTermPayload & { renewalNotes?: string },
  ): Promise<SafeFundChitTerm> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitTerm>>(
        `/fund-chit/terms/${termId}/renew`,
        payload,
      ),
    );
  },

  async getTermSummary(termId: string): Promise<Record<string, unknown>> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<Record<string, unknown>>>(
        `/fund-chit/terms/${termId}/summary`,
      ),
    );
  },

  async getTermFundBalance(termId: string): Promise<TermFundBalanceView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<TermFundBalanceView>>(
        `/fund-chit/terms/${termId}/fund-balance`,
      ),
    );
  },

  // Calendar
  async previewCalendar(payload: {
    collectionSchedule: CollectionSchedule;
    startDate: string;
    durationCycles: number;
    monthlyCollectionDay?: number;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/calendar/preview",
        payload,
      ),
    );
  },

  async generateCalendar(termId: string, manualDates?: string[]): Promise<SafeFundChitCycle[]> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitCycle[]>>(
        `/fund-chit/terms/${termId}/calendar/generate`,
        manualDates ? { manualDates } : {},
      ),
    );
  },

  async getCalendar(termId: string): Promise<SafeFundChitCycle[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<SafeFundChitCycle[]>>(
        `/fund-chit/terms/${termId}/calendar`,
      ),
    );
  },

  async correctCycleDate(
    cycleId: string,
    payload: { newCollectionDate: string; reason: string; confirmPostedImpact?: boolean },
  ): Promise<SafeFundChitCycle> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitCycle>>(
        `/fund-chit/cycles/${cycleId}/correct`,
        payload,
      ),
    );
  },

  // Enrollments & Obligations
  async createEnrollment(payload: {
    memberId: string;
    termId: string;
    savingsAmountPaise: number;
    joiningCycleNumber?: number;
  }): Promise<SafeFundChitEnrollment> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitEnrollment>>(
        "/fund-chit/enrollments",
        payload,
      ),
    );
  },

  async listEnrollments(query?: {
    page?: number;
    limit?: number;
    groupId?: string;
    termId?: string;
    memberId?: string;
    search?: string;
  }): Promise<ApiPaginatedResponse<SafeFundChitEnrollment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitEnrollment>>(
      "/fund-chit/enrollments",
      { params: query },
    );
    return response.data;
  },

  async listMyEnrollments(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundChitEnrollment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitEnrollment>>(
      "/fund-chit/enrollments/me",
      { params: query },
    );
    return response.data;
  },

  async generateObligations(payload: {
    termId: string;
    enrollmentId?: string;
    upToCycleNumber?: number;
    includeFutureCycles?: boolean;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/obligations/generate",
        payload,
      ),
    );
  },

  async listObligations(query?: {
    page?: number;
    limit?: number;
    groupId?: string;
    termId?: string;
    enrollmentId?: string;
    memberId?: string;
    paymentStatus?: SavingsObligationPaymentStatus;
  }): Promise<ApiPaginatedResponse<SafeFundChitObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitObligation>>(
      "/fund-chit/obligations",
      { params: query },
    );
    return response.data;
  },

  async reviewLatePayment(
    obligationId: string,
    payload: {
      decision: "RETAIN_DEADLINE" | "APPROVE_REVISED_DEADLINE";
      revisedEffectiveDeadline?: string;
      reason: string;
    },
  ): Promise<SafeFundChitObligation> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitObligation>>(
        `/fund-chit/obligations/${obligationId}/review-late-payment`,
        payload,
      ),
    );
  },

  // Savings Collections
  async previewSavingsPayment(payload: {
    enrollmentId: string;
    receivedAmountPaise: number;
    paymentDate: string;
    allocationMethod?: AllocationMethod;
    allocations?: Array<{ obligationId?: string; cycleNumber?: number; allocatedAmountPaise: number }>;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/payments/preview",
        payload,
      ),
    );
  },

  async recordSavingsPayment(
    payload: {
      enrollmentId: string;
      receivedAmountPaise: number;
      paymentDate: string;
      paymentMethod: BackendPaymentMethod;
      allocationMethod?: AllocationMethod;
      allocations?: Array<{ obligationId?: string; cycleNumber?: number; allocatedAmountPaise: number }>;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafeFundChitPayment> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitPayment>>("/fund-chit/payments", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      }),
    );
  },

  async listPayments(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
    memberId?: string;
  }): Promise<ApiPaginatedResponse<SafeFundChitPayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitPayment>>(
      "/fund-chit/payments",
      { params: query },
    );
    return response.data;
  },

  async listMyPayments(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
  }): Promise<ApiPaginatedResponse<SafeFundChitPayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitPayment>>(
      "/fund-chit/payments/me",
      { params: query },
    );
    return response.data;
  },

  // Penalties
  async listPenalties(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
    memberId?: string;
  }): Promise<ApiPaginatedResponse<SafeFundChitPenalty>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitPenalty>>(
      "/fund-chit/penalties",
      { params: query },
    );
    return response.data;
  },

  async listMyPenalties(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundChitPenalty>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitPenalty>>(
      "/fund-chit/penalties/me",
      { params: query },
    );
    return response.data;
  },

  async generatePenalties(payload: { termId: string; enrollmentId?: string; asOfDate?: string }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/penalties/generate",
        payload,
      ),
    );
  },

  async reducePenalty(
    penaltyId: string,
    payload: { reductionAmountPaise: number; reason: string },
    idempotencyKey: string,
  ): Promise<SafeFundChitPenalty> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitPenalty>>(
        `/fund-chit/penalties/${penaltyId}/reduce`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async waivePenalty(
    penaltyId: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<SafeFundChitPenalty> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitPenalty>>(
        `/fund-chit/penalties/${penaltyId}/waive`,
        { reason },
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async payPenalties(
    payload: {
      enrollmentId: string;
      receivedAmountPaise: number;
      paymentDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
      allocations: Array<{ penaltyId: string; allocatedAmountPaise: number }>;
    },
    idempotencyKey: string,
  ) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/penalty-payments",
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  // Fund Requests & Agreements & Distributions
  async createFundRequest(payload: {
    enrollmentId: string;
    requestedAmountPaise: number;
    requestedPurpose?: string;
  }): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>("/fund-chit/fund-requests", payload),
    );
  },

  async listFundRequests(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
    status?: FundRequestStatus;
  }): Promise<ApiPaginatedResponse<SafeFundRequest>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundRequest>>(
      "/fund-chit/fund-requests",
      { params: query },
    );
    return response.data;
  },

  async listMyFundRequests(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundRequest>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundRequest>>(
      "/fund-chit/fund-requests/me",
      { params: query },
    );
    return response.data;
  },

  async proposeFundTerms(
    requestId: string,
    payload: {
      proposedAmountPaise: number;
      proposedInterestType: FundInterestType;
      proposedInterestRateBps?: number;
      proposedFixedInterestPaise?: number;
      proposalNotes?: string;
    },
  ): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>(
        `/fund-chit/fund-requests/${requestId}/propose`,
        payload,
      ),
    );
  },

  async acceptFundTerms(
    requestId: string,
    payload: { termsVersion: number; acceptanceEvidence?: string },
  ): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>(
        `/fund-chit/fund-requests/${requestId}/accept`,
        payload,
      ),
    );
  },

  async declineFundTerms(requestId: string, reason: string): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>(
        `/fund-chit/fund-requests/${requestId}/decline`,
        { reason },
      ),
    );
  },

  async approveFundRequest(requestId: string, duesOverrideReason?: string): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>(
        `/fund-chit/fund-requests/${requestId}/approve`,
        duesOverrideReason ? { duesOverrideReason } : {},
      ),
    );
  },

  async rejectFundRequest(requestId: string, reason: string): Promise<SafeFundRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundRequest>>(
        `/fund-chit/fund-requests/${requestId}/reject`,
        { reason },
      ),
    );
  },

  async listFundAgreements(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
    agreementStatus?: FundAgreementStatus;
  }): Promise<ApiPaginatedResponse<SafeFundAgreement>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundAgreement>>(
      "/fund-chit/fund-agreements",
      { params: query },
    );
    return response.data;
  },

  async listMyFundAgreements(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundAgreement>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundAgreement>>(
      "/fund-chit/fund-agreements/me",
      { params: query },
    );
    return response.data;
  },

  async recordDistribution(
    agreementId: string,
    payload: {
      distributedAmountPaise: number;
      distributionDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafeFundDisbursement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundDisbursement>>(
        `/fund-chit/fund-agreements/${agreementId}/distributions`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async listDistributions(agreementId: string): Promise<ApiPaginatedResponse<SafeFundDisbursement>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundDisbursement>>(
      `/fund-chit/fund-agreements/${agreementId}/distributions`,
    );
    return response.data;
  },

  // Fund Interest & Repayments
  async generateFundInterest(payload: {
    termId: string;
    fundAgreementId?: string;
    upToCycleNumber?: number;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/fund-interest/generate",
        payload,
      ),
    );
  },

  async listFundInterestDues(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    fundAgreementId?: string;
    enrollmentId?: string;
  }): Promise<ApiPaginatedResponse<SafeFundInterestDue>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundInterestDue>>(
      "/fund-chit/fund-interest/dues",
      { params: query },
    );
    return response.data;
  },

  async listMyFundInterestDues(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundInterestDue>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundInterestDue>>(
      "/fund-chit/fund-interest/dues/me",
      { params: query },
    );
    return response.data;
  },

  async recordFundInterestPayment(
    payload: {
      fundAgreementId: string;
      paidAmountPaise: number;
      paymentDate: string;
      paymentMethod: BackendPaymentMethod;
      allocationMethod?: AllocationMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/fund-interest/payments",
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async recordPrincipalRepayment(
    payload: {
      enrollmentId: string;
      fundAgreementId?: string;
      repaymentAmountPaise: number;
      repaymentDate: string;
      paymentMethod: BackendPaymentMethod;
      allocationMethod?: AllocationMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafeFundPrincipalRepayment> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundPrincipalRepayment>>(
        "/fund-chit/principal-repayments",
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  // Savings Interest, Benefit Approvals, Maturity, Early Exit & Expenses
  async calculateSavingsInterest(enrollmentId: string): Promise<SafeSavingsInterestCalculation> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeSavingsInterestCalculation>>(
        "/fund-chit/savings-interest/calculate",
        { enrollmentId },
      ),
    );
  },

  async listSavingsInterest(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
  }): Promise<ApiPaginatedResponse<SafeSavingsInterestCalculation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeSavingsInterestCalculation>>(
      "/fund-chit/savings-interest/calculations",
      { params: query },
    );
    return response.data;
  },

  async approveIndividualBenefit(payload: {
    maturityCalculationId: string;
    approvedBenefitPaise: number;
    reason: string;
    confirmProfitShortfall?: boolean;
    fundingPlan?: string;
  }): Promise<{ approval: SafeBenefitApproval; performanceReview: Record<string, unknown> }> {
    return unwrapApiData(
      apiClient.post<
        ApiSuccessResponse<{
          approval: SafeBenefitApproval;
          performanceReview: Record<string, unknown>;
        }>
      >("/fund-chit/benefits/individual-approval", payload),
    );
  },

  async previewMaturity(payload: {
    enrollmentId: string;
    pendingSavingsSettlementMethod?: PendingSavingsSettlementMethod;
  }): Promise<Record<string, unknown>> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/maturity/preview",
        payload,
      ),
    );
  },

  async generateMaturitySettlements(payload: {
    enrollmentId?: string;
    termId?: string;
    pendingSavingsSettlementMethod?: PendingSavingsSettlementMethod;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/fund-chit/maturity/generate",
        payload,
      ),
    );
  },

  async listSettlements(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    enrollmentId?: string;
    settlementStatus?: FundChitSettlementStatus;
  }): Promise<ApiPaginatedResponse<SafeFundChitSettlement>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitSettlement>>(
      "/fund-chit/settlements",
      { params: query },
    );
    return response.data;
  },

  async listMySettlements(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<SafeFundChitSettlement>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitSettlement>>(
      "/fund-chit/settlements/me",
      { params: query },
    );
    return response.data;
  },

  async reviewSettlement(
    settlementId: string,
    payload: {
      pendingSavingsSettlementMethod: PendingSavingsSettlementMethod;
      reviewNotes: string;
    },
  ): Promise<SafeFundChitSettlement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitSettlement>>(
        `/fund-chit/settlements/${settlementId}/review`,
        payload,
      ),
    );
  },

  async approveSettlement(settlementId: string, approvalNotes?: string): Promise<SafeFundChitSettlement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitSettlement>>(
        `/fund-chit/settlements/${settlementId}/approve`,
        approvalNotes ? { approvalNotes } : {},
      ),
    );
  },

  async applySettlementOffsets(
    settlementId: string,
    idempotencyKey: string,
  ): Promise<SafeFundChitSettlement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitSettlement>>(
        `/fund-chit/settlements/${settlementId}/apply-offsets`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async recordSettlementPayment(
    settlementId: string,
    payload: {
      paidAmountPaise: number;
      paymentDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        `/fund-chit/settlements/${settlementId}/payments`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async createEarlyExitRequest(payload: {
    enrollmentId: string;
    requestDate: string;
    reason: string;
  }): Promise<SafeEarlyExitRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeEarlyExitRequest>>(
        "/fund-chit/early-exit/requests",
        payload,
      ),
    );
  },

  async listEarlyExitRequests(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    status?: EarlyExitRequestStatus;
  }): Promise<ApiPaginatedResponse<SafeEarlyExitRequest>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeEarlyExitRequest>>(
      "/fund-chit/early-exit/requests",
      { params: query },
    );
    return response.data;
  },

  async approveEarlyExit(
    requestId: string,
    payload: { approvedEarlyExitInterestPaise: number; interestEligibilityRationale: string },
  ): Promise<SafeEarlyExitRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeEarlyExitRequest>>(
        `/fund-chit/early-exit/${requestId}/approve`,
        payload,
      ),
    );
  },

  async rejectEarlyExit(requestId: string, reason: string): Promise<SafeEarlyExitRequest> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeEarlyExitRequest>>(
        `/fund-chit/early-exit/${requestId}/reject`,
        { reason },
      ),
    );
  },

  async createExpense(payload: {
    termId: string;
    expenseCategory: FundChitExpenseCategory;
    description: string;
    expenseAmountPaise: number;
    expenseDate: string;
    paymentMethod: BackendPaymentMethod;
    referenceNumber?: string;
  }): Promise<SafeFundChitExpense> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitExpense>>("/fund-chit/expenses", payload),
    );
  },

  async listExpenses(query?: {
    page?: number;
    limit?: number;
    termId?: string;
    approvalStatus?: FundChitExpenseApprovalStatus;
  }): Promise<ApiPaginatedResponse<SafeFundChitExpense>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundChitExpense>>(
      "/fund-chit/expenses",
      { params: query },
    );
    return response.data;
  },

  async approveExpense(expenseId: string, approvalNotes?: string): Promise<SafeFundChitExpense> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitExpense>>(
        `/fund-chit/expenses/${expenseId}/approve`,
        approvalNotes ? { approvalNotes } : {},
      ),
    );
  },

  async postExpense(expenseId: string, idempotencyKey: string): Promise<SafeFundChitExpense> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundChitExpense>>(
        `/fund-chit/expenses/${expenseId}/post`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async getMySummary(): Promise<Record<string, unknown>> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<Record<string, unknown>>>("/fund-chit/members/me/summary"),
    );
  },
};
