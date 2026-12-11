# Authentication & Session Architecture

## 1. Authentication Method
- **Invitation-Only Onboarding:** Public registration is disabled. Administrators create member accounts and issue a temporary single-use credential through an offline private channel.
- **Primary Credentials:** Registered mobile number (`+91` / 10-digit Indian mobile) + strong password (`Argon2id` or `bcrypt` hashed).
- **WhatsApp-Independent:** Works 100% without WhatsApp OTP. Mock OTP is strictly forbidden in production.

## 2. Authentication & Token Rotation Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant API as Next.js /api/v1/auth
    participant RL as MongoDB rate_limits
    participant DB as MongoDB users & auth_sessions

    U->>API: POST /login (mobile, password)
    API->>RL: Atomic increment & check window
    alt Rate limit exceeded
        API-->>U: 429 Too Many Requests
    else Allowed
        API->>DB: Verify Argon2id/bcrypt hash & status
        alt Invalid credentials
            API-->>U: 401 Generic invalid credentials
        else Valid & mustChangePassword = true
            API-->>U: 200 Force Password Change flow
        else Valid
            API->>DB: Store hashed refreshToken in auth_sessions
            API-->>U: Set HttpOnly Secure Access (15m) + Refresh (7d) Cookies
        end
    end
```

## 3. Refresh Token Rotation & Reuse Detection
- Each refresh exchanges the current refresh cookie for a newly minted refresh token within the same `familyId`.
- If a previously rotated (already used) refresh token is presented again, the backend treats it as token theft, revokes all sessions in that `familyId`, and forces re-authentication.

## 4. MongoDB-Based Rate Limiting (Zero Redis)
- Uses atomic `findOneAndUpdate({ key }, { $inc: { count: 1 }, $setOnInsert: { windowExpiresAt } }, { upsert: true, new: true })`.
- Always validates `windowExpiresAt > now` in application logic because MongoDB TTL background deletion runs asynchronously every ~60 seconds.
