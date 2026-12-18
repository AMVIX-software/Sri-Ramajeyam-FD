const DEFAULT_API_BASE_URL = "http://localhost:5001/api/v1";
const DEFAULT_APP_URL = "http://localhost:3000";
const DEFAULT_APP_NAME = "Sri Ramajeyam";

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const value = raw?.trim();
  if (!value) return fallback;
  return value.replace(/\/+$/, "");
}

function resolveSocketUrl(apiBaseUrl: string, isDevelopment: boolean): string | null {
  const explicitFlag = process.env.NEXT_PUBLIC_SOCKET_ENABLED?.trim().toLowerCase();
  if (explicitFlag === "false") {
    return null;
  }

  const explicitUrl = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
  if (explicitUrl) {
    try {
      const parsed = new URL(explicitUrl);
      if (!isDevelopment && parsed.protocol !== "https:") {
        return null;
      }
      return parsed.origin;
    } catch {
      return null;
    }
  }

  // Same-origin proxy mode (/api/v1) on Netlify/Next rewrites cannot proxy WebSocket upgrades
  // or sticky polling across serverless functions. Keep Socket.IO disabled unless an explicit
  // HTTPS NEXT_PUBLIC_SOCKET_URL + NEXT_PUBLIC_SOCKET_ENABLED=true is provided.
  if (apiBaseUrl.startsWith("/")) {
    return null;
  }

  if (!isDevelopment && explicitFlag !== "true") {
    return null;
  }

  try {
    return new URL(apiBaseUrl).origin;
  } catch {
    return isDevelopment ? "http://localhost:5001" : null;
  }
}

function resolveFallbackPollMs(): number {
  const parsed = Number(process.env.NEXT_PUBLIC_DASHBOARD_POLL_MS);
  if (Number.isFinite(parsed) && parsed >= 15_000 && parsed <= 300_000) {
    return parsed;
  }
  return 60_000;
}

const isDevelopment = process.env.NODE_ENV !== "production";
const apiBaseUrl = normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL, DEFAULT_API_BASE_URL);
const socketUrl = resolveSocketUrl(apiBaseUrl, isDevelopment);

export const appEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || DEFAULT_APP_NAME,
  appUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL, DEFAULT_APP_URL),
  apiBaseUrl,
  isDevelopment,
  socketEnabled: socketUrl !== null,
  socketUrl,
  dashboardFallbackPollMs: resolveFallbackPollMs(),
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
