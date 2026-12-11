# System Architecture

## 1. High-Level Architecture

Sri Ramajeyam follows a layered Next.js App Router architecture separating UI presentation, domain calculation logic, repositories, and persistence.

```mermaid
flowchart TB
    Client["Web / Mobile Browser (React + Tailwind + TanStack Query)"]
    NextApp["Next.js App Router (Public / Auth / Admin / Member)"]
    API["Next.js REST Route Handlers (/api/v1/*)"]
    Auth["Auth & RBAC Guards (JWT + HttpOnly Refresh + Permissions)"]
    Services["Application Services & Zod Validators"]
    Domain["Financial Domain Engine (Integer Paise, Immutable Ledger)"]
    Repos["Mongoose Repositories"]
    DB[("MongoDB Atlas (Free Tier, Transactions + TTL Indexes)")]
    Notify["NotificationProvider Abstraction"]
    Disabled["DisabledNotificationProvider (Prod Default)"]
    MockN["MockNotificationProvider (Dev Only)"]
    MetaWA["MetaWhatsAppProvider (Phase 8 Gated)"]

    Client --> NextApp
    Client --> API
    API --> Auth --> Services
    Services --> Domain
    Services --> Repos
    Repos --> DB
    Services --> Notify
    Notify --> Disabled
    Notify --> MockN
    Notify --> MetaWA
```

## 2. Folder Structure

```text
src/
  app/
    (public)/          # Landing, Privacy, Terms, Contact, Unauthorized
    (auth)/            # Login, Change Password
    (admin)/           # Admin Dashboard & 20 Management Pages
    (member)/          # Mobile-first Member Portal (11 Pages)
    api/v1/            # REST Route Handlers (Phase 3+)
  components/
    ui/                # Base UI primitives (Button, Card, Badge, Input, Dialog, Tabs, Table)
    common/            # StatCard, StatusBadge, EmptyState, DemoBanner, LanguageSwitcher, ThemeToggle
    layouts/           # AdminShell (collapsible sidebar), MemberShell (bottom nav + desktop nav), PublicShell
    charts/            # Recharts wrappers (CollectionTrend, PaymentStatusPie, PayoutTrend, GroupComparison, SavingsGrowth)
    receipts/          # Printable A4 & Compact bilingual receipts
  features/
    auth/              # Demo/auth context, role switcher, login form
    dashboard/         # Admin & Member dashboard views
    groups/            # Group wizard, lifecycle controls, schedule editors
    members/           # Member directory & 9-tab member detail
    collections/       # Monthly collection matrix & payment drawer
    payments/          # Payment history, verification, reversal dialogs
    payouts/           # Payout eligibility, confirmation & reversal
    savings/           # Amavasai savings ledger & calendar config
    receipts/          # Receipt register & print controller
    reports/           # 11 report views & safe CSV/print exports
    notifications/     # Announcements, notifications & manual WhatsApp share helper
    settings/          # Users, permissions, audit logs, app settings
  data/mock/           # Deterministic synthetic dataset (Phase 1-2)
  lib/                 # Formatting (INR paise, DD/MM/YYYY), mock-adapter, utils
  i18n/                # EN/TA translation context & helpers
  messages/            # en.json, ta.json
  types/               # Strict TypeScript domain models
  server/              # Backend services, Mongoose models, financial domain engine (Phase 3+)
```
