const DEFAULT_API_BASE_URL = "http://localhost:5001/api/v1";
const DEFAULT_APP_URL = "http://localhost:3000";
const DEFAULT_APP_NAME = "Sri Ramajeyam";

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const value = raw?.trim();
  if (!value) return fallback;
  return value.replace(/\/+$/, "");
}

export const appEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || DEFAULT_APP_NAME,
  appUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL, DEFAULT_APP_URL),
  apiBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL, DEFAULT_API_BASE_URL),
  isDevelopment: process.env.NODE_ENV !== "production",
} as const;

export function getApiHealthUrl(): string {
  return `${appEnv.apiBaseUrl}/health`;
}

export function getBackendOrigin(): string {
  try {
    return new URL(appEnv.apiBaseUrl).origin;
  } catch {
    return "http://localhost:5001";
  }
}
