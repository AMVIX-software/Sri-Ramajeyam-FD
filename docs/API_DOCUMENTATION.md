# REST API Documentation (`/api/v1`)

> **Status:** Planned for Phase 3–4. All endpoints enforce authentication (except `/auth/login`, `/auth/refresh`), server-side RBAC permissions, Zod validation, and member record scoping.

## 1. Standard Response Envelopes

**Success:**
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 45 }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "amountPaise", "message": "Amount must be positive" }]
}
```

## 2. Endpoint Inventory

### Authentication
- `POST /api/v1/auth/login` — Mobile + password login; issues HttpOnly access & refresh cookies.
- `POST /api/v1/auth/refresh` — Rotates refresh token; detects token reuse and revokes token family.
- `POST /api/v1/auth/logout` — Revokes current session & clears cookies.
- `POST /api/v1/auth/logout-all` — Revokes all active sessions for current user.
- `GET /api/v1/auth/me` — Returns current user, role, permissions, and linked member summary.
- `POST /api/v1/auth/change-password` — Validates current/temp password and updates password.
- `POST /api/v1/auth/reset-password` — Admin-assisted single-use reset token issue / member completion.

### Members
- `GET /api/v1/members` — Paginated search & filter (`groupId`, `status`, `paymentStatus`, `payoutStatus`).
- `POST /api/v1/members` — Create member + initial user credential (`mustChangePassword: true`).
- `GET /api/v1/members/:id` — Member profile + aggregated group financials.
- `PATCH /api/v1/members/:id` — Update editable profile fields.
- `PATCH /api/v1/members/:id/status` — Activate / deactivate member.

### Groups
- `GET /api/v1/groups` — List groups with lifecycle & summary stats.
- `POST /api/v1/groups` — Create group in `DRAFT` status.
- `GET /api/v1/groups/:id` — Full group configuration, rules, schedule.
- `PATCH /api/v1/groups/:id` — Edit rules (restricted once `ACTIVE`).
- `POST /api/v1/groups/:id/activate` — Validate capacity & payout schedule, transition to `ACTIVE`.
- `POST /api/v1/groups/:id/enrollments` — Enroll member slot(s).
- `GET /api/v1/groups/:id/enrollments` — List enrollments with payout & balance summaries.
- `GET /api/v1/groups/:id/summary` — Ledger-backed collection/payout summary.

### Contributions, Payments & Payouts
- `GET /api/v1/contributions` — Filter by `groupId`, `monthNumber`, `status`, `memberId`.
- `POST /api/v1/contributions/generate` — Generate monthly obligations for an active group/month.
- `GET /api/v1/contributions/:id` — Obligation detail with payment allocations.
- `GET /api/v1/payments` — Paginated payment register.
- `POST /api/v1/payments` — Record Cash/UPI/Bank payment (`Idempotency-Key` header required).
- `GET /api/v1/payments/:id` — Payment detail & receipt link.
- `POST /api/v1/payments/:id/verify` — Verify pending payment and write immutable ledger entry.
- `POST /api/v1/payments/:id/reverse` — Reverse payment with mandatory reason.
- `GET /api/v1/payouts` — List payouts across groups.
- `POST /api/v1/payouts` — Schedule/request payout for eligible enrollment.
- `GET /api/v1/payouts/:id` — Payout detail & obligation history.
- `POST /api/v1/payouts/:id/approve` — Approve scheduled payout.
- `POST /api/v1/payouts/:id/confirm` — Confirm external payout; triggers `+₹300` on future months.
- `POST /api/v1/payouts/:id/reverse` — Reverse payout with mandatory reason & recalculate future unbilled months.

### Additional Endpoints
- `GET /api/v1/dashboard/admin` & `GET /api/v1/dashboard/member`
- `GET /api/v1/savings` & `POST /api/v1/savings`
- `GET /api/v1/receipts` & `GET /api/v1/receipts/:id`
- `GET /api/v1/reports/:reportType`
- `GET / POST /api/v1/announcements`
- `GET / PATCH /api/v1/notifications`
- `GET / PATCH /api/v1/settings`
- `GET /api/v1/audit-logs`
