# Architecture Decision Log & Unresolved Requirements

## Architectural Decisions (ADRs)

| ID | Decision | Rationale | Status |
| :--- | :--- | :--- | :--- |
| **ADR-001** | Store all monetary values as integer **paise** (`number` safe up to ₹90 trillion) | Eliminates IEEE-754 floating-point rounding drift in financial ledgers. | Accepted |
| **ADR-002** | MongoDB atomic counters + TTL indexes for rate limiting instead of Redis | Strict constraint: zero Redis, free-tier compatible. TTL expiration checked explicitly in queries. | Accepted |
| **ADR-003** | Client-side TypeScript i18n dictionary provider (`en` / `ta`) compatible with `next-intl` JSON structure | Supports instant runtime language toggling without full-page reloads during static/client demo and translates seamlessly to Next.js App Router server/client components. | Accepted |
| **ADR-004** | Feature-flagged `NotificationProvider` (`disabled` / `mock` / `meta`) | Meta WABA currently locked (`131031`). Application must operate 100% independently of WhatsApp. | Accepted |
| **ADR-005** | Mock Adapter layer (`src/lib/mock-adapter.ts`) for Phase 1–2 | Decouples UI verification from MongoDB setup while preserving realistic state transitions in memory during demo mode. Must be removed/disabled behind `DEMO_MODE` before production data. | Accepted |
| **ADR-006** | Append-only `financial_ledger` + reversal entries instead of record deletion | Preserves full audit trail for verified payments and confirmed payouts. | Accepted |

---

## Unresolved Business & Financial Requirements (Requires Owner Confirmation Before Phase 3)

| ID | Topic | Ambiguity / Question | Current Safe Default in UI |
| :--- | :--- | :--- | :--- |
| **REQ-001** | **Amavasai Maturity & Benefit Formula** | What is the exact maturity payout or bonus/interest formula for the 25-month Amavasai Savings group? | Displays **cumulative principal saved** only (`Total Deposited`). No invented interest or maturity bonus is computed. |
| **REQ-002** | **1% Monthly Reducing-Balance Advances** | Should internal member advances with 1% monthly reducing-balance repayment be built? | **Disabled** (`INTERNAL_ADVANCES_ENABLED=false`). No advance/loan screens or formulas are enabled. |
| **REQ-003** | **Fixed Chit Payout Schedule** | What are the exact month-1 through month-25 payout amounts for the two existing Fixed Monthly Chit groups? | Synthetic progressive schedule displayed in demo mode with admin schedule editor before group activation. |
| **REQ-004** | **Overpayment Handling** | If a member pays more than a month's outstanding obligation (e.g., pays ₹5,000 against ₹2,100), should excess be rejected, held as unallocated credit, or auto-allocated to next month? | **Rejected by default** (validation prevents `amountPaid > outstandingAmount` until rule is confirmed). |
| **REQ-005** | **Multiple Enrollment Slots per Member** | Can a member hold >1 chit slot in the same group, and if so, are payout/₹300 increments tracked strictly per `enrollmentId`? | Modeled strictly per `enrollmentId` (slot), configurable per group (`allowMultipleSlots`), pending owner confirmation of slot limits. |
| **REQ-006** | **Late Fee / Grace Period Policy** | Is there any late fee or grace period after the 5th of the month, or only an `Overdue` status indicator? | Status transitions to `Overdue` after the configured due date with **₹0 late fee** (no invented penalties). |
| **REQ-007** | **Payment Verification Workflow** | Must every admin-recorded payment go through a separate `Pending Verification -> Verified` step, or can Super Admin auto-verify on entry? | Supports both: Admin entry defaults to `Pending Verification` (or immediate `Verified` when toggled by authorized verifier). |
