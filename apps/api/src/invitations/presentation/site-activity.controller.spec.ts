import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { type INestApplication, Module } from "@nestjs/common";
import { AuthModule } from "@thallesp/nestjs-better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";

import { createApp } from "../../app.setup";
import { AccessControlModule } from "../../auth/access-control/access-control.module";
import { createAuth } from "../../auth/auth.factory";
import { BackgroundTasks } from "../../auth/sign-in-code/background-tasks";
import { SignInCodeSender } from "../../auth/sign-in-code/sign-in-code-sender";
import { createConfigModule } from "../../config/config.module";
import { EmailDeliveryService } from "../../email/application/email-delivery.service";
import { InMemoryEmailSender } from "../../email/infrastructure/in-memory-email-sender";
import { SystemEmailDeliveryRuntime } from "../../email/infrastructure/system-email-delivery-runtime";
import type { AnalyticsWindow } from "../domain/analytics-window";
import type {
  SiteActivityCounts,
  SiteActivityRepository,
  SiteActivitySource,
} from "../application/site-activity";
import { RecordSiteActivityUseCase } from "../application/site-activity.use-cases";
import { SiteActivityController } from "./site-activity.controller";

// The one route the web server calls to count an opening of the landing or of the public chooser (T8; S8), through the
// shared `createApp` boundary: the document parser, the project-owned access guard, and the proxy-secret guard. The
// contract this suite owns is the HTTP one — only a request carrying the web-to-API proxy secret may count, only the two
// allow-listed sources reach the counter, and every refused request counts nothing. The SQL is proved in the
// `*.db-spec.ts` suite.

const TRUSTED_ORIGIN = "http://localhost:3000";
const AUTH_BASE_URL = "http://localhost:3000";
const PATH = "/public/site-activity";
const PROXY_SECRET = randomBytes(32).toString("base64url");
const PREVIOUS_SECRET = randomBytes(32).toString("base64url");
/** 2026-11-29 02:00 UTC is 2026-11-28 in Ciudad de México: the instant every count is written at. */
const NOW = new Date("2026-11-29T02:00:00.000Z");

type Row = Record<string, unknown>;

class FakeSiteActivityRepository implements SiteActivityRepository {
  readonly increments: Array<{ source: SiteActivitySource; at: Date }> = [];

  async increment(source: SiteActivitySource, at: Date): Promise<void> {
    this.increments.push({ source, at });
  }

  // The write route never reads; the interface carries the read for the administrator's page.
  async aperturesByDay(_window: AnalyticsWindow): Promise<Map<string, SiteActivityCounts>> {
    return new Map();
  }
}

interface Harness {
  app: INestApplication;
  activity: FakeSiteActivityRepository;
  post(body: unknown, headers?: Record<string, string>): Promise<Response>;
}

async function startHarness(secrets: { secret?: string; previous?: string }): Promise<Harness> {
  const database: Record<string, Row[]> = {
    user: [],
    session: [],
    account: [],
    verification: [],
    rateLimit: [],
  };
  const authSecret = randomBytes(32).toString("base64url");
  const auth = createAuth({
    secret: authSecret,
    baseURL: AUTH_BASE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
    database: memoryAdapter(database),
    signInCodes: new SignInCodeSender(
      new EmailDeliveryService(new InMemoryEmailSender(), new SystemEmailDeliveryRuntime()),
      new BackgroundTasks(() => {}),
    ),
    clientIp: { header: "x-forwarded-for", trustedProxies: [] },
    requireClientIp: false,
    requireProxySecret: false,
    log: () => {},
  });

  const activity = new FakeSiteActivityRepository();

  @Module({
    imports: [
      createConfigModule({
        NODE_ENV: "development",
        CORS_ORIGIN: TRUSTED_ORIGIN,
        DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
        BETTER_AUTH_SECRET: authSecret,
        AUTH_BASE_URL,
        ...(secrets.secret === undefined ? {} : { AUTH_PROXY_SECRET: secrets.secret }),
        ...(secrets.previous === undefined ? {} : { AUTH_PROXY_SECRET_PREVIOUS: secrets.previous }),
      }),
      AuthModule.forRoot({ auth, disableTrustedOriginsCors: true, disableGlobalAuthGuard: true }),
      AccessControlModule,
    ],
    controllers: [SiteActivityController],
    providers: [
      {
        provide: RecordSiteActivityUseCase,
        useValue: new RecordSiteActivityUseCase(activity, () => NOW),
      },
    ],
  })
  class SiteActivityTestModule {}

  const app = await createApp(SiteActivityTestModule, { logger: false });
  await app.listen(0, "127.0.0.1");
  const baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

  return {
    app,
    activity,
    post(body, headers = {}) {
      return fetch(`${baseUrl}${PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      });
    },
  };
}

describe("counting one site opening (T8; S8)", () => {
  let guarded: Harness;
  let unconfigured: Harness;

  before(async () => {
    guarded = await startHarness({ secret: PROXY_SECRET, previous: PREVIOUS_SECRET });
    unconfigured = await startHarness({});
  });

  after(async () => {
    await guarded?.app.close();
    await unconfigured?.app.close();
  });

  describe("the web-to-API proxy secret", () => {
    it("refuses a request with no secret and counts nothing", async () => {
      const response = await guarded.post({ source: "LANDING_VIEW" });

      assert.equal(response.status, 403);
      assert.equal(await response.text(), '{"code":"FORBIDDEN","message":"Forbidden."}');
      assert.deepEqual(guarded.activity.increments, []);
    });

    it("refuses a request with another secret and counts nothing", async () => {
      const response = await guarded.post(
        { source: "LANDING_VIEW" },
        { "x-invitame-proxy-secret": randomBytes(32).toString("base64url") },
      );

      assert.equal(response.status, 403);
      assert.deepEqual(guarded.activity.increments, []);
    });

    it("counts a request that carries the secret, with no session cookie at all", async () => {
      const response = await guarded.post(
        { source: "LANDING_VIEW" },
        { "x-invitame-proxy-secret": PROXY_SECRET },
      );

      assert.equal(response.status, 204);
      assert.equal(await response.text(), "");
      assert.deepEqual(guarded.activity.increments, [{ source: "LANDING_VIEW", at: NOW }]);
    });

    it("accepts the previous secret while the rotation is in progress", async () => {
      const response = await guarded.post(
        { source: "CHOOSER_VIEW" },
        { "x-invitame-proxy-secret": PREVIOUS_SECRET },
      );

      assert.equal(response.status, 204);
      assert.deepEqual(
        guarded.activity.increments.map((increment) => increment.source),
        ["LANDING_VIEW", "CHOOSER_VIEW"],
      );
    });

    it("stays reachable when the API configures no secret, exactly like /api/auth outside production", async () => {
      const response = await unconfigured.post({ source: "CHOOSER_VIEW" });

      assert.equal(response.status, 204);
      assert.deepEqual(unconfigured.activity.increments, [{ source: "CHOOSER_VIEW", at: NOW }]);
    });
  });

  describe("the allow-listed sources", () => {
    it("refuses an unknown source, a missing source, and an unknown field, counting nothing", async () => {
      const bodies: unknown[] = [
        { source: "PUBLIC" },
        { source: "GUEST" },
        { source: "landing_view" },
        { source: "" },
        {},
        { source: "LANDING_VIEW", visitor: "203.0.113.7" },
      ];

      for (const body of bodies) {
        const response = await guarded.post(body, { "x-invitame-proxy-secret": PROXY_SECRET });

        assert.equal(response.status, 400, JSON.stringify(body));
      }
      assert.deepEqual(guarded.activity.increments, [
        { source: "LANDING_VIEW", at: NOW },
        { source: "CHOOSER_VIEW", at: NOW },
      ]);
    });

    it("refuses a body that is not JSON at all", async () => {
      const response = await guarded.post("{", { "x-invitame-proxy-secret": PROXY_SECRET });

      assert.equal(response.status, 400);
    });
  });
});
