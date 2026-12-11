import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  BackendPaymentMethod,
  BorrowingAgreementStatus,
  BorrowingDetailsView,
  BorrowingInterestType,
  BorrowingReceiptStatus,
  BorrowingRepaymentStatus,
  BorrowingSourceType,
  FundingSourceStatus,
  FundingSourceType,
  InterestPaymentStatus,
  SafeBorrowingReceipt,
  SafeFundingSource,
  SafeInterestObligation,
  SafeInterestPayment,
  SafePrincipalRepayment,
} from "@/types/backend";

export const fundingSourcesService = {
  async list(query?: {
    page?: number;
    limit?: number;
    search?: string;
    sourceType?: FundingSourceType;
    status?: FundingSourceStatus;
  }): Promise<ApiPaginatedResponse<SafeFundingSource>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeFundingSource>>(
      "/funding-sources",
      { params: query },
    );
    return response.data;
  },

  async create(payload: {
    name: string;
    sourceType: FundingSourceType;
    phoneNumber?: string;
    email?: string;
    address?: string;
    notes?: string;
  }): Promise<SafeFundingSource> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeFundingSource>>("/funding-sources", payload),
    );
  },

  async update(
    id: string,
    payload: {
      name?: string;
      sourceType?: FundingSourceType;
      phoneNumber?: string;
      email?: string;
      address?: string;
      notes?: string;
    },
  ): Promise<SafeFundingSource> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<SafeFundingSource>>(`/funding-sources/${id}`, payload),
    );
  },

  async updateStatus(
    id: string,
    status: FundingSourceStatus,
    reason?: string,
  ): Promise<SafeFundingSource> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<SafeFundingSource>>(`/funding-sources/${id}/status`, {
        status,
        reason,
      }),
    );
  },
};

export const borrowingsService = {
  async preview(payload: {
    approvedPrincipalPaise: number;
    interestType: BorrowingInterestType;
    monthlyInterestRateBps?: number;
    originalMonthlyInterestPaise?: number;
    startPeriod: string;
    endPeriod: string;
  }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>("/borrowings/preview", payload),
    );
  },

  async create(payload: {
    borrowingGroupId: string;
    termId?: string;
    sourceType: BorrowingSourceType;
    fundingSourceId?: string;
    lendingGroupId?: string;
    approvedPrincipalPaise: number;
    interestType: BorrowingInterestType;
    monthlyInterestRateBps?: number;
    originalMonthlyInterestPaise?: number;
    purpose?: string;
    relatedPayoutRequestIds?: string[];
  }): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>("/borrowings", payload),
    );
  },

  async list(query?: {
    page?: number;
    limit?: number;
    borrowingGroupId?: string;
    lendingGroupId?: string;
    fundingSourceId?: string;
    sourceType?: BorrowingSourceType;
    agreementStatus?: BorrowingAgreementStatus;
    receiptStatus?: BorrowingReceiptStatus;
    repaymentStatus?: BorrowingRepaymentStatus;
    search?: string;
  }): Promise<ApiPaginatedResponse<BorrowingDetailsView>> {
    const response = await apiClient.get<ApiPaginatedResponse<BorrowingDetailsView>>("/borrowings", {
      params: query,
    });
    return response.data;
  },

  async getById(id: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<BorrowingDetailsView>>(`/borrowings/${id}`),
    );
  },

  async approve(id: string, approvalNotes?: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>(`/borrowings/${id}/approve`, {
        approvalNotes,
      }),
    );
  },

  async cancel(id: string, reason: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>(`/borrowings/${id}/cancel`, {
        reason,
      }),
    );
  },

  async closeDrawdown(id: string, reason: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>(
        `/borrowings/${id}/close-drawdown`,
        { reason },
      ),
    );
  },

  async closeAgreement(id: string, reason: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>(`/borrowings/${id}/close`, {
        reason,
      }),
    );
  },

  async recordReceipt(
    id: string,
    payload: {
      receivedAmountPaise: number;
      receivedDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafeBorrowingReceipt> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeBorrowingReceipt>>(`/borrowings/${id}/receipts`, payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      }),
    );
  },

  async listReceipts(id: string): Promise<ApiPaginatedResponse<SafeBorrowingReceipt>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeBorrowingReceipt>>(
      `/borrowings/${id}/receipts`,
    );
    return response.data;
  },

  async listStatement(
    id: string,
    query?: { page?: number; limit?: number; fromDate?: string; toDate?: string },
  ) {
    const response = await apiClient.get<ApiPaginatedResponse<Record<string, unknown>>>(
      `/borrowings/${id}/statement`,
      { params: query },
    );
    return response.data;
  },

  async listInterestDues(
    id: string,
    query?: { page?: number; limit?: number; status?: InterestPaymentStatus },
  ): Promise<ApiPaginatedResponse<SafeInterestObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeInterestObligation>>(
      `/borrowings/${id}/interest-dues`,
      { params: query },
    );
    return response.data;
  },

  async listInterestPayments(id: string): Promise<ApiPaginatedResponse<SafeInterestPayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeInterestPayment>>(
      `/borrowings/${id}/interest-payments`,
    );
    return response.data;
  },

  async payInterest(
    id: string,
    payload: {
      paidAmountPaise: number;
      paymentDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
      allocations: Array<{ interestObligationId: string; allocatedAmountPaise: number }>;
    },
    idempotencyKey: string,
  ): Promise<SafeInterestPayment> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeInterestPayment>>(
        `/borrowings/${id}/pay-interest`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async listRepayments(id: string): Promise<ApiPaginatedResponse<SafePrincipalRepayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafePrincipalRepayment>>(
      `/borrowings/${id}/repayments`,
    );
    return response.data;
  },

  async repayPrincipal(
    id: string,
    payload: {
      repaymentAmountPaise: number;
      repaymentDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafePrincipalRepayment> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafePrincipalRepayment>>(
        `/borrowings/${id}/repay-principal`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },
};

export const borrowingInterestService = {
  async preview(payload: { borrowingId: string; interestPeriod: string }) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Record<string, unknown>>>(
        "/borrowing-interest/preview",
        payload,
      ),
    );
  },

  async generate(
    payload?: { borrowingId?: string; interestPeriod?: string },
    idempotencyKey?: string,
  ) {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<{ targetPeriod: string; generatedCount: number; obligations: SafeInterestObligation[] }>>(
        "/borrowing-interest/generate",
        payload ?? {},
        idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined,
      ),
    );
  },

  async list(query?: {
    page?: number;
    limit?: number;
    borrowingId?: string;
    borrowingGroupId?: string;
    interestPeriod?: string;
    status?: InterestPaymentStatus;
    overdueOnly?: boolean;
  }): Promise<ApiPaginatedResponse<SafeInterestObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeInterestObligation>>(
      "/borrowing-interest",
      { params: query },
    );
    return response.data;
  },
};

export const interGroupFundingService = {
  async list(query?: { page?: number; limit?: number }): Promise<ApiPaginatedResponse<BorrowingDetailsView>> {
    const response = await apiClient.get<ApiPaginatedResponse<BorrowingDetailsView>>(
      "/inter-group-funding",
      { params: query },
    );
    return response.data;
  },

  async create(payload: {
    borrowingGroupId: string;
    lendingGroupId: string;
    approvedPrincipalPaise: number;
    interestType: BorrowingInterestType;
    monthlyInterestRateBps?: number;
    originalMonthlyInterestPaise?: number;
    purpose?: string;
  }): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>("/inter-group-funding", payload),
    );
  },

  async approve(id: string, approvalNotes?: string): Promise<BorrowingDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BorrowingDetailsView>>(
        `/inter-group-funding/${id}/approve`,
        { approvalNotes },
      ),
    );
  },

  async recordReceipt(
    id: string,
    payload: {
      receivedAmountPaise: number;
      receivedDate: string;
      paymentMethod: BackendPaymentMethod;
      referenceNumber?: string;
      notes?: string;
    },
    idempotencyKey: string,
  ): Promise<SafeBorrowingReceipt> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeBorrowingReceipt>>(
        `/inter-group-funding/${id}/receipts`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },
};
