# Security Architecture & Controls (Frontend)

> Authoritative, current security documentation lives in the backend repo:
> `../chit-fund-BD/docs/phase-10a-security-audit.md` and `../chit-fund-BD/docs/security-configuration.md` (Phase 10A, 2026-12-11).

## 1. Authorization Model (Defense in Depth)
- Never rely on Next.js route guards or UI hiding: the NestJS API enforces authentication (global JWT guard), roles (`@Roles`) and member resource ownership on every request.
- Frontend guards (`AuthGate`, admin/member layouts) only prevent unauthorized UI from rendering.

## 2. Tokens & Sessions
- **Access token:** returned in the JSON body, kept **only in module memory** (`src/services/api-client.ts`), sent as `Authorization: Bearer`. Never in `localStorage`/`sessionStorage`/URLs.
- **Refresh token:** `HttpOnly` cookie (`Secure` in production, `SameSite=Lax`, path `/api/v1/auth`) set by the API; not readable by JavaScript.
- Refresh is single-flight per tab and serialized across tabs with the Web Locks API (backend rotates refresh tokens and revokes on reuse).
- Logout / session expiry clears the TanStack Query cache and broadcasts to other tabs.

## 3. Data Protection & Input Safety
- **CSRF:** cookie-based auth endpoints are Origin-checked by the API; other APIs use bearer tokens.
- **Idempotency Keys:** financial mutations send `Idempotency-Key`; 401 retries are only automatic for GET or keyed requests; timeouts tell the operator to verify status before retrying.
- **Security headers / CSP:** configured in `next.config.ts` (see backend `security-configuration.md` §5).
- **Spreadsheet Formula Injection Defense:** applied server-side to CSV/Excel exports.
- **Audit Immutability:** audit log is append-only on the API.
- **No Aadhaar/PAN Storage.** Only `NEXT_PUBLIC_*` values reach the browser; never put secrets there.
