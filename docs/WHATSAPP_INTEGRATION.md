# Future WhatsApp Cloud API Integration (Phase 8 — Dormant)

## 1. Current Meta Account Status
- Meta Developer App and WhatsApp test account exist.
- WhatsApp Business Account currently returns **Error 131031 — Business Account Locked**.
- **Rule:** Do NOT attempt to bypass Meta restrictions, scrape WhatsApp Web, or use unofficial QR libraries. All Phase 8 work remains disabled until resolved and explicitly approved.

## 2. Provider Abstraction Design

```mermaid
flowchart LR
    Service["NotificationService"] --> Flag{"WHATSAPP_PROVIDER?"}
    Flag -->|disabled (Production Default)| Disabled["DisabledNotificationProvider (No-Op Logged)"]
    Flag -->|mock (Dev/Test Only)| Mock["MockNotificationProvider (Console / Test Outbox)"]
    Flag -->|meta (Phase 8 Approved Only)| Meta["MetaWhatsAppProvider (Cloud API + Outbox + Retries)"]
```

## 3. Initial Non-API Convenience
In Phase 1–5, administrators may optionally click an explicit **"Share Reminder via WhatsApp"** button on non-sensitive reminders (`wa.me` link opened intentionally by the admin), containing **only generic reminder text** without private balances, member IDs, or financial figures in URL query strings.

## 4. Future Meta Settings Update Steps (Post-Deployment)
Once a permanent deployment URL exists and Meta WABA `131031` is resolved:
1. Configure Webhook Callback URL (`https://<domain>/api/v1/webhooks/whatsapp`) and Verify Token in Meta App Dashboard.
2. Subscribe to `messages` status updates (`sent`, `delivered`, `read`, `failed`).
3. Submit Authentication & Utility templates (`payment_reminder`, `payment_confirmed`) in English and Tamil for Meta review.
4. Set `WHATSAPP_ENABLED=true`, `WHATSAPP_PROVIDER=meta`, and populate `META_WHATSAPP_*` environment secrets.
