# Regular Chit, Borrowings & Member Portal Integration Notes

## Regular Chit (`admin/groups*`, `admin/collections`, `admin/payments*`, `admin/payouts`)
- Duration (`durationMonths`) defines term length only; unlimited enrollments and multiple slots per member are supported (`capacity` / `slot limit` concepts removed).
- Draft groups require >= 1 enrollment before `POST /groups/:id/activate`; after activation, financial parameters lock.
- Late joiners preview catch-up dues via `POST /enrollments/preview-late-joining`.
- Collections allocate explicitly across unpaid obligations (`POST /payments` + `Idempotency-Key`); payouts separate Requested, Approved, Reserved (`fund-reservations`), Disbursed (`POST /payouts/disburse`), and Maturity (`maturity-settlements`). Contributions increase only after actual disbursement month.

## External Borrowings & Inter-Group Funding (`admin/borrowings`)
- Distinguishes Approved Principal, Actual Drawn Receipts, Repaid Principal, Calendar Interest (starts month after receipt, payable 5th, proportional/percentage reducing balance, `Math.ceil`), and Inter-Group Funding (`INTERNAL_ADVANCES_ENABLED` / compliance gated).

## Member Portal (`(member)/member/*`)
- Strictly queries `/members/me`, `/enrollments/me`, `/obligations/me`, `/payments/me`, `/payout-requests/me`, `/receipts/me`, `/fund-chit/*/me`, and `/dashboard/member/*`.
- Supports negotiated Fund Chit term acceptance/decline, benefit disclaimer (estimated max != guaranteed benefit), and statement exports.
