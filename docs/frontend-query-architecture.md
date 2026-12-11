# Frontend TanStack Query Architecture & Financial Mutation Safety

## Query Key Factory (`src/hooks/queries/query-keys.ts`)
- Hierarchical scoped keys (`members`, `groups`, `enrollments`, `obligations`, `collections`, `payments`, `payoutRequests`, `payouts`, `borrowings`, `fundChit`, `dashboard`, `reports`, `receipts`, `audit`).
- Auth-dependent queries are wrapped by `AuthGate` and cleared completely via `queryClient.clear()` upon logout or user change.

## Financial Mutation Safety Rules
1. **Authoritative Calculations:** Frontend never computes authoritative payout amounts, late-joining catch-up totals, interest accruals, or maturity settlements. Server preview endpoints (`POST /groups/preview-schedule`, `POST /enrollments/preview-late-joining`, `POST /borrowings/preview`, `POST /fund-chit/calendar/preview`, `POST /fund-chit/payments/preview`, `POST /fund-chit/maturity/preview`) are queried prior to confirmation.
2. **Idempotency Keys:** All financial writes (`POST /payments`, `POST /payments/:id/reverse`, `POST /payouts/disburse`, `/borrowings/:id/receipts|repayments|interest-payments`, `/fund-chit/payments|penalty-payments|fund-agreements/:id/distributions|fund-interest/payments|principal-repayments|settlements/:id/apply-offsets|settlements/:id/payments`) attach `Idempotency-Key` generated client-side.
3. **No Auto-Retry on Financial Writes:** HTTP client disables automatic `401`/network retry for non-idempotent mutations unless an `Idempotency-Key` exists. Financial totals never use optimistic cache updates; confirmed backend responses trigger targeted query invalidation.
4. **Paise Precision:** Inputs convert decimal strings cleanly via `rupeesToPaise()` (integer string parsing, no float drift) and display via `formatPaiseToINR()`.
