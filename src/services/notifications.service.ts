import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiPaginatedResponse, ApiSuccessResponse } from "@/types/api";

export type NotificationCategory =
  | "FINANCIAL"
  | "ACTION_REQUIRED"
  | "REMINDER"
  | "ANNOUNCEMENT"
  | "GENERAL";

export interface AppNotification {
  id: string;
  type: string;
  category: NotificationCategory;
  title: string;
  message: string;
  translationKey: string;
  translationParams: Record<string, string | number>;
  referenceType: string | null;
  referenceId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export const notificationsService = {
  async listMine(query?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<ApiPaginatedResponse<AppNotification>> {
    const response = await apiClient.get<ApiPaginatedResponse<AppNotification>>(
      "/notifications/me",
      { params: query }
    );
    return response.data;
  },

  async unreadCount(): Promise<{ unreadCount: number }> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<{ unreadCount: number }>>("/notifications/me/unread-count")
    );
  },

  async markRead(id: string): Promise<AppNotification> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<AppNotification>>(`/notifications/${id}/read`)
    );
  },

  async markAllRead(): Promise<{ updatedCount: number }> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<{ updatedCount: number }>>("/notifications/me/read-all")
    );
  },

  async generateReminders(daysAhead = 3): Promise<{
    reminderDate: string;
    membersWithDues: number;
    notificationsCreated: number;
  }> {
    return unwrapApiData(
      apiClient.post<
        ApiSuccessResponse<{
          reminderDate: string;
          membersWithDues: number;
          notificationsCreated: number;
        }>
      >("/notifications/reminders/generate", { daysAhead })
    );
  },
};
