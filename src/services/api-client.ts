import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { appEnv } from "@/config/env";
import { extractFilenameFromDisposition, generateIdempotencyKey } from "@/lib/format";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";
import { NormalizedApiError } from "@/types/api";
import type { AuthRefreshResult } from "@/types/backend";

// Keep short-lived access token in module memory only (never in localStorage or sessionStorage).
let inMemoryAccessToken: string | null = null;
let singleFlightRefreshPromise: Promise<string | null> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
const tokenChangeListeners = new Set<(token: string | null) => void>();

export function subscribeAccessTokenChange(listener: (token: string | null) => void): () => void {
  tokenChangeListeners.add(listener);
  return () => tokenChangeListeners.delete(listener);
}

const AUTH_CHANNEL_NAME = "sr_auth_sync_v1";

type AuthBroadcastMessage = { type: "LOGOUT" } | { type: "TOKEN_REFRESHED"; accessToken: string };

let authChannel: BroadcastChannel | null = null;
if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
  authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  authChannel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
    const payload = event.data;
    if (!payload || typeof payload !== "object") return;
    if (payload.type === "LOGOUT") {
      inMemoryAccessToken = null;
      tokenChangeListeners.forEach((cb) => cb(null));
      sessionExpiredHandler?.();
    } else if (payload.type === "TOKEN_REFRESHED" && payload.accessToken) {
      inMemoryAccessToken = payload.accessToken;
      tokenChangeListeners.forEach((cb) => cb(payload.accessToken));
    }
  };
}

export function setInMemoryAccessToken(token: string | null, broadcast = false): void {
  inMemoryAccessToken = token;
  tokenChangeListeners.forEach((cb) => cb(token));
  if (broadcast && authChannel) {
    if (token) {
      authChannel.postMessage({ type: "TOKEN_REFRESHED", accessToken: token } satisfies AuthBroadcastMessage);
    } else {
      authChannel.postMessage({ type: "LOGOUT" } satisfies AuthBroadcastMessage);
    }
  }
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

/**
 * Separate Axios client dedicated to auth lifecycle calls (/auth/login, /auth/refresh, etc.)
 * so refresh failures never recurse into response interceptors.
 */
export const authHttpClient: AxiosInstance = axios.create({
  baseURL: appEnv.apiBaseUrl,
  timeout: 15_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export const apiClient: AxiosInstance = axios.create({
  baseURL: appEnv.apiBaseUrl,
  timeout: 20_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retriedAfterRefresh?: boolean;
}

function getHeaderCaseInsensitive(
  headers: Record<string, unknown> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target && typeof v === "string") {
      return v;
    }
  }
  return undefined;
}

function isRetrySafeAfter401(config: RetryableRequestConfig): boolean {
  const method = (config.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") {
    return true;
  }
  // Never replay non-idempotent financial mutations automatically unless caller supplied Idempotency-Key
  const idempotencyKey = getHeaderCaseInsensitive(
    config.headers as Record<string, unknown> | undefined,
    "idempotency-key",
  );
  return Boolean(idempotencyKey && idempotencyKey.trim().length >= 4);
}

const REFRESH_LOCK_NAME = "sr_auth_refresh_v1";

/**
 * Serializes refresh calls across browser tabs. The backend rotates the refresh token on every
 * call and treats a second use of the same token as replay (revoking the session), so two tabs
 * refreshing at the same moment would log the user out. With the Web Locks API, the second tab
 * waits until the first finishes and then sends the newly rotated cookie.
 */
async function withCrossTabRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK_NAME, { mode: "exclusive" }, work);
  }
  return work();
}

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (singleFlightRefreshPromise) {
    return singleFlightRefreshPromise;
  }

  singleFlightRefreshPromise = withCrossTabRefreshLock(async () => {
    try {
      const response = await authHttpClient.post<ApiSuccessResponse<AuthRefreshResult>>(
        "/auth/refresh",
        {},
      );
      const nextToken = response.data?.data?.accessToken ?? null;
      if (nextToken) {
        setInMemoryAccessToken(nextToken, true);
        return nextToken;
      }
      setInMemoryAccessToken(null);
      return null;
    } catch {
      setInMemoryAccessToken(null);
      return null;
    } finally {
      singleFlightRefreshPromise = null;
    }
  });

  return singleFlightRefreshPromise;
}

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  if (!config.headers["X-Request-Id"]) {
    config.headers["X-Request-Id"] = generateIdempotencyKey("req");
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const config = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status ?? 0;

    if (status === 401 && config && !config._retriedAfterRefresh) {
      config._retriedAfterRefresh = true;
      const newToken = await refreshAccessTokenSingleFlight();
      if (newToken && isRetrySafeAfter401(config)) {
        config.headers.Authorization = `Bearer ${newToken}`;
        return apiClient.request(config);
      }
      if (!newToken) {
        sessionExpiredHandler?.();
      }
    }

    throw await normalizeAxiosError(error);
  },
);

authHttpClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    throw await normalizeAxiosError(error);
  },
);

function sanitizeErrorMessage(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/<!doctype/i.test(trimmed) || /<\/?[a-z][\s\S]*>/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export async function normalizeAxiosError(error: unknown): Promise<NormalizedApiError> {
  if (error instanceof NormalizedApiError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED" || error.message.toLowerCase().includes("timeout")) {
      return new NormalizedApiError({
        message: "The server request timed out. If you submitted a financial action, verify transaction status before retrying.",
        statusCode: 0,
        isTimeout: true,
      });
    }
    if (!error.response) {
      return new NormalizedApiError({
        message: "Unable to reach the server. Check your connection and backend service status.",
        statusCode: 0,
        isNetworkError: true,
      });
    }

    const status = error.response.status;
    let payload: Partial<ApiErrorResponse> | null = null;
    const rawData = error.response.data as unknown;
    if (typeof Blob !== "undefined" && rawData instanceof Blob) {
      try {
        const text = await rawData.text();
        payload = JSON.parse(text) as Partial<ApiErrorResponse>;
      } catch {
        payload = null;
      }
    } else if (rawData && typeof rawData === "object") {
      payload = rawData as Partial<ApiErrorResponse>;
    }

    const errors = Array.isArray(payload?.errors)
      ? payload.errors.filter((x): x is string => typeof x === "string")
      : [];
    const fallbackMessage =
      status === 401
        ? "Session expired. Please sign in again."
        : status === 403
          ? "You do not have permission to access this resource."
          : status === 404
            ? "Requested record was not found."
            : status === 409
              ? "Conflict or duplicate transaction detected."
              : status === 429
                ? "Too many requests. Please wait and try again."
                : "Request failed. Please review details and try again.";

    const rawCandidate =
      (typeof payload?.message === "string" && payload.message.trim()) ||
      errors[0] ||
      fallbackMessage;
    const message = sanitizeErrorMessage(rawCandidate, fallbackMessage);

    return new NormalizedApiError({
      message,
      statusCode: status,
      errors: errors.map((e) => sanitizeErrorMessage(e, fallbackMessage)),
    });
  }

  return new NormalizedApiError({
    message:
      error instanceof Error
        ? sanitizeErrorMessage(error.message, "An unexpected error occurred.")
        : "An unexpected error occurred.",
    statusCode: 500,
  });
}

export function getErrorMessage(error: unknown, fallback = "Operation failed."): string {
  if (error instanceof NormalizedApiError) {
    if (error.errors.length > 0 && error.message === "Validation failed") {
      return sanitizeErrorMessage(error.errors.join(" • "), fallback);
    }
    return sanitizeErrorMessage(error.message, fallback);
  }
  if (error instanceof Error && error.message) {
    return sanitizeErrorMessage(error.message, fallback);
  }
  return fallback;
}

export async function unwrapApiData<T>(promise: Promise<{ data: ApiSuccessResponse<T> }>): Promise<T> {
  const response = await promise;
  return response.data.data;
}

export async function downloadAuthorizedBinary(
  url: string,
  config: AxiosRequestConfig & { fallbackFilename: string },
): Promise<{ blob: Blob; filename: string; contentType: string }> {
  const { fallbackFilename, ...axiosConfig } = config;
  const response = await apiClient.get<Blob>(url, {
    ...axiosConfig,
    responseType: "blob",
  });
  const contentType =
    getHeaderCaseInsensitive(response.headers as Record<string, unknown>, "content-type") ??
    response.data.type ??
    "application/octet-stream";

  // Guard against JSON errors accidentally returned in a binary blob
  if (contentType.includes("application/json")) {
    const text = await response.data.text();
    let parsed: Partial<ApiErrorResponse> | null = null;
    try {
      parsed = JSON.parse(text) as Partial<ApiErrorResponse>;
    } catch {
      parsed = null;
    }
    throw new NormalizedApiError({
      message: parsed?.message || "Document export failed on server.",
      statusCode: response.status || 400,
      errors: Array.isArray(parsed?.errors) ? parsed.errors : [],
    });
  }

  const disposition = getHeaderCaseInsensitive(
    response.headers as Record<string, unknown>,
    "content-disposition",
  );
  const filename = extractFilenameFromDisposition(disposition, fallbackFilename);
  return {
    blob: response.data,
    filename,
    contentType,
  };
}

export async function fetchAuthorizedHtmlText(
  url: string,
  params?: Record<string, unknown>,
): Promise<string> {
  const response = await apiClient.get<string>(url, {
    params,
    responseType: "text",
    headers: { Accept: "text/html,application/json" },
  });
  return response.data;
}
