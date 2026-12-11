# Development Task Checklist

## Phase 0 — Project Planning
- [x] Inspect workspace and toolchain (`Node v22.13.1`, `npm 11.4.2`)
- [x] Document PRD, Architecture, Database Schema, Business Rules, Financial Calculations, Security, Auth, Testing, Deployment, WhatsApp Abstraction, and Decision Log
- [x] Identify unresolved financial requirements (`REQ-001` through `REQ-007`)

## Phase 1 — UI Foundation
- [x] Initialize Next.js App Router + TypeScript strict (`tsconfig.json`) + Tailwind CSS
- [x] Configure Google Fonts (`Inter` + `Noto Sans Tamil`) and design tokens (`#166534`, `#C9A227`, `#F8FAFC`)
- [x] Set up `en.json` and `ta.json` translation dictionaries & i18n provider
- [x] Create `.env.example` and core formatting utilities (INR integer paise, `DD/MM/YYYY` IST)
- [x] Create synthetic demo dataset (`2 Fixed Chit groups`, `1 Amavasai Savings group`, members, obligations, payments, payouts, receipts, announcements, notifications, audit logs)
- [x] Create UI primitives (`Button`, `Card`, `Badge`, `Input`, `Select`, `Dialog`, `Tabs`, `Table`, `Skeleton`)
- [x] Create Public, Admin (collapsible sidebar + top bar), and Member (mobile bottom nav + desktop header) layouts

## Phase 2 — Complete UI Development (Synthetic Data)
- [x] Public pages (`/`, `/privacy`, `/terms`, `/contact`, `/unauthorized`, `/not-found`)
- [x] Auth pages (`/login`, `/change-password`) with demo role switcher
- [x] Admin Dashboard (`/admin/dashboard`) with 8 KPI cards, 5 Recharts visualizations, tables & quick actions
- [x] Member Dashboard (`/member/dashboard`) mobile-first experience
- [x] Admin modules: Groups, Create Group, Group Details, Members, Add Member, Member Details (9 tabs), Monthly Collections, Record Payment, Payment History, Payouts, Savings (Amavasai), Receipts (A4 & Compact print), Reports (11 reports), Announcements, Notifications, Users & Permissions, Audit Logs, Settings, Profile
- [x] Member modules: My Groups, Group Details, My Contributions, Payment History, Payout Details, My Savings, Receipts, Notifications, Profile, Change Password
- [x] Verify lint, typecheck, and production build (`npm run typecheck`, `npm run lint`, `npm run build`)
- [ ] Responsive browser inspection (`360px`–`1440px`) — deferred until Chrome remote debugging (`chrome://inspect/#remote-debugging`) is enabled or Playwright is added in Phase 6

## Phase 3 — Database & Backend (Pending Owner Review)
- [ ] MongoDB Atlas connection & Mongoose models + indexes
- [ ] Integer-paise financial calculation engine & unit tests
- [ ] `/api/v1` route handlers, Zod validators, services, repositories & transactions

## Phase 4 — Authentication & Authorization (Pending Owner Review)
- [ ] Argon2id/bcrypt password hashing, JWT + rotating HttpOnly refresh cookies
- [ ] MongoDB atomic rate limiting + TTL indexes
- [ ] Server-side RBAC & member ownership enforcement

## Phase 5 — Integration (Pending Owner Review)
- [ ] Connect TanStack Query to `/api/v1` endpoints & remove production mock dependencies
- [ ] Server-side PDF receipts & formula-safe CSV/Excel exports

## Phase 6 — Testing & QA (Pending Owner Review)
- [ ] Jest unit & API integration tests
- [ ] Playwright E2E suite & WCAG 2.2 AA accessibility check

## Phase 7 — Deployment (Pending Owner Review)
- [ ] Staging/demo deployment with synthetic data & security audit

## Phase 8 — Future WhatsApp Integration (Explicit Approval Required)
- [ ] Meta WABA 131031 resolution & live Cloud API activation
