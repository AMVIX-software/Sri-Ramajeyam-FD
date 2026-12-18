import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";

export type AnnouncementStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type AnnouncementAudienceType = "ALL_MEMBERS" | "SELECTED_GROUPS";

export interface AnnouncementTargetGroup {
  id: string;
  name: string;
  kind: "REGULAR_CHIT" | "FUND_CHIT";
}

export interface Announcement {
  id: string;
  announcementCode: string;
  title: string;
  titleTa: string | null;
  message: string;
  messageTa: string | null;
  audienceType: AnnouncementAudienceType;
  targetGroups: AnnouncementTargetGroup[];
  status: AnnouncementStatus;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementPayload {
  title: string;
  titleTa?: string | null;
  message: string;
  messageTa?: string | null;
  audienceType: AnnouncementAudienceType;
  targetGroupIds?: string[];
}

export const announcementsService = {
  async list(
    query?: {
      page?: number;
      limit?: number;
      status?: AnnouncementStatus;
    },
    signal?: AbortSignal,
  ): Promise<ApiPaginatedResponse<Announcement>> {
    const response = await apiClient.get<ApiPaginatedResponse<Announcement>>("/announcements", {
      params: query,
      signal,
    });
    return response.data;
  },

  async listMine(query?: { page?: number; limit?: number }): Promise<ApiPaginatedResponse<Announcement>> {
    const response = await apiClient.get<ApiPaginatedResponse<Announcement>>("/announcements/me", {
      params: query,
    });
    return response.data;
  },

  async getById(id: string): Promise<Announcement> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<Announcement>>(`/announcements/${id}`));
  },

  async targetGroups(): Promise<AnnouncementTargetGroup[]> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<AnnouncementTargetGroup[]>>("/announcements/target-groups")
    );
  },

  async create(payload: AnnouncementPayload): Promise<Announcement> {
    return unwrapApiData(apiClient.post<ApiSuccessResponse<Announcement>>("/announcements", payload));
  },

  async update(id: string, payload: Partial<AnnouncementPayload>): Promise<Announcement> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<Announcement>>(`/announcements/${id}`, payload)
    );
  },

  async publish(id: string): Promise<Announcement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Announcement>>(`/announcements/${id}/publish`)
    );
  },

  async archive(id: string): Promise<Announcement> {
    return unwrapApiData(
      apiClient.post<ApiSuccessResponse<Announcement>>(`/announcements/${id}/archive`)
    );
  },
};
