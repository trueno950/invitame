import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

import { defineConfig, devices } from "@playwright/test";

import { GATE_READY_PATH } from "./e2e/support/api-gate.ts";
import {
  API_ORIGIN,
  API_PORT,
  CLIENT_IP_HEADER,
  EDGE_CLIENT_IP_HEADER,
  GATE_ORIGIN,
  PAID_API_ORIGIN,
  PAID_API_PORT,
  PAID_WEB_ORIGIN,
  PAID_WEB_PORT,
  PAYMENT_PROVIDER_ORIGIN,
  requireLocalUrl,
  WEB_ORIGIN,
  WEB_PORT,
} from "./e2e/support/environment.ts";
import { PROVIDER_READY_PATH } from "./e2e/support/payment-provider-server.ts";

/**
 * Browser end-to-end tests (M2 T9b; S38): `pnpm --filter @invitame/web test:e2e`. Playwright starts
 * the built API (`apps/api/dist`), the production build of the web (`next start`), and the
 * harness-only API gate between them (`e2e/support/api-gate.ts`) on dedicated ports, then drives
 * Chromium against the web origin only. Build both apps, migrate the database,
 * and name a disposable local PostgreSQL and Mailpit in `E2E_DATABASE_URL` and `E2E_MAILPIT_URL`
 * first; see `docs/development/quality-gates.md`.
 *
 * Every server setting is passed explicitly, so neither server depends on a developer's env files:
 * process variables take precedence over `apps/api/.env` and `apps/web/.env*`, and each variable an
 * env file could add is set here, empty when unused. The secrets are random per run and exist
 * only in the server processes' environment.
 *
 * A second deployment of the same two builds charges for its packages (launch-readiness S11). It
 * runs the production payment adapter against the harness-only provider of
 * `e2e/support/payment-provider-server.ts`, and only the `paid` projects drive it; every other
 * journey stays on the free one.
 */

const databaseUrl = requireLocalUrl("E2E_DATABASE_URL");
const mailpitUrl = requireLocalUrl("E2E_MAILPIT_URL");
const runSecret = () => randomBytes(32).toString("base64url");
const proxySecret = runSecret();
/** What the provider and the API that charges share, exactly as an account at Mercado Pago does. */
const providerCredentials = {
  MERCADOPAGO_ACCESS_TOKEN: runSecret(),
  MERCADOPAGO_WEBHOOK_SECRET: runSecret(),
};

const apiEnvironment = {
  // The API refuses Mailpit and plain http in production; development keeps every auth rule on.
  NODE_ENV: "development",
  PORT: String(API_PORT),
  // Media URLs in browser tests must point at this run's API, not the development default.
  MEDIA_PUBLIC_BASE_URL: API_ORIGIN,
  CORS_ORIGIN: WEB_ORIGIN,
  AUTH_BASE_URL: WEB_ORIGIN,
  DATABASE_URL: databaseUrl,
  BETTER_AUTH_SECRET: runSecret(),
  BETTER_AUTH_TRUSTED_ORIGINS: "",
  BETTER_AUTH_SECRETS: "",
  AUTH_PROXY_SECRET: proxySecret,
  // Pinned empty so a developer's `apps/api/.env` cannot add a rotation secret to the e2e API.
  AUTH_PROXY_SECRET_PREVIOUS: "",
  AUTH_CLIENT_IP_HEADER: CLIENT_IP_HEADER,
  AUTH_TRUSTED_PROXIES: "",
  // The API's existing provider for local mail: codes reach the tests only through Mailpit.
  EMAIL_TRANSPORT: "mailpit",
  EMAIL_FROM: "InvitaMe E2E <no-reply@invitame.localhost>",
  MAILPIT_URL: mailpitUrl,
  RESEND_API_KEY: "",
  // Nothing is charged here, whatever a developer's `apps/api/.env` says.
  PAYMENTS_MODE: "free",
};

const paidApiEnvironment = {
  ...apiEnvironment,
  PORT: String(PAID_API_PORT),
  MEDIA_PUBLIC_BASE_URL: PAID_API_ORIGIN,
  CORS_ORIGIN: PAID_WEB_ORIGIN,
  AUTH_BASE_URL: PAID_WEB_ORIGIN,
  PAYMENTS_MODE: "mercadopago",
  ...providerCredentials,
  MERCADOPAGO_API_BASE_URL: PAYMENT_PROVIDER_ORIGIN,
  PAYMENTS_WEBHOOK_BASE_URL: PAID_API_ORIGIN,
  PAYMENTS_RETURN_BASE_URL: PAID_WEB_ORIGIN,
};

const webEnvironment = {
  // `next start` serves the production build with the production configuration rules.
  NODE_ENV: "production",
  // Every web-to-API call crosses the gate, which forwards it unchanged unless a test holds it.
  API_ORIGIN: GATE_ORIGIN,
  // The web accepts media URLs only from the API's public media origin, which differs from the gate it calls.
  MEDIA_PUBLIC_BASE_URL: API_ORIGIN,
  AUTH_PROXY_SECRET: proxySecret,
  AUTH_CLIENT_IP_HEADER: CLIENT_IP_HEADER,
  AUTH_EDGE_CLIENT_IP_HEADER: EDGE_CLIENT_IP_HEADER,
  NEXT_TELEMETRY_DISABLED: "1",
};

const paidWebEnvironment = {
  ...webEnvironment,
  // No paid journey holds an API answer, so this web calls its API without a gate.
  API_ORIGIN: PAID_API_ORIGIN,
  MEDIA_PUBLIC_BASE_URL: PAID_API_ORIGIN,
};

/** The journeys of the deployment that charges, and the step that puts a price on what they buy. */
const PAID_JOURNEYS = "**/paid-*.spec.ts";
const PAID_SETUP = "**/paid-*.setup.ts";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  // The harness's own unit tests run under `node --test` (`pnpm test`), never in the browser suite.
  testIgnore: "**/*.test.ts",
  outputDir: process.env.E2E_OUTPUT_DIR ?? "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A retry would hide a flaky test; each test owns its address and client IP instead.
  retries: 0,
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: WEB_ORIGIN,
    locale: "es-MX",
    // Kept for failed tests only, and uploaded by CI (R4-browser-tests-failure-artifacts-discarded).
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: ["**/*.test.ts", PAID_JOURNEYS],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "paid-setup",
      testMatch: PAID_SETUP,
      use: { ...devices["Desktop Chrome"], baseURL: PAID_WEB_ORIGIN },
    },
    {
      name: "paid",
      testMatch: PAID_JOURNEYS,
      dependencies: ["paid-setup"],
      use: { ...devices["Desktop Chrome"], baseURL: PAID_WEB_ORIGIN },
    },
  ],
  webServer: [
    {
      name: "api",
      command: "node dist/main.js",
      cwd: resolve(__dirname, "../api"),
      url: `${API_ORIGIN}/health`,
      env: apiEnvironment,
      // Never attach to a server that is already listening: it would not be this harness's.
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      name: "gate",
      command: "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON e2e/support/api-gate-main.ts",
      cwd: __dirname,
      url: `${GATE_ORIGIN}${GATE_READY_PATH}`,
      reuseExistingServer: false,
      timeout: 30_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      name: "web",
      command: `next start --hostname 127.0.0.1 --port ${WEB_PORT}`,
      cwd: __dirname,
      url: `${WEB_ORIGIN}/`,
      env: webEnvironment,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      name: "payment-provider",
      command:
        "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON e2e/support/payment-provider-main.ts",
      cwd: __dirname,
      url: `${PAYMENT_PROVIDER_ORIGIN}${PROVIDER_READY_PATH}`,
      env: providerCredentials,
      reuseExistingServer: false,
      timeout: 30_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      name: "paid-api",
      command: "node dist/main.js",
      cwd: resolve(__dirname, "../api"),
      url: `${PAID_API_ORIGIN}/health`,
      env: paidApiEnvironment,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      name: "paid-web",
      command: `next start --hostname 127.0.0.1 --port ${PAID_WEB_PORT}`,
      cwd: __dirname,
      url: `${PAID_WEB_ORIGIN}/`,
      env: paidWebEnvironment,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
});
