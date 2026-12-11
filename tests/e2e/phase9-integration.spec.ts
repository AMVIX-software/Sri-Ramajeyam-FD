import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5001/api/v1";
const ADMIN_PHONE = "9999900001";
const ADMIN_PASSWORD = "AdminPassword123!";
const MEMBER1_PHONE = "9888800001";
const MEMBER2_PHONE = "9888800002";
const SCREENSHOT_DIR = path.join(__dirname, ".screenshots");

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 900 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    scrollWidth,
    `Horizontal overflow at ${contextLabel}: scrollWidth=${scrollWidth}, innerWidth=${innerWidth}`,
  ).toBeLessThanOrEqual(innerWidth + 1);
}

async function readLatestMockOtp(phoneE164: string, waitMs = 10_000): Promise<string> {
  const logPath = process.env.E2E_OTP_LOG_PATH;
  if (!logPath) {
    throw new Error("E2E_OTP_LOG_PATH not set. Run via `npm run test:e2e:isolated`.");
  }
  const escapedPhone = phoneE164.replace(/[+]/g, "\\+");
  const regex = new RegExp(`\\[DEV MOCK OTP\\]\\s+${escapedPhone}\\s+->\\s+(\\d{6})`, "g");
  const started = Date.now();
  while (Date.now() - started < waitMs) {
    if (fs.existsSync(logPath)) {
      const content = fs.readFileSync(logPath, "utf8");
      let match: RegExpExecArray | null = null;
      let latest = "";
      while ((match = regex.exec(content)) !== null) {
        latest = match[1]!;
      }
      if (latest) return latest;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for dev OTP for ${phoneE164}`);
}

async function apiJson<T = unknown>(
  method: string,
  urlPath: string,
  token?: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const res = await fetch(`${API_BASE}${urlPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`API ${method} ${urlPath} failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return (data.data ?? data) as T;
}

async function getAdminToken(): Promise<string> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phoneNumber: `+91${ADMIN_PHONE}`, password: ADMIN_PASSWORD }),
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(`Admin login helper failed: ${JSON.stringify(payload)}`);
  return payload.data.accessToken as string;
}

test.describe("Phase 9 Complete Frontend-Backend Integration E2E", () => {
  let member2EnrollmentId = "";
  let createdRegularGroupId = "";

  test("1. Unauthenticated route guard & invalid credential handling", async ({ page }) => {
    await page.goto("/admin/dashboard");
    await page.waitForURL(/\/login/);

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByRole("heading", { name: /Member & Admin Sign In/i })).toBeVisible();
    await assertNoHorizontalOverflow(page, "login-360");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "login-360.png"), fullPage: false });

    await page.setViewportSize({ width: 1440, height: 900 });
    await assertNoHorizontalOverflow(page, "login-1440");

    await page.fill("#mobile", ADMIN_PHONE);
    await page.fill("#password", "WrongPassword123!");
    await page.getByRole("button", { name: /Member & Admin Sign In/i }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("2. Admin login, HttpOnly cookie refresh on reload, Dashboard KPIs, Settings health & 5 responsive widths", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.fill("#mobile", ADMIN_PHONE);
    await page.fill("#password", ADMIN_PASSWORD);
    await page.getByRole("button", { name: /Member & Admin Sign In/i }).click();

    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByText(/E2E Admin/i).first()).toBeVisible();

    // Reload browser page: session must silently restore via /auth/refresh HttpOnly cookie
    await page.reload();
    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByText(/Total Members/i)).toBeVisible();

    // Verify no refresh/access token is persisted in localStorage
    const lsTokenLeak = await page.evaluate(() => {
      return Object.entries(localStorage).some(
        ([k, v]) => /token|refresh|jwt/i.test(k) || /eyJ[A-Za-z0-9_-]{10,}/.test(v),
      );
    });
    expect(lsTokenLeak).toBe(false);

    // Inspect all 5 responsive breakpoints required by AGENTS.md
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      await assertNoHorizontalOverflow(page, `admin-dashboard-${vp.name}`);
      if (["mobile-360", "tablet-768", "desktop-1440"].includes(vp.name)) {
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `admin-dashboard-${vp.name}.png`),
          fullPage: false,
        });
      }
    }

    // Settings health & compliance telemetry check
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/settings");
    await expect(page.getByText(/Connected|ok/i).first()).toBeVisible();
    await expect(page.getByText(/WHATSAPP_ENABLED/i)).toBeVisible();
  });

  test("3. Member creation, Regular Chit preview/create/activate, multi-enrollment, idempotent payment & PDF receipt", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.fill("#mobile", ADMIN_PHONE);
    await page.fill("#password", ADMIN_PASSWORD);
    await page.getByRole("button", { name: /Member & Admin Sign In/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    // Create Member 1 via UI with portal login enabled
    await page.goto("/admin/members/new");
    await page.fill("#name", "Balasubramanian E2E");
    await page.fill("#phoneNumber", MEMBER1_PHONE);
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: /Create Member/i }).click();
    await page.waitForURL(/\/admin\/members\/[a-f0-9]+/i);
    await expect(page.getByText(/Balasubramanian E2E/).first()).toBeVisible();

    // Create Member 2 via UI without login access
    await page.goto("/admin/members/new");
    await page.fill("#name", "Meenakshi E2E");
    await page.fill("#phoneNumber", MEMBER2_PHONE);
    await page.getByRole("button", { name: /Create Member/i }).click();
    await page.waitForURL(/\/admin\/members\/[a-f0-9]+/i);
    await expect(page.getByText(/Meenakshi E2E/).first()).toBeVisible();

    // Create Regular Chit via /admin/groups/new + server preview schedule
    await page.goto("/admin/groups/new");
    await page.fill("#name", "Sri Ramajeyam Regular E2E");
    await page.getByRole("button", { name: /Preview Backend Schedule/i }).click();
    await expect(page.getByText(/₹50,000/).first()).toBeVisible();
    await expect(page.getByText(/₹57,200/).first()).toBeVisible();

    await page.getByRole("button", { name: /Create Draft Group/i }).click();
    await page.waitForURL(/\/admin\/groups\/[a-f0-9]+/i);
    createdRegularGroupId = page.url().match(/\/admin\/groups\/([a-f0-9]+)/i)?.[1] ?? "";
    expect(createdRegularGroupId.length).toBeGreaterThan(10);

    // Enroll Member 1 in UI first (backend requires >= 1 enrollment before activating a DRAFT group)
    const adminToken = await getAdminToken();
    const membersRes = await apiJson<{ id: string; phoneNumber: string }[]>(
      "GET",
      "/members?limit=20",
      adminToken,
    );
    const m1 = membersRes.find((m) => m.phoneNumber === `+91${MEMBER1_PHONE}`)!;
    const m2 = membersRes.find((m) => m.phoneNumber === `+91${MEMBER2_PHONE}`)!;

    await page.getByRole("button", { name: /Enroll Member/i }).click();
    await page.locator("#enr-member").selectOption(m1.id);
    await page.getByRole("button", { name: /Confirm Enrollment/i }).click();
    await expect(page.getByText(/Balasubramanian E2E/).first()).toBeVisible();

    // Activate group (opens ConfirmDialog, then confirms inside dialog)
    await page.getByRole("button", { name: /Activate Group/i }).first().click();
    await page.getByRole("button", { name: /Activate Group/i }).last().click();
    await expect(page.getByText(/Financial configuration locked after activation/i)).toBeVisible();

    // Verify no obsolete slot/capacity terminology on groups page
    await page.goto("/admin/groups");
    await expect(page.getByText(/Sri Ramajeyam Regular E2E/)).toBeVisible();
    const pageText = await page.locator("main").innerText();
    expect(pageText.toLowerCase()).not.toContain("available slots");

    // Add second enrollment for Member 1 (multi-slot same member) + enroll Member 2
    await apiJson("POST", "/enrollments", adminToken, {
      groupId: createdRegularGroupId,
      memberId: m1.id,
      joiningMonthNumber: 1,
      enrolledAt: "2026-12-01",
    });
    const m2Enroll = await apiJson<{ id: string }>("POST", "/enrollments", adminToken, {
      groupId: createdRegularGroupId,
      memberId: m2.id,
      joiningMonthNumber: 1,
      enrolledAt: "2026-12-01",
    });
    member2EnrollmentId = m2Enroll.id;

    // Generate month 1 obligations idempotently
    await apiJson("POST", "/obligations/generate", adminToken, {
      groupId: createdRegularGroupId,
      upToMonthNumber: 1,
    });

    // Record payment via UI (/admin/payments/record) & assert Idempotency-Key header is sent
    let sawIdempotencyHeader = false;
    page.on("request", (req) => {
      if (req.method() === "POST" && req.url().includes("/payments")) {
        if (req.headers()["idempotency-key"]) {
          sawIdempotencyHeader = true;
        }
      }
    });

    await page.goto("/admin/payments/record");
    await page.locator("#rec-group").selectOption(createdRegularGroupId);
    await page.locator("#rec-member").selectOption(m1.id);
    await expect(page.getByText(/₹2,100/).first()).toBeVisible();
    await page.getByRole("button", { name: /Full Due/i }).first().click();
    await page.getByRole("button", { name: /Review & Confirm Payment/i }).click();
    await page.getByRole("button", { name: /Post Verified Payment/i }).click();
    await page.waitForURL(/\/admin\/payments$/);
    expect(sawIdempotencyHeader).toBe(true);

    // Download receipt PDF from /admin/receipts and verify %PDF bytes
    await page.goto("/admin/receipts");
    await expect(page.getByText(/RCP-/i).first()).toBeVisible();
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download PDF/i }).click(),
    ]);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  test("4. Borrowing, Fund Chit maturity formula (₹1,00,000 / ₹96,000 / ₹4,000 / ₹11,000 -> ₹1,07,000), Reports & Reconciliation", async ({
    page,
  }) => {
    const adminToken = await getAdminToken();
    const members = await apiJson<{ id: string; phoneNumber: string }[]>(
      "GET",
      "/members?limit=20",
      adminToken,
    );
    const m1 = members.find((m) => m.phoneNumber === `+91${MEMBER1_PHONE}`)!;

    // Seed Borrowing source & agreement for Borrowing tab visibility
    const source = await apiJson<{ id: string }>("POST", "/funding-sources", adminToken, {
      name: "Kaveri Finance E2E",
      sourceType: "INDIVIDUAL",
      phoneNumber: "+919876543210",
    });
    await apiJson("POST", "/borrowings", adminToken, {
      borrowingGroupId: createdRegularGroupId,
      sourceType: "EXTERNAL",
      fundingSourceId: source.id,
      approvedPrincipalPaise: 2_500_000,
      interestType: "PERCENTAGE",
      monthlyInterestRateBps: 150,
      purpose: "E2E Liquidity Bridge",
    });

    // Seed Fund Chit Group + 25-cycle AMAVASAI term + calendar + Member 1 enrollment (₹4,000/cycle)
    const fcGroup = await apiJson<{ id: string }>("POST", "/fund-chit/groups", adminToken, {
      groupName: "Amavasai E2E Fund",
      description: "E2E Fund Chit Verification",
    });

    const cycleDates = Array.from({ length: 25 }, (_, i) => {
      const base = new Date(Date.UTC(2025, 0, 15) + i * 15 * 86_400_000);
      return base.toISOString().slice(0, 10);
    });

    const fcTerm = await apiJson<{ id: string }>(
      "POST",
      `/fund-chit/groups/${fcGroup.id}/terms`,
      adminToken,
      {
        collectionSchedule: "AMAVASAI",
        durationCycles: 25,
        savingsInterestRateBps: 100,
        penaltyAmountPaise: 5000,
        startDate: cycleDates[0]!,
        manualCalendarDates: cycleDates,
      },
    );
    const existingCal = await apiJson<Array<{ id: string }>>(
      "GET",
      `/fund-chit/terms/${fcTerm.id}/calendar`,
      adminToken,
    );
    if (!existingCal || existingCal.length === 0) {
      await apiJson("POST", `/fund-chit/terms/${fcTerm.id}/calendar/generate`, adminToken, {
        manualDates: cycleDates,
      });
    }
    await apiJson("POST", `/fund-chit/terms/${fcTerm.id}/activate`, adminToken, {});

    const fcEnroll = await apiJson<{ id: string }>("POST", "/fund-chit/enrollments", adminToken, {
      termId: fcTerm.id,
      memberId: m1.id,
      savingsAmountPaise: 400_000,
      joiningCycleNumber: 1,
    });

    // Pay 24 of 25 cycles (₹96,000 paid, ₹4,000 pending)
    await apiJson("POST", "/fund-chit/obligations/generate", adminToken, {
      termId: fcTerm.id,
      upToCycleNumber: 25,
      includeFutureCycles: true,
    });
    const fcObligations = await apiJson<
      Array<{ id: string; cycleNumber: number; outstandingAmountPaise: number }>
    >("GET", `/fund-chit/obligations?enrollmentId=${fcEnroll.id}&limit=50`, adminToken);
    const first24 = fcObligations
      .filter((o) => o.cycleNumber <= 24)
      .map((o) => ({ obligationId: o.id, allocatedAmountPaise: o.outstandingAmountPaise }));

    await apiJson(
      "POST",
      "/fund-chit/payments",
      adminToken,
      {
        enrollmentId: fcEnroll.id,
        receivedAmountPaise: 9_600_000,
        paymentDate: "2026-10-01",
        paymentMethod: "CASH",
        allocationMethod: "MANUAL",
        allocations: first24,
      },
      { "Idempotency-Key": `e2e-fc-pay-${Date.now()}` },
    );

    // Calculate + approve ₹11,000 benefit, preview maturity settlement (must equal ₹1,07,000)
    const calc = await apiJson<{ id: string }>(
      "POST",
      "/fund-chit/savings-interest/calculate",
      adminToken,
      { enrollmentId: fcEnroll.id },
    );
    await apiJson("POST", "/fund-chit/benefits/individual-approval", adminToken, {
      maturityCalculationId: calc.id,
      approvedBenefitPaise: 1_100_000,
      reason: "E2E approved ₹11,000 benefit",
      confirmProfitShortfall: true,
      fundingPlan: "E2E reserve allocation",
    });
    const maturityResp = await apiJson<{
      preview: {
        scheduledSavingsPaise: number;
        paidSavingsPaise: number;
        outstandingSavingsPaise: number;
        approvedBenefitPaise: number;
        grossScheduledMaturityPaise: number;
        savingsDeductionPaise: number;
        netCashPayablePaise: number;
      };
    }>("POST", "/fund-chit/maturity/preview", adminToken, {
      enrollmentId: fcEnroll.id,
      pendingSavingsSettlementMethod: "DEDUCT_UNPAID_SAVINGS",
    });

    expect(maturityResp.preview.scheduledSavingsPaise).toBe(10_000_000);
    expect(maturityResp.preview.paidSavingsPaise).toBe(9_600_000);
    expect(maturityResp.preview.outstandingSavingsPaise).toBe(400_000);
    expect(maturityResp.preview.approvedBenefitPaise).toBe(1_100_000);
    expect(maturityResp.preview.grossScheduledMaturityPaise).toBe(11_100_000);
    expect(maturityResp.preview.savingsDeductionPaise).toBe(400_000);
    expect(maturityResp.preview.netCashPayablePaise).toBe(10_700_000);

    // Also create a negotiated Fund Request (requested ₹50,000, proposed ₹30,000 -> AWAITING_MEMBER_ACCEPTANCE)
    const freq = await apiJson<{ id: string }>("POST", "/fund-chit/fund-requests", adminToken, {
      enrollmentId: fcEnroll.id,
      requestedAmountPaise: 5_000_000,
      requestedPurpose: "Working capital E2E",
    });
    await apiJson("POST", `/fund-chit/fund-requests/${freq.id}/propose`, adminToken, {
      proposedAmountPaise: 3_000_000,
      proposedInterestType: "PERCENTAGE",
      proposedInterestRateBps: 100,
      proposalNotes: "E2E negotiated terms",
    });

    // Now verify Borrowing, Fund Chit UI, Reports & Exports in browser!
    await page.goto("/login");
    await page.fill("#mobile", ADMIN_PHONE);
    await page.fill("#password", ADMIN_PASSWORD);
    await page.getByRole("button", { name: /Member & Admin Sign In/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto("/admin/borrowings");
    await expect(page.getByText(/Kaveri Finance E2E/).first()).toBeVisible();

    await page.goto("/admin/savings");
    await expect(page.getByRole("option", { name: /Amavasai E2E Fund/i }).first()).toBeAttached();
    await expect(page.getByText(/Term/i).first()).toBeVisible();

    await page.goto("/admin/reports");
    await expect(page.getByText(/Business & Financial Reports/i)).toBeVisible();

    // Test CSV, Excel, and PDF export download triggers on Cash Book
    const [csvDl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /^CSV$/i }).click(),
    ]);
    expect(csvDl.suggestedFilename()).toMatch(/\.csv$/i);

    const [xlsxDl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Excel/i }).click(),
    ]);
    expect(xlsxDl.suggestedFilename()).toMatch(/\.xlsx$/i);

    const [repPdfDl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /^PDF$/i }).click(),
    ]);
    const repPdfPath = await repPdfDl.path();
    expect(fs.readFileSync(repPdfPath!).subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  test("5. Member OTP Login, Portal Acceptance, Cross-Role & Ownership Isolation, Responsive Views & Logout", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Member OTP/i }).click();
    await page.fill("#otp-mobile", MEMBER1_PHONE);
    await page.getByRole("button", { name: /Request 6-Digit OTP/i }).click();
    await expect(page.locator("#otp-code")).toBeVisible();

    const otpCode = await readLatestMockOtp(`+91${MEMBER1_PHONE}`);
    await page.fill("#otp-code", otpCode);
    await page.getByRole("button", { name: /Verify OTP & Sign In/i }).click();

    await page.waitForURL(/\/member\/dashboard/);
    await expect(page.getByText(/Balasubramanian E2E/).first()).toBeVisible();

    // Responsive check across 360px, 768px, 1440px on Member Dashboard
    for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!, VIEWPORTS[4]!]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `member-dashboard-${vp.name}`);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `member-dashboard-${vp.name}.png`),
        fullPage: false,
      });
    }

    // Member accepts negotiated ₹30,000 Fund Agreement in Member Savings Portal
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/member/savings");
    await expect(page.getByText(/₹30,000/).first()).toBeVisible();
    await page.getByRole("button", { name: /Accept Negotiated Terms/i }).click();
    await expect(page.getByText(/Accepted/i).first()).toBeVisible();

    // Cross-role security: Member visiting /admin/dashboard gets blocked/redirected to /unauthorized
    await page.goto("/admin/dashboard");
    await page.waitForURL(/\/unauthorized/);

    // Ownership/IDOR check: Member 1 cannot access Member 2's enrollment via backend API
    const m1TokenCheck = await page.evaluate(
      async ({ apiBase, m2Id }) => {
        const refRes = await fetch(`${apiBase}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        const refJson = await refRes.json();
        const accessToken = refJson?.data?.accessToken as string;
        const idorRes = await fetch(`${apiBase}/enrollments/${m2Id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        return { refreshOk: refRes.ok, idorStatus: idorRes.status };
      },
      { apiBase: API_BASE, m2Id: member2EnrollmentId },
    );

    expect(m1TokenCheck.refreshOk).toBe(true);
    expect([403, 404]).toContain(m1TokenCheck.idorStatus);

    // Logout & verify refresh cookie cleared
    await page.goto("/member/dashboard");
    await expect(page.getByText(/Balasubramanian E2E/).first()).toBeVisible();
    await page.getByRole("button", { name: /Logout/i }).first().click();
    await page.waitForURL(/\/login/);

    const postLogoutRefresh = await page.evaluate(async (apiBase) => {
      const r = await fetch(`${apiBase}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      return r.status;
    }, API_BASE);
    expect(postLogoutRefresh).toBe(401);
  });
});
