# Phase 9 Testing Guide & Known Limitations

## Automated Verification Commands
- **Lint & TypeScript:** `npm run lint && npm run typecheck`
- **Production Build:** `npm run build`
- **Unit Tests (Jest):** `npm test` (`tests/unit/fixedChit.test.ts`, `tests/unit/apiIntegration.test.ts`)
- **Playwright E2E (DEFERRED):** `npm run test:e2e:isolated` — see [phase-9-pending-e2e-testing.md](./phase-9-pending-e2e-testing.md) for current run status (`4 passed / 1 deferred`), trace paths, and resume instructions.

## Known Integration Limitations & Honest Placeholders
1. **Announcements (`/admin/announcements`):** Backend `chit-fund-BD` has no announcements CRUD module yet; UI displays an honest pending-backend notice instead of mock persistence.
2. **Notifications (`/admin/notifications`, `/member/notifications`):** Driven read-only by live `/dashboard/admin/action-items` and `/dashboard/member/upcoming-payments`; push/WhatsApp dispatch remains disabled (`WHATSAPP_ENABLED=false`).
3. **Settings (`/admin/settings`):** Displays live backend `/health` telemetry and compliance flags; runtime mutation of `.env` settings from UI is intentionally omitted.
4. **Member OTP Auth:** Runs against the development mock OTP provider only (`OTP_PROVIDER=mock`); production WhatsApp/SMS OTP and payment gateways remain disabled pending compliance approval.
5. **Deferred E2E Re-run:** `MemberDashboardPage` `regularChitPayoutStatus` object-formatting patch is verified via TypeScript/ESLint after the interruption and awaits browser E2E re-verification in the next session.
