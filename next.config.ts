import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Origin of the backend API (from NEXT_PUBLIC_API_BASE_URL) – the only cross-origin XHR target.
 * A relative base URL ("/api/v1", same-origin proxy mode) needs no extra connect-src origin.
 */
function resolveApiOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:5001/api/v1";
  if (raw.startsWith("/")) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:5001";
  }
}

function resolveSocketOrigins(): string[] {
  if (process.env.NEXT_PUBLIC_SOCKET_ENABLED !== "true") {
    return [];
  }
  const raw = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
  if (!raw) return [];
  try {
    const url = new URL(raw);
    if (isProduction && url.protocol !== "https:") {
      throw new Error("NEXT_PUBLIC_SOCKET_URL must use https:// in production builds.");
    }
    const wsProtocol = url.protocol === "https:" ? "wss:" : "ws:";
    return [url.origin, `${wsProtocol}//${url.host}`];
  } catch (err) {
    if (isProduction) throw err;
    return [];
  }
}

/**
 * Optional same-origin API proxy for hosted staging (frontend and backend on different
 * provider domains). When BACKEND_PROXY_ORIGIN is set (server-side only, e.g.
 * https://<backend-host>), requests to /api/v1/* on the frontend origin are forwarded to the
 * backend, so the HttpOnly SameSite=Lax refresh cookie stays first-party. The backend still
 * performs all authentication, authorization and Origin checks; nothing is bypassed.
 */
function resolveProxyOrigin(): string | null {
  const raw = process.env.BACKEND_PROXY_ORIGIN?.trim();
  if (!raw) return null;
  const url = new URL(raw);
  if (isProduction && url.protocol !== "https:") {
    throw new Error("BACKEND_PROXY_ORIGIN must use https:// in production builds.");
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error("BACKEND_PROXY_ORIGIN must be a bare origin (scheme://host) without a path.");
  }
  return url.origin;
}

/**
 * Content Security Policy.
 * - script-src needs 'unsafe-inline' for Next.js App Router inline bootstrap/hydration scripts
 *   (no nonce middleware is used); 'unsafe-eval' is only added in development for React Refresh.
 * - style-src 'unsafe-inline' is required by Next/Tailwind runtime styles, Recharts and the
 *   server-rendered receipt preview (srcDoc iframe inherits this policy).
 * - img-src allows data:/blob: for receipt logos and downloaded document previews.
 * - connect-src is limited to self + the configured API origin (+ websocket HMR in dev).
 * Must be re-verified in Phase 10B browser testing (charts, receipts, PDF/print, auth).
 */
function buildContentSecurityPolicy(): string {
  const apiOrigin = resolveApiOrigin();
  const socketOrigins = resolveSocketOrigins();
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...(apiOrigin ? [apiOrigin] : []),
      ...socketOrigins,
      ...(isProduction ? [] : ["ws:", "wss:"]),
    ],
    "frame-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(" ")}`)
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: buildContentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  // HSTS only for production builds served over HTTPS; never pinned for local HTTP development.
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    const proxyOrigin = resolveProxyOrigin();
    return proxyOrigin
      ? [{ source: "/api/v1/:path*", destination: `${proxyOrigin}/api/v1/:path*` }]
      : [];
  },
};

export default nextConfig;
