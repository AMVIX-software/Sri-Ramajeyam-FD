# Unified Chit Creation (`/admin/groups/new`)

## Overview
`/admin/groups/new` provides one central **Create Chit Group** (`சீட்டு குழுவை உருவாக்குக`) workflow supporting all three Sri Ramajeyam chit products via a 5-section layout:

1. **Choose Chit Type** (`REGULAR_CHIT` | `FUND_CHIT` | `ELA_CHIT`)
2. **Basic Details** (Group Name, Optional Group Code, Description / Notes, INR currency)
3. **Chit-Specific Financial Configuration**
4. **Schedule Preview** (read-only)
5. **Review & Save**

## Type-to-API Routing & Payload Isolation
`src/lib/unified-chit-creation.ts` (`buildUnifiedChitPayload`) builds a discriminated payload per selected chit type so stale fields from previously selected tabs are never submitted:

| UI Selection | Label (EN / TA) | Backend Endpoint | Initial Status | Post-Success Navigation |
|---|---|---|---|---|
| `REGULAR_CHIT` | Regular Chit — வழக்கமான சீட்டு | `POST /api/v1/groups` (`type: "FIXED_CHIT"`) | `DRAFT` | `/admin/groups` (invalidates `queryKeys.groups.all`, `dashboard.all`) |
| `FUND_CHIT` | Fund Chit — சேமிப்பு / ஃபண்ட் சீட்டு | `POST /api/v1/fund-chit/groups` (+ optional `DRAFT` term) | `ACTIVE` (group) / `DRAFT` (term) | `/admin/groups` when permitted (synthetic dev); preserves form on `403` in production |
| `ELA_CHIT` | Ela Chit / Auction Chit — ஏலச் சீட்டு | `POST /api/v1/groups` (`type: "ELA_CHIT"`) | `DRAFT` | `/admin/groups` (invalidates `queryKeys.groups.all`, `dashboard.all`) |

## Preserved Business Rules
- **Regular Chit (`FIXED_CHIT`)**: Preserves `Payout(m) = initialPayout + (m - 1) × monthlyIncrement`, post-disbursement `+₹300` contribution starting the following month, unlimited enrollments, and explicit `DRAFT` activation on `/admin/groups` or `/admin/groups/[id]`.
- **Fund Chit (`FUND_CHIT`)**: Preserves `AMAVASAI`, `POURNAMI`, and `MONTHLY` schedule semantics and `FundChitGroupsController` / `FundChitTermsController` lifecycle separation; terms are never auto-activated.
- **Ela Chit (`ELA_CHIT`)**: Draft schedule planning and preview only; live auction, enrollment, and cash execution remain blocked until approved.
