# Testing Strategy & Quality Assurance Guide

## 1. Testing Pyramid

| Layer | Tools | Scope |
| :--- | :--- | :--- |
| **Financial & Domain Unit Tests** | Jest + TypeScript | ₹2,100 pre-payout, ₹2,400 post-payout starting month `N+1`, payout in month 1 & 25, partial/multiple payments, duplicate prevention, reversals, IST date boundaries, historical immutability. |
| **Component UI Tests** | React Testing Library | Forms, Zod validation messages, bilingual rendering (`en` / `ta`), role-gated views, accessible labels. |
| **API Integration Tests** | Jest + MongoDB Memory Server / Test DB | Auth login/refresh/reuse detection, rate limiting, RBAC enforcement, member data isolation (`403`), transaction atomicity. |
| **End-to-End Tests** | Playwright | Full Admin -> Group -> Member -> Enroll -> Activate -> Collect -> Verify -> Receipt -> Payout -> Member Portal verification across mobile & desktop viewports. |

## 2. Phase 1–2 Verification Commands
```bash
npm run lint
npm run typecheck
npm run build
```

## 3. Responsive QA Matrix
Verify zero horizontal overflow and usable touch controls at:
- `360px × 800px` (budget Android mobile)
- `390px × 844px` (modern mobile)
- `768px × 1024px` (tablet)
- `1024px × 768px` (compact laptop / collapsed sidebar)
- `1440px × 900px` (standard desktop)
- `1920px × 1080px` (large monitor)
