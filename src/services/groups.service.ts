import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  BackendEnrollmentStatus,
  BackendGroupStatus,
  BackendGroupType,
  BorrowingDetailsView,
  BulkCreateEnrollmentPayload,
  BulkEnrollmentResult,
  ElaChitCycle,
  ElaCollectionFrequency,
  ElaScheduleMode,
  ElaSchedulePreviewView,
  EnrollmentDetailsView,
  FundReservationStatus,
  GroupBorrowingSummaryView,
  GroupDetailsView,
  GroupEnrollmentRow,
  GroupFundBalanceView,
  LateEnrollmentCalculationResult,
  PayoutScheduleItem,
  SafeFundReservation,
  SafeGroupSummary,
  SchedulePreviewView,
} from "@/types/backend";

export interface GroupListQuery {
  page?: number;
  limit?: number;
  search?: string;
  type?: BackendGroupType;
  status?: BackendGroupStatus;
}

export interface PreviewSchedulePayload {
  initialPayoutPaise: number;
  baseContributionPaise: number;
  monthlyInterestPaise: number;
  durationMonths: number;
  startMonth: string;
  dueDay: number;
}

export interface PreviewElaSchedulePayload {
  durationCycles: number;
  startMonth: string;
  collectionFrequency?: ElaCollectionFrequency;
  elaCycles: Array<{
    cycleNumber: number;
    dueDate?: string;
    monthLabel?: string;
    contributionPaise: number;
    scheduledPayoutPaise: number;
  }>;
}

export interface CreateGroupPayload {
  groupCode?: string;
  name: string;
  description?: string;
  type: BackendGroupType;
  initialPayoutPaise?: number;
  baseContributionPaise?: number;
  monthlyInterestPaise?: number;
  durationMonths: number;
  startMonth: string;
  dueDay: number;
  collectionFrequency?: ElaCollectionFrequency;
  scheduleMode?: ElaScheduleMode;
  templateKey?: string;
  elaCycles?: Array<{
    cycleNumber: number;
    dueDate?: string;
    monthLabel?: string;
    contributionPaise: number;
    scheduledPayoutPaise: number;
  }>;
}

export interface UpdateGroupPayload {
  name?: string;
  description?: string;
  initialPayoutPaise?: number;
  baseContributionPaise?: number;
  monthlyInterestPaise?: number;
  durationMonths?: number;
  startMonth?: string;
  dueDay?: number;
  collectionFrequency?: ElaCollectionFrequency;
  scheduleMode?: ElaScheduleMode;
  templateKey?: string;
  elaCycles?: ElaChitCycle[];
}

export const groupsService = {
  async previewSchedule(payload: PreviewSchedulePayload): Promise<SchedulePreviewView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SchedulePreviewView>>("/groups/preview-schedule", payload),
    );
  },

  async previewElaSchedule(payload: PreviewElaSchedulePayload): Promise<ElaSchedulePreviewView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<ElaSchedulePreviewView>>(
        "/groups/preview-ela-schedule",
        payload,
      ),
    );
  },

  async create(payload: CreateGroupPayload): Promise<GroupDetailsView> {
    return unwrapApiData(apiClient.post<ApiSuccessResponse<GroupDetailsView>>("/groups", payload));
  },

  async list(query?: GroupListQuery): Promise<ApiPaginatedResponse<SafeGroupSummary>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeGroupSummary>>("/groups", {
      params: query,
    });
    return response.data;
  },

  async getById(id: string): Promise<GroupDetailsView> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<GroupDetailsView>>(`/groups/${id}`));
  },

  async update(id: string, payload: UpdateGroupPayload): Promise<GroupDetailsView> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<GroupDetailsView>>(`/groups/${id}`, payload),
    );
  },

  async activate(id: string): Promise<GroupDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<GroupDetailsView>>(`/groups/${id}/activate`, {}),
    );
  },

  async getSchedule(id: string): Promise<PayoutScheduleItem[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<PayoutScheduleItem[]>>(`/groups/${id}/schedule`),
    );
  },

  async getFundBalance(id: string): Promise<GroupFundBalanceView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<GroupFundBalanceView>>(`/groups/${id}/fund-balance`),
    );
  },

  async getFundReservations(
    id: string,
    status?: FundReservationStatus,
  ): Promise<SafeFundReservation[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<SafeFundReservation[]>>(`/groups/${id}/fund-reservations`, {
        params: status ? { status } : undefined,
      }),
    );
  },

  async getBorrowingSummary(id: string): Promise<GroupBorrowingSummaryView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<GroupBorrowingSummaryView>>(
        `/groups/${id}/borrowing-summary`,
      ),
    );
  },

  async listBorrowings(
    id: string,
    query?: { page?: number; limit?: number },
  ): Promise<ApiPaginatedResponse<BorrowingDetailsView>> {
    const response = await apiClient.get<ApiPaginatedResponse<BorrowingDetailsView>>(
      `/groups/${id}/borrowings`,
      { params: query },
    );
    return response.data;
  },

  async listEnrollments(id: string): Promise<GroupEnrollmentRow[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<GroupEnrollmentRow[]>>(`/groups/${id}/enrollments`),
    );
  },
};

export const enrollmentsService = {
  async previewLateJoining(payload: {
    groupId: string;
    joiningMonthNumber: number;
    chitCount?: number;
  }): Promise<LateEnrollmentCalculationResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<LateEnrollmentCalculationResult>>(
        "/enrollments/preview-late-joining",
        payload,
      ),
    );
  },

  async create(payload: {
    memberId: string;
    groupId: string;
    joiningMonthNumber?: number;
    enrolledAt?: string;
  }): Promise<EnrollmentDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<EnrollmentDetailsView>>("/enrollments", payload),
    );
  },

  async createBulk(
    groupId: string,
    payload: BulkCreateEnrollmentPayload,
    idempotencyKey: string,
  ): Promise<BulkEnrollmentResult> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<BulkEnrollmentResult>>(
        `/groups/${groupId}/enrollments/bulk`,
        payload,
        { headers: { "Idempotency-Key": idempotencyKey } },
      ),
    );
  },

  async list(query?: {
    page?: number;
    limit?: number;
    groupId?: string;
    memberId?: string;
    status?: BackendEnrollmentStatus;
  }): Promise<ApiPaginatedResponse<EnrollmentDetailsView>> {
    const response = await apiClient.get<ApiPaginatedResponse<EnrollmentDetailsView>>(
      "/enrollments",
      { params: query },
    );
    return response.data;
  },

  async listMine(): Promise<EnrollmentDetailsView[]> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<EnrollmentDetailsView[]>>("/enrollments/me"));
  },

  async getById(id: string): Promise<EnrollmentDetailsView> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<EnrollmentDetailsView>>(`/enrollments/${id}`),
    );
  },

  async update(
    id: string,
    payload: { joiningMonthNumber?: number; enrolledAt?: string },
  ): Promise<EnrollmentDetailsView> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<EnrollmentDetailsView>>(`/enrollments/${id}`, payload),
    );
  },

  async cancel(id: string): Promise<EnrollmentDetailsView> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<EnrollmentDetailsView>>(`/enrollments/${id}/cancel`, {}),
    );
  },
};
