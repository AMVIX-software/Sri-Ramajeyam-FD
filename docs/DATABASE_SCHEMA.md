# Database Schema Proposal (MongoDB Atlas + Mongoose)

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| MEMBERS : links_to
    USERS }o--|| ROLES : assigned
    ROLES ||--|{ ROLE_PERMISSIONS : grants
    USERS ||--o{ AUTH_SESSIONS : owns
    SAVINGS_GROUPS ||--|{ GROUP_RULE_VERSIONS : tracks
    SAVINGS_GROUPS ||--|{ GROUP_ENROLLMENTS : contains
    MEMBERS ||--|{ GROUP_ENROLLMENTS : participates_in
    SAVINGS_GROUPS ||--|{ CONTRIBUTION_SCHEDULES : defines
    GROUP_ENROLLMENTS ||--|{ CONTRIBUTION_OBLIGATIONS : owes
    CONTRIBUTION_OBLIGATIONS ||--o{ PAYMENT_ALLOCATIONS : settled_by
    PAYMENTS ||--|{ PAYMENT_ALLOCATIONS : allocates
    PAYMENTS ||--o| RECEIPTS : generates
    GROUP_ENROLLMENTS ||--o{ PAYOUTS : receives
    PAYOUTS ||--o| RECEIPTS : generates
    GROUP_ENROLLMENTS ||--o{ SAVINGS_TRANSACTIONS : records
    FINANCIAL_LEDGER }o--|| SAVINGS_GROUPS : references
    FINANCIAL_LEDGER }o--|| GROUP_ENROLLMENTS : references
```

## 2. Core Collections & Indexes

| Collection | Key Fields | Critical Indexes & Constraints |
| :--- | :--- | :--- |
| `users` | `mobile`, `passwordHash`, `roleId`, `memberId`, `mustChangePassword`, `preferredLang`, `status`, `lockedUntil` | Unique `{ mobile: 1 }` |
| `roles` / `permissions` | `code`, `name`, `permissionCodes[]` | Unique `{ code: 1 }` |
| `members` | `memberCode`, `fullName`, `mobile`, `altMobile`, `email`, `address`, `joiningDate`, `status`, `preferredLang`, `notes` | Unique `{ memberCode: 1 }`, `{ mobile: 1 }`; Search `{ fullName: "text", memberCode: 1 }` |
| `savings_groups` | `groupCode`, `name`, `nameTa`, `type` (`FIXED_CHIT` \| `AMAVASAI_SAVINGS`), `status`, `durationMonths`, `capacity`, `baseContributionPaise`, `postPayoutIncrementPaise`, `dueDayOfMonth`, `allowMultipleSlots`, `activeRuleVersionId` | Unique `{ groupCode: 1 }`; `{ status: 1, type: 1 }` |
| `group_rule_versions` | `groupId`, `version`, `baseContributionPaise`, `postPayoutIncrementPaise`, `payoutSchedule[]`, `amavasaiDates[]`, `approvedBy`, `approvedAt` | Unique `{ groupId: 1, version: 1 }` |
| `group_enrollments` | `groupId`, `memberId`, `slotNumber`, `status`, `payoutReceived`, `payoutMonth`, `enrolledAt` | Unique `{ groupId: 1, memberId: 1, slotNumber: 1 }`; `{ memberId: 1, status: 1 }` |
| `contribution_schedules` | `groupId`, `monthNumber`, `periodLabel`, `dueDate`, `amavasaiDate` | Unique `{ groupId: 1, monthNumber: 1 }` |
| `contribution_obligations` | `groupId`, `enrollmentId`, `memberId`, `monthNumber`, `dueDate`, `baseAmountPaise`, `additionalAmountPaise`, `totalExpectedPaise`, `paidAmountPaise`, `status` | **Unique `{ enrollmentId: 1, monthNumber: 1 }`** (prevents duplicate monthly obligations); `{ groupId: 1, monthNumber: 1, status: 1 }` |
| `payments` | `paymentCode`, `receiptNumber`, `groupId`, `memberId`, `enrollmentId`, `obligationId`, `monthNumber`, `amountPaise`, `method`, `transactionRef`, `paymentDate`, `verificationStatus`, `recordedBy`, `verifiedBy`, `reversedBy`, `reversalReason`, `idempotencyKey` | Unique `{ paymentCode: 1 }`, `{ idempotencyKey: 1 }` (sparse); `{ memberId: 1, paymentDate: -1 }` |
| `payment_allocations` | `paymentId`, `obligationId`, `allocatedPaise` | `{ obligationId: 1 }`, `{ paymentId: 1 }` |
| `payouts` | `payoutCode`, `receiptNumber`, `groupId`, `enrollmentId`, `memberId`, `monthNumber`, `amountPaise`, `status`, `method`, `transactionRef`, `payoutDate`, `approvedBy`, `confirmedBy`, `reversedBy`, `reversalReason` | Partial unique `{ enrollmentId: 1 }` where `status != 'REVERSED'` (prevents duplicate active chit payout) |
| `savings_transactions` | `groupId`, `enrollmentId`, `memberId`, `monthNumber`, `amavasaiDate`, `amountPaise`, `method`, `verificationStatus`, `recordedBy` | `{ enrollmentId: 1, monthNumber: 1 }` |
| `financial_ledger` | `eventType`, `groupId`, `memberId`, `enrollmentId`, `amountPaise`, `direction` (`CREDIT` \| `DEBIT`), `effectiveDate`, `sourceType`, `sourceId`, `reversalOfLedgerId`, `createdBy` | Append-only; `{ groupId: 1, effectiveDate: -1 }`, `{ memberId: 1, effectiveDate: -1 }` |
| `receipts` | `receiptNumber`, `receiptType` (`CONTRIBUTION` \| `PAYOUT` \| `SAVINGS`), `sourceId`, `memberId`, `groupId`, `snapshot` (immutable printed values), `status` (`ACTIVE` \| `CANCELLED`) | Unique `{ receiptNumber: 1 }` |
| `announcements` / `notifications` | `targetScope`, `groupId`, `memberId`, `type`, `title`, `titleTa`, `body`, `bodyTa`, `isRead` | `{ memberId: 1, isRead: 1, createdAt: -1 }` |
| `notification_outbox` | `provider`, `channel`, `templateKey`, `payload`, `status`, `attempts`, `idempotencyKey` | Unique `{ idempotencyKey: 1 }`; `{ status: 1, nextRetryAt: 1 }` |
| `auth_sessions` | `userId`, `refreshTokenHash`, `familyId`, `deviceInfo`, `expiresAt`, `revokedAt` | TTL `{ expiresAt: 1 }` (expireAfterSeconds: 0); `{ userId: 1, revokedAt: 1 }` |
| `password_reset_tokens` | `userId`, `tokenHash`, `issuedBy`, `expiresAt`, `usedAt` | TTL `{ expiresAt: 1 }` |
| `rate_limits` | `key`, `count`, `windowExpiresAt` | Unique `{ key: 1 }`; TTL `{ windowExpiresAt: 1 }` |
| `otp_requests` | `mobile`, `purpose`, `otpHash`, `attempts`, `expiresAt` | *(Phase 8 dormant)* TTL `{ expiresAt: 1 }` |
| `audit_logs` | `actorId`, `action`, `resourceType`, `resourceId`, `previousValues`, `updatedValues`, `reason`, `ipAddress`, `createdAt` | Append-only; `{ resourceType: 1, resourceId: 1, createdAt: -1 }` |
| `application_settings` | `key`, `value`, `updatedBy`, `updatedAt` | Unique `{ key: 1 }` |
| `idempotency_keys` | `key`, `actorId`, `endpoint`, `responseStatus`, `responseBody`, `expiresAt` | Unique `{ key: 1, actorId: 1 }`; TTL `{ expiresAt: 1 }` |
