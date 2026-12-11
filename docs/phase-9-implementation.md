# Phase 9 — Complete Frontend API Integration Summary

- **Frontend:** `chit-fund-FD` (Next.js 15 App Router, TypeScript, Tailwind CSS, TanStack Query v5, Axios, Recharts, React Hook Form + Zod)
- **Backend Source of Truth:** `chit-fund-BD` REST APIs (`NEXT_PUBLIC_API_BASE_URL=http://localhost:5001/api/v1`)
- **Status:** Frontend codebase, service layer, query layer, auth guards, and static verification complete. Automated Playwright E2E testing (`npm run test:e2e:isolated`) is **DEFERRED** per user instruction (see [phase-9-pending-e2e-testing.md](./phase-9-pending-e2e-testing.md)).

## What Changed in Phase 9
1. **Mock Store Removed:** Deleted `src/lib/demo-store.tsx` and replaced all runtime dummy state, fake stats, and local profit math across all App Router pages.
2. **Typed API & Auth Client (`src/services/api-client.ts`):** Separate `authHttpClient` and `apiClient`, in-memory `accessToken`, HttpOnly `sr_refresh_token` cookie refresh via single-flight lock, `BroadcastChannel` cross-tab logout sync, binary blob download validation, and `NormalizedApiError`.
3. **Auth & Route Guards (`src/providers/auth-provider.tsx`):** `AuthProvider` + `AuthGate` protecting `(admin)/*` and `(member)/*` routes with initialization loading states and `/unauthorized` redirect.
4. **Domain Integration:** Full integration across Users, Members, Regular Chit (server schedule preview, unlimited enrollments, multi-slot members, collections, multi-obligation allocations, reversals, payouts, maturity), Borrowings & Inter-Group Funding, Fund Chit (Groups, Terms, Calendar, Enrollments, Collections, Penalties, Negotiated Requests/Acceptance, Distributions, Interest, Repayments, Savings Interest Benefit Approval, Settlements, Early Exits, Expenses), Member Portal, Admin & Member Dashboards, Reconciliation, Statements, Receipts, and CSV/XLSX/PDF exports.
5. **Responsive & Localization Fixes:** Updated EN/TA status dictionaries (`src/messages/en.json`, `src/messages/ta.json`) and resolved mobile `360px` header/accounting-basis overflow issues on `PublicShell` and `/admin/dashboard`.
