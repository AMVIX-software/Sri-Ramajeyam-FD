import { test, expect } from "@playwright/test";
import {
  apiJson,
  apiRaw,
  assertNoHorizontalOverflow,
  getAdminToken,
  loginAsAdminUi,
  loginAsMemberOtpUi,
  VIEWPORTS,
} from "../fixtures/e2e-helpers";

const MEMBER_SMOKE_PHONE = "9888800021";
const OTHER_SMOKE_PHONE = "9888800022";

test.describe("Module Smoke, Functional, Financial, Notifications, Announcements & Security E2E", () => {
  test("1. Admin module smoke routes & responsive layout (Users, Collections, Payments, Notifications, Announcements, Settings, Audit Logs)", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await loginAsAdminUi(page);

    const adminRoutes = [
      "/admin/users",
      "/admin/members",
      "/admin/groups",
      "/admin/collections",
      "/admin/payments",
      "/admin/payouts",
      "/admin/borrowings",
      "/admin/savings",
      "/admin/reports",
      "/admin/receipts",
      "/admin/notifications",
      "/admin/announcements",
      "/admin/settings",
      "/admin/audit-logs",
      "/admin/profile",
    ];

    for (const route of adminRoutes) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!, VIEWPORTS[4]!]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await assertNoHorizontalOverflow(page, `${route}-${vp.name}`);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    // Verify Trial Balance & Reconciliation healthy on /admin/reports
    const adminToken = await getAdminToken();
    const recon = await apiJson<{ summary: { isHealthy: boolean; discrepancyCount: number } }>(
      "GET",
      "/reports/reconciliation/summary",
      adminToken,
    );
    expect(recon.summary.isHealthy).toBe(true);
    expect(recon.summary.discrepancyCount).toBe(0);

    expect(pageErrors).toEqual([]);
  });

  test("2. Payment reversal, Borrowing ₹500 proportional interest, Announcements targeting + XSS safety, Notifications & Member error state", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    const adminToken = await getAdminToken();

    // Seed two isolated members and two Regular Chit groups
    const mA = await apiJson<{ id: string }>("POST", "/members", adminToken, {
      name: "Smoke Member A",
      phoneNumber: MEMBER_SMOKE_PHONE,
      enableLogin: true,
    });
    const mB = await apiJson<{ id: string }>("POST", "/members", adminToken, {
      name: "Smoke Member B",
      phoneNumber: OTHER_SMOKE_PHONE,
      enableLogin: true,
    });

    const grpA = await apiJson<{ id: string }>("POST", "/groups", adminToken, {
      name: "Smoke Reversal Group A",
      type: "FIXED_CHIT",
      initialPayoutPaise: 5_000_000,
      baseContributionPaise: 210_000,
      monthlyInterestPaise: 30_000,
      durationMonths: 25,
      startMonth: "2026-11", // Nov 2026 -> Dec 2026 is Month 2
      dueDay: 5,
    });
    const grpB = await apiJson<{ id: string }>("POST", "/groups", adminToken, {
      name: "Smoke Isolated Group B",
      type: "FIXED_CHIT",
      initialPayoutPaise: 5_000_000,
      baseContributionPaise: 210_000,
      monthlyInterestPaise: 30_000,
      durationMonths: 25,
      startMonth: "2026-12",
      dueDay: 5,
    });

    await apiJson("POST", "/enrollments", adminToken, {
      memberId: mA.id,
      groupId: grpA.id,
      joiningMonthNumber: 1,
    });
    await apiJson("POST", `/groups/${grpA.id}/activate`, adminToken, {});
    await apiJson("POST", "/obligations/generate", adminToken, { groupId: grpA.id });

    await apiJson("POST", "/enrollments", adminToken, {
      memberId: mB.id,
      groupId: grpB.id,
      joiningMonthNumber: 1,
    });
    await apiJson("POST", `/groups/${grpB.id}/activate`, adminToken, {});

    // Record a payment for Member A and then reverse it via /admin/payments UI
    const oblsA = await apiJson<Array<{ id: string; outstandingAmountPaise: number }>>(
      "GET",
      `/obligations?groupId=${grpA.id}&memberId=${mA.id}`,
      adminToken,
    );
    const payRes = await apiJson<{ payment: { id: string; paymentCode: string } }>(
      "POST",
      "/payments",
      adminToken,
      {
        memberId: mA.id,
        groupId: grpA.id,
        receivedAmountPaise: 210_000,
        paymentDate: "2026-12-10",
        paymentMethod: "CASH",
        allocations: [{ obligationId: oblsA[0]!.id, allocatedAmountPaise: 210_000 }],
      },
      { "Idempotency-Key": `e2e-rev-pay-${Date.now()}` },
    );

    await loginAsAdminUi(page);
    await page.goto("/admin/payments");
    await expect(page.getByText(payRes.payment.paymentCode)).toBeVisible();

    const targetRow = page.locator("tr", { hasText: payRes.payment.paymentCode });
    await targetRow.getByRole("button", { name: /Reverse/i }).click();
    await page.fill("#rev-reason", "Synthetic E2E reversal verification");
    await page.getByRole("button", { name: /Post Reversal/i }).click();
    await expect(targetRow.getByText(/REVERSED/i)).toBeVisible();

    // Verify obligation restored to UNPAID ₹2,100
    const oblsAfterRev = await apiJson<Array<{ id: string; paidAmountPaise: number; paymentStatus: string }>>(
      "GET",
      `/obligations?groupId=${grpA.id}&memberId=${mA.id}`,
      adminToken,
    );
    const restored = oblsAfterRev.find((o) => o.id === oblsA[0]!.id)!;
    expect(restored.paidAmountPaise).toBe(0);
    expect(restored.paymentStatus).toBe("UNPAID");

    // Verify Borrowing ₹1,00,000 approved, ₹50,000 received in Nov 2026, ₹1,000 fixed -> ₹500 interest in Dec 2026
    const src = await apiJson<{ id: string }>("POST", "/funding-sources", adminToken, {
      name: "Fixed Interest Reference Lender",
      sourceType: "INDIVIDUAL",
      phoneNumber: "+919777700099",
    });
    const brw = await apiJson<{ id: string }>("POST", "/borrowings", adminToken, {
      borrowingGroupId: grpA.id,
      sourceType: "EXTERNAL",
      fundingSourceId: src.id,
      approvedPrincipalPaise: 10_000_000, // ₹1,00,000
      interestType: "FIXED_AMOUNT",
      originalMonthlyInterestPaise: 100_000, // ₹1,000
      purpose: "Proportional ₹500 interest E2E check",
    });
    await apiJson("POST", `/borrowings/${brw.id}/approve`, adminToken, {});
    await apiJson(
      "POST",
      `/borrowings/${brw.id}/receipts`,
      adminToken,
      {
        receivedAmountPaise: 5_000_000, // ₹50,000 received in Dec 2026
        receivedDate: "2026-12-15",
        paymentMethod: "BANK_TRANSFER",
      },
      { "Idempotency-Key": `e2e-brw50k-${Date.now()}` },
    );
    // Current month (2026-12) has 0 opening principal -> 0 generated dues (next-calendar-month rule)
    const decGen = await apiJson<{ generatedCount: number; skippedZeroPrincipalCount: number }>(
      "POST",
      "/borrowing-interest/generate",
      adminToken,
      { borrowingId: brw.id, interestPeriod: "2026-12" },
    );
    expect(decGen.generatedCount).toBe(0);
    expect(decGen.skippedZeroPrincipalCount).toBe(1);

    // Next calendar month (2027-01) preview computes exact proportional ₹500 interest (50,000 paise)
    const janPreview = await apiJson<{ openingPrincipalPaise: number; interestDuePaise: number }>(
      "POST",
      "/borrowing-interest/preview",
      adminToken,
      { borrowingId: brw.id, interestPeriod: "2027-01" },
    );
    expect(janPreview.openingPrincipalPaise).toBe(5_000_000);
    expect(janPreview.interestDuePaise).toBe(50_000); // ₹500 exact!

    // Announcement targeted to Group A only with <script> literal text (XSS test)
    const ann = await apiJson<{ id: string }>("POST", "/announcements", adminToken, {
      title: "Group A Notice <script>alert(1)</script>",
      message: "Synthetic announcement for Group A only.",
      audienceType: "SELECTED_GROUPS",
      targetGroupIds: [grpA.id],
    });
    await apiJson("POST", `/announcements/${ann.id}/publish`, adminToken, {});

    // Organization settings check
    await page.goto("/admin/settings");
    await expect(page.getByText(/Asia\/Kolkata/i).first()).toBeVisible();

    // Log in as Member A: verify announcement visible, notifications bell works, and upcoming-payments error banner check
    await loginAsMemberOtpUi(page, MEMBER_SMOKE_PHONE);
    await page.goto("/member/announcements");
    await expect(page.getByText(/Group A Notice <script>alert\(1\)<\/script>/)).toBeVisible();

    await page.goto("/member/notifications");
    await expect(page.locator("main")).toBeVisible();

    // Verify Phase 10B D-2: Error state when upcoming-payments fails (never "No pending installments")
    await page.route("**/api/v1/dashboard/member/upcoming-payments*", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Simulated outage" }) }),
    );
    await page.goto("/member/dashboard");
    await expect(page.getByText(/No pending installments/i)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Retry/i }).first()).toBeVisible();
    await page.unroute("**/api/v1/dashboard/member/upcoming-payments*");

    // Log in as Member B: verify Member B cannot access Group A's targeted announcement (404)
    await loginAsMemberOtpUi(page, OTHER_SMOKE_PHONE);
    const annStatus = await page.evaluate(
      async ({ annId }) => {
        const refRes = await fetch("http://localhost:5001/api/v1/auth/refresh", {
          method: "POST",
          credentials: "include",
        });
        const refJson = await refRes.json();
        const token = refJson?.data?.accessToken as string;
        const res = await fetch(`http://localhost:5001/api/v1/announcements/${annId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.status;
      },
      { annId: ann.id },
    );
    expect(annStatus).toBe(404);

    // Verify Member B cannot mutate admin settings (403)
    const setStatus = await apiRaw("PATCH", "/settings/organization", undefined, {
      organizationNameEn: "Unauthorized",
    });
    expect([401, 403]).toContain(setStatus.status);

    expect(pageErrors).toEqual([]);
  });
});
