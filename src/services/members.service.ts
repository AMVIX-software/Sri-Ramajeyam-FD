import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type {
  BackendMemberStatus,
  MemberDetailsView,
  MemberEnrollmentListItem,
  SafeMember,
} from "@/types/backend";

export interface MemberListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: BackendMemberStatus;
  groupId?: string;
  sortBy?: "name" | "joinedAt" | "memberCode" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export interface CreateMemberPayload {
  name: string;
  phoneNumber: string;
  email?: string;
  address?: string;
  nomineeName?: string;
  nomineeRelationship?: string;
  nomineePhoneNumber?: string;
  joinedAt?: string;
  notes?: string;
  enableLogin?: boolean;
  password?: string;
}

export type UpdateMemberPayload = Omit<Partial<CreateMemberPayload>, "enableLogin" | "password">;

export const membersService = {
  async list(query?: MemberListQuery): Promise<ApiPaginatedResponse<SafeMember>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeMember>>("/members", {
      params: query,
    });
    return response.data;
  },

  async create(payload: CreateMemberPayload): Promise<SafeMember> {
    return unwrapApiData(apiClient.post<ApiSuccessResponse<SafeMember>>("/members", payload));
  },

  async getMe(): Promise<MemberDetailsView> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<MemberDetailsView>>("/members/me"));
  },

  async getById(id: string): Promise<MemberDetailsView> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<MemberDetailsView>>(`/members/${id}`));
  },

  async update(id: string, payload: UpdateMemberPayload): Promise<SafeMember> {
    return unwrapApiData(apiClient.patch<ApiSuccessResponse<SafeMember>>(`/members/${id}`, payload));
  },

  async updateStatus(id: string, status: BackendMemberStatus): Promise<SafeMember> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<SafeMember>>(`/members/${id}/status`, { status }),
    );
  },

  async enableLogin(id: string, password?: string): Promise<SafeMember> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeMember>>(
        `/members/${id}/enable-login`,
        password ? { password } : {},
      ),
    );
  },

  async disableLogin(id: string): Promise<SafeMember> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<SafeMember>>(`/members/${id}/disable-login`, {}),
    );
  },

  async listEnrollments(id: string): Promise<MemberEnrollmentListItem[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<MemberEnrollmentListItem[]>>(`/members/${id}/enrollments`),
    );
  },
};
