import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import {
  isRawEntityId,
  normalizePathname,
  resolveBreadcrumbs,
  sanitizeDynamicBreadcrumbLabel,
} from "@/config/breadcrumbs";

let mockPathname = "/admin/groups";
let mockLocale: "en" | "ta" = "en";

jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

jest.mock("@/i18n/I18nContext", () => ({
  useAppPreferences: () => {
    const dict = mockLocale === "ta" ? ta : en;
    return {
      locale: mockLocale,
      setLocale: jest.fn(),
      toggleLocale: jest.fn(),
      theme: "light" as const,
      setTheme: jest.fn(),
      toggleTheme: jest.fn(),
      dict,
      hasKey: (path: string) => path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined), dict) !== undefined,
      t: (path: string) => {
        const res = path
          .split(".")
          .reduce<unknown>(
            (o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined),
            dict,
          );
        return typeof res === "string" ? res : path;
      },
    };
  },
}));

jest.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({
    status: "authenticated",
    user: { id: "u1", name: "Admin", phoneNumber: "+919000000000", role: "ADMIN", status: "ACTIVE" },
    memberProfile: { name: "Balasubramanian", memberCode: "MEM-0001" },
    logout: jest.fn(),
  }),
}));

jest.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: () => React.createElement("div", { "data-testid": "notification-bell" }),
}));

import { AppBreadcrumb } from "@/components/navigation/AppBreadcrumb";
import { AdminShell } from "@/components/layouts/AdminShell";
import { MemberShell } from "@/components/layouts/MemberShell";

function makeT(dict: typeof en) {
  return (path: string): string => {
    const res = path
      .split(".")
      .reduce<unknown>(
        (o, k) => (o && typeof o === "object" && k in o ? (o as Record<string, unknown>)[k] : undefined),
        dict,
      );
    return typeof res === "string" ? res : path;
  };
}

describe("Task 3 — Global Breadcrumb System & Accessibility", () => {
  const tEn = makeT(en);
  const tTa = makeT(ta);

  beforeEach(() => {
    mockPathname = "/admin/groups";
    mockLocale = "en";
  });

  it("9. Resolves centralized breadcrumb labels and clickable parent links across Admin and Member routes", () => {
    expect(resolveBreadcrumbs("/admin/groups", tEn)).toEqual([
      { label: "Home", href: "/admin/dashboard", isCurrent: false },
      { label: "Regular Chit", href: undefined, isCurrent: false },
      { label: "Groups", href: undefined, isCurrent: true },
    ]);

    expect(resolveBreadcrumbs("/admin/groups/new", tEn)).toEqual([
      { label: "Home", href: "/admin/dashboard", isCurrent: false },
      { label: "Regular Chit", href: "/admin/groups", isCurrent: false },
      { label: "Groups", href: "/admin/groups", isCurrent: false },
      { label: "Create Group", href: undefined, isCurrent: true },
    ]);

    expect(resolveBreadcrumbs("/admin/members", tEn)).toEqual([
      { label: "Home", href: "/admin/dashboard", isCurrent: false },
      { label: "Members", href: undefined, isCurrent: true },
    ]);

    expect(resolveBreadcrumbs("/admin/members/new", tEn)).toEqual([
      { label: "Home", href: "/admin/dashboard", isCurrent: false },
      { label: "Members", href: "/admin/members", isCurrent: false },
      { label: "Add Member", href: undefined, isCurrent: true },
    ]);

    expect(resolveBreadcrumbs("/member/groups", tEn)).toEqual([
      { label: "Home", href: "/member/dashboard", isCurrent: false },
      { label: "My Groups", href: undefined, isCurrent: true },
    ]);

    expect(resolveBreadcrumbs("/member/payouts", tEn)).toEqual([
      { label: "Home", href: "/member/dashboard", isCurrent: false },
      { label: "My Groups", href: "/member/groups", isCurrent: false },
      { label: "Payout Requests", href: undefined, isCurrent: true },
    ]);

    // Query params and trailing slashes are normalized cleanly
    expect(normalizePathname("/admin/groups/?status=DRAFT")).toBe("/admin/groups");
  });

  it("10. Resolves dynamic detail routes with safe entity names and never displays raw MongoDB IDs", () => {
    const rawMongoId = "65f1a2b3c4d5e6f7a8b9c0d1";
    expect(isRawEntityId(rawMongoId)).toBe(true);
    expect(isRawEntityId("₹2,100 Regular Chit")).toBe(false);
    expect(sanitizeDynamicBreadcrumbLabel(rawMongoId, "Group Details")).toBe("Group Details");

    // When entity name is loaded
    expect(
      resolveBreadcrumbs(`/admin/groups/${rawMongoId}`, tEn, "₹2,100 Regular Chit"),
    ).toEqual([
      { label: "Home", href: "/admin/dashboard", isCurrent: false },
      { label: "Regular Chit", href: "/admin/groups", isCurrent: false },
      { label: "Groups", href: "/admin/groups", isCurrent: false },
      { label: "₹2,100 Regular Chit", href: undefined, isCurrent: true },
    ]);

    // When entity name is unavailable or raw ID is accidentally passed -> safe fallback label
    const groupFallback = resolveBreadcrumbs(`/admin/groups/${rawMongoId}`, tEn, rawMongoId);
    expect(groupFallback[3]?.label).toBe("Group Details");
    expect(groupFallback.map((x) => x.label).join("/")).not.toContain(rawMongoId);

    const memberFallback = resolveBreadcrumbs(`/admin/members/${rawMongoId}`, tEn, null);
    expect(memberFallback[2]?.label).toBe("Member Details");

    const memberGroupLoaded = resolveBreadcrumbs(`/member/groups/${rawMongoId}`, tEn, "Amavasai Chit");
    expect(memberGroupLoaded[2]?.label).toBe("Amavasai Chit");

    // Auth / redirect routes render no breadcrumbs
    expect(resolveBreadcrumbs("/login", tEn)).toEqual([]);
    expect(resolveBreadcrumbs("/unauthorized", tEn)).toEqual([]);
    expect(resolveBreadcrumbs("/admin", tEn)).toEqual([]);
    expect(resolveBreadcrumbs("/member", tEn)).toEqual([]);
  });

  it("11. Supports English and Tamil breadcrumbs from i18n dictionaries with no hardcoded strings", () => {
    mockPathname = "/admin/groups/new";
    mockLocale = "en";
    const htmlEn = renderToStaticMarkup(React.createElement(AppBreadcrumb));
    expect(htmlEn).toContain("Home");
    expect(htmlEn).toContain("Regular Chit");
    expect(htmlEn).toContain("Groups");
    expect(htmlEn).toContain("Create Group");

    mockLocale = "ta";
    const htmlTa = renderToStaticMarkup(React.createElement(AppBreadcrumb));
    expect(htmlTa).toContain("முகப்பு");
    expect(htmlTa).toContain("வழக்கமான சீட்டு");
    expect(htmlTa).toContain("குழுக்கள்");
    expect(htmlTa).toContain("குழுவை உருவாக்கு");

    expect(resolveBreadcrumbs("/member/payouts", tTa).map((x) => x.label)).toEqual([
      "முகப்பு",
      "என் குழுக்கள்",
      "சீட்டுத் தொகை கோரிக்கைகள்",
    ]);
  });

  it("12. Renders exactly one breadcrumb nav inside <main> above <h1> in AdminShell and MemberShell without duplication", () => {
    mockPathname = "/admin/groups/new";
    const adminHtml = renderToStaticMarkup(
      React.createElement(
        AdminShell as React.ComponentType<{ title: string; children?: React.ReactNode }>,
        { title: "Create Regular Chit Group" },
        React.createElement("div", null, "Form Body"),
      ),
    );

    const navMatchesAdmin = adminHtml.match(/<nav[^>]*aria-label="Breadcrumb"/g) ?? [];
    expect(navMatchesAdmin).toHaveLength(1);

    const mainStart = adminHtml.indexOf("<main");
    const headerEnd = adminHtml.indexOf("</header>");
    const breadcrumbPos = adminHtml.indexOf('aria-label="Breadcrumb"');
    const h1Pos = adminHtml.indexOf("<h1");
    expect(mainStart).toBeGreaterThan(headerEnd);
    expect(breadcrumbPos).toBeGreaterThan(mainStart);
    expect(h1Pos).toBeGreaterThan(breadcrumbPos);

    mockPathname = "/member/payouts";
    const memberHtml = renderToStaticMarkup(
      React.createElement(
        MemberShell as React.ComponentType<{ title: string; children?: React.ReactNode }>,
        { title: "Payout Details" },
        React.createElement("div", null, "Member Payouts Body"),
      ),
    );
    const navMatchesMember = memberHtml.match(/<nav[^>]*aria-label="Breadcrumb"/g) ?? [];
    expect(navMatchesMember).toHaveLength(1);
    const mMainStart = memberHtml.indexOf("<main");
    const mBreadcrumbPos = memberHtml.indexOf('aria-label="Breadcrumb"');
    const mH1Pos = memberHtml.indexOf("<h1");
    expect(mBreadcrumbPos).toBeGreaterThan(mMainStart);
    expect(mH1Pos).toBeGreaterThan(mBreadcrumbPos);
  });

  it("13. Enforces mobile compact collapse and accessibility semantics (nav, aria-current, focus styles)", () => {
    mockPathname = "/admin/groups/new";
    const html = renderToStaticMarkup(React.createElement(AppBreadcrumb));

    // Accessible nav landmark & current page attribute (not a clickable link)
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toMatch(/<span[^>]*aria-current="page"[^>]*>Create Group<\/span>/);
    expect(html).not.toMatch(/<a[^>]*>Create Group<\/a>/);

    // Clickable parent links with visible focus ring styles
    expect(html).toContain('href="/admin/dashboard"');
    expect(html).toContain('href="/admin/groups"');
    expect(html).toContain("focus-visible:ring-2");

    // Mobile compact collapse: intermediate items hidden on mobile, ellipsis expand button visible on mobile
    expect(html).toContain("hidden sm:inline-flex");
    expect(html).toContain('aria-label="Show full breadcrumb path"');
    expect(html).toContain('aria-expanded="false"');
  });
});
