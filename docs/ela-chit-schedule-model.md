# Ela Chit (`ELA_CHIT`) Data & Schedule Model

## Backend Schema & DTOs (`chit-fund-BD`)
- **Enum (`src/modules/groups/enums/group-type.enum.ts`)**:
  - `GroupType.ELA_CHIT = 'ELA_CHIT'`
  - `ElaCollectionFrequency`: `MONTHLY | BIWEEKLY | WEEKLY | CUSTOM`
  - `ElaScheduleMode`: `MANUAL | TEMPLATE | CSV`
- **Canonical `Group` Schema (`src/modules/groups/schemas/group.schema.ts`)**:
  - `collectionFrequency`: `ElaCollectionFrequency | null`
  - `scheduleMode`: `ElaScheduleMode | null`
  - `templateKey`: `string | null`
  - `elaSchedule`: array of `ElaChitCycleItem`:
    - `cycleNumber: number` (1..120, sequential, unique)
    - `dueDate: string | null` (optional `YYYY-MM-DD`)
    - `monthLabel: string | null` (optional display label, max 40 chars)
    - `contributionPaise: number` (integer paise, `>= 100`)
    - `scheduledPayoutPaise: number` (integer paise, `>= 100`)
- **Validation (`src/modules/groups/utils/ela-chit.util.ts`)**:
  - Enforces `elaCycles.length === durationMonths`, sequential `1..N` cycles, no duplicate/missing/out-of-order cycle numbers, integer paise bounds `[100, 1_000_000_000]`, and valid ISO calendar `dueDate` when provided.
  - Does **not** require monotonically increasing payouts.
- **Audit Trail**:
  - `AuditAction.ELA_CHIT_DRAFT_CREATED` and `AuditAction.ELA_CHIT_DRAFT_UPDATED` are recorded inside MongoDB transactions when creating or updating `ELA_CHIT` drafts.

## Endpoints & Safety Boundaries
- `POST /api/v1/groups/preview-ela-schedule` (Admin only, read-only, no DB writes)
- `POST /api/v1/groups` (`type: "ELA_CHIT"`, always created in `DRAFT`)
- `PATCH /api/v1/groups/:id` (editable while `DRAFT`)
- `POST /api/v1/groups/:id/activate`: **Blocked** for `ELA_CHIT` with HTTP `403 ForbiddenException` pending approved auction/financial rules.
- `POST /api/v1/enrollments`: **Blocked** for `ELA_CHIT` with HTTP `400 BadRequestException`.
- Member portal `GET /groups` and `GET /groups/:id` exclude unpublished `ELA_CHIT` drafts.
