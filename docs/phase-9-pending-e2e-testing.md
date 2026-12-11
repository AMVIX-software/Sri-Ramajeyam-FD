# Phase 9 — Pending / Deferred E2E Testing Status

**Overall E2E Status:** `DEFERRED` (Postponed per user request to a separate session; DO NOT treat E2E or full-browser responsive testing as completed.)

---

## 1. Latest Observed Test Run Summary

- **Command Run:** `npm run test:e2e:isolated` (isolated `MongoMemoryReplSet` + `chit-fund-BD/dist/main.js` on `:5001` + Next.js production build on `:3000`)
- **Result:** `4 passed`, `1 failed` (Playwright stopped before re-running after final patch per user instruction)
- **Preserved Artifacts:** All spec files, `playwright.config.ts`, `tests/e2e/run-e2e-with-backend.mjs`, captured screenshots (`tests/e2e/.screenshots/`), and Playwright failure traces (`test-results/`) remain intact.

### Test Case Breakdown

| # | Test Case (`tests/e2e/phase9-integration.spec.ts`) | Status | Notes |
|---|---|---|---|
| 1 | Unauthenticated route guard, `/login` mobile `360px` & `1440px` layout, invalid login error handling | **PASSED** | Verified redirect to `/login`, error alert on bad password, zero overflow |
| 2 | Admin login, HttpOnly cookie refresh on page reload, Dashboard KPIs, Settings `/health`, 5 responsive widths (`360px`, `390px`, `768px`, `1024px`, `1440px`) | **PASSED** | Zero `localStorage` tokens; zero horizontal overflow after header/basis wrapping fix |
| 3 | Member creation (with & without login), Regular Chit server schedule preview (`₹50,000`–`₹57,200`), DRAFT creation, enrollment, activation, multi-slot enrollment, `Idempotency-Key` payment posting, Puppeteer `%PDF` receipt download | **PASSED** | Verified server schedule, activation rule (`>=1` enrollment), `%PDF` bytes |
| 4 | Borrowing source & agreement, Fund Chit `AMAVASAI` 25-cycle setup, `₹96,000` paid savings, `₹11,000` benefit approval, mandatory `₹1,07,000` net maturity preview verification, negotiated fund request proposal, `/admin/borrowings`, `/admin/savings`, `/admin/reports` CSV / Excel `.xlsx` / PDF downloads | **PASSED** | Exact integer paise parity confirmed (`10,000,000 - 400,000 + 1,100,000 = 10,700,000` paise) |
| 5 | Member OTP login (dev mock log), Member Dashboard responsive checks (`360px`, `768px`, `1440px`), Negotiated Terms acceptance (`₹30,000`), cross-role Admin block (`/unauthorized`), IDOR `403` check, Member Dashboard revisit & Logout | **FAILED → DEFERRED** | Crashed on revisit due to `Minified React error #31` on `summary.regularChitPayoutStatus` (see Section 2) |

---

## 2. Known Issues & Preserved Trace Locations

### Issue A — `summary.regularChitPayoutStatus` rendered as React child (`Minified React error #31`)
- **Backend Source:** `chit-fund-BD/src/modules/dashboard/services/member-dashboard.service.ts` returns `regularChitPayoutStatus: { receivedCount, notReceivedCount, pendingRequestsCount }` (an object, not a string).
- **Previous Frontend Mismatch:** `src/types/backend.ts` typed `regularChitPayoutStatus: string`, and `src/app/(member)/member/dashboard/page.tsx` passed it directly to `<StatCard value={...} subtitle={...} />`.
- **Static Patch Applied (Unverified by Playwright E2E yet):** Updated `MemberDashboardSummary.regularChitPayoutStatus` in `src/types/backend.ts` and formatted its `{ receivedCount, notReceivedCount, pendingRequestsCount }` counts as strings in `src/app/(member)/member/dashboard/page.tsx`. Requires rebuilding and re-running Test 5 in the next session to verify in browser.
- **Preserved Trace & Error Files:**
  - `test-results/phase9-integration-Phase-9-2601d-ion-Responsive-Views-Logout/trace.zip`
  - `test-results/phase9-integration-Phase-9-2601d-ion-Responsive-Views-Logout/error-context.md`
  - `test-results/phase9-integration-Phase-9-2601d-ion-Responsive-Views-Logout/test-failed-1.png`

---

## 3. Pending E2E & Browser Verification Scope

When resuming in a dedicated session, verify:
1. Full green pass of all 5 specs in `tests/e2e/phase9-integration.spec.ts` (including Member OTP revisit + Logout + post-logout `401` refresh verification).
2. Browser `pageerror` assertion (`expect(pageErrors).toEqual([])`) across all visited routes.
3. Optional extended E2E coverage for secondary admin workflows:
   - Payment reversal modal with mandatory reason + `Idempotency-Key`
   - Regular Chit payout request -> approval -> reservation -> disbursement -> post-payout contribution increment (`₹2,400`)
   - External borrowing drawdown -> interest payment -> principal repayment UI flow
   - Fund Chit penalty waiver/reduction, savings interest eligibility review, maturity settlement cash payment, early exit approval
4. Visual inspection of responsive layouts across additional routes (`/admin/borrowings`, `/admin/savings`, `/admin/reports`, `/admin/receipts`, `/member/savings`, `/member/groups/[id]`) at `360px`, `390px`, `768px`, `1024px`, and `1440px`.

---

## 4. Exact Commands to Resume E2E Testing

Run from `/Users/mangaleswaranmn/Projects/Chit-Fund-App/chit-fund-FD`:

```bash
# 1. Verify backend dist exists (in ../chit-fund-BD)
cd ../chit-fund-BD && npm run build && cd ../chit-fund-FD

# 2. Rebuild frontend production bundle after any code edits
npm run lint && npm run typecheck && npm run build

# 3. Run unit tests
npm test

# 4. Run full isolated Playwright E2E suite (uses MongoMemoryReplSet; does not touch Atlas)
npm run test:e2e:isolated
```

*(Note: Ensure `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` is present or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, and run outside restricted network sandboxes that block loopback port binding.)*

---

> **2026-12-11 (Phase 10A):** Status unchanged — still `DEFERRED`. This scope is carried into `../../chit-fund-BD/docs/phase-10b-testing-plan.md` §1. Phase 10A changed `next.config.ts` (CSP/security headers) and `src/services/api-client.ts` (cross-tab refresh lock); rebuild before resuming E2E.
