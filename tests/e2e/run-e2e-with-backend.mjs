import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "../..");
const backendDir = path.resolve(frontendDir, "../chit-fund-BD");
const otpLogPath = path.join(__dirname, ".tmp-backend-otp.log");

const require = createRequire(import.meta.url);
const { MongoMemoryReplSet } = require(
  path.join(backendDir, "node_modules/mongodb-memory-server"),
);

async function waitForUrl(url, timeoutMs = 45_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // ignore until server is ready
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runSyncLike(cmd, args, cwd, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

async function main() {
  if (!fs.existsSync(path.join(backendDir, "dist/main.js"))) {
    throw new Error(`Backend dist/main.js not found at ${backendDir}/dist/main.js`);
  }
  if (!fs.existsSync(path.join(frontendDir, ".next"))) {
    throw new Error("Frontend .next build not found. Run `npm run build` first.");
  }

  let replSet;
  let backendProc;
  let frontendProc;
  let exitCode = 1;

  try {
    fs.writeFileSync(otpLogPath, "", "utf8");
    console.log("[E2E Harness] Starting isolated MongoMemoryReplSet...");
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    const mongoUri = replSet.getUri("sri_ramajeyam_e2e");

    const backendEnv = {
      ...process.env,
      NODE_ENV: "development",
      PORT: "5001",
      API_PREFIX: "api/v1",
      MONGODB_URI: mongoUri,
      FRONTEND_URL: "http://localhost:3000",
      JWT_ACCESS_SECRET: "e2e-access-secret-key-min-32-characters!!",
      JWT_REFRESH_SECRET: "e2e-refresh-secret-key-min-32-characters!",
      JWT_ACCESS_EXPIRES_IN: "15m",
      JWT_REFRESH_EXPIRES_IN: "7d",
      JWT_ISSUER: "sri-ramajeyam-api",
      JWT_AUDIENCE: "sri-ramajeyam-app",
      BCRYPT_SALT_ROUNDS: "10",
      OTP_PROVIDER: "mock",
      OTP_HASH_SECRET: "e2e-otp-hash-secret-key-min-32-characters",
      OTP_EXPIRY_SECONDS: "300",
      OTP_MAX_ATTEMPTS: "5",
      OTP_RESEND_COOLDOWN_SECONDS: "60",
      OTP_MAX_REQUESTS_PER_HOUR: "25",
      OTP_DEV_LOG_ENABLED: "true",
      LOGIN_MAX_ATTEMPTS: "10",
      LOGIN_RATE_LIMIT_WINDOW_SECONDS: "900",
      APP_TIMEZONE: "Asia/Kolkata",
      APP_CURRENCY: "INR",
      SWAGGER_ENABLED: "false",
      ALLOW_SYNTHETIC_INTER_GROUP_FUNDING: "true",
      ALLOW_SYNTHETIC_FUND_CHIT_OPERATIONS: "true",
      REAL_MONEY_OPERATIONS_ENABLED: "false",
      PDF_CHROME_EXECUTABLE_PATH:
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      ADMIN_SEED_NAME: "E2E Admin",
      ADMIN_SEED_PHONE: "+919999900001",
      ADMIN_SEED_PASSWORD: "AdminPassword123!",
    };

    console.log("[E2E Harness] Seeding isolated E2E Admin into MongoMemoryReplSet...");
    await runSyncLike(
      "node",
      ["dist/database/seeds/admin.seed.js"],
      backendDir,
      backendEnv,
    );

    console.log("[E2E Harness] Starting chit-fund-BD on port 5001...");
    backendProc = spawn("node", ["dist/main.js"], {
      cwd: backendDir,
      env: backendEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const appendOtpLog = (chunk) => {
      const text = chunk.toString();
      fs.appendFileSync(otpLogPath, text, "utf8");
      if (text.includes("ERROR") || text.includes("WARN")) {
        process.stdout.write(`[BD] ${text}`);
      }
    };
    backendProc.stdout.on("data", appendOtpLog);
    backendProc.stderr.on("data", appendOtpLog);

    await waitForUrl("http://localhost:5001/api/v1/health", 45_000);
    console.log("[E2E Harness] Backend healthy.");

    console.log("[E2E Harness] Starting chit-fund-FD (next start) on port 3000...");
    frontendProc = spawn("npx", ["next", "start", "-p", "3000"], {
      cwd: frontendDir,
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        NEXT_PUBLIC_API_BASE_URL: "http://localhost:5001/api/v1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    frontendProc.stdout.on("data", (d) => process.stdout.write(`[FD] ${d}`));
    frontendProc.stderr.on("data", (d) => process.stderr.write(`[FD-ERR] ${d}`));

    await waitForUrl("http://localhost:3000/login", 45_000);
    console.log("[E2E Harness] Frontend ready. Running Playwright suite...");

    await new Promise((resolve) => {
      const pw = spawn("npx", ["playwright", "test"], {
        cwd: frontendDir,
        env: {
          ...process.env,
          E2E_OTP_LOG_PATH: otpLogPath,
        },
        stdio: "inherit",
      });
      pw.on("exit", (code) => {
        exitCode = code ?? 1;
        resolve();
      });
    });
  } finally {
    if (frontendProc && !frontendProc.killed) {
      frontendProc.kill("SIGTERM");
    }
    if (backendProc && !backendProc.killed) {
      backendProc.kill("SIGTERM");
    }
    if (replSet) {
      await replSet.stop().catch(() => {});
    }
    if (fs.existsSync(otpLogPath)) {
      fs.rmSync(otpLogPath, { force: true });
    }
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error("[E2E Harness] Fatal error:", err);
  process.exit(1);
});
