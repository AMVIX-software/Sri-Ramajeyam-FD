# Sri Ramajeyam — ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு

**Tagline:** Save Together. Grow Together.

Sri Ramajeyam is a private, invitation-only chit and savings group management web application built for a private savings community in Tamil Nadu, India. It replaces manual notebooks, spreadsheets, and paper receipts with a structured digital platform supporting both **English** and **Tamil** (`en` / `ta`), **INR (₹)** currency formatting, **Asia/Kolkata** timezone (`DD/MM/YYYY`), role-based access control, and strict financial auditability.

> **Current Phase:** Phase 0–2 (UI Foundation & Complete Interactive UI with Synthetic Demo Data). Backend database persistence, live authentication, and payment/WhatsApp integrations are intentionally deferred until owner review.

---

## Key Capabilities

- **Multi-Group Management:** Supports Fixed Monthly Chit groups (e.g., 25 months, ₹2,100 base + ₹300 post-payout contribution) and configurable Amavasai Savings groups (variable monthly contributions, configurable Amavasai calendar dates).
- **Role-Based Dashboards:**
  - **Super Administrator / Administrator:** Collapsible desktop sidebar, KPI overview, collection vs. payout charts, collection recording, payout approval/confirmation, member & group lifecycle management, receipt generation, reports, audit logs, and role permissions.
  - **Member:** Mobile-first experience with bottom navigation (`Home`, `My Groups`, `Payments`, `Receipts`, `Profile`), contribution status, payout tracking, savings ledger, and receipt downloads.
- **Bilingual (English & Tamil):** Full UI translation switching with user preference persistence and `Noto Sans Tamil` + `Inter` typography.
- **Printable Receipts & Reports:** Server-ready receipt layouts (A4 & Compact) and filtered report views.
- **WhatsApp-Independent Architecture:** Operates completely without WhatsApp OTP or API credentials. Includes a feature-flagged `NotificationProvider` abstraction (`disabled` default, `mock` for dev, `meta` stub for future Phase 8).

---

## Tech Stack

- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS, shadcn/ui patterns, Lucide React icons
- **State, Tables & Forms:** TanStack Query, TanStack Table, React Hook Form, Zod, Sonner
- **Visualization & Dates:** Recharts, `date-fns`
- **i18n:** Custom dictionary-based EN/TA provider (ready for `next-intl` parity)
- **Planned Backend (Phase 3–4):** Next.js Route Handlers (`/api/v1/*`), MongoDB Atlas (free tier), Mongoose ODM, Argon2id/bcrypt, JWT + rotating HttpOnly refresh cookies, MongoDB TTL rate limiting (no Redis).

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Demo Mode Controls
During Phase 1–2 (UI Prototype), the application runs against deterministic synthetic demo data via `src/lib/mock-adapter.ts`.
You can preview:
- Public landing & legal pages (`/`, `/login`, `/privacy`, `/terms`, `/contact`)
- Admin portal (`/admin/dashboard` and all management routes)
- Member portal (`/member/dashboard` and all self-service routes)

---

## Documentation Index

- [AGENTS.md](./AGENTS.md) — Engineering conventions & AI agent guardrails
- [docs/PROJECT_REQUIREMENTS.md](./docs/PROJECT_REQUIREMENTS.md) — Scope, roles, and page inventory
- [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) — Phased roadmap & milestones
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System & folder architecture
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) — MongoDB collections & indexes proposal
- [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) — `/api/v1` REST contract
- [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md) — Chit & Amavasai rules & open questions
- [docs/FINANCIAL_CALCULATIONS.md](./docs/FINANCIAL_CALCULATIONS.md) — Integer paise & ledger engine rules
- [docs/UI_UX_GUIDELINES.md](./docs/UI_UX_GUIDELINES.md) — Design tokens, colors, typography & responsiveness
- [docs/AUTHENTICATION.md](./docs/AUTHENTICATION.md) — Auth flows, tokens & MongoDB rate limiting
- [docs/SECURITY.md](./docs/SECURITY.md) — Threat controls & data privacy
- [docs/TESTING_GUIDE.md](./docs/TESTING_GUIDE.md) — Unit, integration & E2E testing plan
- [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) — Free-tier deployment checklist
- [docs/WHATSAPP_INTEGRATION.md](./docs/WHATSAPP_INTEGRATION.md) — Provider abstraction & Meta 131031 status
- [docs/DECISIONS.md](./docs/DECISIONS.md) — Architecture Decision Records & unresolved items
- [docs/TASKS.md](./docs/TASKS.md) — Live phase-by-phase task checklist
