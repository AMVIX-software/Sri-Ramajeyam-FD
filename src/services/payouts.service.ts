import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  BackendPaymentMethod,
  MaturityDisbursementStatus,
  MaturityReviewStatus,
  MaturitySettlementView,
  PayoutDisbursementResult,
  PayoutRequestFundAvailabilityView,
  PayoutRequestStatus,
  PayoutRequestView,
  PayoutType,
  SafePayout,
} from "@/types/backend";

export interface PayoutRequestListQuery {
  page?: number;
  limit?: number;
  groupId?: string;
  memberId?: string;
  enrollmentId?: string;
  status?: PayoutRequestStatus;
}

export interface PayoutListQuery {
  page?: number;
  limit?: number;
  groupId?: string;
  memberId?: string;
  enrollmentId?: string;
  payoutType?: PayoutType;
  fromDate?: string;
  toDate?: string;
}

export interface DisbursePayoutPayload {
  disbursementDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber?: string;
  confirmedApplicableAmountPaise: number;
  notes?: string;
}

export const payoutRequestsService = {
  async create(payload: { enrollmentId: string; requestNotes?: string }): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>("/payout-requests", payload),
    );
  },

  async list(query?: PayoutRequestListQuery): Promise<ApiPaginatedResponse<PayoutRequestView>> {
    const response = await apiClient.get<ApiPaginatedResponse<PayoutRequestView>>(
      "/payout-requests",
      { params: query },
    );
    return response.data;
  },

  async listMine(query?: PayoutRequestListQuery): Promise<ApiPaginatedResponse<PayoutRequestView>> {
    const response = await apiClient.get<ApiPaginatedResponse<PayoutRequestView>>(
      "/payout-requests/me",
      { params: query },
    );
    return response.data;
  },

  async getById(id: string): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<PayoutRequestView>>(`/payout-requests/${id}`),
    );
  },

  async updatePriority(
    id: string,
    payload: { priorityRank: number; priorityReason: string },
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/priority`,
        payload,
      ),
    );
  },

  async approve(
    id: string,
    payload: { duesOverrideApproved?: boolean; duesOverrideReason?: string },
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/approve`,
        payload,
      ),
    );
  },

  async confirmUpdatedAmount(
    id: string,
    payload: { confirmedApplicableAmountPaise: number; confirmationNotes?: string },
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/confirm-updated-amount`,
        payload,
      ),
    );
  },

  async reject(id: string, reason: string): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(`/payout-requests/${id}/reject`, {
        reason,
      }),
    );
  },

  async cancel(id: string, reason: string): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(`/payout-requests/${id}/cancel`, {
        reason,
      }),
    );
  },

  async getFundAvailability(id: string): Promise<PayoutRequestFundAvailabilityView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<PayoutRequestFundAvailabilityView>>(
        `/payout-requests/${id}/fund-availability`,
      ),
    );
  },

  async reserve(
    id: string,
    idempotencyKey: string,
    expectedApplicableAmountPaise?: number,
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/reserve`,
        expectedApplicableAmountPaise ? { expectedApplicableAmountPaise } : {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async adjustReservation(
    id: string,
    payload: { expectedTargetAmountPaise: number; reason?: string },
    idempotencyKey: string,
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/adjust-reservation`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async releaseReservation(
    id: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<PayoutRequestView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutRequestView>>(
        `/payout-requests/${id}/release-reservation`,
        { reason },
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async disburse(
    id: string,
    payload: DisbursePayoutPayload,
    idempotencyKey: string,
  ): Promise<PayoutDisbursementResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutDisbursementResult>>(
        `/payout-requests/${id}/disburse`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },
};

export const payoutsService = {
  async list(query?: PayoutListQuery): Promise<ApiPaginatedResponse<SafePayout>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafePayout>>("/payouts", {
      params: query,
    });
    return response.data;
  },

  async listMine(query?: PayoutListQuery): Promise<ApiPaginatedResponse<SafePayout>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafePayout>>("/payouts/me", {
      params: query,
    });
    return response.data;
  },

  async listByEnrollment(enrollmentId: string): Promise<SafePayout[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<SafePayout[]>>(`/payouts/enrollment/${enrollmentId}`),
    );
  },
};

export const maturitySettlementsService = {
  async generate(groupId: string, idempotencyKey?: string) {
    return unwrapApiData(
      apiClient.post<
        ApiSuccessResponse<{
          groupId: string;
          groupCode: string;
          generatedCount: number;
          skippedExistingCount: number;
          settlements: MaturitySettlementView[];
        }>
      >(
        "/maturity-settlements/generate",
        { groupId },
        idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined,
      ),
    );
  },

  async list(query?: {
    page?: number;
    limit?: number;
    groupId?: string;
    memberId?: string;
    reviewStatus?: MaturityReviewStatus;
    disbursementStatus?: MaturityDisbursementStatus;
  }): Promise<ApiPaginatedResponse<MaturitySettlementView>> {
    const response = await apiClient.get<ApiPaginatedResponse<MaturitySettlementView>>(
      "/maturity-settlements",
      { params: query },
    );
    return response.data;
  },

  async listMine(query?: {
    page?: number;
    limit?: number;
  }): Promise<ApiPaginatedResponse<MaturitySettlementView>> {
    const response = await apiClient.get<ApiPaginatedResponse<MaturitySettlementView>>(
      "/maturity-settlements/me",
      { params: query },
    );
    return response.data;
  },

  async review(
    id: string,
    payload: { decision: "APPROVED" | "ON_HOLD"; reviewReason: string },
  ): Promise<MaturitySettlementView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<MaturitySettlementView>>(
        `/maturity-settlements/${id}/review`,
        payload,
      ),
    );
  },

  async reserve(
    id: string,
    idempotencyKey: string,
    expectedApplicableAmountPaise?: number,
  ): Promise<MaturitySettlementView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<MaturitySettlementView>>(
        `/maturity-settlements/${id}/reserve`,
        expectedApplicableAmountPaise ? { expectedApplicableAmountPaise } : {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async releaseReservation(
    id: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<MaturitySettlementView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<MaturitySettlementView>>(
        `/maturity-settlements/${id}/release-reservation`,
        { reason },
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async disburse(
    id: string,
    payload: DisbursePayoutPayload,
    idempotencyKey: string,
  ): Promise<PayoutDisbursementResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PayoutDisbursementResult>>(
        `/maturity-settlements/${id}/disburse`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },
};
