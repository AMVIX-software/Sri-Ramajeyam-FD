# Frontend-Backend API Integration Mapping

All services reside under `src/services/` and wrap `chit-fund-BD` `/api/v1` endpoints.

| Frontend Route | Main Module / Page | Primary Backend Endpoints | Roles |
|---|---|---|---|
| `/login` | `src/app/(auth)/login/page.tsx` | `POST /auth/login`, `POST /auth/request-otp`, `POST /auth/verify-otp`, `GET /auth/me` | Public |
| `/change-password`, `/member/change-password` | Password update pages | `POST /auth/change-password` | ADMIN / MEMBER |
| `/admin/dashboard` | `src/app/(admin)/admin/dashboard/page.tsx` | `GET /dashboard/admin/*` (`summary`, `financial-summary`, `collection-trends`, `cash-flow-trends`, `income-expense-trends`, `action-items`, `recent-transactions`), `GET /groups` | ADMIN |
| `/admin/users` | `src/app/(admin)/admin/users/page.tsx` | `GET/POST /users`, `PATCH /users/:id`, `PATCH /users/:id/status` | ADMIN |
| `/admin/members`, `/admin/members/new`, `/admin/members/[id]` | Member directory & detail tabs | `GET/POST /members`, `GET/PATCH /members/:id`, `PATCH /members/:id/status`, `/members/:id/login-*`, `/reports/statements/members/:id`, `/exports/statements/members/:id` | ADMIN |
| `/admin/groups`, `/admin/groups/new`, `/admin/groups/[id]` | Regular Chit management | `POST /groups/preview-schedule`, `GET/POST /groups`, `GET/PATCH /groups/:id`, `POST /groups/:id/activate`, `GET/POST /enrollments`, `POST /enrollments/preview-late-joining`, `POST /obligations/generate`, `GET /ledger/groups/:id/fund-balance` | ADMIN |
| `/admin/collections` | `src/app/(admin)/admin/collections/page.tsx` | `GET /collections`, `GET /collections/summary`, `POST /obligations/generate` | ADMIN |
| `/admin/payments/record` | `src/app/(admin)/admin/payments/record/page.tsx` | `GET /collections`, `POST /payments` (`Idempotency-Key`) | ADMIN |
| `/admin/payments` | `src/app/(admin)/admin/payments/page.tsx` | `GET /payments`, `GET /payments/:id`, `POST /payments/:id/reverse` (`Idempotency-Key`) | ADMIN |
| `/admin/payouts` | `src/app/(admin)/admin/payouts/page.tsx` | `GET/POST /payout-requests*`, `POST /payouts/disburse` (`Idempotency-Key`), `GET/POST /maturity-settlements*` | ADMIN |
| `/admin/borrowings` | `src/app/(admin)/admin/borrowings/page.tsx` | `/funding-sources*`, `/borrowings*`, `/borrowing-interest*`, `/inter-group-funding*` | ADMIN |
| `/admin/savings` | `src/features/fund-chit/*` | `/fund-chit/*` (groups, terms, calendar, enrollments, obligations, payments, penalties, fund-requests, fund-agreements, distributions, fund-interest, principal-repayments, savings-interest, benefits, maturity, settlements, early-exit, expenses) | ADMIN |
| `/admin/reports` | `src/app/(admin)/admin/reports/page.tsx` | `GET /reports/*`, `GET /exports/reports/:reportType`, `GET /reports/reconciliation*`, `GET /reports/statements/*`, `GET /exports/statements/*` | ADMIN |
| `/admin/receipts` | `src/components/receipts/ReceiptWorkspace.tsx` | `GET /receipts`, `GET /receipts/:id/html`, `GET /receipts/:id/pdf` | ADMIN |
| `/admin/audit-logs` | `src/app/(admin)/admin/audit-logs/page.tsx` | `GET /audit-logs` | ADMIN |
| `/admin/notifications` | `src/app/(admin)/admin/notifications/page.tsx` | `GET /dashboard/admin/action-items` | ADMIN |
| `/admin/settings` | `src/app/(admin)/admin/settings/page.tsx` | `GET /health` | ADMIN |
| `/admin/announcements` | `src/app/(admin)/admin/announcements/page.tsx` | *No backend endpoint yet — shows honest pending state* | ADMIN |
| `/member/dashboard` | `src/app/(member)/member/dashboard/page.tsx` | `GET /dashboard/member/summary`, `upcoming-payments`, `recent-transactions` | MEMBER |
| `/member/groups`, `/member/groups/[id]` | Member enrollment summaries & schedules | `GET /enrollments/me`, `GET /obligations/me`, `GET /reports/statements/enrollments/:id`, `GET /exports/statements/enrollments/:id` | MEMBER |
| `/member/contributions`, `/member/payments`, `/member/payouts` | Member Regular Chit obligations, receipts & requests | `GET /obligations/me`, `GET /payments/me`, `GET/POST /payout-requests/me` | MEMBER |
| `/member/savings` | `src/app/(member)/member/savings/page.tsx` | `GET /fund-chit/*/me`, `POST /fund-chit/fund-requests`, `POST /fund-chit/fund-requests/:id/accept|decline`, `POST /fund-chit/early-exit/requests` | MEMBER |
| `/member/receipts`, `/member/notifications`, `/member/profile` | Member receipts, dues reminders, profile | `GET /receipts/me`, `GET /dashboard/member/upcoming-payments`, `GET /members/me` | MEMBER |
