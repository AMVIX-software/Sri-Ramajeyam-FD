# Implementation Plan & Milestones

## Phased Delivery Strategy

| Phase | Name | Scope | Exit Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Project Planning | Repo inspection, PRD, architecture, DB schema, business rules, unresolved requirements, task checklist | All 18 docs created & reviewed |
| **Phase 1** | UI Foundation | Next.js + TS strict, Tailwind v4/shadcn tokens, EN/TA i18n, typography, collapsible admin sidebar, mobile member bottom nav, mock adapters | App boots cleanly with layout & theme switching |
| **Phase 2** | Complete UI Development | All Public, Auth, Admin (21 pages), and Member (11 pages) interfaces driven by deterministic synthetic data | Lint, typecheck, production build, and responsive browser QA pass; **Owner Review Checkpoint** |
| **Phase 3** | Database & Backend | MongoDB Atlas connection, Mongoose schemas & indexes, repositories, integer-paise domain engine, `/api/v1` route handlers, transactions | API integration & financial unit tests pass |
| **Phase 4** | Authentication & Security | Argon2id/bcrypt, JWT access + rotating HttpOnly refresh cookies, MongoDB rate limiting, RBAC middleware + handler guards, first-login flow | Auth & security test suite passes |
| **Phase 5** | Integration | Replace mock adapters with TanStack Query + `/api/v1` APIs, server PDF receipts, CSV/Excel/PDF exports with formula-injection protection, audit logs | End-to-end Playwright suite passes |
| **Phase 6** | Testing & QA | Full Jest/RTL/Playwright coverage, WCAG 2.2 AA audit, performance & bundle checks, `360px`–`1920px` matrix | Zero critical/high bugs |
| **Phase 7** | Deployment | Free-tier hosting + MongoDB Atlas staging/demo deployment with synthetic data, HTTPS, security headers, backup docs | Live demo URL verified |
| **Phase 8** | Future WhatsApp Integration | *(Gated on Owner Approval & Meta 131031 Resolution)* Meta Cloud API provider, templates, webhooks, OTP | Explicit owner sign-off required |

## Files Created in Phase 0–2
- Documentation: `README.md`, `AGENTS.md`, `CHANGELOG.md`, `docs/*.md` (15 files)
- App Configuration: `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.env.example`
- Design & i18n: `src/app/globals.css`, `src/app/layout.tsx`, `src/i18n/*`, `src/messages/en.json`, `src/messages/ta.json`
- Types & Mock Data: `src/types/domain.ts`, `src/data/mock/seed.ts`, `src/lib/mock-adapter.ts`, `src/lib/format.ts`
- Shared UI: `src/components/ui/*`, `src/components/common/*`, `src/components/layouts/*`, `src/components/charts/*`, `src/components/receipts/*`
- Pages: `src/app/(public)/*`, `src/app/(auth)/*`, `src/app/(admin)/*`, `src/app/(member)/*`
