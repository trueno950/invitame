import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { type INestApplication, Module } from "@nestjs/common";
import { AuthModule } from "@thallesp/nestjs-better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";

import { createApp } from "../../../app.setup";
import { AccessControlModule } from "../../../auth/access-control/access-control.module";
import { createAuth } from "../../../auth/auth.factory";
import { BackgroundTasks } from "../../../auth/sign-in-code/background-tasks";
import { SignInCodeSender } from "../../../auth/sign-in-code/sign-in-code-sender";
import { createConfigModule } from "../../../config/config.module";
import { EmailDeliveryService } from "../../../email/application/email-delivery.service";
import { InMemoryEmailSender } from "../../../email/infrastructure/in-memory-email-sender";
import { SystemEmailDeliveryRuntime } from "../../../email/infrastructure/system-email-delivery-runtime";
import {
  CATALOG_PUBLIC_READER,
  type CatalogCurrentPrice,
  type CatalogPackageEntitlements,
  type CatalogPublicReader,
  type CreatorPackageSummary,
  type CreatorTemplateSummary,
  type PublishedTemplateVersion,
  type StoredVersionSchema,
} from "../../application/public/catalog-public-reader";
import { PublicCatalogController } from "./public-catalog.controller";

// The public chooser's catalog read (S3, S6) through the shared createApp boundary and the project-owned global
// guard. A visitor chooses with no session, so both routes are `@Public()` and answer without reading one. The
// catalog contract is an in-memory fake here, so the suite needs no database; the SQL that selects the rows is
// proved in `prisma-catalog-public-reader.db-spec.ts`, whose creator reads these routes reuse. What this suite
// owns is the HTTP contract: the routes are reachable without a session, only PUBLISHED templates whose
// PUBLISHED version the API can still render and ACTIVE packages are listed, each in the creator chooser's own
// shape so the web reuses its parsers, and nothing an owner, a status, an audit trail, or a timestamp owns leaks
// into the body.

const TRUSTED_ORIGIN = "http://localhost:3000";
const AUTH_BASE_URL = "http://localhost:3000";
const SESSION_COOKIE = "better-auth.session_token";
const TEMPLATES_PATH = "/public/catalog/chooser/templates";
const PACKAGES_PATH = "/public/catalog/chooser/packages";

type Row = Record<string, unknown>;

/**
 * The fields an anonymous chooser read must never answer (S3): lifecycle state, ownership, and audit or
 * timestamps. Draft and archived rows never leave the reader, so a status flag has no honest value here.
 */
const FORBIDDEN_FIELD =
  /^(status|ownerId|userId|createdAt|updatedAt|publishedAt|archivedAt|retiredAt)$/;

interface TemplateRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  category: { key: string; name: string };
  versions: Array<{
    id: string;
    version: number;
    status: "DRAFT" | "PUBLISHED" | "RETIRED";
    componentKey: string;
    schema: unknown;
    configuration?: unknown;
  }>;
}

interface PackageRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  featureKeys: Array<{ key: string; included: boolean }>;
  /** The prices in force, one per currency, ordered by currency. */
  currentPrices: Array<{ currency: string; amountMinor: number }>;
  /** How many days a published invitation of this package stays live (S6). */
  durationDays: number;
}

/** The renderer keys the in-code registry knows; a published version with another key cannot be rendered. */
const KNOWN_RENDERER_KEYS = ["birthday-poster-01", "wedding-story-01", "birthday-map-01"];

/**
 * The catalog's public contract in memory, answering the two reads the public chooser makes exactly as
 * `PrismaCatalogPublicReader` does: a template only while it and one of its versions are PUBLISHED and its
 * renderer is still registered, a package only while it is ACTIVE, both ordered by key. The other methods answer
 * as the empty catalog does, because these routes never ask for them.
 */
class MemoryCatalogPublicReader implements CatalogPublicReader {
  constructor(
    readonly templates: TemplateRow[],
    readonly packages: PackageRow[],
  ) {}

  async findPublishedVersion(): Promise<PublishedTemplateVersion | null> {
    return null;
  }

  async findVersionSchema(): Promise<StoredVersionSchema | null> {
    return null;
  }

  async findPackageEntitlements(): Promise<CatalogPackageEntitlements | null> {
    return null;
  }

  async findCurrentPackagePrice(): Promise<CatalogCurrentPrice | null> {
    return null;
  }

  async listPublishedTemplates(): Promise<CreatorTemplateSummary[]> {
    return this.templates
      .filter((template) => template.status === "PUBLISHED")
      .sort((left, right) => left.key.localeCompare(right.key))
      .flatMap((template) => {
        const published = template.versions
          .filter((version) => version.status === "PUBLISHED")
          .sort((left, right) => right.version - left.version)[0];
        // A published version the registry no longer knows cannot be rendered: it is not offered (fail closed).
        if (!published || !KNOWN_RENDERER_KEYS.includes(published.componentKey)) {
          return [];
        }
        return [
          {
            id: template.id,
            key: template.key,
            name: template.name,
            description: template.description,
            category: { key: template.category.key, name: template.category.name },
            publishedVersion: {
              id: published.id,
              version: published.version,
              componentKey: published.componentKey,
              schema: published.schema,
              configuration: published.configuration,
            },
          },
        ];
      });
  }

  async listActivePackages(): Promise<CreatorPackageSummary[]> {
    return this.packages
      .filter((stored) => stored.status === "ACTIVE")
      .sort((left, right) => left.key.localeCompare(right.key))
      .map((stored) => {
        const current = [...stored.currentPrices].sort((left, right) =>
          left.currency.localeCompare(right.currency),
        )[0];
        return {
          id: stored.id,
          key: stored.key,
          name: stored.name,
          description: stored.description,
          currentPrice: current
            ? { amountMinor: current.amountMinor, currency: current.currency }
            : null,
          includedFeatureKeys: stored.featureKeys
            .filter((feature) => feature.included)
            .map((feature) => feature.key)
            .sort(),
          durationDays: stored.durationDays,
        };
      });
  }
}

function template(overrides: Partial<TemplateRow> & { key: string }): TemplateRow {
  return {
    id: randomUUID(),
    name: "Plantilla",
    description: null,
    status: "PUBLISHED",
    category: { key: "birthday", name: "Cumpleaños" },
    versions: [],
    ...overrides,
  };
}

function packageRow(overrides: Partial<PackageRow> & { key: string }): PackageRow {
  return {
    id: randomUUID(),
    name: "Paquete",
    description: null,
    status: "ACTIVE",
    featureKeys: [],
    currentPrices: [],
    durationDays: 30,
    ...overrides,
  };
}

/** Fails on any lifecycle, ownership, audit, or timestamp field anywhere in the answered body (S3). */
function assertNoForbiddenField(value: unknown, path = "body"): void {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      assertNoForbiddenField(item, `${path}[${index}]`);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    assert.equal(FORBIDDEN_FIELD.test(key), false, `${path}.${key} is not a public field (S3)`);
    assertNoForbiddenField(child, `${path}.${key}`);
  }
}

describe(`public chooser catalog: GET ${TEMPLATES_PATH} and GET ${PACKAGES_PATH}`, () => {
  const database: Record<string, Row[]> = {
    user: [],
    session: [],
    account: [],
    verification: [],
    rateLimit: [],
  };
  const secret = randomBytes(32).toString("base64url");
  const auth = createAuth({
    secret,
    baseURL: AUTH_BASE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
    database: memoryAdapter(database),
    // No probe here requests a sign-in code.
    signInCodes: new SignInCodeSender(
      new EmailDeliveryService(new InMemoryEmailSender(), new SystemEmailDeliveryRuntime()),
      new BackgroundTasks(() => {}),
    ),
    clientIp: { header: "x-forwarded-for", trustedProxies: [] },
    requireClientIp: false,
    requireProxySecret: false,
    log: () => {},
  });

  const birthday = template({
    key: "aa-birthday",
    name: "Aventura de cumpleaños",
    description: "Una aventura",
    versions: [
      {
        id: randomUUID(),
        version: 1,
        status: "RETIRED",
        componentKey: "birthday-poster-01",
        schema: { type: "object", required: [], properties: {} },
      },
      {
        id: randomUUID(),
        version: 2,
        status: "PUBLISHED",
        componentKey: "birthday-poster-01",
        schema: { type: "object", required: ["title"], properties: { title: { type: "string" } } },
        // The published snapshot the chooser draws its miniature from (S3).
        configuration: { componentKey: "birthday-poster-01", theme: "dinosaurs" },
      },
    ],
  });
  const wedding = template({
    key: "ff-wedding",
    name: "Boda",
    category: { key: "wedding", name: "Boda" },
    versions: [
      {
        id: randomUUID(),
        version: 1,
        status: "PUBLISHED",
        componentKey: "wedding-story-01",
        schema: { type: "object", required: [], properties: {} },
        configuration: { componentKey: "wedding-story-01", theme: "classic" },
      },
    ],
  });
  // A themed layout: the chooser groups it by `componentKey` and labels each switch with its own
  // `configuration.theme`, so both must reach the web unchanged (S3).
  const mapTheme = template({
    key: "gg-map-dinosaurs",
    name: "Mapa · Dinosaurios",
    versions: [
      {
        id: randomUUID(),
        version: 1,
        status: "PUBLISHED",
        componentKey: "birthday-map-01",
        schema: { type: "object", required: [], properties: {} },
        configuration: { componentKey: "birthday-map-01", theme: "dinosaurs" },
      },
    ],
  });
  const catalog = new MemoryCatalogPublicReader(
    [
      birthday,
      // A PUBLISHED version whose renderer the registry does not know cannot be rendered (fail closed).
      template({
        key: "bb-unknown-renderer",
        versions: [
          {
            id: randomUUID(),
            version: 1,
            status: "PUBLISHED",
            componentKey: "retired-renderer-99",
            schema: {},
          },
        ],
      }),
      // A DRAFT template is nobody's choice until it is published.
      template({
        key: "cc-draft-template",
        status: "DRAFT",
        versions: [
          {
            id: randomUUID(),
            version: 1,
            status: "PUBLISHED",
            componentKey: "birthday-poster-01",
            schema: {},
          },
        ],
      }),
      // A PUBLISHED template without any PUBLISHED version cannot start an invitation.
      template({
        key: "dd-draft-version",
        versions: [
          {
            id: randomUUID(),
            version: 1,
            status: "DRAFT",
            componentKey: "birthday-poster-01",
            schema: {},
          },
        ],
      }),
      // An ARCHIVED template is gone from the chooser.
      template({
        key: "ee-archived",
        status: "ARCHIVED",
        versions: [
          {
            id: randomUUID(),
            version: 1,
            status: "PUBLISHED",
            componentKey: "birthday-poster-01",
            schema: {},
          },
        ],
      }),
      wedding,
      mapTheme,
    ],
    [
      packageRow({
        key: "aa-basic",
        name: "Básico",
        description: "Lo esencial",
        durationDays: 90,
        featureKeys: [
          { key: "RSVP", included: true },
          { key: "GALLERY", included: false },
          { key: "MAP", included: true },
        ],
        currentPrices: [{ currency: "MXN", amountMinor: 19_900 }],
      }),
      packageRow({ key: "bb-free", name: "Gratis" }),
      packageRow({ key: "cc-draft", name: "Borrador", status: "DRAFT" }),
      packageRow({ key: "dd-archived", name: "Archivado", status: "ARCHIVED" }),
    ],
  );

  let app: INestApplication;
  let baseUrl: string;

  before(async () => {
    @Module({
      imports: [
        createConfigModule({
          NODE_ENV: "development",
          CORS_ORIGIN: TRUSTED_ORIGIN,
          DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
          BETTER_AUTH_SECRET: secret,
          AUTH_BASE_URL,
        }),
        AuthModule.forRoot({ auth, disableTrustedOriginsCors: true, disableGlobalAuthGuard: true }),
        AccessControlModule,
      ],
      controllers: [PublicCatalogController],
      providers: [{ provide: CATALOG_PUBLIC_READER, useValue: catalog }],
    })
    class PublicChooserCatalogTestModule {}

    app = await createApp(PublicChooserCatalogTestModule, { logger: false });
    await app.listen(0, "127.0.0.1");
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  after(async () => {
    await app?.close();
  });

  function get(path: string, cookie?: string): Promise<Response> {
    return fetch(`${baseUrl}${path}`, { headers: cookie ? { cookie } : {} });
  }

  async function listed(path: string): Promise<Row[]> {
    const response = await get(path);

    assert.equal(response.status, 200);
    return (await response.json()) as Row[];
  }

  describe("access control (S3)", () => {
    it("answers both routes without any session, because a chooser's visitor has none", async () => {
      for (const path of [TEMPLATES_PATH, PACKAGES_PATH]) {
        assert.equal((await get(path)).status, 200, path);
        // A stale or forged cookie cannot break the public read either: the routes never read a session.
        assert.equal((await get(path, `${SESSION_COOKIE}=not-a-session`)).status, 200, path);
      }
    });
  });

  describe(`GET ${TEMPLATES_PATH}`, () => {
    it("lists only PUBLISHED templates with a PUBLISHED version, ordered by key", async () => {
      const keys = (await listed(TEMPLATES_PATH)).map((item) => item.key);

      assert.deepEqual(keys, ["aa-birthday", "ff-wedding", "gg-map-dinosaurs"]);
    });

    it("answers the chooser's own fields, with no status, owner, audit, or timestamp field", async () => {
      const body = await listed(TEMPLATES_PATH);
      const [first] = body;

      assertNoForbiddenField(body);
      assert.deepEqual(Object.keys(first ?? {}).sort(), [
        "category",
        "description",
        "id",
        "key",
        "name",
        "publishedVersion",
      ]);
      assert.deepEqual(Object.keys((first?.publishedVersion ?? {}) as Row).sort(), [
        "componentKey",
        "configuration",
        "id",
        "version",
      ]);
    });

    it("answers the published version's configuration so the chooser can preview it (S3)", async () => {
      const body = await listed(TEMPLATES_PATH);
      const themed = body.find((item) => item.key === "gg-map-dinosaurs");

      assert.deepEqual((themed?.publishedVersion ?? {}) as Row, {
        id: mapTheme.versions[0]?.id,
        version: 1,
        componentKey: "birthday-map-01",
        configuration: { componentKey: "birthday-map-01", theme: "dinosaurs" },
      });
      assert.equal(themed?.name, "Mapa · Dinosaurios");
    });

    it("answers the published version id the create form submits, never the retired one", async () => {
      const body = await listed(TEMPLATES_PATH);
      const adventure = body[0]?.publishedVersion as Row;

      assert.equal(adventure.id, birthday.versions[1]?.id);
      assert.equal(adventure.version, 2);
      assert.equal(body[0]?.id, birthday.id);
      assert.equal(body[0]?.description, "Una aventura");
      assert.deepEqual(body[0]?.category, { key: "birthday", name: "Cumpleaños" });
    });

    it("excludes DRAFT and ARCHIVED templates, a template without a published version, and an unregistered renderer", async () => {
      const keys = (await listed(TEMPLATES_PATH)).map((item) => String(item.key));

      for (const excluded of [
        "bb-unknown-renderer",
        "cc-draft-template",
        "dd-draft-version",
        "ee-archived",
      ]) {
        assert.equal(keys.includes(excluded), false, excluded);
      }
    });
  });

  describe(`GET ${PACKAGES_PATH}`, () => {
    it("lists only ACTIVE packages, ordered by key, with no status, owner, audit, or timestamp field", async () => {
      const body = await listed(PACKAGES_PATH);

      assertNoForbiddenField(body);
      assert.deepEqual(
        body.map((item) => item.key),
        ["aa-basic", "bb-free"],
      );
      for (const item of body) {
        assert.deepEqual(Object.keys(item).sort(), [
          "currentPrice",
          "description",
          "durationDays",
          "id",
          "includedFeatureKeys",
          "key",
          "name",
        ]);
      }
    });

    it("answers the package id the create form submits, its price, and the feature keys it includes", async () => {
      const body = await listed(PACKAGES_PATH);

      assert.equal(body[0]?.id, catalog.packages[0]?.id);
      assert.deepEqual(body[0]?.currentPrice, { amountMinor: 19_900, currency: "MXN" });
      // An excluded feature is not an entitlement and never appears as a key (A1).
      assert.deepEqual(body[0]?.includedFeatureKeys, ["MAP", "RSVP"]);
      assert.equal(body[0]?.description, "Lo esencial");
      assert.equal(body[1]?.currentPrice, null);
      assert.deepEqual(body[1]?.includedFeatureKeys, []);
    });

    it("answers how many days a published invitation of each package stays live (S6)", async () => {
      const body = await listed(PACKAGES_PATH);

      assert.equal(body[0]?.durationDays, 90);
      assert.equal(body[1]?.durationDays, 30);
    });

    it("excludes DRAFT and ARCHIVED packages", async () => {
      const keys = (await listed(PACKAGES_PATH)).map((item) => String(item.key));

      assert.equal(keys.includes("cc-draft"), false);
      assert.equal(keys.includes("dd-archived"), false);
    });
  });
});
