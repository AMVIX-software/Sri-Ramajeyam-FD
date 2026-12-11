# Financial Mutation Safety

- **Confirmed Funds Guard:** UI submits payments/disbursements only through explicit `ConfirmDialog` flows reminding admins that this platform records already-cleared external transactions (no payment gateway).
- **Double-Submit Protection:** Mutation buttons bind `disabled={mutation.isPending}` alongside unique `Idempotency-Key` headers. Timeout/uncertain responses preserve the active key and warn the operator to inspect Payment History before generating a new key.
- **Reversals vs Deletes:** Posted payments and receipts are never deleted; reversals require mandatory reason text via `POST /payments/:id/reverse`.
- **Ledger & Rounding Parity:** Money enters in decimals cleanly via `rupeesToPaise()` and leaves calculation/rounding (`Math.ceil` borrowing interest vs whole-rupee Fund Chit interest vs exact paise regular chit increments) exclusively to `chit-fund-BD`.
