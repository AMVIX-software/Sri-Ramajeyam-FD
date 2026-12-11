# Deployment Guide

## 1. Initial Demo Deployment Rules
- Deploy using an eligible free-tier provider (e.g., Vercel Hobby for synthetic-data staging/demo, verifying plan eligibility before real financial records).
- Use MongoDB Atlas `M0` free tier with IP allowlisting and database user least-privilege credentials.
- **Never** expose real member financial records until authentication, authorization, security testing, backup procedures, and hosting terms are formally reviewed.

## 2. Required Environment Variables (`.env.example`)
See `.env.example` at the project root. Key defaults for initial deployment:
- `WHATSAPP_ENABLED=false`
- `WHATSAPP_PROVIDER=disabled`
- `INTERNAL_ADVANCES_ENABLED=false`
- `AUTH_PROVIDER=password`
- `APP_TIMEZONE=Asia/Kolkata`
- `APP_CURRENCY=INR`

## 3. Pre-Production Checklist
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` pass cleanly.
- [ ] Strong random 256-bit `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` configured in host secrets.
- [ ] Demo role switcher & synthetic seed banner disabled in real-data production builds.
- [ ] Mock OTP disabled; WhatsApp feature flag disabled.
- [ ] HTTPS enforced and `Secure` cookies enabled.
- [ ] MongoDB Atlas automated snapshots / `mongodump` backup & restore drill documented.
- [ ] Privacy policy & terms reviewed by the group owner.
