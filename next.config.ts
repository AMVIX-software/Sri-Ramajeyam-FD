import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/** Origin of the backend API (from NEXT_PUBLIC_API_BASE_URL) – the only cross-origin XHR target. */
function resolveApiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:5001/api/v1";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:5001";
  }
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
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", apiOrigin, ...(isProduction ? [] : ["ws:", "wss:"])],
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
};

export default nextConfig;
