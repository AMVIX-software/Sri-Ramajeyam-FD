# Project Requirements Document (PRD)

## 1. Existing Project Analysis
- **Repository State at Inception:** Empty workspace (`/Users/mangaleswaranmn/Projects/Chit-Fund-App`), no prior `package.json`, source files, or Git history.
- **Runtime Toolchain:** Node.js `v22.13.1`, npm `11.4.2`.
- **Implication:** Greenfield setup following the exact Next.js App Router + TypeScript + Tailwind + MongoDB Atlas target stack without legacy conflicts.

## 2. Product Summary
- **Application Name:** Sri Ramajeyam (ஸ்ரீ ராமஜெயம் சிறுசேமிப்பு சீட்டு)
- **Tagline:** Save Together. Grow Together.
- **Type:** Private, invitation-only chit and savings group management system.
- **Region & Locale:** Tamil Nadu, India | Currency: `INR (₹)` | Timezone: `Asia/Kolkata` | Date Format: `DD/MM/YYYY` | Languages: English (`en`) & Tamil (`ta`).
- **Primary Goal:** Replace manual notebooks, spreadsheets, and paper receipts with a secure, auditable digital ledger and mobile-first member portal.

## 3. User Roles
| Role | Capabilities | Restrictions |
| :--- | :--- | :--- |
| **Super Administrator** | Full access: manage admins, groups, members, rules, payments, payouts, receipts, reports, settings, audit logs, user sessions, future notification providers. | Cannot bypass immutable ledger rules or view plaintext member passwords. |
| **Administrator** | Assigned operational permissions: member management, group management, collections, payment verification, payout management, receipts, reports. | Restricted from sensitive system settings, admin role changes, and full session revocation unless granted. |
| **Member** | View profile, enrolled groups, monthly contributions, due dates, outstanding dues, payment history, payout status, savings summary, announcements; download receipts; change password. | Strictly isolated to own records (`memberId === session.memberId`); zero admin UI or API access. |

## 4. Complete Page Inventory

### Public & Auth Pages
| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/` | Public Landing Page | Brand overview, bilingual toggle, private invitation-only notice, sign-in CTA (zero financial data exposed) |
| `/login` | Sign In Page | Mobile number + password login, first-login forced password change modal/redirect, demo role switcher (dev/demo only) |
| `/privacy` | Privacy Policy | Data usage, non-public group notice, contact info |
| `/terms` | Terms & Conditions | Private group operational terms & receipt disclaimer |
| `/contact` | Contact Information | Group administrator contact details & office hours |
| `/unauthorized` | Unauthorized (403) | Access denied guidance & safe return link |
| `/not-found` | Not Found (404) | Bilingual 404 recovery page |

### Admin Portal (`/admin/*`)
| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/admin/dashboard` | Admin Dashboard | 8 KPI cards, 5 charts, recent payments, upcoming dues/payouts, overdue members, activity, quick actions |
| `/admin/groups` | Savings Groups | Filterable group directory with lifecycle badges (`Draft`, `Upcoming`, `Active`, `Completed`, `Archived`) |
| `/admin/groups/new` | Create Group | Multi-section wizard for Fixed Monthly Chit or Amavasai Savings with rule configuration |
| `/admin/groups/[id]` | Group Details | Rules summary, enrollments, payout schedule, monthly collection matrix, Amavasai dates, lifecycle transitions |
| `/admin/members` | Members Directory | Search, filters (group, status, payment, payout), sorting, server-style pagination, export |
| `/admin/members/new` | Add Member | Member onboarding form with invitation credential generation notice |
| `/admin/members/[id]` | Member Details | 9-tab profile (Overview, Enrolled Groups, Contributions, Payment History, Payout History, Savings Summary, Receipts, Account Settings, Activity History) |
| `/admin/collections` | Monthly Collections | Group + month selector, member obligation table, expected/additional/paid/outstanding breakdown, quick pay modal |
| `/admin/payments/record` | Record Payment | Dedicated payment recording form (Cash/UPI/Bank Transfer/Other) with idempotency key & confirmation |
| `/admin/payments` | Payment History | Verified/pending/reversed payment ledger, verification & reversal workflows |
| `/admin/payouts` | Payout Management | Eligible enrollments, payout schedule, approval/confirmation/reversal workflow |
| `/admin/savings` | Savings Management | Amavasai savings group ledger, variable deposit recording, cumulative member balances, configurable Amavasai dates |
| `/admin/receipts` | Receipts | Receipt register with A4 & Compact print/PDF preview in English & Tamil |
| `/admin/reports` | Reports & Analytics | 11 report types with filter bar & CSV/Excel/PDF export previews |
| `/admin/announcements` | Announcements | Create & manage group-wide or global announcements |
| `/admin/notifications` | Notifications | In-app notification center + manual non-sensitive WhatsApp reminder launcher |
| `/admin/users` | Users & Permissions | Manage admin accounts, granular permission matrix, session revocation, password reset tokens |
| `/admin/audit-logs` | Audit Logs | Immutable activity log viewer with actor, resource, before/after diff |
| `/admin/settings` | Settings | Organization profile, default due dates, feature flags (`WHATSAPP_ENABLED=false`, `INTERNAL_ADVANCES_ENABLED=false`), backup info |
| `/admin/profile` | Admin Profile | Personal profile, language preference, password change, active sessions |

### Member Portal (`/member/*`)
| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/member/dashboard` | Member Dashboard | Mobile-first summary: member ID, active groups, total contributions, current month due, outstanding, payout status, savings, recent receipts |
| `/member/groups` | My Groups | Enrolled chit & savings groups cards |
| `/member/groups/[id]` | Group Details | Own enrollment schedule, payout position, group rules (member-scoped) |
| `/member/contributions` | My Contributions | Month-by-month obligation list with status badges |
| `/member/payments` | Payment History | All recorded payments & verification statuses |
| `/member/payouts` | Payout Details | Scheduled/paid payout status & post-payout ₹2,400 rule explainer |
| `/member/savings` | My Savings | Amavasai cumulative savings ledger & contribution timeline |
| `/member/receipts` | Receipts | View, print, and download A4/Compact receipts |
| `/member/notifications` | Notifications | Unread alerts, announcements, mark-as-read |
| `/member/profile` | Profile | Personal info, language switcher, logout |
| `/member/change-password` | Change Password | Secure password update & active session view |
