import { test, expect } from "@playwright/test";
import path from "node:path";
import {
  API_BASE,
  apiJson,
  apiRaw,
  assertNoHorizontalOverflow,
  getAdminToken,
  loginAsAdminUi,
  loginAsMemberOtpUi,
  SCREENSHOT_DIR,
  VIEWPORTS,
} from "../fixtures/e2e-helpers";

const MANGAL_PHONE = "9888800010";
const OTHER_MEMBER_PHONE = "9888800011";

test.describe.serial("Multi-Enrollment Regular Chit Regression & Payout Independence", () => {
  let adminToken = "";
  let mangalMemberId = "";
  let otherMemberId = "";
  let groupId = "";
  let enr1Id = "";
  let enr1Code = "";
  let enr2Id = "";
  let enr2Code = "";
  let otherEnrId = "";

  test("1. Setup synthetic Regular Chit group (startMonth=2026-05 -> Month 8 in Dec 2026), Mangal with 2 enrollments, obligations M1..M9, partial payment & admin verification", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    adminToken = await getAdminToken();

    // Create Mangal (with login) and Other Member (for IDOR isolation)
    const mangal = await apiJson<{ id: string }>("POST", "/members", adminToken, {
      name: "Mangal Multi E2E",
      phoneNumber: MANGAL_PHONE,
      enableLogin: true,
    });
    mangalMemberId = mangal.id;

    const other = await apiJson<{ id: string }>("POST", "/members", adminToken, {
      name: "Senthil Isolated E2E",
      phoneNumber: OTHER_MEMBER_PHONE,
      enableLogin: true,
    });
    otherMemberId = other.id;

    // Create Regular Chit group starting 2026-05 (so 2026-12 is Month 8 -> ₹52,100 payout!)
    const grp = await apiJson<{ id: string; groupCode: string }>("POST", "/groups", adminToken, {
      name: "₹2,100 Regular Chit Multi E2E",
      type: "FIXED_CHIT",
      initialPayoutPaise: 5_000_000,
      baseContributionPaise: 210_000,
      monthlyInterestPaise: 30_000,
      durationMonths: 25,
      startMonth: "2026-05",
      dueDay: 5,
    });
    groupId = grp.id;

    // Enroll Mangal twice + Other Member once, then activate
    const e1 = await apiJson<{ id: string; enrollmentCode: string }>(
      "POST",
      "/enrollments",
      adminToken,
      { memberId: mangalMemberId, groupId, joiningMonthNumber: 1 },
    );
    enr1Id = e1.id;
    enr1Code = e1.enrollmentCode;

    const e2 = await apiJson<{ id: string; enrollmentCode: string }>(
      "POST",
      "/enrollments",
      adminToken,
      { memberId: mangalMemberId, groupId, joiningMonthNumber: 1 },
    );
    enr2Id = e2.id;
    enr2Code = e2.enrollmentCode;

    const e3 = await apiJson<{ id: string }>("POST", "/enrollments", adminToken, {
      memberId: otherMemberId,
      groupId,
      joiningMonthNumber: 1,
    });
    otherEnrId = e3.id;

    await apiJson("POST", `/groups/${groupId}/activate`, adminToken, {});

    // Generate obligations up to Month 9 (so Month 8 & Month 9 obligations exist to verify post-payout adjustment)
    await apiJson("POST", "/obligations/generate", adminToken, {
      groupId,
      upToMonthNumber: 9,
    });

    // Verify Admin Group Detail distinguishes unique members (2) vs total enrollments (3) and Mangal's 2 Chits
    await loginAsAdminUi(page);
    await page.goto(`/admin/groups/${groupId}`);
    await expect(page.getByText(/Distinct Members:\s*2/i)).toBeVisible();
    await expect(page.getByText(/Total Enrollments:\s*3/i)).toBeVisible();
    await expect(page.getByText(enr1Code)).toBeVisible();
    await expect(page.getByText(enr2Code)).toBeVisible();
    await expect(page.getByText(/2 Chits/i).first()).toBeVisible();

    // Open Obligations & Payments modal for Chit #1
    await page.getByRole("button", { name: /Obligations & Payments/i }).first().click();
    await expect(page.getByText(new RegExp(`Enrollment Financials — ${enr1Code}`))).toBeVisible();
    await page.getByRole("button", { name: /Close/i }).click();

    // Verify /admin/payments/record shows Chit #1 and Chit #2 tags clearly, and post ₹1,000 partial payment on Chit #1 Month 8
    await page.goto("/admin/payments/record");
    await page.locator("#rec-group").selectOption(groupId);
    await page.locator("#rec-member").selectOption(mangalMemberId);
    await expect(page.getByText(new RegExp(`Chit #1 \\(${enr1Code}\\)`)).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`Chit #2 \\(${enr2Code}\\)`)).first()).toBeVisible();

    // Post ₹1,000 partial payment against Chit #1 Month 8 obligation via API (clean deterministic allocation)
    const mangalObls = await apiJson<
      Array<{ id: string; enrollmentId: string; monthNumber: number; outstandingAmountPaise: number }>
    >("GET", `/obligations?groupId=${groupId}&memberId=${mangalMemberId}&limit=50`, adminToken);
    const chit1M8 = mangalObls.find((o) => o.enrollmentId === enr1Id && o.monthNumber === 8)!;

    await apiJson(
      "POST",
      "/payments",
      adminToken,
      {
        memberId: mangalMemberId,
        groupId,
        receivedAmountPaise: 100_000, // ₹1,000 partial payment on Chit #1 Month 8
        paymentDate: "2026-12-10",
        paymentMethod: "UPI",
        allocations: [{ obligationId: chit1M8.id, allocatedAmountPaise: 100_000 }],
      },
      { "Idempotency-Key": `e2e-partial-${Date.now()}` },
    );

    expect(pageErrors).toEqual([]);
  });

  test("2. Mangal sees ONE group card with 2 Enrollments, ₹4,200 base, ₹1,000 paid this month, and independent Chit #1 / Chit #2 payout selection", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await loginAsMemberOtpUi(page, MANGAL_PHONE);

    // Check Member Dashboard totals
    await expect(page.getByText(/Mangal Multi E2E/i).first()).toBeVisible();
    await expect(page.getByText(/2 Regular Chit/i)).toBeVisible();
    await expect(page.getByText(/₹1,000/).first()).toBeVisible();

    // Open /member/groups and verify EXACTLY ONE card for groupId
    await page.goto("/member/groups");
    const cards = page.getByTestId(`member-group-card-${groupId}`);
    await expect(cards).toHaveCount(1);

    const card = cards.first();
    await expect(card).toContainText("My Chits: 2 Enrollment(s)");
    await expect(card).toContainText("₹4,200"); // Base & Current Month Due
    await expect(card).toContainText("₹1,000"); // Paid This Month
    await expect(card).toContainText("₹3,200"); // Outstanding This Month
    await expect(card).toContainText("2 Not Received");

    // Responsive check on /member/groups across all 5 widths
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await assertNoHorizontalOverflow(page, `member-groups-${vp.name}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "member-groups-multi-enrollment.png"),
      fullPage: false,
    });

    // Click View Group Details -> verify both CHIT #1 and CHIT #2 appear separately
    await card.getByRole("button", { name: /View Group Details/i }).click();
    await page.waitForURL(new RegExp(`/member/groups/${groupId}`));

    const card1 = page.getByTestId(`enrollment-card-${enr1Code}`);
    const card2 = page.getByTestId(`enrollment-card-${enr2Code}`);
    await expect(card1).toBeVisible();
    await expect(card2).toBeVisible();
    await expect(card1).toContainText("Chit #1");
    await expect(card2).toContainText("Chit #2");
    await expect(card1).toContainText("Not Received");
    await expect(card2).toContainText("Not Received");

    // Request payout ONLY for Chit #1
    await page.getByTestId(`request-payout-${enr1Code}`).click();
    await expect(page.getByText(/₹52,100/).first()).toBeVisible();
    await page.getByRole("button", { name: /Submit Request/i }).click();

    // Wait for Chit #1 to show PENDING request badge, while Chit #2 remains independently eligible!
    await expect(card1).toContainText(/PENDING/i);
    await expect(page.getByTestId(`request-payout-${enr1Code}`)).toHaveCount(0);
    await expect(page.getByTestId(`request-payout-${enr2Code}`)).toBeVisible();
    await expect(card2).toContainText("Not Received");

    // Also verify /member/payouts modal disables Chit #1 (active request) and keeps Chit #2 selectable with ₹52,100
    await page.goto("/member/payouts");
    await page.getByRole("button", { name: /Submit Payout Request/i }).click();
    const enr1Radio = page.locator(`input[type="radio"][value="${enr1Id}"]`);
    const enr2Radio = page.locator(`input[type="radio"][value="${enr2Id}"]`);
    await expect(enr1Radio).toBeDisabled();
    await expect(enr2Radio).toBeEnabled();
    await enr2Radio.check();
    await expect(page.getByText(/₹52,100/).first()).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: /Cancel/i }).click();

    // Check Tamil localization on /member/groups & /member/groups/[id]
    await page.goto("/member/groups");
    await page.getByRole("button", { name: /தமிழ்/i }).click();
    await expect(page.getByText(/எனது சீட்டுகள்: 2 பதிவு/i)).toBeVisible();
    await page.getByRole("button", { name: /^EN$/i }).click();

    // Security IDOR check: Mangal cannot read Senthil's enrollment
    const idorStatus = await page.evaluate(
      async ({ apiBase, targetId }) => {
        const refRes = await fetch(`${apiBase}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        const refJson = await refRes.json();
        const token = refJson?.data?.accessToken as string;
        const res = await fetch(`${apiBase}/enrollments/${targetId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.status;
      },
      { apiBase: API_BASE, targetId: otherEnrId },
    );
    expect(idorStatus).toBe(403);

    expect(pageErrors).toEqual([]);
  });

  test("3. Admin funds group genuinely, disburses Chit #1 (M8=₹52,100 -> M9 becomes ₹2,400+₹2,100=₹4,500), then disburses Chit #2 in same month (M9 becomes ₹4,800)", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    adminToken = await getAdminToken();

    // Fund the group genuinely via supported external borrowing receipt (₹1,20,000) so 2 payouts of ₹52,100 each (₹1,04,200) are cash-backed!
    const src = await apiJson<{ id: string }>("POST", "/funding-sources", adminToken, {
      name: "Synthetic Payout Liquidity Lender",
      sourceType: "ORGANIZATION",
      phoneNumber: "+919777712345",
    });
    const brw = await apiJson<{ id: string }>("POST", "/borrowings", adminToken, {
      borrowingGroupId: groupId,
      sourceType: "EXTERNAL",
      fundingSourceId: src.id,
      approvedPrincipalPaise: 12_000_000, // ₹1,20,000
      interestType: "FIXED_AMOUNT",
      originalMonthlyInterestPaise: 120_000,
      purpose: "Synthetic E2E liquidity for multi-enrollment payouts",
    });
    await apiJson("POST", `/borrowings/${brw.id}/approve`, adminToken, {});
    await apiJson(
      "POST",
      `/borrowings/${brw.id}/receipts`,
      adminToken,
      {
        receivedAmountPaise: 12_000_000,
        receivedDate: "2026-12-15",
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: "UTR-SYNTH-001",
      },
      { "Idempotency-Key": `e2e-brw-rcpt-${Date.now()}` },
    );

    // Log in as Admin and process Chit #1 payout request on /admin/payouts UI
    await loginAsAdminUi(page);
    await page.goto("/admin/payouts");
    await expect(page.getByText(enr1Code).first()).toBeVisible();

    // Approve Chit #1 request (with duesOverrideReason since Mangal has unpaid installments)
    await page.getByRole("button", { name: /Approve Request/i }).first().click();
    const approveDialog = page.getByRole("dialog");
    if (await approveDialog.locator("#apr-override").isVisible()) {
      await approveDialog
        .locator("#apr-override")
        .fill("Approved synthetic override for multi-enrollment E2E");
    }
    await approveDialog.getByRole("button", { name: /Approve Request/i }).click();

    // Reserve funds & Disburse Chit #1 via UI
    await page.getByRole("button", { name: /Reserve Funds/i }).first().click();
    await expect(page.getByText(/RESERVED/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Record Payout Disbursement/i }).first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Record Payout Disbursement/i })
      .click();
    await expect(page.getByText(/DISBURSED/i).first()).toBeVisible();

    // Verify Month 8 stays ₹2,100 + ₹2,100 = ₹4,200, while Month 9 obligations are now ₹2,400 (ENR-001) + ₹2,100 (ENR-002) = ₹4,500!
    const oblsAfterChit1 = await apiJson<
      Array<{ enrollmentId: string; monthNumber: number; totalDuePaise: number }>
    >("GET", `/obligations?groupId=${groupId}&memberId=${mangalMemberId}&limit=50`, adminToken);

    const enr1M8 = oblsAfterChit1.find((o) => o.enrollmentId === enr1Id && o.monthNumber === 8)!;
    const enr1M9 = oblsAfterChit1.find((o) => o.enrollmentId === enr1Id && o.monthNumber === 9)!;
    const enr2M9 = oblsAfterChit1.find((o) => o.enrollmentId === enr2Id && o.monthNumber === 9)!;
    expect(enr1M8.totalDuePaise).toBe(210_000);
    expect(enr1M9.totalDuePaise).toBe(240_000);
    expect(enr2M9.totalDuePaise).toBe(210_000);
    expect(enr1M9.totalDuePaise + enr2M9.totalDuePaise).toBe(450_000); // ₹4,500

    // Verify second ordinary payout request on ENR-001 is rejected (409)
    const dupPayoutRes = await apiRaw("POST", "/payout-requests", adminToken, {
      enrollmentId: enr1Id,
    });
    expect(dupPayoutRes.status).toBe(409);

    // Now Mangal requests payout for Chit #2, and Admin disburses Chit #2 in the SAME month (Month 8 -> ₹52,100)
    await loginAsMemberOtpUi(page, MANGAL_PHONE);
    await page.goto(`/member/groups/${groupId}`);
    const card1 = page.getByTestId(`enrollment-card-${enr1Code}`);
    const card2 = page.getByTestId(`enrollment-card-${enr2Code}`);
    await expect(card1).toContainText("Payout Received");
    await expect(card1).toContainText("₹52,100");
    await expect(page.getByTestId(`request-payout-${enr1Code}`)).toHaveCount(0);

    // Verify Month 9 obligation rows in Member UI show ₹2,400 for Chit #1 and ₹2,100 for Chit #2
    await expect(page.getByText(new RegExp(`${enr1Code} • Month 9`)).first()).toBeVisible();
    await expect(page.getByText(/₹2,400/).first()).toBeVisible();

    // Request payout for Chit #2
    await page.getByTestId(`request-payout-${enr2Code}`).click();
    await page.getByRole("button", { name: /Submit Request/i }).click();
    await expect(card2).toContainText(/PENDING/i);

    // Admin approves & disburses Chit #2 via API in same month
    const reqs = await apiJson<Array<{ requestId: string; enrollment: { id: string }; status: string }>>(
      "GET",
      `/payout-requests?groupId=${groupId}&enrollmentId=${enr2Id}`,
      adminToken,
    );
    const req2 = reqs.find((r) => r.status === "PENDING")!;
    await apiJson("POST", `/payout-requests/${req2.requestId}/approve`, adminToken, {
      duesOverrideApproved: true,
      duesOverrideReason: "Same-month second chit payout approved",
    });
    await apiJson(
      "POST",
      `/payout-requests/${req2.requestId}/disburse`,
      adminToken,
      {
        disbursementDate: "2026-12-15",
        paymentMethod: "UPI",
        confirmedApplicableAmountPaise: 5_210_000,
      },
      { "Idempotency-Key": `e2e-disb2-${Date.now()}` },
    );

    // Verify BOTH Month 9 obligations are now ₹2,400 + ₹2,400 = ₹4,800
    const oblsAfterBoth = await apiJson<
      Array<{ enrollmentId: string; monthNumber: number; totalDuePaise: number }>
    >("GET", `/obligations?groupId=${groupId}&memberId=${mangalMemberId}&limit=50`, adminToken);
    const m9Sum = oblsAfterBoth
      .filter((o) => o.monthNumber === 9)
      .reduce((s, o) => s + o.totalDuePaise, 0);
    expect(m9Sum).toBe(480_000); // ₹4,800

    // Reload Member Group Detail and verify both cards show Payout Received + Payout Voucher links
    await page.goto(`/member/groups/${groupId}`);
    await expect(card1).toContainText("Payout Received");
    await expect(card2).toContainText("Payout Received");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "member-group-detail-both-paid.png"),
      fullPage: false,
    });

    // Verify Group Card on /member/groups reflects 2 Received
    await page.goto("/member/groups");
    await expect(page.getByTestId(`member-group-card-${groupId}`)).toContainText("2 Received");

    expect(pageErrors).toEqual([]);
  });
});
