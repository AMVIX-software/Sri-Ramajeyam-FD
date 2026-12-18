import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";
import type { BackendUserRole, BackendUserStatus, SafeUser } from "@/types/backend";

export interface UserListQuery {
  search?: string;
  role?: BackendUserRole;
  status?: BackendUserStatus;
  page?: number;
  limit?: number;
  sortBy?: "createdAt" | "name";
  sortOrder?: "asc" | "desc";
}

export const usersService = {
  async list(query?: UserListQuery, signal?: AbortSignal): Promise<ApiPaginatedResponse<SafeUser>> {
    const response = await apiClient.get<ApiPaginatedResponse<SafeUser>>("/users", {
      params: query,
      signal,
    });
    return response.data;
  },

  async create(payload: {
    name: string;
    phoneNumber: string;
    email?: string;
    password?: string;
    status?: BackendUserStatus;
  }): Promise<SafeUser> {
    return unwrapApiData(apiClient.post<ApiSuccessResponse<SafeUser>>("/users", payload));
  },

  async getById(id: string): Promise<SafeUser> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<SafeUser>>(`/users/${id}`));
  },

  async update(id: string, payload: { name?: string; email?: string | null }): Promise<SafeUser> {
    return unwrapApiData(apiClient.patch<ApiSuccessResponse<SafeUser>>(`/users/${id}`, payload));
  },

  async updateStatus(id: string, status: BackendUserStatus): Promise<SafeUser> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<SafeUser>>(`/users/${id}/status`, { status }),
    );
  },
};
