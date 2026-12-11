import { apiClient, unwrapApiData } from "@/services/api-client";
import type { ApiSuccessResponse } from "@/types/api";
import type { Locale } from "@/types/domain";

export interface OrganizationSettings {
  organizationNameEn: string;
  organizationNameTa: string;
  contactNumber: string | null;
  email: string | null;
  address: string | null;
  defaultLanguage: Locale;
  receiptHeader: string | null;
  receiptFooter: string | null;
  logoConfigured: boolean;
  timezone: string;
  currency: string;
  updatedAt: string | null;
}

export type OrganizationSettingsUpdate = Partial<
  Pick<
    OrganizationSettings,
    | "organizationNameEn"
    | "organizationNameTa"
    | "contactNumber"
    | "email"
    | "address"
    | "defaultLanguage"
    | "receiptHeader"
    | "receiptFooter"
  >
>;

export interface UserPreferences {
  language: Locale | null;
  notifyAnnouncements: boolean;
  notifyPaymentReminders: boolean;
  financialNotificationsAlwaysOn: true;
}

export interface AccountProfile {
  id: string;
  name: string;
  phoneNumber: string;
  email: string | null;
  role: "ADMIN" | "MEMBER";
}

export const settingsService = {
  async getOrganization(): Promise<OrganizationSettings> {
    return unwrapApiData(
      apiClient.get<ApiSuccessResponse<OrganizationSettings>>("/settings/organization")
    );
  },

  async updateOrganization(payload: OrganizationSettingsUpdate): Promise<OrganizationSettings> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<OrganizationSettings>>("/settings/organization", payload)
    );
  },

  async getPreferences(): Promise<UserPreferences> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<UserPreferences>>("/settings/me/preferences"));
  },

  async updatePreferences(
    payload: Partial<Pick<UserPreferences, "language" | "notifyAnnouncements" | "notifyPaymentReminders">>
  ): Promise<UserPreferences> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<UserPreferences>>("/settings/me/preferences", payload)
    );
  },

  async getProfile(): Promise<AccountProfile> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<AccountProfile>>("/settings/me/profile"));
  },

  async updateProfile(payload: { name?: string; email?: string | null }): Promise<AccountProfile> {
    return unwrapApiData(
      apiClient.patch<ApiSuccessResponse<AccountProfile>>("/settings/me/profile", payload)
    );
  },
};
