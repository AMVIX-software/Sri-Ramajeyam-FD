# Financial Calculations Specification

## 1. Monetary Representation
All monetary amounts are stored and calculated in **integer paise** (`1 INR = 100 paise`).
- `₹50,000.00` = `5000000` (Initial Month 1 payout)
- `₹2,100.00` = `210000` (Base monthly contribution)
- `₹300.00` = `30000` (Fixed monthly interest increment; configurable per group, e.g., `₹350.00` = `35000`)
- `₹2,400.00` = `240000` (Post-payout monthly contribution with `₹300` interest)

Display formatting uses `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` with `tabular-nums`.

## 2. Core Calculation Formulas

### A. Fixed Monthly Chit Payout Schedule (`calculatePayoutAmount`)
For a group with `initialPayoutAmountPaise` $P_0$ and fixed `monthlyInterestPaise` $I$:
$$\text{payout}(m) = P_0 + (m - 1) \times I$$
- With $P_0 = ₹50,000$ and $I = ₹300$: Month 1 = ₹50,000, Month 8 = ₹52,100, Month 25 = ₹57,200.
- With $P_0 = ₹50,000$ and $I = ₹350$: Month 1 = ₹50,000, Month 2 = ₹50,350, Month 25 = ₹58,400.

### B. Expected Monthly Chit Contribution (`calculateMonthlyContribution`)
For an enrollment $E$ in a Fixed Monthly Chit group for month $m \in [1, D]$:
$$\text{expected}(E, m) = \begin{cases} B & \text{if } E.\text{confirmedPayoutMonth} = \text{null} \text{ or } m \le E.\text{confirmedPayoutMonth} \\ B + I & \text{if } m > E.\text{confirmedPayoutMonth} \end{cases}$$
where $B$ is `baseContributionPaise` (₹2,100) and $I$ is `monthlyInterestPaise` (₹300 or ₹350). Only **confirmed (`PAID`)** payout records trigger the increment starting strictly from month $m > \text{confirmedPayoutMonth}$.

### B. Obligation Balance & Derived Payment Status
For an obligation $O$:
- $\text{outstanding}(O) = \max(0, O.\text{totalExpectedPaise} - O.\text{verifiedPaidPaise})$
- Status rules (evaluated against `Asia/Kolkata` current date):
  1. `CANCELLED` if obligation is voided.
  2. `PAID` if $O.\text{verifiedPaidPaise} \ge O.\text{totalExpectedPaise}$.
  3. `PARTIALLY_PAID` if $0 < O.\text{verifiedPaidPaise} < O.\text{totalExpectedPaise}$.
  4. `OVERDUE` if $O.\text{verifiedPaidPaise} = 0$ (or partial) and $\text{todayIST} > O.\text{dueDate}$.
  5. `PENDING` if due within active cycle and $\text{todayIST} \le O.\text{dueDate}$.
  6. `UPCOMING` if cycle start has not arrived yet.

### C. Net Cash Movement vs. Profit
We **never** label `Total Collected - Total Payouts` as profit. Dashboard metrics explicitly separate:
1. **Total Recorded Collections** (verified inflow)
2. **Total Confirmed Payouts** (verified outflow)
3. **Total Amavasai Savings Held** (member principal savings)
4. **Recorded Net Cash Movement** (`Collections - Payouts`)
5. **Outstanding Receivables** (sum of unpaid obligation balances)

## 3. Financial Ledger Flow

```mermaid
flowchart TD
    Event["Verified Financial Action"] --> Check{"Action Type"}
    Check -->|Verified Payment| Credit["CREDIT: CONTRIBUTION_PAYMENT (+amountPaise)"]
    Check -->|Confirmed Payout| Debit["DEBIT: CHIT_PAYOUT (-amountPaise)"]
    Check -->|Verified Savings Deposit| SavCredit["CREDIT: AMAVASAI_SAVINGS (+amountPaise)"]
    Check -->|Payment/Payout Reversal| Rev["Offsetting Reversal Entry referencing originalLedgerId"]
    Credit --> Store["Append to financial_ledger (Immutable)"]
    Debit --> Store
    SavCredit --> Store
    Rev --> Store
```

## 4. Disabled / Unapproved Calculations
- **Amavasai Maturity Bonus/Interest:** Disabled until formula is provided by the owner (`REQ-001`).
- **1% Monthly Reducing-Balance Advances:** Disabled (`INTERNAL_ADVANCES_ENABLED=false`) (`REQ-002`).
