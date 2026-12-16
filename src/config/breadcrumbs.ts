export interface BreadcrumbTrailItem {
  label: string;
  href?: string;
  isCurrent: boolean;
}

interface BreadcrumbRouteNode {
  labelKey: string;
  href?: string;
  dynamic?: boolean;
}

export type BreadcrumbTranslator = (key: string) => string;

const MONGO_OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATIC_ROUTE_TRAILS: Record<string, BreadcrumbRouteNode[]> = {
  "/admin/dashboard": [{ labelKey: "breadcrumbs.home" }],
  "/admin/groups": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "breadcrumbs.regularChit" },
    { labelKey: "breadcrumbs.groups" },
  ],
  "/admin/groups/new": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "breadcrumbs.regularChit", href: "/admin/groups" },
    { labelKey: "breadcrumbs.groups", href: "/admin/groups" },
    { labelKey: "breadcrumbs.createGroup" },
  ],
  "/admin/members": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "breadcrumbs.members" },
  ],
  "/admin/members/new": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "breadcrumbs.members", href: "/admin/members" },
    { labelKey: "breadcrumbs.addMember" },
  ],
  "/admin/collections": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "breadcrumbs.regularChit", href: "/admin/groups" },
    { labelKey: "nav.collections" },
  ],
  "/admin/payments": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.paymentHistory" },
  ],
  "/admin/payments/record": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.paymentHistory", href: "/admin/payments" },
    { labelKey: "adminOps.recordPayment.breadcrumb" },
  ],
  "/admin/payouts": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.payouts" },
  ],
  "/admin/borrowings": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.borrowings" },
  ],
  "/admin/savings": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.savings" },
  ],
  "/admin/receipts": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.receipts" },
  ],
  "/admin/reports": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.reports" },
  ],
  "/admin/announcements": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.announcements" },
  ],
  "/admin/notifications": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.notifications" },
  ],
  "/admin/users": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.usersPermissions" },
  ],
  "/admin/audit-logs": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.auditLogs" },
  ],
  "/admin/settings": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.settings" },
  ],
  "/admin/profile": [
    { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
    { labelKey: "nav.profile" },
  ],
  "/member/dashboard": [{ labelKey: "breadcrumbs.home" }],
  "/member/groups": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "breadcrumbs.myGroups" },
  ],
  "/member/payouts": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "breadcrumbs.myGroups", href: "/member/groups" },
    { labelKey: "breadcrumbs.payoutRequests" },
  ],
  "/member/contributions": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "breadcrumbs.myGroups", href: "/member/groups" },
    { labelKey: "nav.myContributions" },
  ],
  "/member/payments": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.paymentHistory" },
  ],
  "/member/savings": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.mySavings" },
  ],
  "/member/receipts": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.receipts" },
  ],
  "/member/announcements": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.announcements" },
  ],
  "/member/notifications": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.notifications" },
  ],
  "/member/profile": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.profile" },
  ],
  "/member/change-password": [
    { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
    { labelKey: "nav.profile", href: "/member/profile" },
    { labelKey: "nav.changePassword" },
  ],
};

const DYNAMIC_ROUTE_MATCHERS: Array<{
  pattern: RegExp;
  nodes: BreadcrumbRouteNode[];
}> = [
  {
    pattern: /^\/admin\/groups\/[^/]+$/,
    nodes: [
      { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
      { labelKey: "breadcrumbs.regularChit", href: "/admin/groups" },
      { labelKey: "breadcrumbs.groups", href: "/admin/groups" },
      { labelKey: "breadcrumbs.groupDetails", dynamic: true },
    ],
  },
  {
    pattern: /^\/admin\/members\/[^/]+$/,
    nodes: [
      { labelKey: "breadcrumbs.home", href: "/admin/dashboard" },
      { labelKey: "breadcrumbs.members", href: "/admin/members" },
      { labelKey: "breadcrumbs.memberDetails", dynamic: true },
    ],
  },
  {
    pattern: /^\/member\/groups\/[^/]+$/,
    nodes: [
      { labelKey: "breadcrumbs.home", href: "/member/dashboard" },
      { labelKey: "breadcrumbs.myGroups", href: "/member/groups" },
      { labelKey: "breadcrumbs.groupDetails", dynamic: true },
    ],
  },
];

export function isRawEntityId(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return MONGO_OBJECT_ID_REGEX.test(trimmed) || UUID_REGEX.test(trimmed);
}

export function sanitizeDynamicBreadcrumbLabel(
  dynamicLabel: string | null | undefined,
  fallbackLabel: string,
): string {
  if (!dynamicLabel) return fallbackLabel;
  const trimmed = dynamicLabel.trim();
  if (!trimmed || isRawEntityId(trimmed)) {
    return fallbackLabel;
  }
  return trimmed;
}

export function normalizePathname(pathname?: string | null): string {
  if (!pathname) return "";
  const withoutQuery = pathname.split(/[?#]/)[0] ?? "";
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

export function resolveBreadcrumbs(
  pathname: string | null | undefined,
  t: BreadcrumbTranslator,
  dynamicLabel?: string | null,
): BreadcrumbTrailItem[] {
  const normalized = normalizePathname(pathname);

  // Never render portal breadcrumbs on auth, public, or bare redirect routes
  if (
    !normalized ||
    normalized === "/admin" ||
    normalized === "/member" ||
    (!normalized.startsWith("/admin/") && !normalized.startsWith("/member/"))
  ) {
    return [];
  }

  let nodes: BreadcrumbRouteNode[] | undefined = STATIC_ROUTE_TRAILS[normalized];

  if (!nodes) {
    const matched = DYNAMIC_ROUTE_MATCHERS.find((entry) => entry.pattern.test(normalized));
    if (matched) {
      nodes = matched.nodes;
    }
  }

  if (!nodes) {
    // Safe fallback for any future portal sub-route without exposing raw IDs
    const isAdmin = normalized.startsWith("/admin/");
    const homeHref = isAdmin ? "/admin/dashboard" : "/member/dashboard";
    const segments = normalized.split("/").filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? "";
    const fallbackLabel = isRawEntityId(lastSegment)
      ? t("breadcrumbs.details")
      : sanitizeDynamicBreadcrumbLabel(dynamicLabel, t("breadcrumbs.details"));
    return [
      { label: t("breadcrumbs.home"), href: homeHref, isCurrent: false },
      { label: fallbackLabel, isCurrent: true },
    ];
  }

  return nodes.map((node, idx) => {
    const isCurrent = idx === nodes.length - 1;
    const translated = t(node.labelKey);
    const label = node.dynamic
      ? sanitizeDynamicBreadcrumbLabel(dynamicLabel, translated)
      : translated;

    return {
      label,
      href: isCurrent ? undefined : node.href,
      isCurrent,
    };
  });
}
