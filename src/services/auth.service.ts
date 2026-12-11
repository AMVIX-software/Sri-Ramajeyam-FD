import {
  apiClient,
  authHttpClient,
  setInMemoryAccessToken,
  unwrapApiData,
} from "@/services/api-client";
import type { ApiSuccessResponse } from "@/types/api";
import type {
  AuthLoginResult,
  AuthRefreshResult,
  HealthStatusData,
  OtpRequestResult,
  SafeUser,
} from "@/types/backend";

export const authService = {
  async checkHealth(): Promise<HealthStatusData> {
    return unwrapApiData(authHttpClient.get<ApiSuccessResponse<HealthStatusData>>("/health"));
  },

  async loginWithPassword(payload: {
    phoneNumber: string;
    password: string;
  }): Promise<AuthLoginResult> {
    const result = await unwrapApiData(
      authHttpClient.post<ApiSuccessResponse<AuthLoginResult>>("/auth/login", payload),
    );
    setInMemoryAccessToken(result.accessToken, true);
    return result;
  },

  async requestMemberOtp(payload: { phoneNumber: string }): Promise<OtpRequestResult> {
    return unwrapApiData(
      authHttpClient.post<ApiSuccessResponse<OtpRequestResult>>("/auth/request-otp", payload),
    );
  },

  async verifyMemberOtp(payload: { phoneNumber: string; otp: string }): Promise<AuthLoginResult> {
    const result = await unwrapApiData(
      authHttpClient.post<ApiSuccessResponse<AuthLoginResult>>("/auth/verify-otp", payload),
    );
    setInMemoryAccessToken(result.accessToken, true);
    return result;
  },

  async refreshSession(): Promise<AuthRefreshResult | null> {
    try {
      const result = await unwrapApiData(
        authHttpClient.post<ApiSuccessResponse<AuthRefreshResult>>("/auth/refresh", {}),
      );
      setInMemoryAccessToken(result.accessToken, true);
      return result;
    } catch {
      setInMemoryAccessToken(null);
      return null;
    }
  },

  async getMe(): Promise<SafeUser> {
    return unwrapApiData(apiClient.get<ApiSuccessResponse<SafeUser>>("/auth/me"));
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ passwordChanged: boolean }> {
    const res = await unwrapApiData(
      apiClient.post<ApiSuccessResponse<{ passwordChanged: boolean }>>(
        "/auth/change-password",
        payload,
      ),
    );
    setInMemoryAccessToken(null, true);
    return res;
  },

  async logout(): Promise<void> {
    try {
      await authHttpClient.post("/auth/logout", {});
    } finally {
      setInMemoryAccessToken(null, true);
    }
  },
};
