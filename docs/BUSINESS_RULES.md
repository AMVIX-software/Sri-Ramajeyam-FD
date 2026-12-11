# Business Rules & Domain Workflows

## 1. Group Type A — Fixed Monthly Chit
- **Duration:** 25 months (configurable at group level).
- **Base Monthly Contribution:** ₹2,100 (`210000` paise).
- **Post-Payout Additional Contribution:** ₹300 (`30000` paise) → **₹2,400** (`240000` paise) per month.
- **Trigger Rule:** Additional ₹300 begins **the month immediately following** the confirmed payout month (`monthNumber > payoutMonth`).
  - *Example:* Member receives payout in Month 8 → Months 1–8 owe ₹2,100; Months 9–25 owe ₹2,400.
- **Historical Immutability:** Confirming a payout never retroactively alters Months 1–8.
- **Payout Schedule:** Pre-entered and approved by the administrator before group activation (`DRAFT → ACTIVE`). Not assumed to equal `contribution × memberCount`.
- **Single Active Payout Per Slot:** An enrollment slot cannot receive two active payouts. Multiple slots per member are supported only if `allowMultipleSlots` is enabled on the group.

## 2. Group Type B — Amavasai Savings Group
- **Duration:** 25 months (configurable).
- **Variable Contributions:** Members deposit variable amounts per Amavasai cycle.
- **Calendar Dates:** Administrators configure actual lunar Amavasai dates per month rather than assuming a fixed Gregorian day.
- **Cumulative Ledger:** Tracks principal deposited per member across all months.
- **Maturity Rule:** Final settlement/maturity benefit formula is **not yet approved**; system tracks cumulative savings without inventing interest or bonus formulas.
- **Internal Advances:** Any 1% monthly reducing-balance advance logic remains strictly **disabled** (`INTERNAL_ADVANCES_ENABLED=false`).

## 3. Group Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Upcoming : Schedule & rules approved
    Draft --> Active : Immediate activation
    Upcoming --> Active : Start date reached / Admin activates
    Active --> Completed : All 25 months & settlements verified
    Completed --> Archived : Read-only historical preservation
```

## 4. Monthly Collection & Payment Verification Flow

```mermaid
flowchart LR
    Gen["Generate Monthly Obligations"] --> Due["Status: Upcoming / Pending"]
    Due --> Pay["Admin Records Payment (Cash/UPI/Bank + Idempotency Key)"]
    Pay --> Verify{"Verification Required?"}
    Verify -->|Pending| PV["Pending Verification"]
    PV --> Approved["Admin Verifies Payment"]
    Verify -->|Immediate| Approved
    Approved --> Alloc["Allocate to Obligation (Partial or Paid)"]
    Alloc --> Ledger["Append Immutable Financial Ledger Entry"]
    Ledger --> Receipt["Generate Official Receipt"]
```

## 5. Payout Confirmation Flow

```mermaid
flowchart LR
    Elig["Select Eligible Enrollment & Month"] --> Sched["Schedule Payout (from Approved Schedule)"]
    Sched --> App["Approve Payout"]
    App --> Conf["Confirm External Payout (Cash/UPI/Bank + Ref)"]
    Conf --> Ledger["Append Payout Ledger Entry & Receipt"]
    Conf --> Recalc["Update Future Unpaid Obligations (> payoutMonth) +₹300"]
```
