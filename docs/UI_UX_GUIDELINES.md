# UI/UX Design Guidelines

## 1. Visual Identity & Color System
Sri Ramajeyam uses a calm, high-trust fintech aesthetic tailored for multi-generational Tamil Nadu savings group members.

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Primary** | `#166534` | Primary brand actions, active nav states, trust anchors |
| **Primary Dark** | `#14532D` | Hover states, emphasis headers |
| **Primary Light** | `#DCFCE7` | Subtle active pill backgrounds, positive highlights |
| **Accent Gold** | `#C9A227` | Brand emblem accents, milestone badges, subtle dividers (used sparingly) |
| **Background** | `#F8FAFC` | App canvas (light mode default) |
| **Surface** | `#FFFFFF` | Cards, tables, modals, drawers |
| **Text Primary** | `#0F172A` | Primary headings & figures |
| **Text Secondary** | `#64748B` | Captions, table metadata, helper text |
| **Border** | `#E2E8F0` | 1px soft borders across cards & inputs |
| **Success / Warning / Danger / Info** | `#16A34A` / `#D97706` / `#DC2626` / `#2563EB` | Semantic status badges with icon + label |

## 2. Typography & Numeric Clarity
- **English:** `Inter` (`next/font/google`)
- **Tamil:** `Noto Sans Tamil` (`next/font/google`)
- **Monetary Values:** `font-variant-numeric: tabular-nums` (`tabular-nums`) across every dashboard card, ledger table, receipt, and chart tooltip.

## 3. Responsive Layout Strategy
- **Admin Desktop (`>=1024px`):** Collapsible left sidebar (Overview, Management, Transactions, Documents, Communication, Administration, Bottom Profile/Logout) + sticky top bar (breadcrumbs, page title, search, notifications, EN/TA switcher, theme switcher, profile menu).
- **Admin Tablet/Mobile (`<1024px`):** Slide-over navigation drawer + card transformations for dense tables.
- **Member Mobile (`360px`–`767px`):** Mobile-first layout with 5-tab fixed bottom navigation (`Home`, `My Groups`, `Payments`, `Receipts`, `Profile`) and `44px+` touch targets.
- **Target Breakpoints Tested:** `360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`.

## 4. Accessibility (WCAG 2.2 AA)
- Visible focus rings (`focus-visible:ring-2 focus-visible:ring-[#166534]`).
- Status badges always pair color with text and Lucide icons (never color alone).
- `prefers-reduced-motion` respected on transitions.
- Accessible labels (`aria-label`) on icon buttons, tables, and drawers.
