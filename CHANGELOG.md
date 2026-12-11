# Changelog

All notable changes to the Sri Ramajeyam application are documented in this file.

## [0.2.2] - 2026-12-09 (Fixed Chit Business Logic & Payout Schedule Correction)
### Fixed
- Replaced arbitrary ₹46,000–₹70,000 mock schedule with centralized domain engine (`src/server/domain/financial/fixedChit.ts`) implementing `payoutAmount = initialPayoutAmount + (monthNumber - 1) * monthlyInterestAmount` (`₹50,000` + `(m - 1) * ₹300` → `₹57,200` at Month 25; configurable per group, e.g., `₹350` → `₹58,400`).
- Fixed end-date calculation to `startMonth + (durationMonths - 1)` so Dec 2026 (25 months) ends Dec 2028.
- Replaced ambiguous `Settled / Total` column in Group Details with explicit `Paid to Date`, `Due to Date`, `Outstanding Amount`, `Total Scheduled Contribution`, and independent `Payout Status` and `Payment Status` columns.
- Added live calculation preview to Create Group and Draft Edit forms, full 25-month Monthly Payout Schedule table with bilingual rule note, and remaining schedule preview in Payout Management.
- Added 19 Jest unit tests in `tests/unit/fixedChit.test.ts` covering all 17 required calculation and validation scenarios.

## [0.2.1] - 2026-12-08 (Phase 1 & 2 UI Polish)
### Added
- Reusable `@tanstack/react-table` `DataTable` component (`src/components/tables/DataTable.tsx`) with sorting and mobile-first card fallback (`<768px`) for Members, Monthly Collections, Payment History, and Payout Management.
- Expanded English (`en.json`) and Tamil (`ta.json`) UI translation coverage across table columns, filters, actions, and receipt print formats.
- Deep-link query parameter support (`?id=...` on Admin & Member Receipts, `?q=...` global search on Admin Members).

## [0.2.0] - 2026-12-08 (Phase 1 & 2 Initial UI)
### Added
- Phase 0 complete project documentation suite (`docs/*.md`, `README.md`, `AGENTS.md`).
- Next.js App Router + TypeScript strict foundation, Tailwind CSS design system (`#166534` primary green, `#C9A227` accent gold), Inter + Noto Sans Tamil typography, EN/TA i18n context, and synthetic demo data adapters.
- Complete public, admin, and member UI pages with responsive layouts (`360px` to `1920px`).

## [0.1.0] - 2026-12-08 (Phase 0)
### Added
- Initial project analysis, requirements specification, database schema proposal, business rule catalog, unresolved questions log, and milestone task checklist.
