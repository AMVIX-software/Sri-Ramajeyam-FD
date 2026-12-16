# Chit Creation, Alignment & Ela Chit Testing Guide

## Automated Verification Commands
- **Frontend (`chit-fund-FD`)**:
  - `npm run lint`
  - `npm run typecheck`
  - `npm test` (runs Jest suites in `tests/unit/*.test.ts`)
  - `npm run build`
- **Backend (`chit-fund-BD`)**:
  - `npm run lint`
  - `npx tsc --noEmit`
  - `npx jest src/modules/groups/`
  - `npm run build`

## Automated Unit Test Coverage Added
1. `chit-fund-BD/src/modules/groups/utils/ela-chit.util.spec.ts`:
   - Plan A exact paise validation & summary preview
   - Non-monotonic payout allowance
   - Rejections for mismatched cycle count, negative amount, duplicate cycle, and out-of-order cycles
2. `chit-fund-FD/tests/unit/unifiedChitAndElaChit.test.ts`:
   - Group card button alignment (`GroupCardActions` for 3 `DRAFT` buttons, 2 `ELA_CHIT` draft buttons, 1 `ACTIVE` button)
   - Unified creation form 3-type rendering, bilingual labels, `retry: false`, payload isolation across types, and `403` Fund Chit error handling
   - All 5 Ela Chit reference templates (`Plan A`–`Plan E`), custom cycle counts, edits, CSV/paste parsing, invalid input rejections, and member-portal draft filtering
3. `chit-fund-FD/tests/unit/postCreationAndActivation.test.ts` & `breadcrumbs.test.ts`:
   - Post-creation `/admin/groups` and `/admin/members` redirects, `DRAFT` activation from `/admin/groups`, and EN/TA breadcrumb semantics.
