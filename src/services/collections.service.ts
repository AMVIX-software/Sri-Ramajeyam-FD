import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  BackendPaymentMethod,
  BackendPaymentStatus,
  CollectionItemView,
  CollectionSummaryView,
  ObligationPaymentStatus,
  PaymentDetailsView,
  PaymentTransactionResult,
  SafeObligation,
  SafePayment,
} from "@/types/backend";

export interface ObligationQuery {
  page?: number;
  limit?: number;
  groupId?: string;
  memberId?: string;
  enrollmentId?: string;
  monthNumber?: number;
  obligationMonth?: string;
  paymentStatus?: ObligationPaymentStatus;
  isOverdue?: boolean;
}

export interface CollectionQuery extends ObligationQuery {
  dueDateFrom?: string;
  dueDateTo?: string;
  search?: string;
  sortBy?: "dueDate" | "monthNumber" | "totalDuePaise" | "obligationMonth";
  sortOrder?: "asc" | "desc";
}

export interface CreatePaymentPayload {
  memberId: string;
  groupId: string;
  receivedAmountPaise: number;
  paymentDate: string;
  paymentMethod: BackendPaymentMethod;
  referenceNumber?: string;
  notes?: string;
  allocations: Array<{ obligationId: string; allocatedAmountPaise: number }>;
}

export const obligationsService = {
  async generate(payload?: {
    groupId?: string;
    upToMonthNumber?: number;
  }): Promise<{
    processedGroupsCount: number;
    processedEnrollmentsCount: number;
    createdCount: number;
    skippedExistingCount: number;
    createdObligationIds: string[];
  }> {
    return unwrapApiData(
      apiClient.post<
        ApiSuccessResponse<{
          processedGroupsCount: number;
          processedEnrollmentsCount: number;
          createdCount: number;
          skippedExistingCount: number;
          createdObligationIds: string[];
        }>
      >("/obligations/generate", payload ?? {}),
    );
  },

  async list(query?: ObligationQuery): Promise<ApiPaginatedResponse<SafeObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeObligation>>("/obligations", {
      params: query,
    });
    return response.data;
  },

  async listMine(query?: ObligationQuery, signal?: AbortSignal): Promise<ApiPaginatedResponse<SafeObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeObligation>>("/obligations/me", {
      params: query,
      signal,
    });
    return response.data;
  },

  async listByEnrollment(
    enrollmentId: string,
    query?: ObligationQuery,
  ): Promise<ApiPaginatedResponse<SafeObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeObligation>>(
      `/obligations/enrollment/${enrollmentId}`,
      { params: query },
    );
    return response.data;
  },

  async listByMember(
    memberId: string,
    query?: ObligationQuery,
  ): Promise<ApiPaginatedResponse<SafeObligation>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeObligation>>(
      `/obligations/member/${memberId}`,
      { params: query },
    );
    return response.data;
  },
};

export const collectionsService = {
  async list(query?: CollectionQuery, signal?: AbortSignal): Promise<ApiPaginatedResponse<CollectionItemView>> {
    const response = await apiClient.get<ApiPaginatedResponse<CollectionItemView>>("/collections", {
      params: query,
      signal,
    });
    return response.data;
  },

  async getSummary(query?: CollectionQuery): Promise<CollectionSummaryView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<CollectionSummaryView>>("/collections/summary", {
        params: query,
      }),
    );
  },

  async listByGroup(
    groupId: string,
    query?: CollectionQuery,
  ): Promise<ApiPaginatedResponse<CollectionItemView>> {
    const response = await apiClient.get<ApiPaginatedResponse<CollectionItemView>>(
      `/collections/groups/${groupId}`,
      { params: query },
    );
    return response.data;
  },

  async listByMember(
    memberId: string,
    query?: CollectionQuery,
  ): Promise<ApiPaginatedResponse<CollectionItemView>> {
    const response = await apiClient.get<ApiPaginatedResponse<CollectionItemView>>(
      `/collections/members/${memberId}`,
      { params: query },
    );
    return response.data;
  },
};

export const paymentsService = {
  async list(
    query?: {
      page?: number;
      limit?: number;
      groupId?: string;
      memberId?: string;
      status?: BackendPaymentStatus;
      paymentMethod?: BackendPaymentMethod;
      fromDate?: string;
      toDate?: string;
      search?: string;
    },
    signal?: AbortSignal,
  ): Promise<ApiPaginatedResponse<SafePayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafePayment>>("/payments", {
      params: query,
      signal,
    });
    return response.data;
  },

  async listMine(query?: {
    page?: number;
    limit?: number;
    groupId?: string;
    status?: BackendPaymentStatus;
    paymentMethod?: BackendPaymentMethod;
    fromDate?: string;
    toDate?: string;
    search?: string;
  }): Promise<ApiPaginatedResponse<SafePayment>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafePayment>>("/payments/me", {
      params: query,
    });
    return response.data;
  },

  async getById(id: string): Promise<PaymentDetailsView> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<PaymentDetailsView>>(`/payments/${id}`));
  },

  async create(
    payload: CreatePaymentPayload,
    idempotencyKey: string,
  ): Promise<PaymentTransactionResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PaymentTransactionResult>>("/payments", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      }),
    );
  },

  async reverse(
    id: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<PaymentTransactionResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<PaymentTransactionResult>>(
        `/payments/${id}/reverse`,
        { reason },
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },
};
