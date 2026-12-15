import { expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5001/api/v1";
export const ADMIN_PHONE = "9999900001";
export const ADMIN_PASSWORD = "AdminPassword123!";
export const SCREENSHOT_DIR = path.resolve(__dirname, "../.screenshots");

export const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 900 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    scrollWidth,
    `Horizontal overflow at ${contextLabel}: scrollWidth=${scrollWidth}, innerWidth=${innerWidth}`,
  ).toBeLessThanOrEqual(innerWidth + 1);
}

export async function readLatestMockOtp(phoneE164: string, waitMs = 10_000): Promise<string> {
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
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for dev OTP for ${phoneE164}`);
}

export async function apiJson<T = unknown>(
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

export async function apiRaw(
  method: string,
  urlPath: string,
  token?: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${API_BASE}${urlPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, json };
}

export async function getAdminToken(): Promise<string> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phoneNumber: `+91${ADMIN_PHONE}`, password: ADMIN_PASSWORD }),
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(`Admin login helper failed: ${JSON.stringify(payload)}`);
  return payload.data.accessToken as string;
}

export async function loginAsAdminUi(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#mobile", ADMIN_PHONE);
  await page.fill("#password", ADMIN_PASSWORD);
  await page.getByRole("button", { name: /Member & Admin Sign In/i }).click();
  await page.waitForURL(/\/admin\/dashboard/);
}

export async function loginAsMemberOtpUi(page: Page, tenDigitPhone: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("button", { name: /Member OTP/i }).click();
  await page.fill("#otp-mobile", tenDigitPhone);
  await page.getByRole("button", { name: /Request 6-Digit OTP/i }).click();
  await expect(page.locator("#otp-code")).toBeVisible();
  const otp = await readLatestMockOtp(`+91${tenDigitPhone}`);
  await page.fill("#otp-code", otp);
  await page.getByRole("button", { name: /Verify OTP & Sign In/i }).click();
  await page.waitForURL(/\/member\/dashboard/);
}
