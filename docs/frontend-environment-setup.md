# Frontend Environment Setup

## Required `.env.local` / `.env.example` Variables
- `NEXT_PUBLIC_APP_NAME=Sri Ramajeyam`
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:5001/api/v1`
- `APP_TIMEZONE=Asia/Kolkata`
- `APP_CURRENCY=INR`
- `WHATSAPP_ENABLED=false`
- `INTERNAL_ADVANCES_ENABLED=false`

## Local Origin Requirement
Keep both frontend (`http://localhost:3000`) and backend (`http://localhost:5001`) on `localhost` (not mixed with `127.0.0.1`) so `SameSite=Lax` HttpOnly refresh cookies transfer reliably during `/auth/refresh`. Never store MongoDB URIs, JWT secrets, or API secrets in frontend environment files.
