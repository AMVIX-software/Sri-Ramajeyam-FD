# Dashboards, Reports, Receipts & Exports Integration

## Admin & Member Dashboards
- Consumes Phase 8 endpoints (`/dashboard/admin/*` and `/dashboard/member/*`) returning IST (`Asia/Kolkata`) period cutoffs and integer paise totals.
- Separates cash balances (actual / reserved / available), operational counts, inflows/outflows, accrued profit/loss (labelled operational cash-clearing & accrual management basis), and Recharts datasets.

## Financial Reports & Reconciliation (`admin/reports`)
- Supports all 30 report endpoints across Regular Chit, Fund Chit, Borrowings, Inter-Group Funding, Cash Book, Cash Flow, Profit & Loss, Financial Position (provisional), Outstanding Dues & Aging, Trial Balance, Ledger, and Consolidated Summary, plus Financial Reconciliation and Member/Group/Term Statements.

## Receipts & Binary Downloads (`src/components/receipts/ReceiptWorkspace.tsx`, `src/services/receipts.service.ts`)
- Fetches HTML preview cleanly via Axios `fetchAuthorizedHtmlText()` and downloads A5/A4 English or Tamil PDFs (`%PDF`), Excel `.xlsx`, and UTF-8 CSV via `downloadAuthorizedBinary()` with `Content-Disposition` filename extraction and JSON-error body inspection.
