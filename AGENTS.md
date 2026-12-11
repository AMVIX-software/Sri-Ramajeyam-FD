# AGENTS.md — Sri Ramajeyam Engineering Guidelines

This file defines mandatory conventions for developers and AI coding agents working in this repository.

## 1. Domain & Compliance Guardrails
- **Private Invitation-Only Group:** Never add public registration, public investment forms, or public lending features.
- **No Unapproved Financial Formulas:** Do not invent interest, dividend, or Amavasai maturity formulas. Keep unapproved features (e.g., 1% reducing-balance internal advances) disabled behind `INTERNAL_ADVANCES_ENABLED=false`.
- **Integer Money Representation:** Store and calculate all currency amounts in integer **paise** (`100 paise = ₹1`). Never use floating-point arithmetic for balances.
- **No Fake Profit Labels:** Never label `collections - payouts` as "profit". Separate cash movements, obligations, and member savings.
- **No Sensitive Identity Documents:** Do not collect Aadhaar, PAN, or government ID scans unless explicitly approved.
- **WhatsApp Isolation:** Do not make live Meta WhatsApp API calls or bypass Meta error `131031`. Keep `WHATSAPP_ENABLED=false` and `WHATSAPP_PROVIDER=disabled` in production defaults.

## 2. Technical Guardrails
- **TypeScript Strict Mode:** Never use `any` unnecessarily or suppress TS/ESLint rules (`@ts-ignore`, `eslint-disable`).
- **No Redis:** Rate limiting, idempotency, and session tokens must use MongoDB atomic operations and TTL indexes.
- **No `localStorage` for Auth:** Tokens must live in `HttpOnly`, `Secure`, `SameSite=Lax/Strict` cookies once backend auth is connected.
- **Mock Data Isolation:** Synthetic data lives under `src/data/mock/` and `src/features/*/mock/` behind clearly marked adapters (`DEMO_MODE`), never silently falling back in production.
- **Bilingual Support:** All UI labels, statuses, and headings must read from `src/messages/en.json` and `src/messages/ta.json` via the translation hook. Never auto-translate member names or user-entered notes.

## 3. Code Organization
- Follow modular feature folders (`src/features/<module>/`) and shared UI primitives (`src/components/ui/`, `src/components/common/`).
- Keep business/financial logic in `src/server/domain/financial/` (pure TypeScript functions) separate from React presentation components.
- Validate all inputs with reusable Zod schemas in `src/lib/validators/` or `src/server/validators/`.

## 4. Verification Before Marking Complete
Run and verify:
1. `npm run lint`
2. `npm run typecheck`
3. `npm test` (when unit/integration tests are present)
4. `npm run build`
5. Visual & responsive inspection across `360px`, `390px`, `768px`, `1024px`, and `1440px`.
