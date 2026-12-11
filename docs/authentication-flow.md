# Authentication & Session Flow

- **Access Token Storage:** Stored strictly in module memory (`inMemoryAccessToken` in `src/services/api-client.ts`). Never written to `localStorage` or `sessionStorage`.
- **Refresh Token Storage:** Managed strictly via backend HttpOnly cookie (`sr_refresh_token` scoped to `/api/v1/auth` with `SameSite=Lax`).
- **Session Initialization (`src/providers/auth-provider.tsx`):** On mount, `AuthProvider` calls `POST /auth/refresh` using `authHttpClient` (with `withCredentials: true`), then fetches `GET /auth/me` (and `GET /members/me` for `MEMBER` users).
- **Single-Flight Refresh:** Concurrent `401` responses share one in-flight `refreshAccessTokenSingleFlight()` promise before retrying eligible idempotent requests (`GET`/`HEAD` or requests with `Idempotency-Key`). Failed refresh clears auth state and broadcasts logout across tabs via `BroadcastChannel("sr-auth-channel")`.
- **Login Flows (`/login`):**
  - **Admin (`ADMIN`):** Mobile number (normalized to `+91XXXXXXXXXX`) + password via `POST /auth/login`.
  - **Member (`MEMBER`):** Mobile number + 6-digit OTP via `POST /auth/request-otp` and `POST /auth/verify-otp` (backend mock OTP provider in development; live WhatsApp OTP disabled; public registration disabled).
- **Role Enforcement:** `AuthGate` enforces `requiredRole` in layouts for UX; backend guards remain the authoritative security boundary.
