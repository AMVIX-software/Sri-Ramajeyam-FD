# Fund Chit Integration (`src/features/fund-chit/` & `/member/savings`)

- **Single Financial Product:** `FundChitGroup` acts as a permanent container with independent `FundChitTerm` records supporting `AMAVASAI`, `POURNAMI`, and `MONTHLY` collection schedules and term renewal without merging prior balances.
- **Workspaces (`src/app/(admin)/admin/savings/page.tsx`):**
  1. `FundChitGroupsTermsPanel`: Permanent groups, term creation/activation/closure/renewal, and lunar/monthly collection calendar preview/generation/date correction.
  2. `FundChitEnrollmentsCollectionsPanel`: Fixed-savings-per-cycle enrollments, cycle obligations, manual/oldest-first savings payments, overdue extended windows, and penalty assessment/reduction/waiver.
  3. `FundChitFinancingPanel`: Fund requests, negotiated proposals (`AWAITING_MEMBER_ACCEPTANCE`), member acceptance/decline (under `/member/savings`), partial/full fund distributions (interest starts next cycle on actual distributed principal), interest payments, and principal repayments.
  4. `FundChitMaturityExpensesPanel`: Cycle-weight savings interest calculation, benefit approval (zero/partial allowed up to max), maturity preview (`gross - unpaid savings - principal - interest - penalty` without double-deducting unpaid savings), settlements, early exits, and group expenses.
