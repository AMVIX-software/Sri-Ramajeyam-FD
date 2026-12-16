# Fund Chit Production HTTP 403 Analysis

## Observed Response
When submitting `POST /api/v1/fund-chit/groups` in staging/production (`NODE_ENV=production`), the backend returns:

```json
{
  "success": false,
  "statusCode": 403,
  "message": "Fund Chit financial operations are disabled pending legal and accounting approval."
}
```

## Root Cause in `chit-fund-BD`
1. `FundChitGroupsController.create` (`POST /api/v1/fund-chit/groups`) invokes `FundChitGroupsService.create`, which immediately calls `this.commonService.assertFundChitOperationsEnabled()` (`src/modules/fund-chit/common/services/fund-chit-common.service.ts:58-75`).
2. `assertFundChitOperationsEnabled()` requires either:
   - `allowSynthetic`: `ALLOW_SYNTHETIC_FUND_CHIT_OPERATIONS=true` **and** `NODE_ENV !== 'production'`, OR
   - `realMoneyEnabled`: `REAL_MONEY_OPERATIONS_ENABLED=true`.
3. Production staging (`render.yaml`) sets `NODE_ENV=production`, `ALLOW_SYNTHETIC_FUND_CHIT_OPERATIONS=false`, `ALLOW_SYNTHETIC_INTER_GROUP_FUNDING=false`, and `REAL_MONEY_OPERATIONS_ENABLED=false`. Moreover, `src/config/env.validation.ts` (`lines 307-321`) rejects startup if `ALLOW_SYNTHETIC_FUND_CHIT_OPERATIONS=true` or `REAL_MONEY_OPERATIONS_ENABLED=true` is enabled in `production`.
4. Note also that `FundChitGroupsService.create` creates the canonical `Group` record in `ACTIVE` status immediately (not `DRAFT`).

## Operation Classification
- **Permitted Read-Only Operations in Production**:
  - `GET /api/v1/fund-chit/groups`, `GET /api/v1/fund-chit/groups/:groupId`, `GET /api/v1/fund-chit/groups/:groupId/terms`, `GET /api/v1/fund-chit/terms/:termId`, `GET /api/v1/fund-chit/terms/:termId/calendar`, `GET /api/v1/fund-chit/terms/:termId/summary`, `GET /api/v1/fund-chit/terms/:termId/fund-balance`
  - `POST /api/v1/fund-chit/calendar/preview` (`FundChitCalendarService.preview` — zero DB writes, does not call `assertFundChitOperationsEnabled()`)
- **Blocked in Production (`403 Forbidden`) / Permitted in Local Synthetic Dev (`NODE_ENV=development`, `ALLOW_SYNTHETIC_FUND_CHIT_OPERATIONS=true`)**:
  - `POST /api/v1/fund-chit/groups`, `POST /api/v1/fund-chit/groups/:groupId/terms`, term lifecycle mutations (`activate`, `mature`, `close`, `renew`), calendar writes (`generate`, `correct`), enrollments, obligations generation, payments, penalties, fund requests/distributions/repayments, savings interest, benefit approvals, maturity settlements, early exit, and expenses.

## Safe Frontend Behavior Implemented
- Unified `/admin/groups/new` displays a clear compliance notice when `FUND_CHIT` is selected.
- Read-only `POST /api/v1/fund-chit/calendar/preview` remains usable.
- `createMutation` sets `retry: false` so `403` is never retried repeatedly.
- On `403`, `/admin/groups/new` renders `[data-testid="fund-chit-403-banner"]`, preserves all entered values, stays on the page, shows no false success toast, and creates no phantom records.
